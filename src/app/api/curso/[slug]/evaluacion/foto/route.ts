import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../../../../config/connectDB';
import Product from '../../../../../../../models/productModel';
import Users from '../../../../../../../models/userModel';
import PhysicalAssessment from '../../../../../../../models/physicalAssessmentModel';
import {
  canUserAccessCursoContenido,
  cursoContenidoBlockedMessage,
} from '../../../../../../../lib/courseAccess';
import { parseCursoPublicationDate } from '../../../../../../../lib/cursoLandingPublication';
import { normalizeCursoLandingConfig } from '../../../../../../../types/cursoLanding';
import {
  consentForProduct,
  loadStudentState,
} from '../../../../../../../lib/physicalAssessment/store.mjs';
import {
  assessmentPhotoKey,
  parseAssessmentPhotoKey,
  validateAssessmentPhotoUpload,
} from '../../../../../../../lib/physicalAssessment/keys.mjs';
import {
  deleteAssessmentPhoto,
  headAssessmentObject,
  signAssessmentPhotoRead,
  signAssessmentPhotoUpload,
} from '../../../../../../../lib/physicalAssessment/r2.mjs';
import { recordActivity } from '../../../../../../lib/activity/recordActivity';

export const dynamic = 'force-dynamic';

async function openCourse(slug: string) {
  const token = cookies().get('userToken')?.value;
  if (!token) return { error: 'Iniciá sesión.', status: 401 };
  let decoded: { userId?: string; _id?: string };
  try {
    decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as { userId?: string; _id?: string };
  } catch {
    return { error: 'Iniciá sesión.', status: 401 };
  }
  const userId = decoded?.userId || decoded?._id;
  if (!userId) return { error: 'Iniciá sesión.', status: 401 };
  await connectDB();
  const user = await Users.findById(userId)
    .select('_id name email rol cursosAdquiridos assessmentPhotoConsents')
    .lean();
  const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': slug })
    .select('nombre cursoConfig')
    .lean();
  if (!product) return { error: 'Curso no encontrado', status: 404 };
  const cursoConfig = normalizeCursoLandingConfig(product.cursoConfig, product.nombre || 'Curso');
  const access = canUserAccessCursoContenido(user, String(product._id), cursoConfig);
  if (!access.ok) {
    const launchDate = parseCursoPublicationDate(cursoConfig.fechaPublicacion);
    return {
      error: cursoContenidoBlockedMessage(access.reason, launchDate),
      status: access.reason === 'no_auth' ? 401 : 403,
    };
  }
  return { user, product: { ...product, cursoConfig } };
}

function normalizeMeta(body: any, researchAllowed: boolean) {
  const orientation = body?.orientation === 'landscape' || body?.orientation === 'portrait' ? body.orientation : '';
  const bodySide = body?.bodySide === 'left' || body?.bodySide === 'right' ? body.bodySide : '';
  const width = Number(body?.width);
  const height = Number(body?.height);
  const size = Number(body?.size);
  const capturedAt = body?.capturedAt ? new Date(body.capturedAt) : new Date();
  return {
    orientation,
    width: Number.isFinite(width) && width > 0 ? Math.round(width) : null,
    height: Number.isFinite(height) && height > 0 ? Math.round(height) : null,
    capturedAt: Number.isNaN(capturedAt.getTime()) ? new Date() : capturedAt,
    bodySide,
    researchAllowed,
    contentType: 'image/jpeg',
    size: Number.isFinite(size) && size > 0 ? Math.round(size) : null,
  };
}

async function ensureAttempt(user: any, product: any, moment: string, sequence: number) {
  const existing = await PhysicalAssessment.findOne({
    userId: user._id,
    productId: product._id,
    moment,
    sequence,
  });
  if (existing) return existing;
  return PhysicalAssessment.create({
    userId: user._id,
    productId: product._id,
    moment,
    sequence,
    status: 'in_progress',
    step: 'test',
    startedAt: new Date(),
    results: [],
  });
}

