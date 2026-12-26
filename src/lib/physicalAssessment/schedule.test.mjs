import test from 'node:test';
import assert from 'node:assert/strict';
import { dueEmails, listWindows } from './schedule.mjs';

const completed = (moment, sequence, day) => ({
  moment,
  sequence,
  status: 'completed',
  completedAt: new Date(`${day}T12:00:00.000Z`),
});

test('la semana 12 se cuenta desde que se completó la inicial', () => {
  const windows = listWindows({
    attempts: [completed('week_0', 0, '2026-01-05')],
    week12AfterDays: 84,
    now: new Date('2026-03-29T12:00:00.000Z'),
    hasAccess: true,
    week0Activated: true,
  });
  const week12 = windows.find((window) => window.moment === 'week_12');
  assert.equal(week12.opensAt.toISOString().slice(0, 10), '2026-03-30');
  assert.equal(week12.open, false);
});

test('en Escuela la semana 12 se cuenta desde el inicio oficial de formación', () => {
  const windows = listWindows({
    attempts: [completed('week_0', 0, '2026-12-29')],
    week12AfterDays: 84,
    formationStartsAt: new Date('2027-01-05T03:00:00.000Z'),
    now: new Date('2027-03-29T12:00:00.000Z'),
    hasAccess: true,
    week0Activated: true,
  });
  const week12 = windows.find((window) => window.moment === 'week_12');
  assert.equal(week12.opensAt.toISOString().slice(0, 10), '2027-03-30');
  assert.equal(week12.open, false);
});

test('si la inicial se completa después de la semana 12 de formación, abre al confirmarla', () => {
  const windows = listWindows({
    attempts: [completed('week_0', 0, '2027-04-01')],
    week12AfterDays: 84,
    formationStartsAt: new Date('2027-01-05T03:00:00.000Z'),
    now: new Date('2027-04-01T15:00:00.000Z'),
    hasAccess: true,
    week0Activated: true,
  });
  assert.equal(windows.find((window) => window.moment === 'week_12').open, true);
});

test('la evaluación inicial respeta su fecha de apertura', () => {
  const closed = listWindows({
    attempts: [],
    assessmentOpensAt: new Date('2026-12-29T03:00:00.000Z'),
    now: new Date('2026-12-21T12:00:00.000Z'),
    hasAccess: true,
    week0Activated: true,
  });
  assert.equal(closed.find((window) => window.moment === 'week_0').open, false);

  const open = listWindows({
    attempts: [],
    assessmentOpensAt: new Date('2026-12-29T03:00:00.000Z'),
    now: new Date('2026-12-29T12:00:00.000Z'),
    hasAccess: true,
    week0Activated: true,
  });
  assert.equal(open.find((window) => window.moment === 'week_0').open, true);
});

test('sin semana 0 completa la semana 12 no se habilita', () => {
  const windows = listWindows({
    attempts: [],
    now: new Date('2027-01-01T00:00:00.000Z'),
    hasAccess: true,
    week0Activated: true,
  });
  assert.equal(windows.find((window) => window.moment === 'week_12').open, false);
});

test('un seguimiento no se lista si la semana 12 no está completa', () => {
  const windows = listWindows({
    attempts: [completed('week_0', 0, '2026-01-05'), completed('follow_up', 1, '2026-02-20')],
    followUpAfterDays: 84,
    now: new Date('2026-12-01T12:00:00.000Z'),
    hasAccess: true,
    week0Activated: true,
  });
  assert.equal(windows.some((window) => window.moment === 'follow_up'), false);
});

test('el seguimiento abre 84 días después de la última completada, si sigue el acceso', () => {
  const closed = listWindows({
    attempts: [completed('week_0', 0, '2026-01-05'), completed('week_12', 0, '2026-03-30')],
    followUpAfterDays: 84,
    now: new Date('2026-06-22T12:00:00.000Z'),
    hasAccess: false,
    week0Activated: true,
  });
  assert.equal(closed.some((window) => window.moment === 'follow_up'), false);

  const open = listWindows({
    attempts: [completed('week_0', 0, '2026-01-05'), completed('week_12', 0, '2026-03-30')],
    followUpAfterDays: 84,
    now: new Date('2026-06-22T12:00:00.000Z'),
    hasAccess: true,
    week0Activated: true,
  });
  const follow = open.find((window) => window.moment === 'follow_up');
  assert.equal(follow.opensAt.toISOString().slice(0, 10), '2026-06-22');
  assert.equal(follow.open, true);
});

test('el recordatorio sale una sola vez, 7 días después del mail anterior', () => {
  const windows = listWindows({
    attempts: [],
    now: new Date('2026-01-12T12:00:00.000Z'),
    hasAccess: true,
    week0Activated: true,
  });
  const due = dueEmails({
    windows,
    mails: [{ kind: 'week_0_invite', sequence: 0, sentAt: '2026-01-05T12:00:00.000Z', anchorAt: '2026-01-05T12:00:00.000Z' }],
    now: new Date('2026-01-12T12:00:00.000Z'),
    hasAccess: true,
  });
  assert.deepEqual(due.map((item) => item.kind), ['week_0_reminder']);
  const again = dueEmails({
    windows,
    mails: [
      { kind: 'week_0_invite', sequence: 0, sentAt: '2026-01-05T12:00:00.000Z' },
      { kind: 'week_0_reminder', sequence: 0, sentAt: '2026-01-12T12:00:00.000Z' },
    ],
    now: new Date('2026-02-01T12:00:00.000Z'),
    hasAccess: true,
  });
  assert.equal(again.length, 0);
});
