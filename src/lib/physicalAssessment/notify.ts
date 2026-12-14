import Product from '../../models/productModel';
import Users from '../../models/userModel';
import PhysicalAssessment from '../../models/physicalAssessmentModel.js';
import PhysicalAssessmentMail from '../../models/physicalAssessmentMailModel.js';
import PhysicalAssessmentNotice from '../../models/physicalAssessmentNoticeModel.js';
import PhysicalAssessmentWindow from '../../models/physicalAssessmentWindowModel.js';
import { EmailService } from '../../services/email/emailService';
import { ensureDefinition, hasActiveAccess } from './store.mjs';
import { dueEmails, listWindows, momentLabel } from './schedule.mjs';
import { shiftAssessmentClock } from './clock.mjs';

const COPY: Record<string, { subject: string; lines: string[] }> = {
  week_0_invite: {
    subject: 'Tu evaluación inicial',
    lines: [
      'No es un examen ni un diagnóstico.',
      'Lleva unos 15 minutos. Necesitás una silla, una pared y un cronómetro.',
    ],
  },
  week_0_reminder: {
    subject: 'Tu evaluación inicial te espera',
    lines: [
      'Todavía no registramos tu evaluación inicial.',
      'No es un examen. Lleva unos 15 minutos, con una silla, una pared y un cronómetro.',
    ],
  },
  week_12_open: {
    subject: 'Tu evaluación de las 12 semanas',
    lines: [
      'Ya podés repetir la evaluación y ver qué cambió desde el inicio.',
      'No es un examen. Lleva unos 15 minutos, con una silla, una pared y un cronómetro.',
    ],
  },
  week_12_reminder: {
    subject: 'Recordatorio: tu evaluación de las 12 semanas',
    lines: [
      'Tu evaluación de cierre sigue disponible.',
      'No es un examen. Lleva unos 15 minutos, con una silla, una pared y un cronómetro.',
    ],
  },
  follow_up_open: {
    subject: 'Tu evaluación de seguimiento',
    lines: [
      'Ya podés hacer una nueva evaluación y sumarla a tu progreso.',
      'No es un examen. Lleva unos 15 minutos, con una silla, una pared y un cronómetro.',
    ],
  },
  follow_up_reminder: {
    subject: 'Recordatorio: tu evaluación de seguimiento',
    lines: [
      'Tu evaluación de seguimiento sigue disponible.',
      'No es un examen. Lleva unos 15 minutos, con una silla, una pared y un cronómetro.',
    ],
  },
};

function assessmentLink(slug: string, moment: string, sequence: number) {
  const origin = process.env.NEXT_PUBLIC_BASE_URL || 'https://mateomove.com';
  const url = new URL(`/${slug}/evaluacion`, origin);
  if (moment !== 'week_0') {
    url.searchParams.set('moment', moment);
    url.searchParams.set('sequence', String(sequence || 0));
  }
  return url.toString();
}

async function activateNotice(userId: unknown, productId: unknown, moment: string, sequence: number, now: Date) {
  await PhysicalAssessmentNotice.updateOne(
    { userId, productId, moment, sequence },
    { $setOnInsert: { activatedAt: now, dismissedAt: null } },
    { upsert: true }
  );
}

async function sendAssessmentMail(user: { email?: string; name?: string }, product: { cursoConfig?: { slug?: string } }, kind: string, sequence: number) {
  const copy = COPY[kind];
  const email = user.email?.trim();
  if (!email || !copy) return false;
  const slug = product?.cursoConfig?.slug || 'cuerpo-autonomo';
  const result = await EmailService.getInstance().sendPhysicalAssessment({
    email,
    name: user.name || '',
    subject: copy.subject,
    lines: copy.lines,
    link: assessmentLink(slug, kind.startsWith('week_0') ? 'week_0' : kind.startsWith('week_12') ? 'week_12' : 'follow_up', sequence),
  });
  return result.success === true;
}

async function recordMail(user: { _id: unknown; email?: string }, productId: unknown, kind: string, sequence: number, now: Date) {
  try {
    await PhysicalAssessmentMail.create({
      userId: user._id,
      productId,
      email: user.email || '',
      kind,
      sequence,
      sentAt: now,
      anchorAt: now,
    });
    return true;
  } catch (error) {
    if ((error as { code?: number })?.code === 11000) return false;
    throw error;
  }
}

export async function deliverDueMails(user: { _id: unknown; email?: string; name?: string; rol?: string; cursosAdquiridos?: unknown[] }, product: { _id: unknown; cursoConfig?: { slug?: string } }, now = new Date()) {
  const attempts = await PhysicalAssessment.find({ userId: user._id, productId: product._id }).lean();
  const mails = await PhysicalAssessmentMail.find({ userId: user._id, productId: product._id }).lean();
  const manuals = await PhysicalAssessmentWindow.find({ userId: user._id, productId: product._id }).lean();
  const notices = await PhysicalAssessmentNotice.find({ userId: user._id, productId: product._id }).lean();
  const definition = await ensureDefinition(product);
  if (!definition?.enabled) return 0;
  const access = hasActiveAccess(user, product._id, now);
  const week0Activated = notices.some((notice) => notice.moment === 'week_0')
    || mails.some((mail) => mail.kind === 'week_0_invite')
    || attempts.some((attempt) => attempt.moment === 'week_0');
  const windows = listWindows({
    attempts,
    week12AfterDays: definition.week12AfterDays,
    followUpAfterDays: definition.followUpAfterDays,
    manuals,
    now,
    hasAccess: access,
    week0Activated,
  });
  const due = dueEmails({ windows, mails, now, hasAccess: access });
  let sent = 0;
  for (const item of due) {
    if (item.createNotice) await activateNotice(user._id, product._id, item.moment, item.sequence || 0, now);
    const ok = await sendAssessmentMail(user, product, item.kind, item.sequence || 0);
    if (!ok) continue;
    const recorded = await recordMail(user, product._id, item.kind, item.sequence || 0, now);
    if (recorded) sent += 1;
  }
  return sent;
}