export async function GET(req: Request, { params }: { params: { slug: string } }) {
  try {
    const opened = await openCourse(params.slug?.trim().toLowerCase());
    if ('error' in opened) return NextResponse.json({ error: opened.error }, { status: opened.status });
    const key = assessmentPhotoKey(new URL(req.url).searchParams.get('key'));
    const parsed = parseAssessmentPhotoKey(key);
    if (!parsed) return NextResponse.json({ error: 'Foto no disponible' }, { status: 400 });
    const isOwner = parsed.userId === String(opened.user._id);
    const isAdmin = opened.user.rol === 'Admin';
    if (!isOwner && !isAdmin) return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    const assessment = await PhysicalAssessment.findById(parsed.assessmentId).select('userId productId results').lean();
    if (!assessment || String(assessment.userId) !== parsed.userId) {
      return NextResponse.json({ error: 'Foto no encontrada' }, { status: 404 });
    }
    if (!isAdmin && String(assessment.productId) !== String(opened.product._id)) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }
    const result = (assessment.results || []).find((item: any) => item.testId === parsed.testId && assessmentPhotoKey(item.photoKey) === key);
    if (!result) return NextResponse.json({ error: 'Foto no encontrada' }, { status: 404 });
    const signed = await signAssessmentPhotoRead(key);
    if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
    return NextResponse.json({ url: signed.url }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[evaluacion foto GET]', error);
    return NextResponse.json({ error: 'No se pudo abrir la foto' }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: { slug: string } }) {
  try {
    const opened = await openCourse(params.slug?.trim().toLowerCase());
    if ('error' in opened) return NextResponse.json({ error: opened.error }, { status: opened.status });
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '');
    const state = await loadStudentState(opened.user, opened.product);
    if (!state?.definition.enabled) return NextResponse.json({ error: 'Evaluación no disponible' }, { status: 404 });

    if (action === 'consent') {
      const privacy = body?.privacy === true;
      const research = body?.research === true;
      const decline = body?.decline === true;
      const now = new Date();
      const consents = [...(opened.user.assessmentPhotoConsents || [])];
      const index = consents.findIndex((item: any) => String(item.productId) === String(opened.product._id));
      const next = {
        productId: opened.product._id,
        privacyAcceptedAt: privacy ? now : null,
        researchAcceptedAt: privacy && research ? now : null,
        declinedAt: decline || !privacy ? now : null,
      };
      if (index >= 0) consents[index] = { ...consents[index], ...next };
      else consents.push(next);
      await Users.findByIdAndUpdate(opened.user._id, { $set: { assessmentPhotoConsents: consents } });
      return NextResponse.json({
        photoConsent: {
          privacyAcceptedAt: next.privacyAcceptedAt,
          researchAcceptedAt: next.researchAcceptedAt,
          declinedAt: next.declinedAt,
        },
      });
    }

    const consent = consentForProduct(
      { assessmentPhotoConsents: (await Users.findById(opened.user._id).select('assessmentPhotoConsents').lean())?.assessmentPhotoConsents },
      opened.product._id
    );

    if (action === 'sign' || action === 'confirm') {
      if (!consent.privacyAcceptedAt) {
        return NextResponse.json({ error: 'Necesitás aceptar el consentimiento para guardar fotos.' }, { status: 403 });
      }
      const current = state.current;
      if (!current) return NextResponse.json({ error: 'No hay una evaluación abierta.' }, { status: 403 });
      const moment = String(body?.moment || current.moment);
      const sequence = Number(body?.sequence ?? current.sequence ?? 0);
      if (moment !== current.moment || sequence !== Number(current.sequence || 0)) {
        return NextResponse.json({ error: 'Esa evaluación no está habilitada.' }, { status: 403 });
      }
      const testId = String(body?.testId || '').trim();
      const test = state.definition.tests.find((item: any) => item.id === testId && item.photoEnabled);
      if (!test) return NextResponse.json({ error: 'Esa prueba no admite foto.' }, { status: 400 });
      const attempt = await ensureAttempt(opened.user, opened.product, moment, sequence);
      if (attempt.status === 'completed') {
        return NextResponse.json({ error: 'Esa evaluación ya quedó confirmada.' }, { status: 409 });
      }

      if (action === 'sign') {
        const check = validateAssessmentPhotoUpload({ size: body?.size, contentType: body?.contentType });
        if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
        const signed = await signAssessmentPhotoUpload({
          userId: opened.user._id,
          assessmentId: attempt._id,
          testId,
          size: check.size,
          contentType: check.contentType,
        });
        if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
        return NextResponse.json({
          key: signed.key,
          uploadUrl: signed.uploadUrl,
          contentType: signed.contentType,
          assessmentId: String(attempt._id),
        });
      }

      const key = assessmentPhotoKey(body?.key);
      const parsed = parseAssessmentPhotoKey(key);
      if (!parsed || parsed.userId !== String(opened.user._id) || parsed.assessmentId !== String(attempt._id) || parsed.testId !== testId) {
        return NextResponse.json({ error: 'La clave de la foto no es válida.' }, { status: 400 });
      }
      const stored = await headAssessmentObject(key);
      const check = validateAssessmentPhotoUpload({ size: body?.size || stored?.size, contentType: 'image/jpeg' });
      if (!stored || !check.ok || stored.size <= 0 || stored.size > check.size + 2048) {
        return NextResponse.json({ error: 'La foto no llegó al almacenamiento.' }, { status: 400 });
      }
      const photoMeta = normalizeMeta({ ...body, size: stored.size }, Boolean(consent.researchAcceptedAt));
      const results = [...(attempt.results || [])];
      const index = results.findIndex((item: any) => item.testId === testId);
      const previous = index >= 0 ? results[index] : { testId, level: '', reps: null, variant: '', secondsRight: null, secondsLeft: null, couldNotDo: false, note: '', optionsSnapshot: test.options || [] };
      const nextResult = {
        ...previous,
        testId,
        photoKey: key,
        photoMeta,
        angles: previous.angles ?? null,
        landmarks: previous.landmarks ?? null,
        angleSource: previous.angleSource || '',
        modelVersion: previous.modelVersion || '',
      };
      if (index >= 0) results[index] = nextResult;
      else results.push(nextResult);
      attempt.results = results;
      attempt.markModified('results');
      await attempt.save();
      try {
        await recordActivity({
          userId: opened.user._id,
          productId: opened.product._id,
          type: 'assessment_photo_added',
          refId: String(attempt._id),
          metadata: { testId, photoKey: key },
        });
      } catch (activityErr) {
        console.error('[evaluacion foto activity]', activityErr);
      }
      return NextResponse.json({
        photoKey: key,
        photoMeta,
        assessmentId: String(attempt._id),
      });
    }

    if (action === 'delete') {
      const key = assessmentPhotoKey(body?.key);
      const parsed = parseAssessmentPhotoKey(key);
      if (!parsed) return NextResponse.json({ error: 'Foto no válida' }, { status: 400 });
      const isOwner = parsed.userId === String(opened.user._id);
      if (!isOwner && opened.user.rol !== 'Admin') {
        return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
      }
      const assessment = await PhysicalAssessment.findById(parsed.assessmentId);
      if (!assessment || String(assessment.userId) !== parsed.userId) {
        return NextResponse.json({ error: 'Foto no encontrada' }, { status: 404 });
      }
      if (isOwner && String(assessment.productId) !== String(opened.product._id)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
      }
      const results = [...(assessment.results || [])];
      const index = results.findIndex((item: any) => item.testId === parsed.testId);
      if (index < 0 || assessmentPhotoKey(results[index].photoKey) !== key) {
        return NextResponse.json({ error: 'Foto no encontrada' }, { status: 404 });
      }
      await deleteAssessmentPhoto(key);
      results[index] = {
        ...results[index],
        photoKey: '',
        photoMeta: {},
        angles: null,
        landmarks: null,
        angleSource: '',
        modelVersion: '',
      };
      assessment.results = results;
      assessment.markModified('results');
      await assessment.save();
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Acción no reconocida' }, { status: 400 });
  } catch (error) {
    console.error('[evaluacion foto POST]', error);
    return NextResponse.json({ error: 'No se pudo procesar la foto' }, { status: 500 });
  }
}
