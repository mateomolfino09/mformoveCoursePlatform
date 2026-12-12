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
import { normalizeQuestions, normalizeTests } from '../../../../lib/physicalAssessment/catalog.mjs';
import { assessmentMediaKey } from '../../../../lib/physicalAssessment/keys.mjs';
import { momentLabel, listWindows, studentStatus } from '../../../../lib/physicalAssessment/schedule.mjs';
import {
  editorDefinition,
  ensureDefinition,
  hasActiveAccess,
  progressSnapshot,
} from '../../../../lib/physicalAssessment/store.mjs';
import {
  openNextAssessment,
  pendingInitialRecipients,
  runAssessmentMails,
  sendInitialToCurrentStudents,
  shiftAssessmentClock,
} from '../../../../lib/physicalAssessment/notify';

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
    const product = await Product.findById(productId).select('nombre cursoConfig tipo').lean();
    if (!product || product.tipo !== 'curso') return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });
    const definitionDoc = await ensureDefinition(product, { create: true });
    const definition = editorDefinition(definitionDoc);
    const [attempts, mails, notices, manuals, students, pending, media] = await Promise.all([
      PhysicalAssessment.find({ productId: product._id }).lean(),
      PhysicalAssessmentMail.find({ productId: product._id }).sort({ sentAt: 1 }).lean(),
      PhysicalAssessmentNotice.find({ productId: product._id }).lean(),
      PhysicalAssessmentWindow.find({ productId: product._id }).lean(),
      Users.find({ 'cursosAdquiridos.productoId': product._id }).select('name email rol cursosAdquiridos').lean(),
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
        progress: progressSnapshot(definition, presented),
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
    const user = body?.userId ? await Users.findById(body.userId).select('name email rol cursosAdquiridos') : null;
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
  definition: { introVideoKey?: string; tests?: { name?: string; demoVideoKey?: string; previewVideoKey?: string }[] },
  media: { key?: string; placeholder?: boolean }[]
) {
  const placeholders = new Set(media.filter((item) => item.placeholder && item.key).map((item) => item.key));
  const rows = [
    { lugar: 'Introducción', key: definition.introVideoKey || '' },
    ...(definition.tests || []).flatMap((test) => [
      { lugar: `${test.name} · demo`, key: test.demoVideoKey || '' },
      { lugar: `${test.name} · preview`, key: test.previewVideoKey || '' },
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
