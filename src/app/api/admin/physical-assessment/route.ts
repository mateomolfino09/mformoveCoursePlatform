import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../config/connectDB';
import Users from '../../../../models/userModel';
import Product from '../../../../models/productModel';
import PhysicalAssessment from '../../../../models/physicalAssessmentModel';
import { freshTests, normalizeTests } from '../../../../lib/physicalAssessment/catalog.mjs';
import { assessmentMediaKey } from '../../../../lib/physicalAssessment/keys.mjs';
import {
  buildComparison,
  ensureDefinition,
  perceptionComparison,
} from '../../../../lib/physicalAssessment/store.mjs';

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

function statusLabel(week0: { status?: string } | undefined, week12: { status?: string } | undefined) {
  if (week12?.status === 'completed') return 'semana 12 hecha';
  if (week0?.status === 'completed') return 'semana 0 hecha';
  if (week0) return 'semana 0 en curso';
  return 'pendiente';
}

export async function GET(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const url = new URL(req.url);
    const productId = url.searchParams.get('productId') || '';
    const product = await Product.findById(productId).select('nombre cursoConfig tipo').lean();
    if (!product || product.tipo !== 'curso') return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });
    const definition = editorDefinition(await ensureDefinition(product, { create: true }));
    const attempts = await PhysicalAssessment.find({ productId: product._id }).lean();
    const students = await Users.find({ 'cursosAdquiridos.productoId': product._id })
      .select('name email')
      .lean();
    const rows = students.map((student) => {
      const own = attempts.filter((item) => String(item.userId) === String(student._id));
      const week0 = own.find((item) => item.moment === 'week_0');
      const week12 = own.find((item) => item.moment === 'week_12');
      return {
        userId: String(student._id),
        name: student.name || '',
        email: student.email || '',
        status: statusLabel(week0, week12),
        week0,
        week12,
        comparison: week0?.status === 'completed' && week12?.status === 'completed'
          ? buildComparison(definition.tests.filter((test) => test.active !== false), week0, week12)
          : [],
        perceptionComparison: week0?.status === 'completed' && week12?.status === 'completed'
          ? perceptionComparison(week0, week12)
          : [],
      };
    });
    if (url.searchParams.get('format') === 'csv') {
      const tests = definition.tests;
      const headers = [
        'alumno', 'email', 'momento', 'estado', 'completada',
        'entrena', 'objetivo', 'molestia',
        'percepcion_cuerpo', 'percepcion_movilidad', 'percepcion_fuerza', 'percepcion_autonomia',
        ...tests.flatMap((test) => [test.name, `${test.name} nota`]),
      ];
      const lines = [headers.map(csv).join(',')];
      for (const row of rows) {
        const moments = (['week_0', 'week_12'] as const).filter((moment) => (moment === 'week_0' ? row.week0 : row.week12));
        const exported = moments.length ? moments : [null];
        for (const moment of exported) {
          const attempt = moment === 'week_0' ? row.week0 : moment === 'week_12' ? row.week12 : null;
          const perception = attempt?.perception || {};
          const context = attempt?.context || {};
          lines.push([
            row.name,
            row.email,
            moment || '',
            attempt?.status || 'pendiente',
            attempt?.completedAt ? new Date(attempt.completedAt).toISOString() : '',
            context.trainsNow || '',
            context.goal || '',
            context.discomfort || '',
            perception.awareness ?? '',
            perception.mobility ?? '',
            perception.strength ?? '',
            perception.autonomy ?? '',
            ...tests.flatMap((test) => {
              const result = attempt?.results?.find((item: { testId?: string }) => item.testId === test.id);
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
    return NextResponse.json({
      product: { id: String(product._id), nombre: product.nombre },
      definition,
      rows: rows.map(({ week0, week12, ...row }) => ({
        ...row,
        week0: week0 ? { status: week0.status, context: week0.context, perception: week0.perception, results: week0.results, completedAt: week0.completedAt } : null,
        week12: week12 ? { status: week12.status, perception: week12.perception, results: week12.results, completedAt: week12.completedAt } : null,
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
    definition.enabled = body?.enabled !== false;
    definition.week12AfterDays = Number.isFinite(days) ? Math.min(365, Math.max(0, Math.round(days))) : definition.week12AfterDays;
    definition.introVideoKey = assessmentMediaKey(body?.introVideoKey);
    definition.tests = normalizeTests(body?.tests).map((test) => ({
      ...test,
      demoVideoKey: assessmentMediaKey(test.demoVideoKey),
      previewVideoKey: assessmentMediaKey(test.previewVideoKey),
    }));
    definition.markModified('tests');
    await definition.save();
    return NextResponse.json({ definition: editorDefinition(definition) });
  } catch (error) {
    console.error('[physical-assessment]', error);
    return NextResponse.json({ error: 'No se pudo guardar la evaluación' }, { status: 500 });
  }
}

function editorDefinition(definition: { enabled?: boolean; week12AfterDays?: number; introVideoKey?: string; tests?: unknown[] }) {
  return {
    enabled: definition?.enabled !== false,
    week12AfterDays: Number(definition?.week12AfterDays) || 84,
    introVideoKey: assessmentMediaKey(definition?.introVideoKey),
    tests: normalizeTests(definition?.tests?.length ? definition.tests : freshTests()).map((test) => ({
      ...test,
      demoVideoKey: assessmentMediaKey(test.demoVideoKey),
      previewVideoKey: assessmentMediaKey(test.previewVideoKey),
    })),
  };
}

function resultText(test: { resultType?: string; options?: { value: string; label: string }[] }, result?: { couldNotDo?: boolean; level?: string; variant?: string; reps?: number | null; secondsRight?: number | null; secondsLeft?: number | null; optionsSnapshot?: { value: string; label: string }[] }) {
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
