import EscuelaWelcomeMail from '../models/escuelaWelcomeMailModel';
import Users from '../models/userModel';
import School from '../models/schoolModel';
import EscuelaAccessInvite from '../models/escuelaAccessInviteModel';
import { EmailService, EmailType } from '../services/email/emailService';
import { ESCUELA_ONLINE_SLUG } from '../constants/escuelaAccess';
import { userHasEscuelaAssignment } from './escuelaAccessRules.mjs';

export type EscuelaWelcomeKind = 'invite' | 'welcome' | 'renewal';
export type EscuelaWelcomeTrigger = 'purchase' | 'grant' | 'bulk' | 'invite_applied' | 'manual_resend';

type AccessDates = {
  accessStartsAt?: Date | string | null;
  startsAt?: Date | string | null;
  assessmentOpensAt?: Date | string | null;
  expiresAt?: Date | string | null;
};

function origin() {
  return process.env.NEXT_PUBLIC_BASE_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000';
}

function formatDate(value?: Date | string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
}

function isFuture(value?: Date | string | null, now = new Date()) {
  if (!value) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.getTime() > now.getTime();
}

/** En desarrollo nunca sale un correo real. En producción hace falta activarlo a mano. */
export function escuelaWelcomeMailLive() {
  return (
    process.env.ESCUELA_WELCOME_MAIL_SEND === 'true'
    && process.env.NODE_ENV === 'production'
    && process.env.VERCEL_ENV === 'production'
  );
}

export function officialEscuelaCommunityUrl() {
  const value = String(process.env.ESCUELA_COMUNIDAD_URL || '').trim();
  return /^https:\/\//i.test(value) ? value : '';
}

export function buildEscuelaWelcomeDateLines(dates: AccessDates, now = new Date()) {
  const lines: string[] = [];
  if (isFuture(dates.accessStartsAt, now)) {
    lines.push(`Vas a poder entrar desde el ${formatDate(dates.accessStartsAt)}.`);
  } else if (dates.accessStartsAt) {
    lines.push(`Tu acceso ya está habilitado.`);
  }
  if (dates.startsAt) {
    lines.push(
      isFuture(dates.startsAt, now)
        ? `El entrenamiento empieza el ${formatDate(dates.startsAt)}.`
        : `El entrenamiento empezó el ${formatDate(dates.startsAt)}.`
    );
  }
  if (dates.assessmentOpensAt) {
    if (isFuture(dates.assessmentOpensAt, now)) {
      lines.push(`La evaluación inicial se abre el ${formatDate(dates.assessmentOpensAt)}.`);
    } else if (isFuture(dates.startsAt, now) || isFuture(dates.accessStartsAt, now)) {
      lines.push('La evaluación inicial ya está disponible, aunque el entrenamiento todavía no haya empezado.');
    } else {
      lines.push('La evaluación inicial ya está disponible.');
    }
  }
  if (dates.expiresAt) {
    lines.push(`El acceso dura hasta el ${formatDate(dates.expiresAt)}.`);
  } else {
    lines.push('El acceso no tiene fecha de vencimiento.');
  }
  return lines;
}

export function buildEscuelaWelcomePayload(input: {
  kind: EscuelaWelcomeKind;
  email: string;
  name?: string;
  dates?: AccessDates;
}) {
  const base = origin().replace(/\/$/, '');
  return {
    kind: input.kind,
    email: input.email,
    name: input.name || '',
    escuelaUrl: `${base}/escuela`,
    loginUrl: `${base}/iniciar-sesion`,
    registerUrl: `${base}/registro`,
    evaluacionUrl: `${base}/escuela/evaluacion`,
    communityUrl: officialEscuelaCommunityUrl(),
    dateLines: buildEscuelaWelcomeDateLines(input.dates || {}),
  };
}

export function renderEscuelaWelcomeHtml(input: {
  kind: EscuelaWelcomeKind;
  email: string;
  name?: string;
  dates?: AccessDates;
}) {
  return EmailService.renderTemplate(EmailType.WELCOME_ESCUELA, buildEscuelaWelcomePayload(input));
}

function subjectFor(kind: EscuelaWelcomeKind) {
  if (kind === 'invite') return 'Tu lugar en la Escuela de Movimiento';
  if (kind === 'renewal') return 'Tu acceso a la Escuela se renovó';
  return 'Bienvenido a la Escuela de Movimiento';
}

