/**
 * Prueba fulfillment de Escuela en TEST: pendiente, pago, duplicado, cuota fallida y reembolso.
 * No cobra. No toca producción.
 */

import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import connectDB from '../src/config/connectDB';
import Users from '../src/models/userModel';
import School from '../src/models/schoolModel';
import EscuelaCheckout from '../src/models/escuelaCheckoutModel';
import { applyEscuelaPaymentEvent } from '../src/lib/fulfillEscuelaPurchase';

async function main() {
  const uri = process.env.MONGODB_URI || '';
  if (!uri.includes('clustertest')) {
    throw new Error('MONGODB_URI no apunta a clustertest');
  }

  await connectDB();
  const school = await School.findOne({ slug: 'escuela-online' });
  if (!school) throw new Error('Escuela no encontrada');

  const email = 'audit-escuela-fulfill@example.com';
  await Users.deleteMany({ email });
  const user = await Users.create({
    name: 'Audit Fulfill',
    email,
    password: 'x',
    rol: 'User',
    active: true,
    escuelasAdquiridas: [],
    cursosAdquiridos: [],
  });
  const checkout = await EscuelaCheckout.create({
    userId: user._id,
    escuelaId: school._id,
    cohorte: 'enero-2027',
    plan: 'cuotas',
    provider: 'stripe',
    amountUsd: 192,
    cuotasTotales: 4,
    status: 'pending',
    accesoHasta: new Date('2027-04-05T00:00:00.000Z'),
    offerSnapshot: { audit: true },
  });

  const pending = await applyEscuelaPaymentEvent({
    checkoutId: checkout._id.toString(),
    provider: 'stripe',
    providerPaymentId: 'pay_pending',
    providerStatus: 'pending',
    paid: false,
  });
  let fresh = await Users.findById(user._id);
  console.log('pending_no_access', (fresh?.escuelasAdquiridas || []).length === 0, pending.status);

  await applyEscuelaPaymentEvent({
    checkoutId: checkout._id.toString(),
    provider: 'stripe',
    providerPaymentId: 'pay_1',
    providerStatus: 'paid',
    paid: true,
  });
  fresh = await Users.findById(user._id);
  const entry = fresh?.escuelasAdquiridas?.[0];
  console.log(
    'paid_grants',
    (fresh?.escuelasAdquiridas || []).length === 1,
    entry?.source,
    entry?.expiresAt
  );

  const dup = await applyEscuelaPaymentEvent({
    checkoutId: checkout._id.toString(),
    provider: 'stripe',
    providerPaymentId: 'pay_1',
    providerStatus: 'paid',
    paid: true,
  });
  fresh = await Users.findById(user._id);
  console.log(
    'duplicate_idempotent',
    dup.alreadyProcessed === true && (fresh?.escuelasAdquiridas || []).length === 1
  );

  const failed = await applyEscuelaPaymentEvent({
    checkoutId: checkout._id.toString(),
    provider: 'stripe',
    providerPaymentId: 'pay_fail',
    providerStatus: 'payment_failed',
    paid: false,
    failedInstallment: true,
  });
  fresh = await Users.findById(user._id);
  console.log(
    'failed_installment_keeps_access',
    failed.status === 'failed_installment' && fresh?.escuelasAdquiridas?.[0]?.status === 'active'
  );

  const refunded = await applyEscuelaPaymentEvent({
    checkoutId: checkout._id.toString(),
    provider: 'stripe',
    providerPaymentId: 'pay_1',
    providerStatus: 'refunded',
    paid: false,
    refunded: true,
  });
  fresh = await Users.findById(user._id);
  console.log(
    'refund_revokes',
    refunded.status === 'refunded' && fresh?.escuelasAdquiridas?.[0]?.status === 'revoked'
  );

  await Users.deleteMany({ email });
  await EscuelaCheckout.deleteMany({ _id: checkout._id });
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
