import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../config/connectDB';
import Product from '../../../../models/productModel';
import CourseClass from '../../../../models/courseClassModel';
import Users from '../../../../models/userModel';
import { userBelongsToEscuela } from '../../../../lib/escuelaAccess';
import { listEscuelaInicioProductos, loadEscuelaDocument } from '../../../../lib/escuelaInicio';

export const dynamic = 'force-dynamic';

async function getSessionUser() {
  const token = cookies().get('userToken')?.value;
  if (!token) return null;
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as {
      userId?: string;
      _id?: string;
    };
    const userId = decoded?.userId || decoded?._id;
    if (!userId) return null;
    return Users.findById(userId).select('rol cursosAdquiridos escuelasAdquiridas').lean();
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    await connectDB();
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Iniciá sesión para entrar a la Escuela.' }, { status: 401 });
    }
    if (!(await userBelongsToEscuela(user))) {
      return NextResponse.json(
        { error: 'La Escuela está disponible para sus alumnos.' },
        { status: 403 }
      );
    }

    const school = await loadEscuelaDocument();
    if (!school) {
      return NextResponse.json({ error: 'Escuela no encontrada' }, { status: 404 });
    }

    const listed = await listEscuelaInicioProductos(school, user, { includeLocked: true });
    const slugs = listed.map((item) => item.slug);
    const products = slugs.length
      ? await Product.find({ tipo: 'curso', 'cursoConfig.slug': { $in: slugs } })
          .select(
            'nombre portada portadaMobile cursoConfig.slug cursoConfig.contenidoModulos.titulo cursoConfig.hero.tagline cursoConfig.descripcionCorta'
          )
          .lean()
      : [];
    const productIds = products.map((product: any) => product._id);
    const classCounts = productIds.length
      ? await CourseClass.aggregate([
          { $match: { productId: { $in: productIds } } },
          { $group: { _id: '$productId', total: { $sum: 1 } } },
        ])
      : [];
    const clasesByProduct = new Map(classCounts.map((row: { _id: unknown; total: number }) => [String(row._id), row.total]));
    const bySlug = new Map(
      products.map((product: any) => [String(product.cursoConfig?.slug || '').toLowerCase(), product])
    );

    const productos = listed.map((item) => {
      const product = bySlug.get(item.slug);
      const desbloqueado = item.slug === 'cuerpo-autonomo' ? true : item.desbloqueado;
      const modulos = (product?.cursoConfig?.contenidoModulos || [])
        .map((mod: { titulo?: string }) => mod?.titulo?.trim())
        .filter(Boolean);
      const descripcion =
        String(product?.cursoConfig?.hero?.tagline || product?.cursoConfig?.descripcionCorta || '').trim();
      const estado = !desbloqueado ? 'bloqueado' : item.incluidoPorDefecto ? 'incluido' : 'disponible';
      return {
        ...item,
        desbloqueado,
        nombre: product?.nombre || item.nombre,
        descripcion,
        portada: product?.portada || product?.portadaMobile || '',
        modulos,
        clases: product ? clasesByProduct.get(String(product._id)) || 0 : 0,
        estado,
      };
    });

    return NextResponse.json(
      { productos },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[escuela/aprender]', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Error interno' },
      { status: 500 }
    );
  }
}
