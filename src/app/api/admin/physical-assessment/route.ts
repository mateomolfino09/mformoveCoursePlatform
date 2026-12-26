import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../config/connectDB';
import Users from '../../../../models/userModel';
import Product from '../../../../models/productModel';
import PhysicalAssessment from '../../../../models/physicalAssessmentModel';
import PhysicalAssessmentMail from '../../../../models/physicalAssessmentMailModel';
import PhysicalAssessmentNotice from '../../../../models/physicalAssessmentNoticeModel';
import PhysicalAssessmentWindow from '../../../../models/physicalAssessmentWindowModel';
import PhysicalAssessmentMedia from '../../../../models/physicalAssessmentMediaModel';
import { assessmentExampleImageValue, normalizeExampleAngles, normalizeExampleLandmarks, normalizeQuestions, normalizeTests } from '../../../../lib/physicalAssessment/catalog.mjs';
import { EXAMPLE_IMAGE_NONE, assessmentComparisonPhotoKey, assessmentExamplePhotoKey, assessmentMediaKey } from '../../../../lib/physicalAssessment/keys.mjs';
import { momentLabel, listWindows, studentStatus } from '../../../../lib/physicalAssessment/schedule.mjs';
import {
  editorDefinition,
  ensureDefinition,
  hasActiveAccess,
  progressSnapshot,
} from '../../../../lib/physicalAssessment/store.mjs';
import {
  openNextAssessment,
  listAssessmentStudents,
  pendingInitialRecipients,
  runAssessmentMails,
  sendInitialToCurrentStudents,
  shiftAssessmentClock,
} from '../../../../lib/physicalAssessment/notify';
import { escuelaIdForAssessmentProduct } from '../../../../lib/physicalAssessment/escuelaScope.mjs';
import { escuelaAssessmentSchedule } from '../../../../lib/escuelaAccessRules.mjs';
import { measurementFromManual } from '../../../../lib/physicalAssessment/goniometer.mjs';
import { PROTOCOL_V2_ANGLES, DEFAULT_TEST_ANGLES } from '../../../../lib/physicalAssessment/catalog.mjs';
import { reviewStatusOf } from '../../../../lib/physicalAssessment/review.mjs';
import { notifyStudentAssessmentReviewed } from '../../../../lib/physicalAssessment/studentMail';

