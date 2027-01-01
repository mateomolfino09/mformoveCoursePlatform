/**
 * Prueba el mail de bienvenida de Escuela en TEST.
 * Intenta el envío real a casillas @example.com. No toca producción.
 */

import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import connectDB from '../src/config/connectDB';
import Users from '../src/models/userModel';
import School from '../src/models/schoolModel';
import EscuelaCheckout from '../src/models/escuelaCheckoutModel';
import EscuelaAccessInvite from '../src/models/escuelaAccessInviteModel';
import EscuelaWelcomeMail from '../src/models/escuelaWelcomeMailModel';
import PhysicalAssessment from '../src/models/physicalAssessmentModel.js';
import { applyEscuelaPaymentEvent } from '../src/lib/fulfillEscuelaPurchase';
import {
  applyBulkEscuelaAccess,
  applyPendingEscuelaInvitesForUser,
  grantEscuelaAccessToEmail,
  inviteEscuelaAccessByEmail,
  renewEscuelaAccessByEmail,
  revokeEscuelaAccessByEmail,
} from '../src/lib/grantEscuelaAccess';
import {
  buildEscuelaWelcomeDateLines,
  officialEscuelaCommunityUrl,
  renderEscuelaWelcomeHtml,
  resendEscuelaWelcomeByEmail,
  sendEscuelaWelcomeForUser,
} from '../src/lib/escuelaWelcomeMail';

const EMAILS = {
  purchase: 'welcome-purchase@example.com',
  unpaid: 'welcome-unpaid@example.com',
  grant: 'welcome-grant@example.com',
  future: 'welcome-future@example.com',
  bulk: 'welcome-bulk@example.com',
  bulkNoMail: 'welcome-bulk-nomail@example.com',
  invite: 'welcome-invite@example.com',
  noAccess: 'welcome-noaccess@example.com',
  bulkInvite: 'welcome-bulk-invite@example.com',
};

function assert(name: string, condition: unknown) {
  if (!condition) throw new Error(`FAIL ${name}`);
  console.log('ok', name);
}

async function cleanup() {
  const emails = Object.values(EMAILS);
  const users = await Users.find({ email: { $in: emails } }).select('_id');
  const userIds = users.map((user) => user._id);
  await EscuelaWelcomeMail.deleteMany({ email: { $in: emails } });
  await EscuelaAccessInvite.deleteMany({ email: { $in: emails } });
  await EscuelaCheckout.deleteMany({ userId: { $in: userIds } });
  if (userIds.length) await PhysicalAssessment.deleteMany({ userId: { $in: userIds } });
  await Users.deleteMany({ email: { $in: emails } });
}

async function mailCount(email: string) {
  return EscuelaWelcomeMail.countDocuments({ email });
}

async function latestMail(email: string) {
  return EscuelaWelcomeMail.findOne({ email }).sort({ createdAt: -1 }).lean();
}

