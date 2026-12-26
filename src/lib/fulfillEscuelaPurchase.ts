import mongoose from 'mongoose';
import Users from '../models/userModel';
import School from '../models/schoolModel';
import EscuelaCheckout from '../models/escuelaCheckoutModel';
import { userHasEscuelaMembership } from './escuelaAccessRules.mjs';
import { resolvePaidEscuelaAccessExpiry } from './escuelaAccessDuration';
import { resolveEscuelaCheckoutIdFromRef } from './escuelaPaymentRefs';
import { enableEscuelaInitialAssessment } from './physicalAssessment/enableEscuelaAssessment';
import {
  retryFailedEscuelaWelcome,
  sendEscuelaWelcomeForUser,
} from './escuelaWelcomeMail';

export type EscuelaPaymentEvent = {
  checkoutId?: string | null;
  providerRef?: string | null;
  provider: 'stripe' | 'dlocalgo' | 'mercadopago';
  providerPaymentId: string;
  providerStatus: string;
  paid: boolean;
  refunded?: boolean;
  rejected?: boolean;
  failedInstallment?: boolean;
  amount?: number;
  currency?: string;
  email?: string | null;
};

async function findCheckout(event: EscuelaPaymentEvent) {
  const checkoutId =
    event.checkoutId || resolveEscuelaCheckoutIdFromRef(event.providerRef) || null;
  if (checkoutId && mongoose.Types.ObjectId.isValid(checkoutId)) {
    const byId = await EscuelaCheckout.findById(checkoutId);
    if (byId) return byId;
  }
  if (event.providerRef) {
    const byRef = await EscuelaCheckout.findOne({ providerCheckoutId: event.providerRef });
    if (byRef) return byRef;
  }
  if (event.providerPaymentId) {
    return EscuelaCheckout.findOne({ providerPaymentIds: event.providerPaymentId });
  }
  return null;
}

function alreadyHasPaymentId(checkout: { providerPaymentIds?: string[] }, paymentId: string) {
  return (checkout.providerPaymentIds || []).includes(paymentId);
}

async function grantAccessFromCheckout(checkout: {
  userId: { toString(): string };
  escuelaId: { toString(): string };
  plan: 'pago_unico' | 'cuotas';
  provider: 'stripe' | 'dlocalgo' | 'mercadopago';
  amountUsd: number;
  cohorte?: string;
  accesoHasta?: Date | null;
  _id: { toString(): string };
}) {
  const user = await Users.findById(checkout.userId);
  if (!user) throw new Error('Usuario de la operación no encontrado');

  if (userHasEscuelaMembership(user)) {
    await enableEscuelaInitialAssessment(user._id).catch((error) => {
      console.error('[fulfillEscuelaPurchase] evaluación inicial', error);
    });
    await retryFailedEscuelaWelcome(user._id).catch((error) => {
      console.error('[fulfillEscuelaPurchase] reintento de bienvenida', error);
    });
    return { alreadyHadAccess: true, userId: user._id.toString() };
  }

  const school = await School.findById(checkout.escuelaId).select('oferta').lean();
  const expiresAt =
    checkout.accesoHasta ||
    resolvePaidEscuelaAccessExpiry({
      accesoHasta: school?.oferta?.accesoHasta,
      accesoDuracionMeses: school?.oferta?.accesoDuracionMeses,
    });
  const previousEscuelaEntries = (user.escuelasAdquiridas || []).filter(
    (entry: { escuelaId?: unknown }) => String(entry?.escuelaId || '') === String(checkout.escuelaId)
  );
  const mailKind = previousEscuelaEntries.length > 0 ? 'renewal' : 'welcome';

  user.escuelasAdquiridas = user.escuelasAdquiridas || [];
  user.escuelasAdquiridas.push({
    escuelaId: checkout.escuelaId,
    fechaInscripcion: new Date(),
    startsAt: new Date(),
    accessStartsAt: new Date(),
    assessmentOpensAt: new Date(),
    metodoPago: checkout.provider,
    transaccionId: `escuela-checkout:${checkout._id.toString()}`,
    monto: checkout.amountUsd,
    moneda: 'USD',
    source: checkout.plan === 'cuotas' ? 'cuotas' : 'compra_unica',
    durationKind: 'formacion',
    planPago: checkout.plan,
    cohorte: checkout.cohorte || school?.oferta?.cohorte || '',
    status: 'active',
    expiresAt,
  });
  await user.save();
  await enableEscuelaInitialAssessment(user._id).catch((error) => {
    console.error('[fulfillEscuelaPurchase] evaluación inicial', error);
  });
  await sendEscuelaWelcomeForUser({
    userId: user._id,
    kind: mailKind,
    trigger: 'purchase',
  }).catch((error) => {
    console.error('[fulfillEscuelaPurchase] mail de bienvenida', error);
  });
  return { alreadyHadAccess: false, userId: user._id.toString() };
}

