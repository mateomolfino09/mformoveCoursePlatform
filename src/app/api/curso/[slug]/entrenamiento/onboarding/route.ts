import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../../../config/connectDB';
import Product from '../../../../../../models/productModel';
import Users from '../../../../../../models/userModel';
import TrainingProgram from '../../../../../../models/trainingProgramModel';
import TrainingOnboarding from '../../../../../../models/trainingOnboardingModel';
import AssessmentAttempt from '../../../../../../models/assessmentAttemptModel';
import VariantPreference from '../../../../../../models/variantPreferenceModel';
import { cursoEntrenamientoPath } from '../../../../../../lib/cursoPaths';
import {
  isEscuelaTrainingSlug,
  resolveEscuelaId,
  userBelongsToEscuela,
} from '../../../../../../lib/escuelaAccess';
import { studentProgramView, presentAttempt } from '../../../../../../lib/training/studentProgram.mjs';
import {
  missingRequiredAnswers,
  nextOnboardingStep,
  normalizeAssessmentEntry,
  onboardingBlocksTraining,
  presentOnboardingProgram,
  resolveOpeningPreferences,
} from '../../../../../../lib/training/trainingOnboarding.mjs';

export const dynamic = 'force-dynamic';

async function getSessionUser() {
  const token = cookies().get('userToken')?.value;
  if (!token) return null;
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as {
      userId?: string;
      _id?: string;
    };
    const userId = decoded?.userId || decoded?._id;
    if (!userId) return null;
    return Users.findById(userId).select('_id rol cursosAdquiridos escuelasAdquiridas').lean();
  } catch {
    return null;
  }
}

async function openCourse(slug: string) {
  const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': slug })
    .select('nombre cursoConfig entrenamientoHabilitado escuela')
    .lean();
  if (!product) return { error: 'Curso no encontrado', status: 404 };
  const user = await getSessionUser();
  if (!user) {
    return { error: 'Iniciá sesión para entrar a la Escuela.', status: 401 };
  }
  if (!(await userBelongsToEscuela(user))) {
    return { error: 'El entrenamiento pertenece a la Escuela.', status: 403 };
  }
  if (!(await isEscuelaTrainingSlug(slug))) {
    return { error: 'El entrenamiento pertenece a la Escuela.', status: 403 };
  }
  const stored = await TrainingProgram.findOne({ productId: product._id })
    .select('status revision publishedSnapshot')
    .lean();
  const view = studentProgramView({
    entrenamientoHabilitado: product.entrenamientoHabilitado === true,
    status: stored?.status,
    publishedSnapshot: stored?.publishedSnapshot,
    isAdmin: user.rol === 'Admin',
  });
  return { product, user, stored, view };
}

function presentedAttempts(rows: { toObject?: () => object }[]) {
  return rows.map((row) => presentAttempt(row));
}

