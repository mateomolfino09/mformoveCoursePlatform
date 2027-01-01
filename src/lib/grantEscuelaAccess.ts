import mongoose from 'mongoose';
import Users from '../models/userModel';
import School from '../models/schoolModel';
import EscuelaAccessInvite from '../models/escuelaAccessInviteModel';
import { ESCUELA_ONLINE_SLUG } from '../constants/escuelaAccess';
import { userHasEscuelaAssignment, userHasEscuelaMembership } from './escuelaAccessRules.mjs';
import {
  isEscuelaDurationKind,
  resolveEscuelaAccessWindow,
  type EscuelaDurationKind,
} from './escuelaAccessDuration';
import { enableEscuelaInitialAssessment } from './physicalAssessment/enableEscuelaAssessment';
import {
  latestEscuelaWelcomeMail,
  retryFailedEscuelaWelcome,
  sendEscuelaInviteMail,
  sendEscuelaWelcomeForUser,
  type EscuelaWelcomeTrigger,
} from './escuelaWelcomeMail';

export type EscuelaAccessSource = 'manual' | 'acuerdo_historico';

export type GrantEscuelaAccessInput = {
  email: string;
  durationKind: EscuelaDurationKind;
  startsAt?: Date | string | null;
  expiresAt?: Date | string | null;
  accessStartsAt?: Date | string | null;
  assessmentOpensAt?: Date | string | null;
  source: EscuelaAccessSource;
  grantedByAdminId: string;
  sendMail?: boolean;
  mailKind?: 'welcome' | 'renewal';
  mailTrigger?: EscuelaWelcomeTrigger;
};

type EscuelaEntry = {
  escuelaId?: { toString(): string } | string;
  startsAt?: Date | string | null;
  accessStartsAt?: Date | string | null;
  assessmentOpensAt?: Date | string | null;
  fechaInscripcion?: Date | string | null;
  expiresAt?: Date | string | null;
  status?: string;
  source?: string;
  durationKind?: string;
  metodoPago?: string;
  transaccionId?: string;
  cohorte?: string;
};

function latestEscuelaEntry(user: { escuelasAdquiridas?: EscuelaEntry[] }, escuelaId: string) {
  const entries = (user.escuelasAdquiridas || []).filter(
    (entry) => String(entry?.escuelaId || '') === escuelaId
  );
  return entries[entries.length - 1] || null;
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeEscuelaEmail(value: unknown) {
  return String(value || '')
    .trim()
    .toLowerCase();
}

export function parseEscuelaEmailList(raw: unknown) {
  const text = Array.isArray(raw) ? raw.join('\n') : String(raw || '');
  const seen = new Set<string>();
  const emails: string[] = [];
  const invalid: string[] = [];
  for (const token of text.split(/[\s,;]+/)) {
    const email = normalizeEscuelaEmail(token);
    if (!email) continue;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      invalid.push(token.trim());
      continue;
    }
    if (seen.has(email)) continue;
    seen.add(email);
    emails.push(email);
  }
  return { emails, invalid };
}

async function findUserByEmail(email: string) {
  const normalized = normalizeEscuelaEmail(email);
  if (!normalized) return null;
  return Users.findOne({
    email: { $regex: `^${escapeRegex(normalized)}$`, $options: 'i' },
  });
}

async function pendingInviteForEmail(email: string, escuelaId: string) {
  return EscuelaAccessInvite.findOne({
    email: normalizeEscuelaEmail(email),
    escuelaId,
    status: 'pending',
  });
}

function serializeEntry(entry: EscuelaEntry | null) {
  if (!entry) return null;
  return {
    startsAt: entry.startsAt || entry.fechaInscripcion || null,
    accessStartsAt: entry.accessStartsAt || entry.startsAt || entry.fechaInscripcion || null,
    assessmentOpensAt: entry.assessmentOpensAt || entry.accessStartsAt || entry.startsAt || null,
    expiresAt: entry.expiresAt || null,
    status: entry.status || 'active',
    source: entry.source || null,
    durationKind: entry.durationKind || null,
    metodoPago: entry.metodoPago || null,
    transaccionId: entry.transaccionId || null,
    cohorte: entry.cohorte || null,
  };
}

export async function loadEscuelaForGrant() {
  return School.findOne({ slug: ESCUELA_ONLINE_SLUG }).select('_id nombre slug oferta').lean();
}

