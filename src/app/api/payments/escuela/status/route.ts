import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '../../../../../config/connectDB';
import EscuelaCheckout from '../../../../../models/escuelaCheckoutModel';
import Users from '../../../../../models/userModel';
import { resolveAuthUserIdFromCookies } from '../../../../../lib/resolveAuthUserIdFromCookies';
import { userHasEscuelaMembership } from '../../../../../lib/escuelaAccessRules.mjs';

export const runtime = 'nodejs';

/** Consulta el estado de la operación. No otorga acceso. */
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const checkoutId = req.nextUrl.searchParams.get('checkoutId')?.trim() || '';
    if (!checkoutId || !mongoose.Types.ObjectId.isValid(checkoutId)) {
      return NextResponse.json({ error: 'checkoutId inválido' }, { status: 400 });
    }

    const checkout = await EscuelaCheckout.findById(checkoutId).lean();
    if (!checkout) {
      return NextResponse.json({ error: 'Operación no encontrada' }, { status: 404 });
    }

    const userId = resolveAuthUserIdFromCookies();
    if (userId && String(checkout.userId) !== userId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const user = await Users.findById(checkout.userId).select('escuelasAdquiridas rol').lean();

    return NextResponse.json({
      checkoutId,
      status: checkout.status,
      plan: checkout.plan,
      provider: checkout.provider,
      cuotasPagadas: checkout.cuotasPagadas,
      cuotasTotales: checkout.cuotasTotales,
      accesoOtorgado: userHasEscuelaMembership(user),
    });
  } catch (error) {
    console.error('[payments/escuela/status]', error);
    return NextResponse.json({ error: 'No se pudo consultar el pago' }, { status: 500 });
  }
}