export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const token = (await cookies()).get('userToken')?.value;
  if (!token) return null;
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as { userId?: string; _id?: string; id?: string };
    const userId = decoded?.userId || decoded?._id || decoded?.id;
    if (!userId) return null;
    await connectDB();
    const user = await Users.findById(userId).select('_id rol').lean();
    if (!user || user.rol !== 'Admin') return null;
    return user;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const url = new URL(req.url);
    const productId = url.searchParams.get('productId') || '';
    const product = productId
      ? await Product.findById(productId).select('nombre cursoConfig tipo').lean()
      : await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': 'cuerpo-autonomo' }).select('nombre cursoConfig tipo').lean();
    if (!product || product.tipo !== 'curso') return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });
    const definitionDoc = await ensureDefinition(product, { create: true });
    const definition = editorDefinition(definitionDoc);
    const escuelaId = await escuelaIdForAssessmentProduct(product);
    const ownerQuery = (escuelaId ? { $or: [{ productId: product._id }, { escuelaId }] } : { productId: product._id }) as Record<string, unknown>;
    const [attempts, mails, notices, manuals, students, pending, media] = await Promise.all([
      PhysicalAssessment.find(ownerQuery).lean() as Promise<any[]>,
      PhysicalAssessmentMail.find({ productId: product._id }).sort({ sentAt: 1 }).lean(),
      PhysicalAssessmentNotice.find(ownerQuery).lean() as Promise<any[]>,
      PhysicalAssessmentWindow.find(ownerQuery).lean() as Promise<any[]>,
      listAssessmentStudents(product),
      pendingInitialRecipients(product),
      PhysicalAssessmentMedia.find().select('key placeholder').lean(),
    ]);
    const rows = students.map((student) => {
      const own = attempts.filter((item) => String(item.userId) === String(student._id));
      const ownNotices = notices.filter((item) => String(item.userId) === String(student._id));
      const windows = listWindows({
        attempts: own,
        week12AfterDays: definition.week12AfterDays,
        followUpAfterDays: definition.followUpAfterDays,
        manuals: manuals.filter((item) => String(item.userId) === String(student._id)),
        hasAccess: hasActiveAccess(student, product._id),
        week0Activated: ownNotices.some((item) => item.moment === 'week_0') || own.some((item) => item.moment === 'week_0'),
        ...escuelaAssessmentSchedule(student),
      });
      const presented = own.map((item) => ({ ...item, id: String(item._id), sequence: Number(item.sequence || 0) }));
      return {
        userId: String(student._id),
        name: student.name || '',
        email: student.email || '',
        status: studentStatus(windows, presented),
        attempts: presented,
        mails: mails.filter((item) => String(item.userId) === String(student._id)).map((item) => ({
          kind: item.kind,
          sequence: item.sequence || 0,
          email: item.email,
          sentAt: item.sentAt,
        })),
        manuals: manuals
          .filter((item) => String(item.userId) === String(student._id))
          .map((item) => ({
            moment: item.moment,
            sequence: Number(item.sequence || 0),
            label: momentLabel(item.moment, item.sequence || 0),
            opensAt: item.opensAt,
            manual: item.manual !== false,
          })),
        windows: windows.map((window) => ({
          moment: window.moment,
          sequence: window.sequence,
          label: momentLabel(window.moment, window.sequence),
          opensAt: window.opensAt,
          open: Boolean(window.open),
          completed: Boolean(window.completed),
          manual: Boolean(window.manual),
        })),
        progress: progressSnapshot(definition, presented, { includeOpen: true }),
      };
    });
    if (url.searchParams.get('format') === 'csv') {
      return csvResponse(definition, rows);
    }
    return NextResponse.json({
      product: {
        id: String(product._id),
        nombre: product.nombre,
        slug: product.cursoConfig?.slug || '',
      },
      definition,
      videoSlots: videoSlots(definition, media),
      pendingInitial: pending.length,
      rows: rows.map((row) => ({
        ...row,
        attempts: row.attempts.map((attempt) => ({
          id: attempt.id,
          moment: attempt.moment,
          sequence: attempt.sequence || 0,
          label: momentLabel(attempt.moment, attempt.sequence || 0),
          status: attempt.status,
          reviewStatus: reviewStatusOf(attempt),
          reviewStartedAt: attempt.reviewStartedAt || null,
          reviewedAt: attempt.reviewedAt || null,
          completedAt: attempt.completedAt,
          context: attempt.context,
          perception: attempt.perception,
          reflection: attempt.reflection,
          answers: attempt.answers,
          results: attempt.results,
        })),
        progress: {
          ...row.progress,
          timeline: row.progress.timeline.map((item) => ({
            ...item,
            completedAt: item.completedAt ? new Date(item.completedAt).toISOString() : null,
          })),
        },
      })),
    });
  } catch (error) {
    console.error('[physical-assessment]', error);
    return NextResponse.json({ error: 'No se pudo abrir la evaluación' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const product = await Product.findById(body?.productId).select('nombre cursoConfig tipo').lean();
    if (!product || product.tipo !== 'curso') return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });
    const definition = await ensureDefinition(product, { create: true });
    const days = Number(body?.week12AfterDays);
    const followDays = Number(body?.followUpAfterDays);
    definition.enabled = body?.enabled !== false;
    definition.week12AfterDays = Number.isFinite(days) ? Math.min(365, Math.max(0, Math.round(days))) : definition.week12AfterDays;
    definition.followUpAfterDays = Number.isFinite(followDays) ? Math.min(365, Math.max(0, Math.round(followDays))) : definition.followUpAfterDays;
    definition.introVideoKey = assessmentMediaKey(body?.introVideoKey);
    definition.tests = normalizeTests(body?.tests).map((test) => ({
      ...test,
      demoVideoKey: assessmentMediaKey(test.demoVideoKey),
      previewVideoKey: assessmentMediaKey(test.previewVideoKey),
      demoVideoKeyAlt: assessmentMediaKey(test.demoVideoKeyAlt),
      previewVideoKeyAlt: assessmentMediaKey(test.previewVideoKeyAlt),
    }));
    definition.questions = normalizeQuestions(body?.questions);
    definition.markModified('tests');
    definition.markModified('questions');
    await definition.save();
    return NextResponse.json({ definition: editorDefinition(definition) });
  } catch (error) {
    console.error('[physical-assessment]', error);
    return NextResponse.json({ error: 'No se pudo guardar la evaluación' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const product = await Product.findById(body?.productId).select('nombre cursoConfig tipo').lean();
    if (!product || product.tipo !== 'curso') return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });
    if (body?.action === 'send-initial') {
      const result = await sendInitialToCurrentStudents(product);
      return NextResponse.json(result);
    }
    if (body?.action === 'save-example-image') {
      const definition = await ensureDefinition(product, { create: true });
      if (!definition) return NextResponse.json({ error: 'No se pudo abrir la evaluación' }, { status: 404 });
      const testId = String(body?.testId || '');
      const side = body?.side === 'after' ? 'after' : 'before';
      const clipAlt = body?.clip === 'alt';
      const tests = normalizeTests(definition.tests);
      const index = tests.findIndex((test) => test.id === testId);
      if (index < 0) return NextResponse.json({ error: 'Prueba no encontrada' }, { status: 404 });
      const incoming = body?.clear === true
        ? EXAMPLE_IMAGE_NONE
        : (assessmentExamplePhotoKey(body?.image) || assessmentExampleImageValue(body?.image));
      if (!incoming) return NextResponse.json({ error: 'Elegí una imagen válida.' }, { status: 400 });
      const imageKey = clipAlt
        ? (side === 'after' ? 'exampleAfterImageAlt' : 'exampleBeforeImageAlt')
        : (side === 'after' ? 'exampleAfterImage' : 'exampleBeforeImage');
      const landmarksKey = clipAlt
        ? (side === 'after' ? 'exampleAfterLandmarksAlt' : 'exampleBeforeLandmarksAlt')
        : (side === 'after' ? 'exampleAfterLandmarks' : 'exampleBeforeLandmarks');
      const anglesKey = clipAlt
        ? (side === 'after' ? 'exampleAfterAnglesAlt' : 'exampleBeforeAnglesAlt')
        : (side === 'after' ? 'exampleAfterAngles' : 'exampleBeforeAngles');
      const previous = tests[index][imageKey] || '';
      tests[index] = {
        ...tests[index],
        [imageKey]: incoming,
        exampleImage: clipAlt
          ? (tests[index].exampleImage || tests[index].exampleBeforeImage || '')
          : (side === 'before' ? (incoming === EXAMPLE_IMAGE_NONE ? EXAMPLE_IMAGE_NONE : incoming) : (tests[index].exampleImage || tests[index].exampleBeforeImage || '')),
        [landmarksKey]: previous === incoming ? tests[index][landmarksKey] : {},
        [anglesKey]: previous === incoming ? tests[index][anglesKey] : {},
      };
      definition.tests = tests;
      definition.markModified('tests');
      await definition.save();
      return NextResponse.json({ ok: true, definition: editorDefinition(definition) });
    }
    if (body?.action === 'save-example-measure') {
      const definition = await ensureDefinition(product, { create: true });
      if (!definition) return NextResponse.json({ error: 'No se pudo abrir la evaluación' }, { status: 404 });
      const testId = String(body?.testId || '');
      const side = body?.side === 'after' ? 'after' : 'before';
      const clipAlt = body?.clip === 'alt';
      const tests = normalizeTests(definition.tests);
      const index = tests.findIndex((test) => test.id === testId);
      if (index < 0) return NextResponse.json({ error: 'Prueba no encontrada' }, { status: 404 });
      const test = tests[index];
      const angleDefs = (test.angles || PROTOCOL_V2_ANGLES[testId] || DEFAULT_TEST_ANGLES[testId] || [])
        .filter((angle: { unit?: string; points?: string[] }) => angle.unit === 'degrees' && (angle.points || []).length === 3);
      const angleDef = angleDefs.find((angle: { id: string }) => angle.id === body?.angleId) || angleDefs[0];
      if (!angleDef) {
        return NextResponse.json({ error: 'Esta prueba todavía no tiene una medición de tres puntos.' }, { status: 400 });
      }
      const width = Number(body?.imageWidth);
      const height = Number(body?.imageHeight);
      const measured = measurementFromManual(body, width, height, angleDef.id, angleDef.points);
      if (!measured) {
        return NextResponse.json({ error: 'Marcá los tres puntos sobre la foto original.' }, { status: 400 });
      }
      const beforeKey = clipAlt
        ? (side === 'after' ? 'exampleAfterImageAlt' : 'exampleBeforeImageAlt')
        : (side === 'after' ? 'exampleAfterImage' : 'exampleBeforeImage');
      const landmarksKey = clipAlt
        ? (side === 'after' ? 'exampleAfterLandmarksAlt' : 'exampleBeforeLandmarksAlt')
        : (side === 'after' ? 'exampleAfterLandmarks' : 'exampleBeforeLandmarks');
      const anglesKey = clipAlt
        ? (side === 'after' ? 'exampleAfterAnglesAlt' : 'exampleBeforeAnglesAlt')
        : (side === 'after' ? 'exampleAfterAngles' : 'exampleBeforeAngles');
      const incomingImage = assessmentExamplePhotoKey(body?.image) || assessmentExampleImageValue(body?.image) || String(body?.image || '').trim().slice(0, 240);
      tests[index] = {
        ...test,
        [beforeKey]: incomingImage || test[beforeKey] || '',
        exampleImage: clipAlt
          ? (test.exampleImage || test.exampleBeforeImage || '')
          : (side === 'before' ? (incomingImage || test.exampleBeforeImage || test.exampleImage || '') : (test.exampleImage || test.exampleBeforeImage || '')),
        [landmarksKey]: {
          ...normalizeExampleLandmarks(test[landmarksKey]),
          ...normalizeExampleLandmarks(measured.landmarks),
        },
        [anglesKey]: {
          ...normalizeExampleAngles(test[anglesKey]),
          ...normalizeExampleAngles(measured.angles),
        },
      };
      definition.tests = tests;
      definition.markModified('tests');
      await definition.save();
      return NextResponse.json({ ok: true, definition: editorDefinition(definition) });
    }
    if (body?.action === 'save-comparison-image' || body?.action === 'save-comparison-measure') {
      const testId = String(body?.testId || '');
      const side = body?.side === 'after' ? 'after' : 'before';
      const assessment = await PhysicalAssessment.findById(body?.assessmentId);
      if (!assessment) return NextResponse.json({ error: 'Evaluación no encontrada' }, { status: 404 });
      if (String(assessment.productId) !== String(product._id)) {
        const escuelaId = await escuelaIdForAssessmentProduct(product);
        if (!escuelaId || String(assessment.escuelaId || '') !== String(escuelaId)) {
          return NextResponse.json({ error: 'Evaluación no encontrada' }, { status: 404 });
        }
      }
      const results = [...(assessment.results || [])];
      let index = results.findIndex((item: { testId?: string }) => item.testId === testId);
      if (index < 0) {
        results.push({ testId });
        index = results.length - 1;
      }
      const current = typeof results[index]?.toObject === 'function' ? results[index].toObject() : results[index];
      const keyField = side === 'after' ? 'comparisonAfterKey' : 'comparisonBeforeKey';
      const sourceField = side === 'after' ? 'comparisonAfterSource' : 'comparisonBeforeSource';
      const landmarksField = side === 'after' ? 'comparisonAfterLandmarks' : 'comparisonBeforeLandmarks';
      const anglesField = side === 'after' ? 'comparisonAfterAngles' : 'comparisonBeforeAngles';
      const metaField = side === 'after' ? 'comparisonAfterMeta' : 'comparisonBeforeMeta';
      if (body.action === 'save-comparison-image') {
        const clear = body?.clear === true;
        const key = clear ? '' : assessmentComparisonPhotoKey(body?.key);
        if (!clear) {
          const parsed = key.split('/');
          if (!key || parsed[2] !== String(assessment.userId) || parsed[3] !== String(assessment._id) || parsed[4] !== testId || parsed[5] !== side) {
            return NextResponse.json({ error: 'La clave de la comparación no es válida.' }, { status: 400 });
          }
        }
        const source = body?.source === 'frame' ? 'frame' : body?.source === 'upload' ? 'upload' : '';
        const width = Number(body?.width);
        const height = Number(body?.height);
        results[index] = {
          ...current,
          testId,
          [keyField]: key,
          [sourceField]: clear ? '' : source,
          [landmarksField]: current?.[keyField] === key ? (current?.[landmarksField] || {}) : {},
          [anglesField]: current?.[keyField] === key ? (current?.[anglesField] || {}) : {},
          [metaField]: clear ? {} : {
            orientation: '',
            width: Number.isFinite(width) && width > 0 ? Math.round(width) : null,
            height: Number.isFinite(height) && height > 0 ? Math.round(height) : null,
            capturedAt: new Date(),
            bodySide: '',
            researchAllowed: false,
            contentType: 'image/jpeg',
            size: Number(body?.size) > 0 ? Math.round(Number(body.size)) : null,
          },
        };
      } else {
        if (!assessmentComparisonPhotoKey(current?.[keyField])) {
          return NextResponse.json({ error: 'Primero elegí la imagen de comparación.' }, { status: 400 });
        }
        const angleDefs = (PROTOCOL_V2_ANGLES[testId] || DEFAULT_TEST_ANGLES[testId] || [])
          .filter((angle: { unit?: string; points?: string[] }) => angle.unit === 'degrees' && (angle.points || []).length === 3);
        const angleDef = angleDefs.find((angle: { id: string }) => angle.id === body?.angleId) || angleDefs[0];
        if (!angleDef) {
          return NextResponse.json({ error: 'Esta prueba todavía no tiene una medición de tres puntos.' }, { status: 400 });
        }
        const width = Number(current?.[metaField]?.width) || Number(body?.imageWidth);
        const height = Number(current?.[metaField]?.height) || Number(body?.imageHeight);
        const measured = measurementFromManual(body, width, height, angleDef.id, angleDef.points);
        if (!measured) {
          return NextResponse.json({ error: 'Marcá los tres puntos sobre la foto original.' }, { status: 400 });
        }
        results[index] = {
          ...current,
          testId,
          [landmarksField]: {
            ...normalizeExampleLandmarks(current?.[landmarksField]),
            ...normalizeExampleLandmarks(measured.landmarks),
          },
          [anglesField]: {
            ...normalizeExampleAngles(current?.[anglesField]),
            ...normalizeExampleAngles(measured.angles),
          },
        };
      }
      assessment.results = results;
      assessment.markModified('results');
      if (assessment.status === 'completed' && assessment.reviewStatus !== 'reviewed') {
        assessment.reviewStatus = 'in_review';
        assessment.reviewStartedAt = assessment.reviewStartedAt || new Date();
      }
      await assessment.save();
      return NextResponse.json({ ok: true, result: results[index], reviewStatus: assessment.reviewStatus });
    }
    if (body?.action === 'save-angles') {
      const testId = String(body?.testId || '');
      const angleDefs = (PROTOCOL_V2_ANGLES[testId] || DEFAULT_TEST_ANGLES[testId] || [])
        .filter((angle: { unit?: string; points?: string[] }) => angle.unit === 'degrees' && (angle.points || []).length === 3);
      const angleDef = angleDefs.find((angle: { id: string }) => angle.id === body?.angleId) || angleDefs[0];
      if (!angleDef) {
        return NextResponse.json({ error: 'Esta prueba todavía no tiene una medición de tres puntos.' }, { status: 400 });
      }
      const assessment = await PhysicalAssessment.findById(body?.assessmentId);
      if (!assessment) return NextResponse.json({ error: 'Evaluación no encontrada' }, { status: 404 });
      if (String(assessment.productId) !== String(product._id)) {
        const escuelaId = await escuelaIdForAssessmentProduct(product);
        if (!escuelaId || String(assessment.escuelaId || '') !== String(escuelaId)) {
          return NextResponse.json({ error: 'Evaluación no encontrada' }, { status: 404 });
        }
      }
      const results = [...(assessment.results || [])];
      const index = results.findIndex((item: { testId?: string }) => item.testId === testId);
      if (index < 0) return NextResponse.json({ error: 'Esa prueba no tiene resultado.' }, { status: 404 });
      const current = typeof results[index]?.toObject === 'function' ? results[index].toObject() : results[index];
      const width = Number(current?.photoMeta?.width) || Number(body?.imageWidth);
      const height = Number(current?.photoMeta?.height) || Number(body?.imageHeight);
      const measured = measurementFromManual(body, width, height, angleDef.id, angleDef.points);
      if (!measured) {
        return NextResponse.json({ error: 'Marcá los tres puntos sobre la foto original.' }, { status: 400 });
      }
      results[index] = {
        ...current,
        angles: { ...(current?.angles || {}), ...measured.angles },
        landmarks: { ...(current?.landmarks || {}), ...measured.landmarks },
        angleSource: 'manual',
        modelVersion: measured.modelVersion,
      };
      assessment.results = results;
      assessment.markModified('results');
      if (assessment.status === 'completed' && assessment.reviewStatus !== 'reviewed') {
        assessment.reviewStatus = 'in_review';
        assessment.reviewStartedAt = assessment.reviewStartedAt || new Date();
      }
      await assessment.save();
      return NextResponse.json({ ok: true, result: results[index], reviewStatus: assessment.reviewStatus });
    }
    if (body?.action === 'start-review' || body?.action === 'mark-reviewed') {
      const assessment = await PhysicalAssessment.findById(body?.assessmentId);
      if (!assessment || assessment.status !== 'completed') {
        return NextResponse.json({ error: 'Evaluación no encontrada' }, { status: 404 });
      }
      if (String(assessment.productId) !== String(product._id)) {
        const escuelaId = await escuelaIdForAssessmentProduct(product);
        if (!escuelaId || String(assessment.escuelaId || '') !== String(escuelaId)) {
          return NextResponse.json({ error: 'Evaluación no encontrada' }, { status: 404 });
        }
      }
      if (body.action === 'start-review' && assessment.reviewStatus !== 'reviewed') {
        assessment.reviewStatus = 'in_review';
        assessment.reviewStartedAt = assessment.reviewStartedAt || new Date();
      }
      if (body.action === 'mark-reviewed') {
        assessment.reviewStatus = 'reviewed';
        assessment.reviewedAt = new Date();
        assessment.reviewStartedAt = assessment.reviewStartedAt || new Date();
      }
      await assessment.save();
      if (body.action === 'mark-reviewed') {
        try {
          await notifyStudentAssessmentReviewed(assessment._id);
        } catch (mailErr) {
          console.error('[evaluacion alumno reviewed mail]', mailErr);
        }
      }
      return NextResponse.json({ ok: true, reviewStatus: assessment.reviewStatus });
    }
    const user = body?.userId ? await Users.findById(body.userId).select('name email rol cursosAdquiridos escuelasAdquiridas') : null;
    if (!user) return NextResponse.json({ error: 'Elegí un alumno.' }, { status: 400 });
    if (body?.action === 'open-next') {
      const result = await openNextAssessment(user, product);
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }
    if (body?.action === 'shift-clock') {
      const result = await shiftAssessmentClock({ userId: user._id, productId: product._id, days: body?.days });
      return NextResponse.json(result);
    }
    if (body?.action === 'run-mail') {
      const result = await runAssessmentMails({ productId: String(product._id), userId: String(user._id) });
      return NextResponse.json(result);
    }
    return NextResponse.json({ error: 'Acción desconocida.' }, { status: 400 });
  } catch (error) {
    console.error('[physical-assessment]', error);
    return NextResponse.json({ error: 'No se pudo completar la acción' }, { status: 500 });
  }
}