export async function lookupEscuelaAccessByEmail(email: string) {
  const school = await loadEscuelaForGrant();
  if (!school) return { school: null, user: null, access: null };

  const user = await findUserByEmail(email);
  if (!user) {
    const pending = await pendingInviteForEmail(email, String(school._id));
    const welcomeMail = email ? await latestEscuelaWelcomeMail(email) : null;
    return {
      school: { id: String(school._id), nombre: school.nombre, slug: school.slug },
      user: null,
      access: null,
      pendingInvite: pending
        ? {
            durationKind: pending.durationKind,
            startsAt: pending.startsAt,
            accessStartsAt: pending.accessStartsAt || pending.startsAt,
            assessmentOpensAt: pending.assessmentOpensAt || pending.accessStartsAt || pending.startsAt,
            expiresAt: pending.expiresAt,
            source: pending.source,
          }
        : null,
      welcomeMail: serializeWelcomeMail(welcomeMail),
    };
  }

  const escuelaId = String(school._id);
  const latest = latestEscuelaEntry(user as { escuelasAdquiridas?: EscuelaEntry[] }, escuelaId);
  const vigente = userHasEscuelaMembership(user);
  const assigned = userHasEscuelaAssignment(user);
  const welcomeMail = await latestEscuelaWelcomeMail((user as { email: string }).email);

  return {
    school: { id: escuelaId, nombre: school.nombre, slug: school.slug },
    user: {
      id: String((user as { _id: { toString(): string } })._id),
      name: (user as { name?: string }).name || '',
      email: (user as { email: string }).email,
    },
    access: {
      vigente,
      assigned,
      latest: serializeEntry(latest),
    },
    pendingInvite: null,
    welcomeMail: serializeWelcomeMail(welcomeMail),
  };
}

function serializeWelcomeMail(mail: {
  kind?: string;
  status?: string;
  email?: string;
  sentAt?: Date | string | null;
  lastAttemptAt?: Date | string | null;
  error?: string;
} | null) {
  if (!mail) return null;
  return {
    kind: mail.kind || null,
    status: mail.status || null,
    email: mail.email || null,
    sentAt: mail.sentAt || null,
    lastAttemptAt: mail.lastAttemptAt || null,
    error: mail.error || '',
  };
}

async function maybeSendWelcomeAfterGrant(input: {
  userId: string;
  sendMail?: boolean;
  mailKind?: 'welcome' | 'renewal';
  mailTrigger?: EscuelaWelcomeTrigger;
  alreadyHadAccess?: boolean;
}) {
  if (input.sendMail === false) return null;
  try {
    if (input.alreadyHadAccess) {
      return await retryFailedEscuelaWelcome(input.userId);
    }
    return await sendEscuelaWelcomeForUser({
      userId: input.userId,
      kind: input.mailKind === 'renewal' ? 'renewal' : 'welcome',
      trigger: input.mailTrigger || 'grant',
    });
  } catch (error) {
    console.error('[grantEscuelaAccess] mail de bienvenida', error);
    return { ok: false as const, status: 'failed' as const };
  }
}

