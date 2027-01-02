import assert from 'node:assert/strict';
import {
  bloqueAbierto,
  calendarDayKey,
  claseVisible,
  normalizePrograma,
  resolveCohorteAlumno,
  vistaAlumno,
} from './escuelaTraining.mjs';

const programa = normalizePrograma({
  periodos: [
    {
      id: 'bloque-1',
      titulo: 'Período 1',
      semanaDesde: 1,
      semanaHasta: 3,
      publicado: true,
      disponibleDesde: '2027-01-05',
      clases: [
        {
          id: 'prueba-c1',
          codigo: 'C1',
          categoria: 'movimiento',
          titulo: 'Movimiento',
          publicada: true,
          videoId: '123456789',
        },
      ],
    },
  ],
  cohortes: [
    {
      id: 'cohorte-enero-2027',
      slug: 'enero-2027',
      nombre: 'Enero 2027',
      empieza: '2027-01-05',
      activa: true,
    },
  ],
});

const block = programa.periodos[0];
const clase = block.clases[0];
const cohorte = programa.cohortes[0];

assert.equal(calendarDayKey('2027-01-05'), '2027-01-05');
assert.equal(calendarDayKey(new Date('2027-01-05T00:00:00.000Z')), '2027-01-05');
assert.equal(calendarDayKey(new Date('2027-01-05T03:00:00.000Z')), '2027-01-05');

const beforeMidnightUy = new Date('2027-01-05T02:59:59.000Z');
const atMidnightUy = new Date('2027-01-05T03:00:00.000Z');
const afterMidnightUy = new Date('2027-01-05T03:00:01.000Z');

assert.equal(bloqueAbierto(block, cohorte, beforeMidnightUy), false);
assert.equal(claseVisible(clase, false, beforeMidnightUy), false);
assert.equal(bloqueAbierto(block, cohorte, atMidnightUy), true);
assert.equal(claseVisible(clase, true, atMidnightUy), true);
assert.equal(bloqueAbierto(block, cohorte, afterMidnightUy), true);

const closed = vistaAlumno({ programa, cohorte, now: beforeMidnightUy });
assert.equal(closed.periodos.length, 1);
assert.equal(closed.periodos[0].clases[0].bloqueada, true);
assert.equal(closed.clasesCerradas, true);
assert.match(closed.mensajeCierre, /5 de enero/);
assert.equal(JSON.stringify(closed).includes('123456789'), false);

const open = vistaAlumno({ programa, cohorte, now: atMidnightUy });
assert.equal(open.periodos.length, 1);
assert.equal(open.periodos[0].clases[0].bloqueada, false);
assert.equal(open.periodos[0].clases[0].videoId, '123456789');

const earlyPeriod = normalizePrograma({
  periodos: [
    {
      id: 'bloque-1',
      titulo: 'Período 1',
      semanaDesde: 1,
      semanaHasta: 3,
      publicado: true,
      disponibleDesde: '2026-12-01',
      clases: [
        {
          id: 'prueba-c1',
          codigo: 'C1',
          categoria: 'movimiento',
          titulo: 'Movimiento',
          publicada: true,
          videoId: '123456789',
        },
      ],
    },
  ],
  cohortes: [
    {
      id: 'cohorte-enero-2027',
      slug: 'enero-2027',
      nombre: 'Enero 2027',
      empieza: '2027-01-05',
      activa: true,
    },
  ],
});
const jan2 = new Date('2027-01-02T15:00:00.000Z');
assert.equal(bloqueAbierto(earlyPeriod.periodos[0], earlyPeriod.cohortes[0], jan2), false);
const earlyClosed = vistaAlumno({
  programa: earlyPeriod,
  cohorte: earlyPeriod.cohortes[0],
  now: jan2,
});
assert.equal(earlyClosed.clasesCerradas, true);
assert.equal(earlyClosed.periodos[0].clases[0].bloqueada, true);
assert.equal(JSON.stringify(earlyClosed).includes('123456789'), false);

const marchStudent = resolveCohorteAlumno(earlyPeriod, {
  cohorte: 'enero-2027',
  startsAt: '2027-03-05',
});
assert.equal(calendarDayKey(marchStudent.empieza), '2027-03-05');
const marchLocked = vistaAlumno({
  programa: earlyPeriod,
  cohorte: marchStudent,
  now: new Date('2027-02-01T15:00:00.000Z'),
});
assert.equal(marchLocked.clasesCerradas, true);
assert.match(marchLocked.mensajeCierre, /5 de marzo/);
assert.equal(bloqueAbierto(earlyPeriod.periodos[0], marchStudent, new Date('2027-03-05T03:00:00.000Z')), true);

console.log('escuelaTraining dates ok');