function videoSlots(
  definition: { introVideoKey?: string; tests?: { name?: string; demoVideoKey?: string; previewVideoKey?: string; demoVideoKeyAlt?: string; previewVideoKeyAlt?: string }[] },
  media: { key?: string; placeholder?: boolean }[]
) {
  const placeholders = new Set(media.filter((item) => item.placeholder && item.key).map((item) => item.key));
  const rows = [
    { lugar: 'Introducción', key: definition.introVideoKey || '' },
    ...(definition.tests || []).flatMap((test) => [
      { lugar: `${test.name} · demo`, key: test.demoVideoKey || '' },
      { lugar: `${test.name} · preview`, key: test.previewVideoKey || '' },
      { lugar: `${test.name} · demo 2`, key: test.demoVideoKeyAlt || '' },
      { lugar: `${test.name} · preview 2`, key: test.previewVideoKeyAlt || '' },
    ]),
  ];
  return rows.map((row) => ({
    lugar: row.lugar,
    key: row.key,
    estado: row.key ? (placeholders.has(row.key) ? 'prueba' : 'real') : 'vacío',
  }));
}

function csvResponse(definition: { tests?: { id: string; name: string; resultType?: string; options?: { value: string; label: string }[] }[]; questions?: { id: string; prompt: string }[] }, rows: { name: string; email: string; attempts: Record<string, unknown>[] }[]) {
  const tests = definition.tests || [];
  const headers = [
    'alumno', 'email', 'momento', 'estado', 'completada',
    'entrena', 'objetivo', 'molestia', 'reflexion',
    'percepcion_cuerpo', 'percepcion_movilidad', 'percepcion_fuerza', 'percepcion_autonomia',
    ...tests.flatMap((test) => [test.name, `${test.name} nota`]),
  ];
  const lines = [headers.map(csv).join(',')];
  for (const row of rows) {
    const attempts = row.attempts.length ? row.attempts : [null];
    for (const attempt of attempts) {
      const perception = (attempt?.perception || {}) as Record<string, number | null>;
      const context = (attempt?.context || {}) as Record<string, string>;
      const results = (attempt?.results || []) as { testId?: string; note?: string }[];
      lines.push([
        row.name,
        row.email,
        attempt ? momentLabel(String(attempt.moment || ''), Number(attempt.sequence || 0)) : '',
        attempt ? String(attempt.status || '') : 'pendiente',
        attempt?.completedAt ? new Date(String(attempt.completedAt)).toISOString() : '',
        context.trainsNow || '',
        context.goal || '',
        context.discomfort || '',
        attempt?.reflection || '',
        perception.awareness ?? '',
        perception.mobility ?? '',
        perception.strength ?? '',
        perception.autonomy ?? '',
        ...tests.flatMap((test) => {
          const result = results.find((item) => item.testId === test.id);
          return [resultText(test, result), result?.note || ''];
        }),
      ].map(csv).join(','));
    }
  }
  return new NextResponse(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="evaluacion-fisica.csv"',
    },
  });
}

function resultText(test: { resultType?: string; options?: { value: string; label: string }[] }, result?: { couldNotDo?: boolean; level?: string; variant?: string; reps?: number | null; secondsRight?: number | null; secondsLeft?: number | null; note?: string; optionsSnapshot?: { value: string; label: string }[] }) {
  if (!result) return '';
  if (result.couldNotDo) return 'No la pude hacer';
  const options = result.optionsSnapshot?.length ? result.optionsSnapshot : test?.options || [];
  const label = (value?: string) => options.find((option) => option.value === value)?.label || '';
  if (test?.resultType === 'level') return label(result.level);
  if (test?.resultType === 'reps') return result.reps == null ? '' : String(result.reps);
  if (test?.resultType === 'variant_reps') return [label(result.variant), result.reps == null ? '' : String(result.reps)].filter(Boolean).join(' · ');
  return [result.secondsRight == null ? '' : `${result.secondsRight} s derecha`, result.secondsLeft == null ? '' : `${result.secondsLeft} s izquierda`].filter(Boolean).join(' · ');
}

function csv(value: unknown) {
  const text = String(value ?? '').replace(/"/g, '""');
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe}"`;
}
