import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../../../config/connectDB';
import Product from '../../../../../../models/productModel';
import Users from '../../../../../../models/userModel';
import TrainingProgram from '../../../../../../models/trainingProgramModel';
import { studentProgramView } from '../../../../../../lib/training/studentProgram.mjs';
import { trainingMediaKey } from '../../../../../../lib/training/trainingMediaKey.mjs';
import { signTrainingRead } from '../../../../../../lib/training/r2Media.mjs';
import { isEscuelaTrainingSlug, userBelongsToEscuela } from '../../../../../../lib/escuelaAccess';

export const dynamic = 'force-dynamic';

function programHasKey(program: { blocks?: { sessions?: { exercises?: { variants?: { demoVideoKey?: string; previewVideoKey?: string }[] }[] }[] }[] } | null, key: string) {
  const blocks = Array.isArray(program?.blocks) ? program.blocks : [];
  return blocks.some((block) => (block.sessions || []).some((session) => (session.exercises || []).some((exercise) =>
    (exercise.variants || []).some((variant) => variant?.demoVideoKey === key || variant?.previewVideoKey === key)
  )));
}

export async function GET(
  req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const key = trainingMediaKey(new URL(req.url).searchParams.get('key'));
    if (!key) return NextResponse.json({ error: 'Video no disponible' }, { status: 400 });

    const token = cookies().get('userToken')?.value;
    if (!token) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as { userId?: string; _id?: string };
    const userId = decoded?.userId || decoded?._id;
    if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    await connectDB();
    const user = await Users.findById(userId).select('_id rol cursosAdquiridos escuelasAdquiridas').lean();
    const slug = params.slug?.trim().toLowerCase();
    const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': slug })
      .select('nombre cursoConfig entrenamientoHabilitado escuela')
      .lean();
    if (!product) return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });

    if (!user) {
      return NextResponse.json({ error: 'Iniciá sesión para entrar a la Escuela.' }, { status: 401 });
    }
    if (!(await userBelongsToEscuela(user))) {
      return NextResponse.json({ error: 'El entrenamiento pertenece a la Escuela.' }, { status: 403 });
    }
    if (!(await isEscuelaTrainingSlug(slug))) {
      return NextResponse.json({ error: 'El entrenamiento pertenece a la Escuela.' }, { status: 403 });
    }

    const stored = await TrainingProgram.findOne({ productId: product._id })
      .select('status publishedSnapshot draft')
      .lean();
    const view = studentProgramView({
      entrenamientoHabilitado: product.entrenamientoHabilitado === true,
      status: stored?.status,
      publishedSnapshot: stored?.publishedSnapshot,
      isAdmin: user?.rol === 'Admin',
    });
    const visibleProgram = view.visible ? view.program : null;
    const draft = user?.rol === 'Admin' ? stored?.draft : null;
    if (!programHasKey(visibleProgram, key) && !programHasKey(draft, key)) {
      return NextResponse.json({ error: 'Ese video no pertenece a un entrenamiento disponible.' }, { status: 403 });
    }

    const signed = await signTrainingRead(key);
    if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
    return NextResponse.json({ url: signed.url }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[entrenamiento video]', error);
    return NextResponse.json({ error: 'No se pudo abrir el video' }, { status: 500 });
  }
}