async function main() {
  const uri = process.env.MONGODB_URI || '';
  if (!uri.includes('clustertest')) {
    throw new Error('MONGODB_URI no apunta a clustertest');
  }
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') {
    throw new Error('Este script no corre en producción');
  }
  await connectDB();
  await cleanup();

  const school = await School.findOne({ slug: 'escuela-online' });
  if (!school) throw new Error('Escuela no encontrada');
  const admin = await Users.findOne({ rol: 'Admin' }).select('_id').lean();
  if (!admin) throw new Error('No hay admin en TEST');
  const adminId = String(admin._id);

  const purchaseUser = await Users.create({
    name: 'Compra TEST',
    email: EMAILS.purchase,
    password: 'x',
    rol: 'User',
    active: true,
    escuelasAdquiridas: [],
  });
  const unpaidUser = await Users.create({
    name: 'Pendiente TEST',
    email: EMAILS.unpaid,
    password: 'x',
    rol: 'User',
    active: true,
    escuelasAdquiridas: [],
  });
  const grantUser = await Users.create({
    name: 'Grant TEST',
    email: EMAILS.grant,
    password: 'x',
    rol: 'User',
    active: true,
    escuelasAdquiridas: [],
  });
  const futureUser = await Users.create({
    name: 'Futuro TEST',
    email: EMAILS.future,
    password: 'x',
    rol: 'User',
    active: true,
    escuelasAdquiridas: [],
  });
  const bulkUser = await Users.create({
    name: 'Bulk TEST',
    email: EMAILS.bulk,
    password: 'x',
    rol: 'User',
    active: true,
    escuelasAdquiridas: [],
  });
  const bulkNoMailUser = await Users.create({
    name: 'Bulk sin mail TEST',
    email: EMAILS.bulkNoMail,
    password: 'x',
    rol: 'User',
    active: true,
    escuelasAdquiridas: [],
  });
  await Users.create({
    name: 'Sin acceso TEST',
    email: EMAILS.noAccess,
    password: 'x',
    rol: 'User',
    active: true,
    escuelasAdquiridas: [],
  });

  const unpaidCheckout = await EscuelaCheckout.create({
    userId: unpaidUser._id,
    escuelaId: school._id,
    plan: 'pago_unico',
    provider: 'stripe',
    amountUsd: 192,
    status: 'pending',
    offerSnapshot: { welcomeTest: true },
  });
  await applyEscuelaPaymentEvent({
    checkoutId: unpaidCheckout._id.toString(),
    provider: 'stripe',
    providerPaymentId: 'welcome_pending',
    providerStatus: 'pending',
    paid: false,
  });
  assert('unpaid_no_mail', (await mailCount(EMAILS.unpaid)) === 0);
  const unpaidFresh = await Users.findById(unpaidUser._id);
  assert('unpaid_no_access', (unpaidFresh?.escuelasAdquiridas || []).length === 0);

  const checkout = await EscuelaCheckout.create({
    userId: purchaseUser._id,
    escuelaId: school._id,
    plan: 'pago_unico',
    provider: 'stripe',
    amountUsd: 192,
    status: 'pending',
    accesoHasta: new Date('2027-04-05T00:00:00.000Z'),
    offerSnapshot: { welcomeTest: true },
  });
  await applyEscuelaPaymentEvent({
    checkoutId: checkout._id.toString(),
    provider: 'stripe',
    providerPaymentId: 'welcome_pay_1',
    providerStatus: 'paid',
    paid: true,
  });
  const purchaseMail = await latestMail(EMAILS.purchase);
  assert('purchase_mail', purchaseMail?.kind === 'welcome' && (purchaseMail?.status === 'sent' || purchaseMail?.status === 'failed'));
  assert('purchase_recipient', purchaseMail?.email === EMAILS.purchase);
  assert('purchase_not_admin_inbox', purchaseMail?.email !== 'mformovers@gmail.com');

  await applyEscuelaPaymentEvent({
    checkoutId: checkout._id.toString(),
    provider: 'stripe',
    providerPaymentId: 'welcome_pay_1',
    providerStatus: 'paid',
    paid: true,
  });
  const purchaseFresh = await Users.findById(purchaseUser._id);
  assert('purchase_duplicate_one_access', (purchaseFresh?.escuelasAdquiridas || []).length === 1);
  assert('purchase_duplicate_one_mail', (await mailCount(EMAILS.purchase)) === 1);

  const granted = await grantEscuelaAccessToEmail({
    email: EMAILS.grant,
    durationKind: 'formacion',
    source: 'manual',
    grantedByAdminId: adminId,
  });
  assert('grant_ok', granted.ok && !granted.alreadyHadAccess);
  const grantMail = await latestMail(EMAILS.grant);
  assert('grant_mail', grantMail?.kind === 'welcome' && (grantMail?.status === 'sent' || grantMail?.status === 'failed'));

  const grantedAgain = await grantEscuelaAccessToEmail({
    email: EMAILS.grant,
    durationKind: 'formacion',
    source: 'manual',
    grantedByAdminId: adminId,
  });
  assert('grant_duplicate_no_second_access', grantedAgain.ok && grantedAgain.alreadyHadAccess);
  assert('grant_duplicate_one_mail', (await mailCount(EMAILS.grant)) === 1);

  const future = await grantEscuelaAccessToEmail({
    email: EMAILS.future,
    durationKind: 'formacion',
    accessStartsAt: '2027-01-10',
    startsAt: '2027-01-20',
    assessmentOpensAt: '2027-01-10',
    source: 'manual',
    grantedByAdminId: adminId,
  });
  assert('future_ok', future.ok);
  const futureMail = await latestMail(EMAILS.future);
  const futureHtml = String(futureMail?.html || '');
  assert('future_mail', futureMail?.status === 'sent' || futureMail?.status === 'failed');
  assert('future_copy_access', /Vas a poder entrar desde el/.test(futureHtml));
  assert('future_copy_training', /El entrenamiento empieza el/.test(futureHtml));
  assert(
    'future_assessment_before_training',
    /evaluación inicial ya está disponible|evaluación inicial se abre/.test(futureHtml)
  );

  const bulk = await applyBulkEscuelaAccess({
    emailsRaw: `${EMAILS.bulk}\n${EMAILS.bulkInvite}`,
    durationKind: 'formacion',
    source: 'manual',
    grantedByAdminId: adminId,
    sendMail: true,
  });
  assert('bulk_ok', bulk.ok);
  assert('bulk_mail', ['sent', 'failed'].includes(String((await latestMail(EMAILS.bulk))?.status || '')));
  assert('bulk_invite_mail', (await latestMail(EMAILS.bulkInvite))?.kind === 'invite');

  const bulkAgain = await applyBulkEscuelaAccess({
    emailsRaw: `${EMAILS.bulk}\n${EMAILS.bulkInvite}`,
    durationKind: 'formacion',
    source: 'manual',
    grantedByAdminId: adminId,
    sendMail: true,
  });
  assert('bulk_duplicate_ok', bulkAgain.ok);
  assert('bulk_duplicate_one_mail', (await mailCount(EMAILS.bulk)) === 1);
  assert('bulk_invite_duplicate_one_mail', (await mailCount(EMAILS.bulkInvite)) === 1);

  const bulkNoMail = await applyBulkEscuelaAccess({
    emailsRaw: EMAILS.bulkNoMail,
    durationKind: 'formacion',
    source: 'manual',
    grantedByAdminId: adminId,
    sendMail: false,
  });
  assert('bulk_without_option_ok', bulkNoMail.ok);
  assert('bulk_without_option_no_mail', (await mailCount(EMAILS.bulkNoMail)) === 0);

  const invited = await inviteEscuelaAccessByEmail({
    email: EMAILS.invite,
    durationKind: 'formacion',
    source: 'manual',
    grantedByAdminId: adminId,
  });
  assert('invite_ok', invited.ok);
  assert('invite_mail', (await latestMail(EMAILS.invite))?.kind === 'invite');
  const invitedAgain = await inviteEscuelaAccessByEmail({
    email: EMAILS.invite,
    durationKind: 'formacion',
    source: 'manual',
    grantedByAdminId: adminId,
  });
  assert('invite_duplicate', invitedAgain.ok && invitedAgain.created === false);
  assert('invite_duplicate_one_mail', (await mailCount(EMAILS.invite)) === 1);

  const registered = await Users.create({
    name: 'Invitada TEST',
    email: EMAILS.invite,
    password: 'x',
    rol: 'User',
    active: true,
    escuelasAdquiridas: [],
  });
  const applied = await applyPendingEscuelaInvitesForUser(registered);
  assert('invite_applied', applied.applied === 1);
  const inviteMails = await EscuelaWelcomeMail.find({ email: EMAILS.invite }).sort({ createdAt: 1 }).lean();
  assert('invite_then_welcome', inviteMails.length === 2 && inviteMails[1]?.kind === 'welcome');

  const noAccessUser = await Users.findOne({ email: EMAILS.noAccess });
  const skipped = await sendEscuelaWelcomeForUser({
    userId: noAccessUser?._id,
    trigger: 'grant',
  });
  assert('account_without_access_skipped', skipped.skipped === true);
  assert('account_without_access_no_mail', (await mailCount(EMAILS.noAccess)) === 0);

  const renewed = await renewEscuelaAccessByEmail({
    email: EMAILS.grant,
    durationKind: 'formacion',
    source: 'manual',
    grantedByAdminId: adminId,
  });
  assert('renew_ok', renewed.ok);
  const renewMail = await latestMail(EMAILS.grant);
  assert('renew_mail', renewMail?.kind === 'renewal' && (renewMail?.status === 'sent' || renewMail?.status === 'failed'));

  await revokeEscuelaAccessByEmail(EMAILS.future);
  const revokedResend = await resendEscuelaWelcomeByEmail(EMAILS.future);
  assert('revoked_no_resend', revokedResend.ok === false && revokedResend.code === 'no_access');

  await EscuelaWelcomeMail.updateOne(
    { email: EMAILS.purchase, kind: 'welcome' },
    { $set: { status: 'failed', error: 'simulated' } }
  );
  await applyEscuelaPaymentEvent({
    checkoutId: checkout._id.toString(),
    provider: 'stripe',
    providerPaymentId: 'welcome_pay_1',
    providerStatus: 'paid',
    paid: true,
  });
  const retried = await latestMail(EMAILS.purchase);
  const purchaseAfterRetry = await Users.findById(purchaseUser._id);
  assert('failed_retry_status', retried?.status === 'sent' || retried?.status === 'failed');
  assert('failed_retry_no_second_access', (purchaseAfterRetry?.escuelasAdquiridas || []).length === 1);

  const preview = renderEscuelaWelcomeHtml({
    kind: 'welcome',
    email: 'alumna@correo.com',
    name: 'Ana',
    dates: {
      accessStartsAt: '2027-01-10',
      startsAt: '2027-01-20',
      assessmentOpensAt: '2027-01-10',
      expiresAt: '2027-04-20',
    },
  });
  assert('preview_escuela_link', preview.includes('/escuela'));
  assert('preview_eval_link', preview.includes('/escuela/evaluacion'));
  assert('preview_sections', ['Entrenar', 'Mi evolución', 'Formación', 'Encuentros'].every((label) => preview.includes(label)));
  assert('preview_signature', preview.includes('Mateo'));
  if (!officialEscuelaCommunityUrl()) {
    assert('preview_no_community_without_official_link', !preview.includes('Entrar a la comunidad'));
  }

  const earlyAssessment = buildEscuelaWelcomeDateLines({
    accessStartsAt: '2027-02-01',
    startsAt: '2027-02-15',
    assessmentOpensAt: '2027-01-20',
    expiresAt: '2027-05-15',
  }, new Date('2027-01-25T12:00:00.000Z'));
  assert(
    'assessment_open_before_training',
    earlyAssessment.some((line) => line.includes('evaluación inicial ya está disponible'))
  );

  await cleanup();
  await mongoose.disconnect();
  console.log('welcome_mail_test_passed');
}

main().catch(async (error) => {
  console.error(error);
  try {
    await cleanup();
    await mongoose.disconnect();
  } catch {
    // ignore cleanup errors
  }
  process.exit(1);
});
