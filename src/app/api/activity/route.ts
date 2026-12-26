import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import mongoose from 'mongoose';
import connectDB from '../../../config/connectDB';
import Users from '../../../models/userModel';
import Product from '../../../models/productModel';
import { ACTIVITY_EVENT_TYPES } from '../../../models/activityEventModel.js';
import { userHasCourseAccess } from '../../../lib/courseAccess';
import { productIncludedForEscuelaMember } from '../../../lib/escuelaAccess';
import { recordActivity } from '../../../lib/activity/recordActivity';

export const dynamic = 'force-dynamic';

async function getSessionUser() {
  const token = cookies().get('userToken')?.value;
  if (!token) return null;
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as {
      userId?: string;
      _id?: string;
    };
    const userId = decoded.userId || decoded._id;
    if (!userId) return null;
    await connectDB();
    return Users.findById(userId).select('_id rol cursosAdquiridos escuelasAdquiridas').lean();
  } catch {
    return null;
  }
}

/**
 * POST /api/activity
 * Body: { productId, type, refId?, metadata?, source? }
 */
export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const productId = String(body.productId || '').trim();
    const type = String(body.type || '').trim();
    const refId = body.refId != null ? String(body.refId) : '';
    const metadata =
      body.metadata && typeof body.metadata === 'object' ? body.metadata : {};
    const source = body.source === 'admin' ? 'admin' : 'web';

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return NextResponse.json({ error: 'productId inválido' }, { status: 400 });
    }
    if (!ACTIVITY_EVENT_TYPES.includes(type as any)) {
      return NextResponse.json({ error: 'type inválido' }, { status: 400 });
    }

    // live_attended solo admin; el resto requiere acceso al curso (o admin).
    if (type === 'live_attended' && user.rol !== 'Admin' && source !== 'admin') {
      return NextResponse.json({ error: 'Solo admin puede marcar asistencia' }, { status: 403 });
    }

    const product = await Product.findById(productId)
      .select('cursoConfig.slug escuela')
      .lean();
    const escuelaUnlock = product
      ? await productIncludedForEscuelaMember(
          user,
          product.cursoConfig?.slug,
          product.escuela
        )
      : false;
    if (
      user.rol !== 'Admin' &&
      !userHasCourseAccess(user, productId) &&
      !escuelaUnlock &&
      type !== 'live_attended'
    ) {
      return NextResponse.json({ error: 'Sin acceso al programa' }, { status: 403 });
    }

    // Tipos reservados del sistema de entrenamiento: no aceptar desde web aún.
    if (
      type.startsWith('training_') ||
      type === 'exercise_variant_changed'
    ) {
      return NextResponse.json(
        { error: 'Tipo reservado para el sistema de entrenamiento' },
        { status: 400 }
      );
    }

    const result = await recordActivity({
      userId: user._id,
      productId,
      type: type as any,
      refId,
      metadata,
      source: user.rol === 'Admin' && source === 'admin' ? 'admin' : 'web',
    });

    return NextResponse.json(
      {
        created: result.created,
        stats: result.stats,
        eventId: result.event?._id ? String(result.event._id) : null,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[activity POST]', error);
    return NextResponse.json({ error: 'No se pudo registrar la actividad' }, { status: 500 });
  }
}