export async function inviteInitialAssessment(user: { _id: unknown; email?: string; name?: string }, product: { _id: unknown; cursoConfig?: { slug?: string } }, now = new Date()) {
  const definition = await ensureDefinition(product);
  if (!definition?.enabled) return { emailed: false, skipped: true };
  const completed = await PhysicalAssessment.findOne({
    userId: user._id,
    productId: product._id,
    moment: 'week_0',
    status: 'completed',
  }).select('_id').lean();
  if (completed) return { emailed: false, skipped: true };
  await activateNotice(user._id, product._id, 'week_0', 0, now);
  const existing = await PhysicalAssessmentMail.findOne({
    userId: user._id,
    productId: product._id,
    kind: 'week_0_invite',
  }).select('_id').lean();
  if (existing) return { emailed: false, skipped: true, notice: true };
  const ok = await sendAssessmentMail(user, product, 'week_0_invite', 0);
  if (!ok) return { emailed: false, notice: true };
  await recordMail(user, product._id, 'week_0_invite', 0, now);
  return { emailed: true, notice: true };
}

export async function pendingInitialRecipients(product: { _id: unknown }) {
  const students = await Users.find({ 'cursosAdquiridos.productoId': product._id }).select('name email rol cursosAdquiridos');
  const invites = await PhysicalAssessmentMail.find({ productId: product._id, kind: 'week_0_invite' }).select('userId').lean();
  const invited = new Set(invites.map((mail) => String(mail.userId)));
  const completed = await PhysicalAssessment.find({ productId: product._id, moment: 'week_0', status: 'completed' }).select('userId').lean();
  const done = new Set(completed.map((attempt) => String(attempt.userId)));
  return students.filter((student) => (
    hasActiveAccess(student, product._id)
    && !invited.has(String(student._id))
    && !done.has(String(student._id))
  ));
}

export async function sendInitialToCurrentStudents(product: { _id: unknown; cursoConfig?: { slug?: string } }) {
  const recipients = await pendingInitialRecipients(product);
  let emailed = 0;
  for (const student of recipients) {
    const result = await inviteInitialAssessment(student, product);
    if (result.emailed) emailed += 1;
  }
  return { recipients: recipients.length, emailed };
}

export async function openNextAssessment(user: { _id: unknown; email?: string; name?: string; rol?: string; cursosAdquiridos?: unknown[] }, product: { _id: unknown; cursoConfig?: { slug?: string } }) {
  const definition = await ensureDefinition(product);
  if (!definition?.enabled) return { ok: false, error: 'La evaluación no está activa.' };
  const attempts = await PhysicalAssessment.find({ userId: user._id, productId: product._id }).lean();
  const manuals = await PhysicalAssessmentWindow.find({ userId: user._id, productId: product._id }).lean();
  const notices = await PhysicalAssessmentNotice.find({ userId: user._id, productId: product._id }).lean();
  const access = hasActiveAccess(user, product._id);
  const week0Activated = user.rol === 'Admin'
    || notices.some((notice) => notice.moment === 'week_0')
    || attempts.some((attempt) => attempt.moment === 'week_0');
  const windows = listWindows({
    attempts,
    week12AfterDays: definition.week12AfterDays,
    followUpAfterDays: definition.followUpAfterDays,
    manuals,
    hasAccess: access,
    week0Activated,
  });
  const open = windows.find((window) => window.open && !window.completed);
  if (open) {
    await deliverDueMails(user, product);
    return { ok: true, alreadyOpen: true, label: momentLabel(open.moment, open.sequence) };
  }
  const next = windows.find((window) => !window.completed);
  if (!next) return { ok: false, error: 'No hay una evaluación siguiente. El seguimiento pide acceso vigente.' };
  if (next.moment === 'week_0') {
    await inviteInitialAssessment(user, product);
    return { ok: true, label: 'Inicial' };
  }
  const now = new Date();
  await PhysicalAssessmentWindow.findOneAndUpdate(
    { userId: user._id, productId: product._id, moment: next.moment, sequence: next.sequence },
    { $set: { opensAt: now, manual: true } },
    { upsert: true }
  );
  await activateNotice(user._id, product._id, next.moment, next.sequence, now);
  await deliverDueMails(user, product, now);
  return { ok: true, label: momentLabel(next.moment, next.sequence) };
}

export async function runAssessmentMails({ productId, userId, now = new Date() }: { productId?: string; userId?: string; now?: Date } = {}) {
  const products = productId
    ? await Product.find({ _id: productId, tipo: 'curso' })
    : await Product.find({ tipo: 'curso', 'cursoConfig.slug': 'cuerpo-autonomo' });
  let checked = 0;
  let sent = 0;
  for (const product of products) {
    const definition = await ensureDefinition(product);
    if (!definition?.enabled) continue;
    const query: { _id?: string; 'cursosAdquiridos.productoId': unknown } = { 'cursosAdquiridos.productoId': product._id };
    if (userId) query._id = userId;
    const users = await Users.find(query).select('name email rol cursosAdquiridos');
    for (const user of users) {
      if (!hasActiveAccess(user, product._id, now)) continue;
      checked += 1;
      sent += await deliverDueMails(user, product, now);
    }
  }
  return { checked, sent };
}

export { shiftAssessmentClock };
