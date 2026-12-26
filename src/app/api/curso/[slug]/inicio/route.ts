import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../../config/connectDB';
import Product from '../../../../../models/productModel';
import User from '../../../../../models/userModel';
import { buildCursoHomePayload } from '../../../../../lib/accountPrograms';
import { userHasCourseAccess } from '../../../../../lib/courseAccess';
import { productIncludedForEscuelaMember } from '../../../../../lib/escuelaAccess';
import { cursoLandingPath } from '../../../../../lib/cursoPaths';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const slug = params.slug?.trim().toLowerCase();
    if (!slug) {
      return NextResponse.json({ error: 'Slug requerido' }, { status: 400 });
    }
    if (slug === 'escuela' || slug === 'escuela-online') {
      return NextResponse.json({ error: 'Escuela no encontrada' }, { status: 404 });
    }

    const token = cookies().get('userToken')?.value;
    if (!token) {
      return NextResponse.json({ error: 'No autorizado', reason: 'no_auth' }, { status: 401 });
    }

    let userId: string | undefined;
    try {
      const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as {
        userId?: string;
        _id?: string;
      };
      userId = decoded.userId || decoded._id;
    } catch {
      return NextResponse.json({ error: 'No autorizado', reason: 'no_auth' }, { status: 401 });
    }
    if (!userId) {
      return NextResponse.json({ error: 'No autorizado', reason: 'no_auth' }, { status: 401 });
    }

    await connectDB();
    const [user, product] = await Promise.all([
      User.findById(userId)
        .select('_id name email rol cursosAdquiridos escuelasAdquiridas mentorship assessmentPhotoConsents')
        .lean(),
      Product.findOne({ tipo: 'curso', 'cursoConfig.slug': slug })
        .select('nombre tipo cursoConfig escuela')
        .lean(),
    ]);

    if (!user) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }
    if (!product) {
      return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });
    }

    // Inicio es abierto: con o sin compra (sin compra → muestra + invitación, sin 403).
    const escuelaUnlock = await productIncludedForEscuelaMember(
      user,
      product.cursoConfig?.slug,
      product.escuela
    );
    const hasCourseAccess = userHasCourseAccess(user, String(product._id)) || escuelaUnlock;
    const payload = await buildCursoHomePayload(user, product, slug, { hasCourseAccess });
    return NextResponse.json(
      { ...payload, landingHref: cursoLandingPath(slug) },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[curso inicio]', error);
    return NextResponse.json({ error: 'No se pudo cargar el inicio' }, { status: 500 });
  }
}
