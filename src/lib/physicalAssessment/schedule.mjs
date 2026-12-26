import { addDays } from './compare.mjs';

export const REMINDER_DAYS = 7;

export function momentLabel(moment, sequence = 0) {
  if (moment === 'week_0') return 'Inicial';
  if (moment === 'week_12') return 'Semana 12';
  return `Seguimiento ${sequence || 1}`;
}

function attemptOf(attempts, moment, sequence) {
  return (attempts || []).find((item) => item.moment === moment && Number(item.sequence || 0) === Number(sequence || 0));
}

function earlier(left, right) {
  if (!left) return right || null;
  if (!right) return left;
  return new Date(left).getTime() <= new Date(right).getTime() ? new Date(left) : new Date(right);
}

function manualOpen(manuals, moment, sequence) {
  const found = (manuals || []).find((item) => item.moment === moment && Number(item.sequence || 0) === Number(sequence || 0));
  return found?.opensAt ? new Date(found.opensAt) : null;
}

export function listWindows({
  attempts = [],
  week12AfterDays = 84,
  followUpAfterDays = 84,
  manuals = [],
  now = new Date(),
  hasAccess = false,
  week0Activated = false,
  formationStartsAt = null,
  assessmentOpensAt = null,
}) {
  const week0 = attemptOf(attempts, 'week_0', 0);
  const week0Done = week0?.status === 'completed' && week0.completedAt ? new Date(week0.completedAt) : null;
  const assessmentReady = !assessmentOpensAt || new Date(assessmentOpensAt).getTime() <= now.getTime();
  const windows = [{
    moment: 'week_0',
    sequence: 0,
    opensAt: assessmentOpensAt ? new Date(assessmentOpensAt) : null,
    open: Boolean((week0Activated || week0) && assessmentReady),
    completed: week0?.status === 'completed',
  }];

  const week12 = attemptOf(attempts, 'week_12', 0);
  const formationStart = formationStartsAt ? new Date(formationStartsAt) : null;
  const natural12 = formationStart && !Number.isNaN(formationStart.getTime())
    ? addDays(formationStart, week12AfterDays)
    : (week0Done ? addDays(week0Done, week12AfterDays) : null);
  const manual12 = manualOpen(manuals, 'week_12', 0);
  const opens12 = earlier(natural12, manual12);
  const open12 = Boolean(week0Done && opens12 && opens12.getTime() <= now.getTime());
  windows.push({
    moment: 'week_12',
    sequence: 0,
    opensAt: opens12,
    open: open12,
    completed: week12?.status === 'completed',
    manual: Boolean(manual12 && (!natural12 || manual12.getTime() < natural12.getTime())),
  });

  if (week12?.status !== 'completed' || !hasAccess) return windows;

  const follows = (attempts || [])
    .filter((item) => item.moment === 'follow_up')
    .sort((a, b) => Number(a.sequence || 0) - Number(b.sequence || 0));
  const maxSequence = follows.reduce((max, item) => Math.max(max, Number(item.sequence || 0)), 0);
  for (let sequence = 1; sequence <= maxSequence + 1; sequence += 1) {
    const previous = sequence === 1 ? week12 : attemptOf(attempts, 'follow_up', sequence - 1);
    if (previous?.status !== 'completed' || !previous.completedAt) break;
    const natural = addDays(new Date(previous.completedAt), followUpAfterDays);
    const manualAt = manualOpen(manuals, 'follow_up', sequence);
    const opensAt = earlier(natural, manualAt);
    const attempt = attemptOf(attempts, 'follow_up', sequence);
    windows.push({
      moment: 'follow_up',
      sequence,
      opensAt,
      open: Boolean(opensAt && opensAt.getTime() <= now.getTime()),
      completed: attempt?.status === 'completed',
      manual: Boolean(manualAt && (!natural || manualAt.getTime() < natural.getTime())),
    });
    if (attempt?.status !== 'completed') break;
  }
  return windows;
}

export function currentWindow(windows) {
  return (windows || []).find((window) => window.open && !window.completed) || null;
}

