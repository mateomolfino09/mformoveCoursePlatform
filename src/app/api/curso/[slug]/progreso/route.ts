import { NextResponse } from 'next/server';
import connectDB from '../../../../../config/connectDB';
import Product from '../../../../../models/productModel';
import Users from '../../../../../models/userModel';
import {
  canUserAccessCursoContenido,
  cursoContenidoBlockedMessage,
} from '../../../../../lib/courseAccess';
import { parseCursoPublicationDate } from '../../../../../lib/cursoLandingPublication';
import { normalizeCursoLandingConfig } from '../../../../../types/cursoLanding';
import { buildComparison, loadStudentState, perceptionComparison, progressSnapshot, selectComparisonRange } from '../../../../../lib/physicalAssessment/store.mjs';
import { momentLabel } from '../../../../../lib/physicalAssessment/schedule.mjs';
import { recomputeUserProductStats } from '../../../../../lib/activity/recordActivity';
import { getQuestsForUser } from '../../../../../lib/activity/quests';
import { requireUser } from '../../../../../lib/physicalAssessment/requireUser';
import { escuelaAccessOptions } from '../../../../../lib/escuelaAccess';
import { cursoEvaluacionPath } from '../../../../../lib/cursoPaths';
import { escuelaIdForAssessmentProduct } from '../../../../../lib/physicalAssessment/escuelaScope.mjs';
import { attemptsForStudentProgress, hideUnreviewedMeasurements } from '../../../../../lib/physicalAssessment/review.mjs';
import { categoriaLabel } from '../../../../../constants/escuelaNavCopy';
import { escuelaEntrenarPracticeStats } from '../../../../../lib/activity/escuelaTrainingStats';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: { slug: string } }) {
  const auth = requireUser(req);
  if (!auth.ok) return auth.response;
  try {
    const userId = auth.userId;
    await connectDB();
    const user = await Users.findById(userId).select('_id rol cursosAdquiridos escuelasAdquiridas').lean();
    const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': params.slug?.trim().toLowerCase() }).select('nombre cursoConfig escuela').lean();
    if (!product) return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });
    const cursoConfig = normalizeCursoLandingConfig(product.cursoConfig, product.nombre || 'Curso');
    const access = canUserAccessCursoContenido(
      user,
      String(product._id),
      cursoConfig,
      new Date(),
      await escuelaAccessOptions(user, product)
    );
    if (!access.ok) {
      const launchDate = parseCursoPublicationDate(cursoConfig.fechaPublicacion);
      return NextResponse.json({ error: cursoContenidoBlockedMessage(access.reason, launchDate) }, { status: access.reason === 'no_auth' ? 401 : 403 });
    }
    const state = await loadStudentState(user, product);
    if (!state) return NextResponse.json({ enabled: false });
    const url = new URL(req.url);
    const visibleAttempts = attemptsForStudentProgress(state.attempts);
    const range = selectComparisonRange(visibleAttempts, url.searchParams.get('from') || '', url.searchParams.get('to') || '');
    const before = range.before;
    const after = range.after;
    const same = !before || !after || before.id === after.id;
    const snapshot = progressSnapshot(state.definition, visibleAttempts);

    const courseStats = await recomputeUserProductStats(user._id, product._id);

    let quests = null;
    try {
      quests = await getQuestsForUser(user._id, product._id);
    } catch {
      quests = null;
    }

    const escuelaId = await escuelaIdForAssessmentProduct(product);
    const completedAttempts = (state.attempts || [])
      .filter((attempt: { status?: string }) => attempt.status === 'completed')
      .sort((a: { completedAt?: string }, b: { completedAt?: string }) => {
        return new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime();
      });
    const latestGoal =
      completedAttempts
        .map((attempt) => {
          const item = attempt as {
            context?: { goal?: string };
            answers?: Array<{ questionId?: string; value?: string }>;
          };
          return (
            item.context?.goal ||
            item.answers?.find((answer) => answer.questionId === 'goal' || answer.questionId === 'objetivo')
              ?.value ||
            ''
          );
        })
        .find((goal) => String(goal).trim()) || '';
    const processStart = completedAttempts
      .slice()
      .sort((a: { completedAt?: string }, b: { completedAt?: string }) => {
        return new Date(a.completedAt || 0).getTime() - new Date(b.completedAt || 0).getTime();
      })[0]?.completedAt || null;
    const trainingStats = escuelaId
      ? await escuelaEntrenarPracticeStats({
          userId: user._id,
          escuelaId,
          processStart,
          weeklyGoalDays: Number(courseStats?.weeklyGoalDays) || 2,
        })
      : null;
    const trainingLogs = trainingStats?.logs || [];
    const activityStats = trainingStats && courseStats
      ? {
          ...courseStats,
          classesCompleted: trainingStats.classesCompleted,
          activeDaysThisWeek: trainingStats.activeDaysThisWeek,
          practiceDaysByProcessWeek: trainingStats.practiceDaysByProcessWeek,
          practiceMinutesByDayKey: trainingStats.practiceMinutesByDayKey,
          activeDayKeysThisWeek: trainingStats.activeDayKeysThisWeek,
          practiceMinutesTotal: 0,
          practiceMinutesThisWeek: 0,
          cuerpoAutonomoClases: Number(courseStats.classesCompleted) || 0,
        }
      : courseStats;

    return NextResponse.json({
      enabled: true,
      escuela: escuelaId
        ? {
            objetivo: latestGoal,
            practicas: trainingLogs.length,
            cuerpoAutonomoPracticas: Number(courseStats?.classesCompleted) || 0,
            recientes: trainingLogs.slice(0, 4).map((log) => ({
              id: String(log._id),
              nombre: categoriaLabel('', log.sessionCode) || log.sessionCode || 'Clase',
              completedAt: log.completedAt ? new Date(log.completedAt).toISOString() : null,
            })),
          }
        : null,
      notice: state.notice,
      current: state.current ? {
        moment: state.current.moment,
        sequence: state.current.sequence,
        label: momentLabel(state.current.moment, state.current.sequence),
        href: cursoEvaluacionPath(params.slug, state.current.moment, state.current.sequence || 0),
      } : null,
      timeline: snapshot.timeline.map((item) => ({ ...item, completedAt: item.completedAt ? new Date(item.completedAt).toISOString() : null })),
      tests: hideUnreviewedMeasurements(snapshot.tests, visibleAttempts),
      perception: snapshot.perception,
      comparison: same || !before || !after ? [] : buildComparison(progressSnapshot(state.definition, [before, after]).tests, before, after),
      perceptionComparison: same || !before || !after ? [] : perceptionComparison(before, after, state.definition.questions),
      options: range.options.map((option) => ({
        id: option.id,
        label: option.label,
      })),
      selected: range.selected,
      activityStats,
      quests,
      demoPreview: process.env.NODE_ENV !== 'production' || user.rol === 'Admin',
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[progreso]', error);
    return NextResponse.json({ error: 'No se pudo abrir tu progreso' }, { status: 500 });
  }
}