export async function grantEscuelaAccessToEmail(input: GrantEscuelaAccessInput) {
  const email = input.email.trim().toLowerCase();
  if (!isEscuelaDurationKind(input.durationKind)) {
    return { ok: false as const, code: 'invalid_duration' as const };
  }

  const school = await loadEscuelaForGrant();
  if (!school) return { ok: false as const, code: 'school_not_found' as const };

  const user = await findUserByEmail(email);
  if (!user) return { ok: false as const, code: 'user_not_found' as const };

  if (userHasEscuelaAssignment(user)) {
    await enableEscuelaInitialAssessment(user._id).catch((error) => {
      console.error('[grantEscuelaAccess] evaluación inicial', error);
    });
    const mail = await maybeSendWelcomeAfterGrant({
      userId: user._id.toString(),
      sendMail: input.sendMail,
      alreadyHadAccess: true,
    });
    return {
      ok: true as const,
      alreadyHadAccess: true,
      userId: user._id.toString(),
      email: user.email,
      escuelaId: String(school._id),
      expiresAt: latestEscuelaEntry(user, String(school._id))?.expiresAt || null,
      mail,
    };
  }

  let window;
  try {
    window = resolveEscuelaAccessWindow({
      durationKind: input.durationKind,
      startsAt: input.startsAt,
      expiresAt: input.expiresAt,
      accessStartsAt: input.accessStartsAt,
      assessmentOpensAt: input.assessmentOpensAt,
    });
  } catch (error) {
    return {
      ok: false as const,
      code: 'invalid_dates' as const,
      message: error instanceof Error ? error.message : 'Fechas inválidas',
    };
  }

  const now = new Date();
  user.escuelasAdquiridas = user.escuelasAdquiridas || [];
  user.escuelasAdquiridas.push({
    escuelaId: school._id,
    fechaInscripcion: now,
    startsAt: window.startsAt,
    accessStartsAt: window.accessStartsAt,
    assessmentOpensAt: window.assessmentOpensAt,
    metodoPago: 'gratis',
    transaccionId: `manual-escuela:${input.grantedByAdminId}:${now.getTime()}`,
    monto: 0,
    moneda: 'USD',
    source: input.source,
    durationKind: input.durationKind,
    cohorte: school.oferta?.cohorte || '',
    grantedByAdminId: new mongoose.Types.ObjectId(input.grantedByAdminId),
    status: 'active',
    expiresAt: window.expiresAt,
  });
  await user.save();
  await EscuelaAccessInvite.updateMany(
    { email, escuelaId: school._id, status: 'pending' },
    { $set: { status: 'applied', appliedUserId: user._id, appliedAt: now } }
  );
  await enableEscuelaInitialAssessment(user._id).catch((error) => {
    console.error('[grantEscuelaAccess] evaluación inicial', error);
  });

  const mail = await maybeSendWelcomeAfterGrant({
    userId: user._id.toString(),
    sendMail: input.sendMail,
    mailKind: input.mailKind,
    mailTrigger: input.mailTrigger,
  });

  return {
    ok: true as const,
    alreadyHadAccess: false,
    userId: user._id.toString(),
    email: user.email,
    escuelaId: String(school._id),
    expiresAt: window.expiresAt,
    startsAt: window.startsAt,
    accessStartsAt: window.accessStartsAt,
    assessmentOpensAt: window.assessmentOpensAt,
    mail,
  };
}

export async function extendEscuelaAccessByEmail(input: {
  email: string;
  expiresAt?: Date | string | null;
  durationKind?: EscuelaDurationKind;
}) {
  const email = input.email.trim().toLowerCase();
  const school = await loadEscuelaForGrant();
  if (!school) return { ok: false as const, code: 'school_not_found' as const };

  const user = await findUserByEmail(email);
  if (!user) return { ok: false as const, code: 'user_not_found' as const };

  const escuelaId = String(school._id);
  const entries = (user.escuelasAdquiridas || []).filter(
    (entry: EscuelaEntry) => String(entry?.escuelaId || '') === escuelaId
  );
  const latest = entries[entries.length - 1];
  if (!latest || latest.status === 'revoked') {
    return { ok: false as const, code: 'no_access' as const };
  }

  const startsAt = latest.startsAt || latest.fechaInscripcion || new Date();
  const durationKind = isEscuelaDurationKind(input.durationKind)
    ? input.durationKind
    : isEscuelaDurationKind(latest.durationKind)
      ? latest.durationKind
      : 'personalizada';

  let window;
  try {
    window = resolveEscuelaAccessWindow({
      durationKind: input.expiresAt ? 'personalizada' : durationKind,
      startsAt,
      expiresAt: input.expiresAt ?? latest.expiresAt,
    });
  } catch (error) {
    return {
      ok: false as const,
      code: 'invalid_dates' as const,
      message: error instanceof Error ? error.message : 'Fechas inválidas',
    };
  }

  latest.status = 'active';
  latest.expiresAt = window.expiresAt;
  if (input.durationKind && isEscuelaDurationKind(input.durationKind)) {
    latest.durationKind = input.durationKind;
  }
  await user.save();

  return {
    ok: true as const,
    userId: user._id.toString(),
    email: user.email,
    expiresAt: window.expiresAt,
  };
}

export async function renewEscuelaAccessByEmail(input: GrantEscuelaAccessInput) {
  const email = input.email.trim().toLowerCase();
  const school = await loadEscuelaForGrant();
  if (!school) return { ok: false as const, code: 'school_not_found' as const };

  const user = await findUserByEmail(email);
  if (!user) return { ok: false as const, code: 'user_not_found' as const };

  const escuelaId = String(school._id);
  const previous = (user.escuelasAdquiridas || []).filter(
    (entry: EscuelaEntry) =>
      String(entry?.escuelaId || '') === escuelaId && (entry.status ?? 'active') === 'active'
  );
  for (const entry of previous) {
    entry.status = 'expired';
  }
  await user.save();

  const granted = await grantEscuelaAccessToEmail({
    ...input,
    mailKind: 'renewal',
    mailTrigger: input.mailTrigger || 'grant',
  });
  if (!granted.ok) {
    for (const entry of previous) {
      entry.status = 'active';
    }
    await user.save();
  }
  return granted;
}