async function loadSchool() {
  return School.findOne({ slug: ESCUELA_ONLINE_SLUG }).select('_id').lean();
}

async function deliver(mailId: unknown, payload: ReturnType<typeof buildEscuelaWelcomePayload>) {
  const html = EmailService.renderTemplate(EmailType.WELCOME_ESCUELA, payload);
  const subject = subjectFor(payload.kind);
  const now = new Date();

  if (!escuelaWelcomeMailLive()) {
    await EscuelaWelcomeMail.updateOne(
      { _id: mailId },
      {
        $set: {
          status: 'dry_run',
          subject,
          html,
          error: '',
          sentAt: now,
          lastAttemptAt: now,
        },
        $inc: { attempts: 1 },
      }
    );
    console.info('[escuela welcome dry-run]', { to: payload.email, kind: payload.kind, subject });
    return { ok: true as const, status: 'dry_run' as const, html, subject };
  }

  try {
    const result = await EmailService.getInstance().sendWelcomeEscuela(payload);
    if (!result.success) {
      await EscuelaWelcomeMail.updateOne(
        { _id: mailId },
        {
          $set: {
            status: 'failed',
            subject,
            html,
            error: result.error || result.message || 'No se pudo enviar',
            lastAttemptAt: now,
          },
          $inc: { attempts: 1 },
        }
      );
      return { ok: false as const, status: 'failed' as const, html, subject };
    }
    await EscuelaWelcomeMail.updateOne(
      { _id: mailId },
      {
        $set: {
          status: 'sent',
          subject,
          html,
          error: '',
          sentAt: now,
          lastAttemptAt: now,
        },
        $inc: { attempts: 1 },
      }
    );
    return { ok: true as const, status: 'sent' as const, html, subject };
  } catch (error) {
    await EscuelaWelcomeMail.updateOne(
      { _id: mailId },
      {
        $set: {
          status: 'failed',
          subject,
          html,
          error: error instanceof Error ? error.message : 'No se pudo enviar',
          lastAttemptAt: now,
        },
        $inc: { attempts: 1 },
      }
    );
    return { ok: false as const, status: 'failed' as const, html, subject };
  }
}

async function claimMail(input: {
  activationKey: string;
  email: string;
  userId?: unknown;
  escuelaId: unknown;
  inviteId?: unknown;
  kind: EscuelaWelcomeKind;
  trigger: EscuelaWelcomeTrigger;
  force?: boolean;
}) {
  const existing = await EscuelaWelcomeMail.findOne({ activationKey: input.activationKey });
  if (existing && !input.force && (existing.status === 'sent' || existing.status === 'dry_run')) {
    return { mail: existing, duplicate: true as const };
  }
  if (existing) {
    existing.trigger = input.force ? 'manual_resend' : existing.trigger;
    existing.status = 'pending';
    existing.email = input.email;
    await existing.save();
    return { mail: existing, duplicate: false as const };
  }
  try {
    const mail = await EscuelaWelcomeMail.create({
      activationKey: input.activationKey,
      email: input.email,
      userId: input.userId || null,
      escuelaId: input.escuelaId,
      inviteId: input.inviteId || null,
      kind: input.kind,
      trigger: input.trigger,
      status: 'pending',
    });
    return { mail, duplicate: false as const };
  } catch (error) {
    const raced = await EscuelaWelcomeMail.findOne({ activationKey: input.activationKey });
    if (raced) return { mail: raced, duplicate: true as const };
    throw error;
  }
}

