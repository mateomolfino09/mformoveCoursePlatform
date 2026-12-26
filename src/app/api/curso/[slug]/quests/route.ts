import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../../config/connectDB';
import Product from '../../../../../models/productModel';
import Users from '../../../../../models/userModel';
import { userHasCourseAccess } from '../../../../../lib/courseAccess';
import { productIncludedForEscuelaMember } from '../../../../../lib/escuelaAccess';
import {
  getQuestsForUser,
  markQuestCompletionSeen,
} from '../../../../../lib/activity/quests';

export const dynamic = 'force-dynamic';

async function open(slug: string) {
  const token = cookies().get('userToken')?.value;
  if (!token) return { error: 'No autorizado', status: 401 as const };
  let userId: string | undefined;
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as {
      userId?: string;
      _id?: string;
    };
    userId = decoded.userId || decoded._id;
  } catch {
    return { error: 'No autorizado', status: 401 as const };
  }
  if (!userId) return { error: 'No autorizado', status: 401 as const };
  await connectDB();
  const [user, product] = await Promise.all([
    Users.findById(userId).select('_id rol cursosAdquiridos escuelasAdquiridas').lean(),
    Product.findOne({ tipo: 'curso', 'cursoConfig.slug': slug })
      .select('_id cursoConfig.slug escuela')
      .lean(),
  ]);
  if (!user) return { error: 'Usuario no encontrado', status: 404 as const };
  if (!product) return { error: 'Curso no encontrado', status: 404 as const };
  const escuelaUnlock = await productIncludedForEscuelaMember(
    user,
    product.cursoConfig?.slug,
    product.escuela
  );
  if (!userHasCourseAccess(user, String(product._id)) && !escuelaUnlock) {
    return { error: 'Sin acceso', status: 403 as const };
  }
  return { user, product };
}

export async function GET(
  _req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const opened = await open(params.slug?.trim().toLowerCase());
    if ('error' in opened) {
      return NextResponse.json({ error: opened.error }, { status: opened.status });
    }
    const quests = await getQuestsForUser(opened.user._id, opened.product._id);
    return NextResponse.json(quests, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[quests GET]', error);
    return NextResponse.json({ error: 'No se pudieron cargar los desafíos' }, { status: 500 });
  }
}

/** PATCH { userQuestId, completionSeen: true } */
export async function PATCH(
  req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const opened = await open(params.slug?.trim().toLowerCase());
    if ('error' in opened) {
      return NextResponse.json({ error: opened.error }, { status: opened.status });
    }
    const body = await req.json().catch(() => ({}));
    if (!body.userQuestId || !body.completionSeen) {
      return NextResponse.json({ error: 'Payload inválido' }, { status: 400 });
    }
    await markQuestCompletionSeen(opened.user._id, String(body.userQuestId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[quests PATCH]', error);
    return NextResponse.json({ error: 'No se pudo actualizar' }, { status: 500 });
  }
}
