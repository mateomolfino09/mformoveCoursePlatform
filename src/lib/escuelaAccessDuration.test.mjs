import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addCalendarMonths, resolveEscuelaAccessWindow } from './escuelaAccessDuration.ts';

describe('duración de acceso a Escuela', () => {
  it('formación propone 3 meses pero acepta una fecha exacta distinta de 12 semanas', () => {
    const start = new Date('2027-01-05T00:00:00.000Z');
    const proposed = resolveEscuelaAccessWindow({ durationKind: 'formacion', startsAt: start });
    assert.equal(proposed.expiresAt.toISOString(), addCalendarMonths(start, 3).toISOString());

    const exact = resolveEscuelaAccessWindow({
      durationKind: 'formacion',
      startsAt: start,
      expiresAt: '2027-03-30T00:00:00.000Z',
    });
    assert.equal(exact.expiresAt.toISOString(), '2027-03-30T00:00:00.000Z');
  });

  it('indefinida no tiene vencimiento', () => {
    const window = resolveEscuelaAccessWindow({ durationKind: 'indefinida' });
    assert.equal(window.expiresAt, null);
  });

  it('habilitar el acceso antes no adelanta el período de formación', () => {
    const window = resolveEscuelaAccessWindow({
      durationKind: 'formacion',
      accessStartsAt: '2026-12-29',
      startsAt: '2027-01-05',
      assessmentOpensAt: '2026-12-29',
    });
    assert.equal(window.accessStartsAt.toISOString(), '2026-12-29T03:00:00.000Z');
    assert.equal(window.startsAt.toISOString(), '2027-01-05T03:00:00.000Z');
    assert.equal(window.assessmentOpensAt.toISOString(), '2026-12-29T03:00:00.000Z');
    assert.equal(window.expiresAt.toISOString(), addCalendarMonths(window.startsAt, 3).toISOString());
  });
});