export async function GET(
  _req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    await connectDB();
    const slug = params.slug?.trim().toLowerCase();
    const opened = await openCourse(slug);
    if ('error' in opened) return NextResponse.json({ error: opened.error }, { status: opened.status });
    const { product, user, stored, view } = opened;
    if (!view.visible || !view.program) {
      return NextResponse.json({ visible: false, required: false });
    }
    const progress = await TrainingOnboarding.findOne({ userId: user._id, productId: product._id }).lean();
    const presented = presentOnboardingProgram(stored?.publishedSnapshot);
    const attempts = await AssessmentAttempt.find({ userId: user._id, productId: product._id })
      .sort({ recordedAt: -1, createdAt: -1 })
      .limit(80)
      .lean();
    const preferences = await VariantPreference.find({ userId: user._id, productId: product._id }).lean();
    const required = onboardingBlocksTraining({
      status: stored?.status,
      program: stored?.publishedSnapshot,
      progress,
    });
    return NextResponse.json({
      visible: true,
      preview: view.preview,
      nombre: product.nombre || 'Curso',
      required: required && view.preview !== true,
      ready: presented.ready && stored?.status === 'published',
      step: progress?.completedAt ? 'completo' : progress?.step || null,
      entrenamientoPath: cursoEntrenamientoPath(slug),
      tests: presented.tests,
      session: presented.session,
      sessions: presented.sessions,
      attempts: presentedAttempts(attempts),
      preferences: preferences.map((item) => ({
        exerciseId: item.exerciseId,
        variantId: item.variantId || '',
      })),
    });
  } catch (error) {
    console.error('[entrenamiento onboarding GET]', error);
    return NextResponse.json({ error: 'No se pudo abrir el recorrido' }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    await connectDB();
    const slug = params.slug?.trim().toLowerCase();
    const opened = await openCourse(slug);
    if ('error' in opened) return NextResponse.json({ error: opened.error }, { status: opened.status });
    const { product, user, stored, view } = opened;
    if (!view.visible || stored?.status !== 'published' || !stored.publishedSnapshot) {
      return NextResponse.json({ error: 'El recorrido se habilita con una revisión publicada.' }, { status: 409 });
    }
    const progress = await TrainingOnboarding.findOne({ userId: user._id, productId: product._id });
    if (!progress || progress.completedAt) {
      return NextResponse.json({ error: 'Este recorrido no está pendiente.' }, { status: 409 });
    }

    const body = await req.json().catch(() => ({}));
    const presented = presentOnboardingProgram(stored.publishedSnapshot);
    const kind = String(body?.kind || '');

    if (kind === 'evaluacion') {
      if (progress.step !== 'evaluaciones') {
        return NextResponse.json({ error: 'Las evaluaciones iniciales ya quedaron guardadas.' }, { status: 409 });
      }
      const test = presented.tests.find((item) => item.id === String(body?.testId || ''));
      if (!test) return NextResponse.json({ error: 'Esa evaluación no está en el inicio publicado.' }, { status: 400 });
      const normalized = normalizeAssessmentEntry(test, body);
      if (!normalized.ok) return NextResponse.json({ error: normalized.error }, { status: 400 });
      const saved = await AssessmentAttempt.create({
        userId: user._id,
        productId: product._id,
        escuelaId: await resolveEscuelaId(),
        programRevision: Number(stored.revision) || 0,
        assessmentId: '',
        batteryId: presented.batteryId,
        momentId: presented.momentId,
        recordedAt: new Date(),
        ...normalized.entry,
      });
      return NextResponse.json({ ok: true, attempt: presentAttempt(saved) });
    }

    if (kind === 'variantes') {
      if (progress.step !== 'variantes' && progress.step !== 'confirmacion') {
        return NextResponse.json({ error: 'Primero terminá las evaluaciones.' }, { status: 409 });
      }
      const exercises = (presented.sessions || []).flatMap((session) => session.exercises || []);
      const resolved = resolveOpeningPreferences(exercises, body?.preferences);
      if (resolved.missing.length > 0) {
        const names = resolved.missing.map((item) => item.name || 'ejercicio').join(', ');
        return NextResponse.json({ error: `Elegí una variante para: ${names}` }, { status: 400 });
      }
      for (const row of resolved.saved) {
        await VariantPreference.findOneAndUpdate(
          { userId: user._id, productId: product._id, exerciseId: row.exerciseId },
          {
            $set: {
              variantId: row.variantId,
              programRevision: Number(stored?.revision) || 0,
              escuelaId: await resolveEscuelaId(),
            },
          },
          { upsert: true }
        );
      }
      progress.step = 'completo';
      progress.completedAt = new Date();
      if (!progress.escuelaId) progress.escuelaId = await resolveEscuelaId();
      await progress.save();
      return NextResponse.json({
        ok: true,
        step: 'completo',
        entrenamientoPath: cursoEntrenamientoPath(slug),
      });
    }

    if (kind === 'continuar') {
      if (progress.step === 'evaluaciones') {
        const attempts = await AssessmentAttempt.find({ userId: user._id, productId: product._id })
          .select('testId status')
          .lean();
        const missing = missingRequiredAnswers(presented.tests, attempts);
        if (missing.length > 0) {
          return NextResponse.json(
            { error: `Falta responder: ${missing.map((item) => item.name).join(', ')}` },
            { status: 400 }
          );
        }
      }
      progress.step = nextOnboardingStep(progress.step);
      if (progress.step === 'completo') progress.completedAt = new Date();
      if (!progress.escuelaId) progress.escuelaId = await resolveEscuelaId();
      await progress.save();
      return NextResponse.json({
        ok: true,
        step: progress.completedAt ? 'completo' : progress.step,
        entrenamientoPath: cursoEntrenamientoPath(slug),
      });
    }

    return NextResponse.json({ error: 'Acción inválida' }, { status: 400 });
  } catch (error) {
    console.error('[entrenamiento onboarding POST]', error);
    return NextResponse.json({ error: 'No se pudo guardar el recorrido' }, { status: 500 });
  }
}
