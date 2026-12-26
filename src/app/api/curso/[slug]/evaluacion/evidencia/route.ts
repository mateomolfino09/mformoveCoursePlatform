import { NextResponse } from 'next/server';
import connectDB from '../../../../../../config/connectDB';
import Product from '../../../../../../models/productModel';
import Users from '../../../../../../models/userModel';
import PhysicalAssessment from '../../../../../../models/physicalAssessmentModel';
import {
  canUserAccessCursoContenido,
  cursoContenidoBlockedMessage,
} from '../../../../../../lib/courseAccess';
import { parseCursoPublicationDate } from '../../../../../../lib/cursoLandingPublication';
import { normalizeCursoLandingConfig } from '../../../../../../types/cursoLanding';
import { loadStudentState } from '../../../../../../lib/physicalAssessment/store.mjs';
import { escuelaIdForAssessmentProduct } from '../../../../../../lib/physicalAssessment/escuelaScope.mjs';
import {
  assessmentEvidenceVideoKey,
  parseAssessmentEvidenceVideoKey,
  validateAssessmentEvidenceVideoUpload,
} from '../../../../../../lib/physicalAssessment/keys.mjs';
import {
  headAssessmentObject,
  putAssessmentEvidenceVideo,
  signAssessmentEvidenceRead,
  signAssessmentEvidenceUpload,
} from '../../../../../../lib/physicalAssessment/r2.mjs';
import { requireUser } from '../../../../../../lib/physicalAssessment/requireUser';
import { escuelaAccessOptions } from '../../../../../../lib/escuelaAccess';

export const dynamic = 'force-dynamic';

async function openCourse(userId: string, slug: string) {
  await connectDB();
  const user = await Users.findById(userId)
    .select('_id name email rol cursosAdquiridos escuelasAdquiridas')
    .lean();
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
    return {
      error: cursoContenidoBlockedMessage(access.reason, launchDate),
      status: access.reason === 'no_auth' ? 401 : 403,
    };
  }
  return { user, product: { ...product, cursoConfig } };
}

async function ensureAttempt(user: any, product: any, moment: string, sequence: number) {
  const existing = await PhysicalAssessment.findOne({
    userId: user._id,
    productId: product._id,
    moment,
    sequence,
  });
  if (existing) return existing;
  const escuelaId = await escuelaIdForAssessmentProduct(product);
  return PhysicalAssessment.create({
    userId: user._id,
    productId: product._id,
    escuelaId,
    moment,
    sequence,
    status: 'in_progress',
    step: 'test',
    protocolVersion: 2,
    startedAt: new Date(),
    results: [],
  });
}

