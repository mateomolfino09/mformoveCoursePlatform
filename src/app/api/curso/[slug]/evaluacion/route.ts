import { NextResponse } from 'next/server';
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
import { applyProgress, canWriteAssessment, dismissAssessmentNotice, highlightChanges, loadStudentState, orderedCompleted } from '../../../../../lib/physicalAssessment/store.mjs';
import { momentLabel } from '../../../../../lib/physicalAssessment/schedule.mjs';
import { recordActivity } from '../../../../../lib/activity/recordActivity';
import { requireUser } from '../../../../../lib/physicalAssessment/requireUser';
import { escuelaAccessOptions } from '../../../../../lib/escuelaAccess';
import { escuelaIdForAssessmentProduct } from '../../../../../lib/physicalAssessment/escuelaScope.mjs';
import { notifyAdminAssessmentCompleted } from '../../../../../lib/physicalAssessment/notify';
import { notifyStudentAssessmentCompleted } from '../../../../../lib/physicalAssessment/studentMail';

export const dynamic = 'force-dynamic';

async function openCourse(userId: string, slug: string) {
  await connectDB();
  const user = await Users.findById(userId).select('_id name email rol cursosAdquiridos escuelasAdquiridas assessmentPhotoConsents').lean();
  const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': slug })
    .select('nombre cursoConfig escuela')
    .lean();
  if (!product) return { error: 'Curso no encontrado', status: 404 };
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
    return { error: cursoContenidoBlockedMessage(access.reason, launchDate), status: access.reason === 'no_auth' ? 401 : 403 };
  }
  return { user, product: { ...product, cursoConfig } };
}

