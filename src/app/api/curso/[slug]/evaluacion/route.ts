import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../../config/connectDB';
import Product from '../../../../../models/productModel';
import Users from '../../../../../models/userModel';
import PhysicalAssessment from '../../../../../models/physicalAssessmentModel';
import {
  canUserAccessCursoContenido,
  cursoContenidoBlockedMessage,
} from '../../../../../lib/courseAccess';
import { parseCursoPublicationDate } from '../../../../../lib/cursoLandingPublication';
import { normalizeCursoLandingConfig } from '../../../../../types/cursoLanding';
import {
  applyProgress,
  cardForState,
  loadStudentState,
  perceptionComparison,
  scheduleFor,
} from '../../../../../lib/physicalAssessment/store.mjs';

export const dynamic = 'force-dynamic';

async function openCourse(slug: string) {
  const token = cookies().get('userToken')?.value;
  if (!token) return { error: 'Iniciá sesión para hacer la evaluación.', status: 401 };
  let decoded: { userId?: string; _id?: string };
  try {
    decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as { userId?: string; _id?: string };
  } catch {
    return { error: 'Iniciá sesión para hacer la evaluación.', status: 401 };
  }
  const userId = decoded?.userId || decoded?._id;
  if (!userId) return { error: 'Iniciá sesión para hacer la evaluación.', status: 401 };
  await connectDB();
  const user = await Users.findById(userId).select('_id name rol cursosAdquiridos').lean();
  const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': slug })
    .select('nombre cursoConfig')
    .lean();
  if (!product) return { error: 'Curso no encontrado', status: 404 };
  const cursoConfig = normalizeCursoLandingConfig(product.cursoConfig, product.nombre || 'Curso');
  const access = canUserAccessCursoContenido(user, String(product._id), cursoConfig);
  if (!access.ok) {
    const launchDate = parseCursoPublicationDate(cursoConfig.fechaPublicacion);
    return { error: cursoContenidoBlockedMessage(access.reason, launchDate), status: access.reason === 'no_auth' ? 401 : 403 };
  }
  return { user, product: { ...product, cursoConfig } };
}

export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  try {
    const opened = await openCourse(params.slug?.trim().toLowerCase());
    if ('error' in opened) return NextResponse.json({ error: opened.error }, { status: opened.status });
    const state = await loadStudentState(opened.user, opened.product);
    if (!state) return NextResponse.json({ enabled: false });
    return NextResponse.json({
      enabled: true,
      productId: String(opened.product._id),
      ...state,
      schedule: {
        ...state.schedule,
        startAt: state.schedule.startAt?.toISOString() || null,
        week12OpensAt: state.schedule.week12OpensAt?.toISOString() || null,
      },
      perceptionComparison: state.week0?.status === 'completed' && state.week12?.status === 'completed'
        ? perceptionComparison(state.week0, state.week12)
        : [],
      card: cardForState(params.slug, state),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[evaluacion]', error);
    return NextResponse.json({ error: 'No se pudo abrir la evaluación' }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: { slug: string } }) {
  try {
    const opened = await openCourse(params.slug?.trim().toLowerCase());
    if ('error' in opened) return NextResponse.json({ error: opened.error }, { status: opened.status });
    const state = await loadStudentState(opened.user, opened.product);
    if (!state?.definition.enabled) return NextResponse.json({ error: 'Esta evaluación no está disponible.' }, { status: 404 });
    const body = await req.json().catch(() => ({}));
    const moment = body?.moment === 'week_12' ? 'week_12' : 'week_0';
    const current = moment === 'week_12' ? state.week12 : state.week0;
    if (current?.status === 'completed') {
      return NextResponse.json({ error: 'Esa evaluación ya quedó confirmada.' }, { status: 409 });
    }
    if (moment === 'week_12' && (state.week0?.status !== 'completed' || !state.schedule.week12Open)) {
      return NextResponse.json({ error: 'La evaluación de cierre todavía no está habilitada.' }, { status: 403 });
    }
    const progress = applyProgress(state.definition, current, { ...body, moment });
    if (!progress.ok) return NextResponse.json({ error: progress.error }, { status: 400 });
    const saved = await PhysicalAssessment.findOneAndUpdate(
      { userId: opened.user._id, productId: opened.product._id, moment },
      {
        $set: progress.value,
        $setOnInsert: { userId: opened.user._id, productId: opened.product._id, startedAt: new Date() },
      },
      { upsert: true, new: true }
    ).lean();
    const schedule = scheduleFor(opened.user, opened.product._id, state.definition.week12AfterDays);
    return NextResponse.json({
      attempt: {
        moment: saved.moment,
        status: saved.status,
        step: saved.step,
        testIndex: saved.testIndex,
        context: saved.context,
        perception: saved.perception,
        results: saved.results,
        completedAt: saved.completedAt,
      },
      week12Open: schedule.week12Open,
    });
  } catch (error) {
    console.error('[evaluacion]', error);
    return NextResponse.json({ error: 'No se pudo guardar la evaluación' }, { status: 500 });
  }
}