export async function GET(req: Request, { params }: { params: { slug: string } }) {
  const auth = requireUser(req);
  if (!auth.ok) return auth.response;
  try {
    const opened = await openCourse(auth.userId, params.slug?.trim().toLowerCase());
    if ('error' in opened) return NextResponse.json({ error: opened.error }, { status: opened.status });
    const key = assessmentEvidenceVideoKey(new URL(req.url).searchParams.get('key'));
    const parsed = parseAssessmentEvidenceVideoKey(key);
    if (!parsed) return NextResponse.json({ error: 'Video no disponible' }, { status: 400 });
    const isOwner = parsed.userId === String(opened.user._id);
    const isAdmin = opened.user.rol === 'Admin';
    if (!isOwner && !isAdmin) return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    const assessment = await PhysicalAssessment.findById(parsed.assessmentId).select('userId productId results').lean();
    if (!assessment || String(assessment.userId) !== parsed.userId) {
      return NextResponse.json({ error: 'Video no encontrado' }, { status: 404 });
    }
    const result = (assessment.results || []).find(
      (item: any) => item.testId === parsed.testId && assessmentEvidenceVideoKey(item.videoKey) === key
    );
    if (!result) return NextResponse.json({ error: 'Video no encontrado' }, { status: 404 });
    const signed = await signAssessmentEvidenceRead(key);
    if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
    return NextResponse.json({ url: signed.url }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[evaluacion evidencia GET]', error);
    return NextResponse.json({ error: 'No se pudo abrir el video' }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: { slug: string } }) {
  const auth = requireUser(req);
  if (!auth.ok) return auth.response;
  try {
    const opened = await openCourse(auth.userId, params.slug?.trim().toLowerCase());
    if ('error' in opened) return NextResponse.json({ error: opened.error }, { status: opened.status });
    const state = await loadStudentState(opened.user, opened.product);
    if (!state?.definition.enabled) return NextResponse.json({ error: 'Evaluación no disponible' }, { status: 404 });
    const current = state.current;
    if (!current) return NextResponse.json({ error: 'No hay una evaluación abierta.' }, { status: 403 });
    const key = assessmentEvidenceVideoKey(new URL(req.url).searchParams.get('key'));
    const parsed = parseAssessmentEvidenceVideoKey(key);
    if (!parsed || parsed.userId !== String(opened.user._id)) {
      return NextResponse.json({ error: 'La clave del video no es válida.' }, { status: 400 });
    }
    const test = state.definition.tests.find((item: any) => item.id === parsed.testId && item.videoEnabled);
    if (!test) return NextResponse.json({ error: 'Esa prueba no admite video.' }, { status: 400 });
    const attempt = await PhysicalAssessment.findById(parsed.assessmentId).select('userId productId status moment sequence');
    if (!attempt || String(attempt.userId) !== String(opened.user._id) || String(attempt.productId) !== String(opened.product._id)) {
      return NextResponse.json({ error: 'Video no encontrado' }, { status: 404 });
    }
    if (attempt.status === 'completed') {
      return NextResponse.json({ error: 'Esa evaluación ya quedó confirmada.' }, { status: 409 });
    }
    if (attempt.moment !== current.moment || Number(attempt.sequence || 0) !== Number(current.sequence || 0)) {
      return NextResponse.json({ error: 'Esa evaluación no está habilitada.' }, { status: 403 });
    }
    const bytes = Buffer.from(await req.arrayBuffer());
    const stored = await putAssessmentEvidenceVideo(key, bytes, req.headers.get('content-type') || 'video/mp4');
    if (!stored.ok) return NextResponse.json({ error: stored.error }, { status: 400 });
    return NextResponse.json({ ok: true, key: stored.key, size: stored.size });
  } catch (error) {
    console.error('[evaluacion evidencia PUT]', error);
    return NextResponse.json({ error: 'No se pudo subir el video' }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: { slug: string } }) {
  const auth = requireUser(req);
  if (!auth.ok) return auth.response;
  try {
    const opened = await openCourse(auth.userId, params.slug?.trim().toLowerCase());
    if ('error' in opened) return NextResponse.json({ error: opened.error }, { status: opened.status });
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '');
    const state = await loadStudentState(opened.user, opened.product);
    if (!state?.definition.enabled) return NextResponse.json({ error: 'Evaluación no disponible' }, { status: 404 });
    const current = state.current;
    if (!current) return NextResponse.json({ error: 'No hay una evaluación abierta.' }, { status: 403 });
    const moment = String(body?.moment || current.moment);
    const sequence = Number(body?.sequence ?? current.sequence ?? 0);
    if (moment !== current.moment || sequence !== Number(current.sequence || 0)) {
      return NextResponse.json({ error: 'Esa evaluación no está habilitada.' }, { status: 403 });
    }
    const testId = String(body?.testId || '').trim();
    const test = state.definition.tests.find((item: any) => item.id === testId && item.videoEnabled);
    if (!test) return NextResponse.json({ error: 'Esa prueba no admite video.' }, { status: 400 });
    const attempt = await ensureAttempt(opened.user, opened.product, moment, sequence);
    if (attempt.status === 'completed') {
      return NextResponse.json({ error: 'Esa evaluación ya quedó confirmada.' }, { status: 409 });
    }

    if (action === 'sign') {
      const check = validateAssessmentEvidenceVideoUpload({
        size: body?.size,
        contentType: body?.contentType,
        fileName: body?.fileName,
      });
      if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
      const signed = await signAssessmentEvidenceUpload({
        userId: opened.user._id,
        assessmentId: attempt._id,
        testId,
        size: check.size,
        contentType: check.contentType,
        fileName: body?.fileName,
      });
      if (!signed.ok || !('key' in signed)) {
        return NextResponse.json({ error: 'error' in signed ? signed.error : 'No se pudo firmar el video' }, { status: 400 });
      }
      return NextResponse.json({
        key: signed.key,
        uploadUrl: `/api/curso/${encodeURIComponent(params.slug?.trim().toLowerCase() || '')}/evaluacion/evidencia?key=${encodeURIComponent(signed.key)}`,
        contentType: signed.contentType,
        assessmentId: String(attempt._id),
      });
    }

    if (action === 'confirm') {
      const key = assessmentEvidenceVideoKey(body?.key);
      const parsed = parseAssessmentEvidenceVideoKey(key);
      if (!parsed || parsed.userId !== String(opened.user._id) || parsed.assessmentId !== String(attempt._id) || parsed.testId !== testId) {
        return NextResponse.json({ error: 'La clave del video no es válida.' }, { status: 400 });
      }
      const stored = await headAssessmentObject(key);
      if (!stored || stored.size <= 0) {
        return NextResponse.json({ error: 'El video no llegó al almacenamiento.' }, { status: 400 });
      }
      const results = [...(attempt.results || [])];
      const index = results.findIndex((item: any) => item.testId === testId);
      const previous = index >= 0 ? results[index] : { testId };
      const nextResult = { ...previous, testId, videoKey: key };
      if (index >= 0) results[index] = nextResult;
      else results.push(nextResult);
      attempt.results = results;
      attempt.markModified('results');
      await attempt.save();
      return NextResponse.json({ videoKey: key, assessmentId: String(attempt._id) });
    }

    return NextResponse.json({ error: 'Acción no reconocida' }, { status: 400 });
  } catch (error) {
    console.error('[evaluacion evidencia POST]', error);
    return NextResponse.json({ error: 'No se pudo procesar el video' }, { status: 500 });
  }
}
