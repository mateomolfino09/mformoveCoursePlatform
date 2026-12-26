import { NextRequest, NextResponse } from 'next/server';
import connectDB from '../../../../../config/connectDB';
import Users from '../../../../../models/userModel';
import School from '../../../../../models/schoolModel';
import EscuelaCheckout from '../../../../../models/escuelaCheckoutModel';
import { resolveAuthUserIdFromCookies } from '../../../../../lib/resolveAuthUserIdFromCookies';
import { userBelongsToEscuela } from '../../../../../lib/escuelaAccess';
import { ESCUELA_ONLINE_SLUG } from '../../../../../constants/escuelaAccess';
import { createEscuelaProviderCheckout } from '../../../../../lib/createEscuelaProviderCheckout';
import { resolvePaidEscuelaAccessExpiry } from '../../../../../lib/escuelaAccessDuration';
import { resolvePayerCountry } from '../../../../../lib/resolveRequestCountry';

export const runtime = 'nodejs';

const PROVIDERS = new Set(['stripe', 'dlocalgo', 'mercadopago']);
const PLANS = new Set(['pago_unico', 'cuotas']);

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const userId = resolveAuthUserIdFromCookies();
    if (!userId) {
      return NextResponse.json({ error: 'Iniciá sesión para continuar' }, { status: 401 });
    }

    const user = await Users.findById(userId);
    if (!user) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }

    if (await userBelongsToEscuela(user)) {
      return NextResponse.json({ error: 'Ya tenés acceso a la Escuela' }, { status: 409 });
    }

    const school = await School.findOne({ slug: ESCUELA_ONLINE_SLUG });
    if (!school) {
      return NextResponse.json({ error: 'Escuela no encontrada' }, { status: 404 });
    }

    if (!school.oferta?.cobroActivo) {
      return NextResponse.json(
        { error: 'El cobro de la Escuela todavía no está activo' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const plan = String(body.plan || '');
    const provider = String(body.provider || '');
    if (!PLANS.has(plan) || !PROVIDERS.has(provider)) {
      return NextResponse.json({ error: 'Plan o proveedor inválido' }, { status: 400 });
    }

    const pagoUnicoUsd = Number(school.oferta.pagoUnicoUsd ?? 175);
    const cuotaUsd = Number(school.oferta.cuotaUsd ?? 48);
    const cuotas = Number(school.oferta.cuotas ?? 4);
    const totalFinanciadoUsd = Number(school.oferta.totalFinanciadoUsd ?? cuotaUsd * cuotas);
    const amountUsd = plan === 'cuotas' ? totalFinanciadoUsd : pagoUnicoUsd;

    const checkout = await EscuelaCheckout.create({
      userId: user._id,
      escuelaId: school._id,
      cohorte: school.oferta.cohorte || '',
      plan,
      provider,
      amountUsd,
      currency: 'USD',
      cuotasTotales: plan === 'cuotas' ? cuotas : 1,
      status: 'pending',
      accesoHasta: resolvePaidEscuelaAccessExpiry({
        accesoHasta: school.oferta.accesoHasta,
        accesoDuracionMeses: school.oferta.accesoDuracionMeses,
      }),
      offerSnapshot: {
        pagoUnicoUsd,
        cuotaUsd,
        cuotas,
        totalFinanciadoUsd,
        cohorte: school.oferta.cohorte || '',
        ultimosLugares: Boolean(school.oferta.ultimosLugares),
      },
    });

    const origin =
      process.env.NEXT_PUBLIC_BASE_URL || req.headers.get('origin') || 'http://localhost:3000';
    const country = resolvePayerCountry(String(body.country || user.country || ''), req);

    const created = await createEscuelaProviderCheckout({
      checkoutId: checkout._id.toString(),
      escuelaId: school._id.toString(),
      userId: user._id.toString(),
      email: user.email,
      plan: plan as 'pago_unico' | 'cuotas',
      provider: provider as 'stripe' | 'dlocalgo' | 'mercadopago',
      pagoUnicoUsd,
      cuotaUsd,
      cuotas,
      totalFinanciadoUsd,
      origin,
      country,
    });

    checkout.providerCheckoutId = created.providerCheckoutId;
    checkout.redirectUrl = created.redirectUrl;
    checkout.chargedAmount = created.chargedAmount;
    checkout.chargedCurrency = created.chargedCurrency;
    await checkout.save();

    return NextResponse.json({
      checkoutId: checkout._id.toString(),
      redirectUrl: created.redirectUrl,
      modalidad: created.modalidad,
    });
  } catch (error) {
    console.error('[payments/escuela/checkout]', error);
    const message = error instanceof Error ? error.message : 'No se pudo iniciar el cobro';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