async function revokeAccessFromCheckout(checkout: {
  userId: { toString(): string };
  escuelaId: { toString(): string };
  _id: { toString(): string };
}) {
  const user = await Users.findById(checkout.userId);
  if (!user) return;
  const tx = `escuela-checkout:${checkout._id.toString()}`;
  for (const entry of user.escuelasAdquiridas || []) {
    if (String(entry?.escuelaId || '') !== String(checkout.escuelaId)) continue;
    if (entry.transaccionId !== tx) continue;
    if ((entry.status ?? 'active') === 'active') entry.status = 'revoked';
  }
  await user.save();
}

/**
 * Aplica un evento verificado del proveedor. Idempotente por payment id.
 * Un reembolso revoca el acceso otorgado por esa operación.
 * Una cuota fallida se registra y no recorta sola la vigencia.
 */
export async function applyEscuelaPaymentEvent(event: EscuelaPaymentEvent) {
  const checkout = await findCheckout(event);
  if (!checkout) {
    return { ok: false as const, code: 'checkout_not_found' as const };
  }

  checkout.lastProviderStatus = event.providerStatus;

  if (event.refunded) {
    checkout.status = 'refunded';
    if (event.providerPaymentId && !alreadyHasPaymentId(checkout, event.providerPaymentId)) {
      checkout.providerPaymentIds.push(event.providerPaymentId);
    }
    await checkout.save();
    await revokeAccessFromCheckout(checkout);
    return { ok: true as const, checkoutId: checkout._id.toString(), status: checkout.status };
  }

  if (event.rejected) {
    if (checkout.status !== 'paid') checkout.status = 'rejected';
    await checkout.save();
    return { ok: true as const, checkoutId: checkout._id.toString(), status: checkout.status };
  }

  if (event.failedInstallment) {
    checkout.status = checkout.status === 'paid' ? 'failed_installment' : checkout.status;
    await checkout.save();
    return { ok: true as const, checkoutId: checkout._id.toString(), status: checkout.status };
  }

  if (!event.paid) {
    await checkout.save();
    return { ok: true as const, checkoutId: checkout._id.toString(), status: checkout.status, ignored: true };
  }

  if (alreadyHasPaymentId(checkout, event.providerPaymentId) && checkout.status === 'paid') {
    await retryFailedEscuelaWelcome(checkout.userId).catch((error) => {
      console.error('[fulfillEscuelaPurchase] reintento de bienvenida', error);
    });
    return {
      ok: true as const,
      checkoutId: checkout._id.toString(),
      status: checkout.status,
      alreadyProcessed: true,
    };
  }

  if (!alreadyHasPaymentId(checkout, event.providerPaymentId)) {
    checkout.providerPaymentIds.push(event.providerPaymentId);
  }
  checkout.cuotasPagadas = Math.min(
    checkout.cuotasTotales || 1,
    (checkout.cuotasPagadas || 0) + 1
  );
  checkout.status = 'paid';
  if (event.amount != null) checkout.chargedAmount = event.amount;
  if (event.currency) checkout.chargedCurrency = event.currency;
  await checkout.save();

  const grant = await grantAccessFromCheckout(checkout);
  return {
    ok: true as const,
    checkoutId: checkout._id.toString(),
    status: checkout.status,
    alreadyProcessed: false,
    ...grant,
  };
}
