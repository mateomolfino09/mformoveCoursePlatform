import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../../config/connectDB';
import Product from '../../../../../models/productModel';
import Users from '../../../../../models/userModel';
import {
  canUserAccessCursoContenido,
  cursoContenidoBlockedMessage,
} from '../../../../../lib/courseAccess';
import { parseCursoPublicationDate } from '../../../../../lib/cursoLandingPublication';
import { normalizeCursoLandingConfig } from '../../../../../types/cursoLanding';
import { buildComparison, loadStudentState, perceptionComparison, progressSnapshot } from '../../../../../lib/physicalAssessment/store.mjs';
import { momentLabel } from '../../../../../lib/physicalAssessment/schedule.mjs';
import UserProductStats from '../../../../../models/userProductStatsModel';
import {
  recomputeUserProductStats,
  serializeStats,
} from '../../../../../lib/activity/recordActivity';
import { getQuestsForUser } from '../../../../../lib/activity/quests';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: { slug: string } }) {
  try {
    const token = cookies().get('userToken')?.value;
    if (!token) return NextResponse.json({ error: 'Iniciá sesión para ver tu progreso.' }, { status: 401 });
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as { userId?: string; _id?: string };
    const userId = decoded?.userId || decoded?._id;
    if (!userId) return NextResponse.json({ error: 'Iniciá sesión para ver tu progreso.' }, { status: 401 });
    await connectDB();
    const user = await Users.findById(userId).select('_id rol cursosAdquiridos').lean();
    const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': params.slug?.trim().toLowerCase() }).select('nombre cursoConfig').lean();
    if (!product) return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });
    const cursoConfig = normalizeCursoLandingConfig(product.cursoConfig, product.nombre || 'Curso');
    const access = canUserAccessCursoContenido(user, String(product._id), cursoConfig);
    if (!access.ok) {
      const launchDate = parseCursoPublicationDate(cursoConfig.fechaPublicacion);
      return NextResponse.json({ error: cursoContenidoBlockedMessage(access.reason, launchDate) }, { status: access.reason === 'no_auth' ? 401 : 403 });
    }
    const state = await loadStudentState(user, product);
    if (!state) return NextResponse.json({ enabled: false });
    const url = new URL(req.url);
    const completed = state.attempts.filter((attempt) => attempt.status === 'completed');
    const fromId = url.searchParams.get('from') || completed[0]?.id || '';
    const toId = url.searchParams.get('to') || completed[completed.length - 1]?.id || '';
    const before = completed.find((attempt) => attempt.id === fromId) || completed[0] || null;
    const after = completed.find((attempt) => attempt.id === toId) || completed[completed.length - 1] || null;
    const same = !before || !after || before.id === after.id;
    const snapshot = progressSnapshot(state.definition, state.attempts);

    let activityStats = serializeStats(
      await UserProductStats.findOne({
        userId: user._id,
        productId: product._id,
      }).lean()
    );
    if (!activityStats) {
      activityStats = await recomputeUserProductStats(user._id, product._id);
    }

    let quests = null;
    try {
      quests = await getQuestsForUser(user._id, product._id);
    } catch {
      quests = null;
    }

    return NextResponse.json({
      enabled: true,
      notice: state.notice,
      current: state.current ? {
        moment: state.current.moment,
        sequence: state.current.sequence,
        label: momentLabel(state.current.moment, state.current.sequence),
        href: `/${params.slug}/evaluacion?moment=${state.current.moment}&sequence=${state.current.sequence || 0}`,
      } : null,
      timeline: snapshot.timeline.map((item) => ({ ...item, completedAt: item.completedAt ? new Date(item.completedAt).toISOString() : null })),
      tests: snapshot.tests,
      perception: snapshot.perception,
      comparison: same || !before || !after ? [] : buildComparison(state.definition.tests, before, after),
      perceptionComparison: same || !before || !after ? [] : perceptionComparison(before, after, state.definition.questions),
      options: completed.map((attempt) => ({
        id: attempt.id,
        label: momentLabel(attempt.moment, attempt.sequence),
      })),
      selected: { from: before?.id || '', to: after?.id || '' },
      activityStats,
      quests,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[progreso]', error);
    return NextResponse.json({ error: 'No se pudo abrir tu progreso' }, { status: 500 });
  }
}