export async function revokeEscuelaAccessByEmail(emailRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  const school = await loadEscuelaForGrant();
  if (!school) return { ok: false as const, code: 'school_not_found' as const };

  const user = await findUserByEmail(email);
  if (!user) return { ok: false as const, code: 'user_not_found' as const };

  const escuelaId = String(school._id);
  let revokedCount = 0;
  for (const entry of user.escuelasAdquiridas || []) {
    if (String(entry?.escuelaId || '') !== escuelaId) continue;
    if ((entry.status ?? 'active') !== 'active') continue;
    entry.status = 'revoked';
    revokedCount += 1;
  }

  if (revokedCount === 0) {
    return {
      ok: true as const,
      alreadyWithoutAccess: true,
      email: user.email,
    };
  }

  await user.save();
  return {
    ok: true as const,
    alreadyWithoutAccess: false,
    email: user.email,
    revokedCount,
  };
}

export type BulkEscuelaPreviewRow = {
  email: string;
  status:
    | 'ready'
    | 'already_has_access'
    | 'missing_account'
    | 'pending_invite'
    | 'invalid';
  name?: string;
  userId?: string;
  vigente?: boolean;
  latest?: ReturnType<typeof serializeEntry>;
  message: string;
};

export async function previewBulkEscuelaAccess(input: {
  emailsRaw: unknown;
  durationKind: EscuelaDurationKind;
  startsAt?: Date | string | null;
  expiresAt?: Date | string | null;
  accessStartsAt?: Date | string | null;
  assessmentOpensAt?: Date | string | null;
}) {
  const school = await loadEscuelaForGrant();
  if (!school) return { ok: false as const, code: 'school_not_found' as const };
  if (!isEscuelaDurationKind(input.durationKind)) {
    return { ok: false as const, code: 'invalid_duration' as const };
  }

  let window;
  try {
    window = resolveEscuelaAccessWindow({
      durationKind: input.durationKind,
      startsAt: input.startsAt,
      expiresAt: input.expiresAt,
      accessStartsAt: input.accessStartsAt,
      assessmentOpensAt: input.assessmentOpensAt,
    });
  } catch (error) {
    return {
      ok: false as const,
      code: 'invalid_dates' as const,
      message: error instanceof Error ? error.message : 'Fechas inválidas',
    };
  }

  const parsed = parseEscuelaEmailList(input.emailsRaw);
  const escuelaId = String(school._id);
  const rows: BulkEscuelaPreviewRow[] = [];

  for (const token of parsed.invalid) {
    rows.push({
      email: token,
      status: 'invalid',
      message: 'Ese texto no es un email válido.',
    });
  }

  for (const email of parsed.emails) {
    const user = await findUserByEmail(email);
    if (!user) {
      const pending = await pendingInviteForEmail(email, escuelaId);
      rows.push({
        email,
        status: pending ? 'pending_invite' : 'missing_account',
        message: pending
          ? 'Todavía no hay cuenta. Ya hay una invitación pendiente para este email.'
          : 'Todavía no hay cuenta. Se va a dejar una invitación pendiente, sin crear usuario ni compra.',
      });
      continue;
    }

    const latest = latestEscuelaEntry(user, escuelaId);
    const vigente = userHasEscuelaMembership(user);
    const assigned = userHasEscuelaAssignment(user);
    if (assigned) {
      rows.push({
        email: user.email,
        status: 'already_has_access',
        name: user.name || '',
        userId: user._id.toString(),
        vigente,
        latest: serializeEntry(latest),
        message: vigente
          ? 'Ya tiene acceso vigente. No se modifica el acceso histórico.'
          : 'Ya tiene un acceso asignado que todavía no empezó. No se modifica el acceso histórico.',
      });
      continue;
    }

    rows.push({
      email: user.email,
      status: 'ready',
      name: user.name || '',
      userId: user._id.toString(),
      vigente: false,
      latest: serializeEntry(latest),
      message: latest
        ? 'Tiene un acceso anterior. Se va a agregar un acceso nuevo, sin reescribir el historial.'
        : 'Cuenta encontrada. Se le puede otorgar Escuela.',
    });
  }

  return {
    ok: true as const,
    school: { id: escuelaId, nombre: school.nombre, slug: school.slug },
    window,
    durationKind: input.durationKind,
    rows,
    summary: {
      total: rows.length,
      ready: rows.filter((row) => row.status === 'ready').length,
      alreadyHasAccess: rows.filter((row) => row.status === 'already_has_access').length,
      missingAccount: rows.filter((row) => row.status === 'missing_account').length,
      pendingInvite: rows.filter((row) => row.status === 'pending_invite').length,
      invalid: rows.filter((row) => row.status === 'invalid').length,
    },
  };
}

