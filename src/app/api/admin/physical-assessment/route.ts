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
      const headers = ['alumno', 'email', 'momento', 'estado', 'prueba', 'resultado', 'nota'];
      const lines = [headers.join(',')];
      for (const row of rows) {
        for (const moment of ['week_0', 'week_12'] as const) {
          const attempt = moment === 'week_0' ? row.week0 : row.week12;
          if (!attempt) continue;
          const results = attempt.results?.length ? attempt.results : [{ testId: '', note: '', couldNotDo: false }];
          for (const result of results) {
            const test = definition.tests.find((item) => item.id === result.testId);
            const value = result.couldNotDo
              ? 'No la pude hacer'
              : [result.level, result.variant, result.reps, result.secondsRight, result.secondsLeft].filter((item) => item != null && item !== '').join(' ');
            lines.push([row.name, row.email, moment, attempt.status, test?.name || result.testId, value, result.note || ''].map(csv).join(','));
          }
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

function csv(value: unknown) {
  const text = String(value ?? '').replace(/"/g, '""');
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe}"`;
}
