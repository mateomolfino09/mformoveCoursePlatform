import { NextResponse } from 'next/server';
import connectDB from '../../../../config/connectDB';
import User from '../../../../models/userModel';
import Product from '../../../../models/productModel';
import School from '../../../../models/schoolModel';
import { resolveAuthUserIdFromCookies } from '../../../../lib/resolveAuthUserIdFromCookies';
import { buildAccountDashboard } from '../../../../lib/accountDashboard';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const userId = resolveAuthUserIdFromCookies();
    if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    await connectDB();
    const user = await User.findById(userId)
      .select(
        '_id name email gender country rol validEmail password oauthAccounts createdAt cursosAdquiridos escuelasAdquiridas mentorship assessmentPhotoConsents'
      )
      .populate({
        path: 'cursosAdquiridos.productoId',
        model: Product,
        select:
          'nombre descripcion tipo cursoConfig.slug cursoConfig.cuentaNota cursoConfig.fundador.imagenPublicId',
      })
      .populate({
        path: 'escuelasAdquiridas.escuelaId',
        model: School,
        select: 'slug nombre publicado trainingProductSlug productos',
      });

    if (!user) return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });

    const plain = user.toObject();
    const dashboard = await buildAccountDashboard(plain);
    return NextResponse.json(dashboard, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[cuenta dashboard]', error);
    return NextResponse.json({ error: 'No se pudo cargar tu cuenta' }, { status: 500 });
  }
}