export async function applyBulkEscuelaAccess(input: {
  emailsRaw: unknown;
  durationKind: EscuelaDurationKind;
  startsAt?: Date | string | null;
  expiresAt?: Date | string | null;
  accessStartsAt?: Date | string | null;
  assessmentOpensAt?: Date | string | null;
  source: EscuelaAccessSource;
  grantedByAdminId: string;
  sendMail?: boolean;
}) {
  const preview = await previewBulkEscuelaAccess(input);
  if (!preview.ok) return preview;

  const results: Array<{
    email: string;
    status: string;
    ok: boolean;
    message: string;
  }> = [];

  for (const row of preview.rows) {
    if (row.status === 'invalid') {
      results.push({ email: row.email, status: 'invalid', ok: false, message: row.message });
      continue;
    }
    if (row.status === 'already_has_access') {
      results.push({
        email: row.email,
        status: 'already_has_access',
        ok: true,
        message: row.message,
      });
      continue;
    }
    if (row.status === 'ready') {
      const granted = await grantEscuelaAccessToEmail({
        email: row.email,
        durationKind: input.durationKind,
        startsAt: input.startsAt,
        expiresAt: input.expiresAt,
        accessStartsAt: input.accessStartsAt,
        assessmentOpensAt: input.assessmentOpensAt,
        source: input.source,
        grantedByAdminId: input.grantedByAdminId,
        sendMail: input.sendMail !== false,
        mailTrigger: 'bulk',
      });
      if (!granted.ok) {
        results.push({
          email: row.email,
          status: 'error',
          ok: false,
          message: granted.code === 'invalid_dates' ? granted.message || 'Fechas inválidas' : 'No se pudo otorgar el acceso.',
        });
        continue;
      }
      const mailNote = mailResultNote(granted.mail, input.sendMail !== false);
      results.push({
        email: granted.email,
        status: granted.alreadyHadAccess ? 'already_has_access' : 'granted',
        ok: true,
        message: granted.alreadyHadAccess
          ? 'Ya tenía acceso vigente. No se modificó.'
          : `Acceso otorgado. Evaluación inicial habilitada.${mailNote}`,
      });
      continue;
    }

    const invite = await upsertPendingInvite({
      email: row.email,
      durationKind: input.durationKind,
      startsAt: preview.window.startsAt,
      accessStartsAt: preview.window.accessStartsAt,
      assessmentOpensAt: preview.window.assessmentOpensAt,
      expiresAt: preview.window.expiresAt,
      source: input.source,
      grantedByAdminId: input.grantedByAdminId,
      escuelaId: preview.school.id,
    });
    let mail = null;
    if (input.sendMail !== false) {
      mail = await sendEscuelaInviteMail({
        inviteId: invite.invite._id,
        trigger: 'bulk',
      }).catch((error) => {
        console.error('[grantEscuelaAccess] mail de invitación masiva', error);
        return { ok: false as const, status: 'failed' as const };
      });
    }
    results.push({
      email: row.email,
      status: invite.created ? 'invite_created' : 'pending_invite',
      ok: true,
      message: invite.created
        ? `Invitación pendiente guardada. No se creó cuenta ni compra.${mailResultNote(mail, input.sendMail !== false)}`
        : `Ya había una invitación pendiente. No se duplicó.${mailResultNote(mail, input.sendMail !== false)}`,
    });
  }

  return {
    ok: true as const,
    window: preview.window,
    results,
    summary: {
      granted: results.filter((item) => item.status === 'granted').length,
      alreadyHasAccess: results.filter((item) => item.status === 'already_has_access').length,
      invites: results.filter((item) => item.status === 'invite_created' || item.status === 'pending_invite').length,
      errors: results.filter((item) => !item.ok).length,
    },
  };
}