export async function sendEscuelaWelcomeForUser(input: {
  userId: unknown;
  kind?: EscuelaWelcomeKind;
  trigger: EscuelaWelcomeTrigger;
  force?: boolean;
}) {
  const school = await loadSchool();
  if (!school) return { ok: false as const, skipped: true, reason: 'school_not_found' };
  const user = await Users.findById(input.userId).select('name email escuelasAdquiridas');
  if (!user?.email) return { ok: false as const, skipped: true, reason: 'user_not_found' };
  if (!userHasEscuelaAssignment(user)) {
    return { ok: false as const, skipped: true, reason: 'no_access' };
  }

  const entries = (user.escuelasAdquiridas || []).filter(
    (entry: { escuelaId?: unknown; status?: string }) =>
      String(entry?.escuelaId || '') === String(school._id) && (entry.status ?? 'active') === 'active'
  );
  const latest = entries[entries.length - 1];
  if (!latest) return { ok: false as const, skipped: true, reason: 'no_access' };

  const kind = input.kind === 'renewal' ? 'renewal' : 'welcome';
  const activationKey = `${kind}:${String(user._id)}:${String(school._id)}:${String(latest.transaccionId || latest.fechaInscripcion || '')}`;
  const claimed = await claimMail({
    activationKey,
    email: String(user.email).toLowerCase(),
    userId: user._id,
    escuelaId: school._id,
    kind,
    trigger: input.trigger,
    force: input.force,
  });
  if (claimed.duplicate) {
    return { ok: true as const, duplicate: true, status: claimed.mail.status, email: user.email };
  }

  const delivered = await deliver(
    claimed.mail._id,
    buildEscuelaWelcomePayload({
      kind,
      email: String(user.email).toLowerCase(),
      name: user.name || '',
      dates: latest,
    })
  );
  return { ...delivered, duplicate: false, email: user.email };
}

export async function sendEscuelaInviteMail(input: {
  inviteId: unknown;
  trigger: EscuelaWelcomeTrigger;
  force?: boolean;
}) {
  const invite = await EscuelaAccessInvite.findById(input.inviteId);
  if (!invite || invite.status !== 'pending') {
    return { ok: false as const, skipped: true, reason: 'invite_not_pending' };
  }
  const claimed = await claimMail({
    activationKey: `invite:${String(invite._id)}`,
    email: String(invite.email).toLowerCase(),
    escuelaId: invite.escuelaId,
    inviteId: invite._id,
    kind: 'invite',
    trigger: input.trigger,
    force: input.force,
  });
  if (claimed.duplicate) {
    return { ok: true as const, duplicate: true, status: claimed.mail.status, email: invite.email };
  }
  const delivered = await deliver(
    claimed.mail._id,
    buildEscuelaWelcomePayload({
      kind: 'invite',
      email: String(invite.email).toLowerCase(),
      dates: invite,
    })
  );
  return { ...delivered, duplicate: false, email: invite.email };
}

export async function retryFailedEscuelaWelcome(userId: unknown) {
  const school = await loadSchool();
  if (!school) return { ok: false as const, skipped: true };
  const failed = await EscuelaWelcomeMail.findOne({
    userId,
    escuelaId: school._id,
    kind: { $in: ['welcome', 'renewal'] },
    status: 'failed',
  }).sort({ updatedAt: -1 });
  if (!failed) return { ok: true as const, skipped: true };
  return sendEscuelaWelcomeForUser({
    userId,
    kind: failed.kind === 'renewal' ? 'renewal' : 'welcome',
    trigger: failed.trigger === 'purchase' ? 'purchase' : 'grant',
    force: true,
  });
}

export async function latestEscuelaWelcomeMail(email: string) {
  const school = await loadSchool();
  if (!school) return null;
  return EscuelaWelcomeMail.findOne({
    email: String(email || '').trim().toLowerCase(),
    escuelaId: school._id,
  }).sort({ createdAt: -1 }).lean();
}

export async function resendEscuelaWelcomeByEmail(emailRaw: string) {
  const email = String(emailRaw || '').trim().toLowerCase();
  const school = await loadSchool();
  if (!school || !email) return { ok: false as const, code: 'invalid' as const };

  const user = await Users.findOne({ email: { $regex: `^${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } });
  if (user) {
    if (!userHasEscuelaAssignment(user)) {
      return { ok: false as const, code: 'no_access' as const };
    }
    const previous = (user.escuelasAdquiridas || []).filter(
      (entry: { escuelaId?: unknown }) => String(entry?.escuelaId || '') === String(school._id)
    );
    const kind = previous.length > 1 ? 'renewal' : 'welcome';
    const sent = await sendEscuelaWelcomeForUser({
      userId: user._id,
      kind,
      trigger: 'manual_resend',
      force: true,
    });
    return { ok: true as const, ...sent };
  }

  const invite = await EscuelaAccessInvite.findOne({
    email,
    escuelaId: school._id,
    status: 'pending',
  });
  if (!invite) return { ok: false as const, code: 'not_found' as const };
  const sent = await sendEscuelaInviteMail({
    inviteId: invite._id,
    trigger: 'manual_resend',
    force: true,
  });
  return { ok: true as const, ...sent };
}
