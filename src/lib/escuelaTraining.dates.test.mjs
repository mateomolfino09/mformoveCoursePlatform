import assert from 'node:assert/strict';
import {
  bloqueAbierto,
  calendarDayKey,
  claseVisible,
  normalizePrograma,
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
assert.equal(closed.periodos.length, 0);
assert.equal(closed.clasesCerradas, true);
assert.match(closed.mensajeCierre, /5 de enero/);
assert.equal(JSON.stringify(closed).includes('123456789'), false);

const open = vistaAlumno({ programa, cohorte, now: atMidnightUy });
assert.equal(open.periodos.length, 1);
assert.equal(open.periodos[0].clases[0].videoId, '123456789');

console.log('escuelaTraining dates ok');
