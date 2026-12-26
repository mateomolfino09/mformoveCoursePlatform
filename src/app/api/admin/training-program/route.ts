import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import mongoose from 'mongoose';
import connectDB from '../../../../config/connectDB';
import Product from '../../../../models/productModel';
import TrainingProgram from '../../../../models/trainingProgramModel';
import Users from '../../../../models/userModel';
import { adminGate } from '../../../../lib/training/trainingAccess.mjs';
import { normalizeDraft } from '../../../../lib/training/trainingDraft.mjs';
import { publishProgram, unpublishProgram } from '../../../../lib/training/trainingAdvance.mjs';
import { listPublishIssues } from '../../../../lib/training/trainingOnboarding.mjs';
import { ensureTrainingProgram } from '../../../../lib/training/trainingStore';

export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const token = (await cookies()).get('userToken')?.value;
  if (!token) return adminGate(null);
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as {
      userId?: string;
      _id?: string;
      id?: string;
    };
    const userId = decoded?.userId || decoded?._id || decoded?.id;
    if (!userId) return adminGate(null);
    await connectDB();
    const user = await Users.findById(userId).select('rol').lean();
    return adminGate(user);
  } catch {
    return adminGate(null);
  }
}

async function loadCurso(productId: string, options?: { requireEnabled?: boolean }) {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    return { error: 'Curso inválido', status: 400 as const };
  }
  const product = await Product.findById(productId)
    .select('nombre tipo entrenamientoHabilitado cursoConfig.slug')
    .lean();
  if (!product) return { error: 'Curso no encontrado', status: 404 as const };
  if (product.tipo !== 'curso') {
    return { error: 'El entrenamiento solo aplica a productos tipo curso', status: 409 as const };
  }
  if (options?.requireEnabled !== false && !product.entrenamientoHabilitado) {
    return {
      error: 'Activá el entrenamiento del curso antes de publicar el programa.',
      status: 409 as const,
    };
  }
  return { product };
}

function serializeProgram(program: {
  status?: string;
  revision?: number;
  draft?: unknown;
  publishedSnapshot?: unknown;
  revisionLog?: unknown;
  updatedAt?: Date;
}) {
  return {
    status: program.status || 'draft',
    revision: program.revision || 0,
    draft: program.draft || null,
    publishedSnapshot: program.publishedSnapshot || null,
    revisionLog: program.revisionLog || [],
    updatedAt: program.updatedAt || null,
  };
}

export async function GET(req: Request) {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });

    const productId = new URL(req.url).searchParams.get('productId') || '';
    await connectDB();
    const loaded = await loadCurso(productId, { requireEnabled: false });
    if ('error' in loaded) {
      return NextResponse.json({ error: loaded.error }, { status: loaded.status });
    }

    const program = await ensureTrainingProgram(productId);
    return NextResponse.json({
      product: {
        id: String(loaded.product._id),
        nombre: loaded.product.nombre,
        slug: loaded.product.cursoConfig?.slug || '',
        entrenamientoHabilitado: loaded.product.entrenamientoHabilitado === true,
      },
      program: serializeProgram(program),
    });
  } catch (error) {
    console.error('[training-program GET]', error);
    return NextResponse.json({ error: 'No se pudo leer el programa' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });

    const body = await req.json().catch(() => null);
    const productId = String(body?.productId || '');
    await connectDB();
    const loaded = await loadCurso(productId, { requireEnabled: false });
    if ('error' in loaded) {
      return NextResponse.json({ error: loaded.error }, { status: loaded.status });
    }

    const program = await ensureTrainingProgram(productId);
    program.draft = normalizeDraft(body?.draft);
    program.markModified('draft');
    await program.save();

    return NextResponse.json({
      message: 'Borrador guardado',
      program: serializeProgram(program),
    });
  } catch (error) {
    console.error('[training-program PUT]', error);
    return NextResponse.json({ error: 'No se pudo guardar el borrador' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });

    const body = await req.json().catch(() => null);
    const productId = String(body?.productId || '');
    const action = String(body?.action || '');
    if (action !== 'publish' && action !== 'unpublish' && action !== 'enabled') {
      return NextResponse.json({ error: 'Acción inválida' }, { status: 400 });
    }

    await connectDB();
    const loaded = await loadCurso(productId, { requireEnabled: action === 'publish' });
    if ('error' in loaded) {
      return NextResponse.json({ error: loaded.error }, { status: loaded.status });
    }

    const program = await ensureTrainingProgram(productId);
    if (action === 'enabled') {
      const enabled = body?.enabled === true;
      await Product.updateOne({ _id: productId, tipo: 'curso' }, { $set: { entrenamientoHabilitado: enabled } });
      return NextResponse.json({
        message: enabled ? 'Entrenamiento activado' : 'Entrenamiento desactivado. El programa y los registros siguen guardados.',
        entrenamientoHabilitado: enabled,
        program: serializeProgram(program),
      });
    }
    if (action === 'publish') {
      program.draft = normalizeDraft(body?.draft ?? program.draft);
      const issues = listPublishIssues(program.draft);
      if (issues.length > 0) {
        return NextResponse.json(
          { error: issues.map((item) => item.message).join(' '), issues },
          { status: 409 }
        );
      }
      const next = publishProgram(
        {
          status: program.status,
          revision: program.revision,
          draft: program.draft,
          publishedSnapshot: program.publishedSnapshot,
          revisionLog: (program.revisionLog || []).map((entry: { revision: number; publishedAt: Date }) => ({
            revision: entry.revision,
            publishedAt:
              entry.publishedAt instanceof Date
                ? entry.publishedAt.toISOString()
                : new Date(entry.publishedAt).toISOString(),
          })),
        },
        new Date()
      );
      program.status = next.status;
      program.revision = next.revision;
      program.draft = next.draft;
      program.publishedSnapshot = next.publishedSnapshot;
      program.revisionLog = next.revisionLog.map((entry: { revision: number; publishedAt: string }) => ({
        revision: entry.revision,
        publishedAt: new Date(entry.publishedAt),
      }));
    } else {
      const next = unpublishProgram({ status: program.status });
      program.status = next.status;
    }

    program.markModified('draft');
    program.markModified('publishedSnapshot');
    program.markModified('revisionLog');
    await program.save();

    return NextResponse.json({
      message: action === 'publish' ? 'Programa publicado' : 'Programa despublicado',
      program: serializeProgram(program),
    });
  } catch (error) {
    console.error('[training-program POST]', error);
    return NextResponse.json({ error: 'No se pudo actualizar la publicación' }, { status: 500 });
  }
}