function iso(value: Date | string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function GET(req: Request, { params }: { params: { slug: string } }) {
  const auth = requireUser(req);
  if (!auth.ok) return auth.response;
  try {
    const opened = await openCourse(auth.userId, params.slug?.trim().toLowerCase());
    if ('error' in opened) return NextResponse.json({ error: opened.error }, { status: opened.status });
    const state = await loadStudentState(opened.user, opened.product);
    if (!state) return NextResponse.json({ enabled: false });
    if (state.current && state.notice && state.current.moment !== 'week_0') {
      await dismissAssessmentNotice(opened.user._id, opened.product._id, state.current.moment, state.current.sequence);
      state.notice = null;
    }
    const attempt = state.current
      ? state.attempts.find((item) => item.moment === state.current.moment && item.sequence === state.current.sequence && item.status !== 'completed') || null
      : null;
    const completed = orderedCompleted(state.attempts);
    const previousPhotoSides: Record<string, 'left' | 'right'> = {};
    completed.forEach((item) => {
      (item.results || []).forEach((result: { testId?: string; photoMeta?: { bodySide?: string } }) => {
        const side = result?.photoMeta?.bodySide;
        if (result?.testId && (side === 'left' || side === 'right')) previousPhotoSides[result.testId] = side;
      });
    });
    const history = completed.map((item, index) => ({
      moment: item.moment,
      sequence: item.sequence,
      label: momentLabel(item.moment, item.sequence),
      completedAt: iso(item.completedAt),
      highlights: highlightChanges(state.definition.tests, completed[index - 1] || null, item),
    }));
    return NextResponse.json({
      enabled: true,
      productId: String(opened.product._id),
      definition: state.definition,
      current: state.current ? {
        ...state.current,
        label: momentLabel(state.current.moment, state.current.sequence),
        opensAt: iso(state.current.opensAt),
        manual: Boolean(state.current.manual),
      } : null,
      windows: state.windows.map((window) => ({
        moment: window.moment,
        sequence: window.sequence,
        label: momentLabel(window.moment, window.sequence),
        opensAt: iso(window.opensAt),
        open: Boolean(window.open),
        completed: Boolean(window.completed),
        manual: Boolean(window.manual),
      })),
      history,
      previousPhotoSides,
      attempt,
      notice: state.notice,
      photoConsent: {
        privacyAcceptedAt: state.photoConsent?.privacyAcceptedAt
          ? iso(state.photoConsent.privacyAcceptedAt)
          : null,
        researchAcceptedAt: state.photoConsent?.researchAcceptedAt
          ? iso(state.photoConsent.researchAcceptedAt)
          : null,
        declinedAt: state.photoConsent?.declinedAt ? iso(state.photoConsent.declinedAt) : null,
      },
      schedule: {
        week12Open: state.schedule.week12Open,
        week12OpensAt: iso(state.schedule.week12OpensAt),
        followUpAfterDays: state.schedule.followUpAfterDays,
      },
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[evaluacion]', error);
    return NextResponse.json({ error: 'No se pudo abrir la evaluación' }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: { slug: string } }) {
  const auth = requireUser(req);
  if (!auth.ok) return auth.response;
  try {
    const opened = await openCourse(auth.userId, params.slug?.trim().toLowerCase());
    if ('error' in opened) return NextResponse.json({ error: opened.error }, { status: opened.status });
    const state = await loadStudentState(opened.user, opened.product);
    if (!state?.definition.enabled) return NextResponse.json({ error: 'Esta evaluación no está disponible.' }, { status: 404 });
    const body = await req.json().catch(() => ({}));
    const current = state.current;
    if (!current) return NextResponse.json({ error: 'Todavía no hay una evaluación habilitada.' }, { status: 403 });
    const moment = body?.moment;
    const sequence = Number(body?.sequence || 0);
    if (moment !== current.moment || sequence !== Number(current.sequence || 0)) {
      return NextResponse.json({ error: 'Esa evaluación no está habilitada.' }, { status: 403 });
    }
    const writable = canWriteAssessment({
      windows: state.windows,
      attempts: state.attempts,
      moment: current.moment,
      sequence: current.sequence,
    });
    if (!writable.ok) return NextResponse.json({ error: writable.error }, { status: 403 });
    const existing = state.attempts.find((item) => item.moment === current.moment && item.sequence === current.sequence);
    if (existing?.status === 'completed') {
      try {
        await notifyStudentAssessmentCompleted(existing.id);
      } catch (mailErr) {
        console.error('[evaluacion alumno mail]', mailErr);
      }
      return NextResponse.json({ error: 'Esa evaluación ya quedó confirmada.' }, { status: 409 });
    }
    if (state.notice && current.moment !== 'week_0') {
      await dismissAssessmentNotice(opened.user._id, opened.product._id, current.moment, current.sequence);
    }
    const progress = applyProgress(state.definition, existing, { ...body, moment: current.moment, sequence: current.sequence });
    if (!progress.ok) return NextResponse.json({ error: progress.error }, { status: 400 });
    const wasNew = !existing;
    const escuelaId = await escuelaIdForAssessmentProduct(opened.product);
    const saved = await PhysicalAssessment.findOneAndUpdate(
      { userId: opened.user._id, productId: opened.product._id, moment: current.moment, sequence: current.sequence },
      {
        $set: { ...progress.value, escuelaId },
        $setOnInsert: { userId: opened.user._id, productId: opened.product._id, startedAt: new Date() },
      },
      { upsert: true, new: true }
    ).lean();

    const refId = `${current.moment}:${current.sequence}`;
    try {
      if (wasNew) {
        await recordActivity({
          userId: opened.user._id,
          productId: opened.product._id,
          type: 'assessment_started',
          refId,
          metadata: { moment: current.moment, sequence: current.sequence },
        });
      }
      if (saved.status === 'completed' && existing?.status !== 'completed') {
        await recordActivity({
          userId: opened.user._id,
          productId: opened.product._id,
          type: 'assessment_completed',
          refId,
          metadata: { moment: current.moment, sequence: current.sequence },
        });
        await PhysicalAssessment.updateOne(
          { _id: saved._id, reviewStatus: { $ne: 'reviewed' } },
          { $set: { reviewStatus: 'pending' } }
        );
        await notifyAdminAssessmentCompleted({
          assessmentId: saved._id,
          user: opened.user,
          product: opened.product,
          moment: current.moment,
          completedAt: saved.completedAt,
        });
        await notifyStudentAssessmentCompleted(saved._id);
      }
    } catch (activityErr) {
      console.error('[evaluacion activity]', activityErr);
    }

    return NextResponse.json({
      attempt: {
        moment: saved.moment,
        sequence: saved.sequence,
        status: saved.status,
        step: saved.step,
        testIndex: saved.testIndex,
        context: saved.context,
        perception: saved.perception,
        reflection: saved.reflection,
        answers: saved.answers,
        results: saved.results,
        completedAt: saved.completedAt,
      },
    });
  } catch (error) {
    console.error('[evaluacion]', error);
    return NextResponse.json({ error: 'No se pudo guardar la evaluación' }, { status: 500 });
  }
}