async function upsertPendingInvite(input: {
  email: string;
  escuelaId: string;
  durationKind: EscuelaDurationKind;
  startsAt: Date;
  accessStartsAt: Date;
  assessmentOpensAt: Date;
  expiresAt: Date | null;
  source: EscuelaAccessSource;
  grantedByAdminId: string;
}) {
  const email = normalizeEscuelaEmail(input.email);
  const existing = await pendingInviteForEmail(email, input.escuelaId);
  if (existing) return { created: false, invite: existing };
  const invite = await EscuelaAccessInvite.create({
    email,
    escuelaId: input.escuelaId,
    durationKind: input.durationKind,
    startsAt: input.startsAt,
    accessStartsAt: input.accessStartsAt,
    assessmentOpensAt: input.assessmentOpensAt,
    expiresAt: input.expiresAt,
    source: input.source,
    status: 'pending',
    grantedByAdminId: input.grantedByAdminId,
  });
  return { created: true, invite };
}

export async function inviteEscuelaAccessByEmail(input: GrantEscuelaAccessInput) {
  const email = normalizeEscuelaEmail(input.email);
  if (!email) return { ok: false as const, code: 'invalid_email' as const };
  if (!isEscuelaDurationKind(input.durationKind)) {
    return { ok: false as const, code: 'invalid_duration' as const };
  }
  const school = await loadEscuelaForGrant();
  if (!school) return { ok: false as const, code: 'school_not_found' as const };
  const user = await findUserByEmail(email);
  if (user) return { ok: false as const, code: 'user_exists' as const };

  let window;
  try {
    window = resolveEscuelaAccessWindow({
      durationKind: input.durationKind,
      startsAt: input.startsAt,
      expiresAt: input.expiresAt,
      accessStartsAt: input.accessStartsAt,
      assessmentOpensAt: input.assessmentOpensAt,
    });
  } catch (error) {
    return {
      ok: false as const,
      code: 'invalid_dates' as const,
      message: error instanceof Error ? error.message : 'Fechas inválidas',
    };
  }

  const invite = await upsertPendingInvite({
    email,
    durationKind: input.durationKind,
    startsAt: window.startsAt,
    accessStartsAt: window.accessStartsAt,
    assessmentOpensAt: window.assessmentOpensAt,
    expiresAt: window.expiresAt,
    source: input.source,
    grantedByAdminId: input.grantedByAdminId,
    escuelaId: String(school._id),
  });
  let mail = null;
  if (input.sendMail !== false) {
    mail = await sendEscuelaInviteMail({
      inviteId: invite.invite._id,
      trigger: input.mailTrigger || 'grant',
    }).catch((error) => {
      console.error('[grantEscuelaAccess] mail de invitación', error);
      return { ok: false as const, status: 'failed' as const };
    });
  }
  return {
    ok: true as const,
    created: invite.created,
    email,
    inviteId: String(invite.invite._id),
    startsAt: window.startsAt,
    accessStartsAt: window.accessStartsAt,
    assessmentOpensAt: window.assessmentOpensAt,
    expiresAt: window.expiresAt,
    mail,
  };
}

function mailResultNote(
  mail: { status?: string; duplicate?: boolean; skipped?: boolean } | null | undefined,
  requested: boolean
) {
  if (!requested) return ' Sin mail.';
  if (!mail) return '';
  if (mail.duplicate) return ' El mail ya estaba registrado; no se duplicó.';
  if (mail.status === 'dry_run') return ' Mail registrado en modo prueba, sin envío real.';
  if (mail.status === 'sent') return ' Mail enviado.';
  if (mail.status === 'failed') return ' El mail no se pudo enviar. Se puede reintentar.';
  if (mail.skipped) return '';
  return '';
}

export async function applyPendingEscuelaInvitesForUser(user: {
  _id: { toString(): string };
  email?: string;
}) {
  const email = normalizeEscuelaEmail(user?.email);
  if (!email || !user?._id) return { applied: 0 };
  const invites = await EscuelaAccessInvite.find({ email, status: 'pending' });
  let applied = 0;
  for (const invite of invites) {
    const granted = await grantEscuelaAccessToEmail({
      email,
      durationKind: invite.durationKind,
      startsAt: invite.startsAt,
      expiresAt: invite.expiresAt,
      accessStartsAt: invite.accessStartsAt,
      assessmentOpensAt: invite.assessmentOpensAt,
      source: invite.source === 'acuerdo_historico' ? 'acuerdo_historico' : 'manual',
      grantedByAdminId: String(invite.grantedByAdminId || user._id),
      sendMail: true,
      mailTrigger: 'invite_applied',
    });
    if (!granted.ok) continue;
    invite.status = 'applied';
    invite.appliedUserId = user._id;
    invite.appliedAt = new Date();
    await invite.save();
    applied += 1;
  }
  return { applied };
}