export function canWriteAssessment({ windows = [], attempts = [], moment, sequence = 0, now = new Date() } = {}) {
  const window = (windows || []).find((item) => item.moment === moment && Number(item.sequence || 0) === Number(sequence || 0));
  if (!window) return { ok: false, error: 'Esa evaluación no está habilitada.' };
  if (window.completed) return { ok: false, error: 'Esa evaluación ya quedó confirmada.' };
  if (moment === 'follow_up') {
    const week12 = attemptOf(attempts, 'week_12', 0);
    if (week12?.status !== 'completed') {
      return { ok: false, error: 'El seguimiento se habilita después de la evaluación de la semana 12.' };
    }
  }
  if (moment === 'week_12') {
    const week0 = attemptOf(attempts, 'week_0', 0);
    if (week0?.status !== 'completed') {
      return { ok: false, error: 'La semana 12 se habilita después de la evaluación inicial.' };
    }
  }
  if (!window.open) return { ok: false, error: 'Esa evaluación todavía no está habilitada.' };
  if (window.opensAt && new Date(window.opensAt).getTime() > now.getTime() && !window.manual) {
    return { ok: false, error: 'Esa evaluación todavía no está habilitada.' };
  }
  return { ok: true, window };
}

export function dueEmails({ windows = [], mails = [], now = new Date(), reminderDays = REMINDER_DAYS, hasAccess = false }) {
  if (!hasAccess) return [];
  const sent = (kind, sequence = 0) => (mails || []).some((mail) => mail.kind === kind && Number(mail.sequence || 0) === Number(sequence || 0));
  const due = [];
  const week0 = (windows || []).find((window) => window.moment === 'week_0');
  const invite = (mails || []).find((mail) => mail.kind === 'week_0_invite');
  if (week0?.open && !week0.completed && invite && !sent('week_0_reminder', 0)) {
    const anchor = new Date(invite.anchorAt || invite.sentAt);
    const reminderAt = addDays(anchor, reminderDays);
    if (reminderAt && reminderAt.getTime() <= now.getTime()) {
      due.push({ kind: 'week_0_reminder', moment: 'week_0', sequence: 0 });
    }
  }
  for (const window of windows || []) {
    if (window.moment === 'week_0' || !window.open) continue;
    const openKind = window.moment === 'week_12' ? 'week_12_open' : 'follow_up_open';
    const reminderKind = window.moment === 'week_12' ? 'week_12_reminder' : 'follow_up_reminder';
    if (!window.completed && !sent(openKind, window.sequence)) {
      due.push({ kind: openKind, moment: window.moment, sequence: window.sequence, createNotice: true });
      continue;
    }
    const openMail = (mails || []).find((mail) => mail.kind === openKind && Number(mail.sequence || 0) === Number(window.sequence || 0));
    if (!window.completed && openMail && !sent(reminderKind, window.sequence)) {
      const reminderAt = addDays(new Date(openMail.anchorAt || openMail.sentAt), reminderDays);
      if (reminderAt && reminderAt.getTime() <= now.getTime()) {
        due.push({ kind: reminderKind, moment: window.moment, sequence: window.sequence });
      }
    }
  }
  return due;
}

export function studentStatus(windows, attempts) {
  const parts = [];
  const week0 = attemptOf(attempts, 'week_0', 0);
  if (week0?.status === 'completed' && week0.completedAt) {
    parts.push(`semana 0 hecha (${new Date(week0.completedAt).toISOString().slice(0, 10)})`);
  } else {
    parts.push('semana 0 pendiente');
  }
  const week12 = (windows || []).find((window) => window.moment === 'week_12');
  if (week12?.completed) parts.push('semana 12 hecha');
  else if (week12?.open) parts.push('semana 12 habilitada');
  for (const window of windows || []) {
    if (window.moment !== 'follow_up') continue;
    if (window.completed) parts.push(`seguimiento ${window.sequence} hecho`);
    else if (window.open) parts.push(`seguimiento ${window.sequence} habilitado`);
  }
  return parts.join(' · ');
}
