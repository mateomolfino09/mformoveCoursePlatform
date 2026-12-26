import test from 'node:test';
import assert from 'node:assert/strict';
import { freshProtocolV2Tests, freshTests } from './catalog.mjs';
import {
  describeChange,
  describePerceptionChange,
  enrollmentStart,
  normalizeAnswer,
  normalizeAnswers,
  week12OpensAt,
} from './compare.mjs';
import { freshQuestions } from './catalog.mjs';

const tests = freshTests();
const plegado = tests.find((item) => item.id === 'plegado');
const flexiones = tests.find((item) => item.id === 'flexiones');
const silla = tests.find((item) => item.id === 'silla');
const equilibrio = tests.find((item) => item.id === 'equilibrio');

test('la semana 12 abre 84 días después del inicio', () => {
  const start = new Date('2026-01-05T12:00:00.000Z');
  const opens = week12OpensAt(start, 84);
  assert.equal(opens.toISOString().slice(0, 10), '2026-03-30');
});

test('el inicio es la inscripción vigente más antigua', () => {
  const start = enrollmentStart([
    { productoId: 'p1', status: 'revoked', fechaCompra: '2026-01-01' },
    { productoId: 'p1', status: 'active', fechaCompra: '2026-02-01' },
    { productoId: 'p1', status: 'active', fechaCompra: '2026-01-10' },
  ], 'p1');
  assert.equal(start.toISOString().slice(0, 10), '2026-01-10');
});

test('el nivel se compara con el texto de la opción guardada', () => {
  const before = normalizeAnswer(plegado, { level: '3' }).value;
  const after = normalizeAnswer(plegado, { level: '4' }).value;
  assert.equal(describeChange(plegado, before, after), 'Tobillos → Dedos de los pies');
  assert.equal(describeChange(plegado, before, before), 'Tobillos → Tobillos');
});

test('las repeticiones se muestran con una flecha, también si bajan', () => {
  const before = normalizeAnswer(silla, { reps: 12 }).value;
  const after = normalizeAnswer(silla, { reps: 18 }).value;
  const lower = normalizeAnswer(silla, { reps: 9 }).value;
  assert.equal(describeChange(silla, before, after), '12 → 18');
  assert.equal(describeChange(silla, before, lower), '12 → 9');
});

test('flexiones guardan variante y repeticiones, y rechazan un número fuera de rango', () => {
  const answer = normalizeAnswer(flexiones, { variant: 'rodillas', reps: 8 });
  assert.equal(answer.ok, true);
  assert.equal(normalizeAnswer(flexiones, { variant: 'rodillas', reps: 101 }).ok, false);
  const later = normalizeAnswer(flexiones, { variant: 'completas', reps: 6 }).value;
  const same = normalizeAnswer(flexiones, { variant: 'rodillas', reps: 12 }).value;
  assert.match(describeChange(flexiones, answer.value, later), /rodillas/i);
  assert.match(describeChange(flexiones, answer.value, later), /Completas/);
  assert.equal(describeChange(flexiones, answer.value, later).includes('8 → 6'), false);
  assert.equal(describeChange(flexiones, answer.value, same), 'Rodillas · 8 → 12');
});

test('el equilibrio pide las dos piernas', () => {
  assert.equal(normalizeAnswer(equilibrio, { secondsRight: 20 }).ok, false);
  const answer = normalizeAnswer(equilibrio, { secondsRight: 20, secondsLeft: 15, couldNotDo: false });
  assert.equal(answer.value.secondsRight, 20);
  assert.equal(answer.value.secondsLeft, 15);
});

test('la reflexión no se exige en la semana 0 y el objetivo sí al confirmar', () => {
  const questions = freshQuestions();
  const partial = normalizeAnswers(questions, 'week_0', {}, false);
  assert.equal(partial.ok, true);
  const missing = normalizeAnswers(questions, 'week_0', { trains: 'Nada' }, true);
  assert.equal(missing.ok, false);
  const closing = normalizeAnswers(questions, 'week_12', { awareness: 6, mobility: 6, strength: 6, autonomy: 6 }, true);
  assert.equal(closing.ok, true);
  assert.equal(closing.value.some((answer) => answer.questionId === 'reflection'), false);
});

test('la percepción se compara con el nombre corto', () => {
  const before = { perception: { awareness: 5, mobility: 4, strength: 6, autonomy: 3 } };
  const after = { perception: { awareness: 8, mobility: 7, strength: 6, autonomy: 5 } };
  const rows = describePerceptionChange(before, after, freshQuestions());
  assert.equal(rows[0].label, 'Percepción');
  assert.equal(rows[0].change, '5 → 8');
  const unnamed = describePerceptionChange(before, after, [
    { id: 'extra', key: 'extra', prompt: 'Qué tan cómodo te sentís en el piso?', shortLabel: '', inputType: 'scale' },
  ]);
  assert.equal(unnamed[0].label, 'Qué tan cómodo te sentís en el piso?');
});

test('no la pude hacer no exige un valor', () => {
  const answer = normalizeAnswer(plegado, { couldNotDo: true, note: 'Dolor en la lumbar' });
  assert.equal(answer.ok, true);
  assert.equal(answer.value.level, '');
  assert.equal(answer.value.note, 'Dolor en la lumbar');
});

test('la batería nueva pide foto, segundos y justificación', () => {
  const v2 = freshProtocolV2Tests();
  const plegadoV2 = v2.find((item) => item.id === 'plegado');
  const barra = v2.find((item) => item.id === 'barra');
  const saltos = v2.find((item) => item.id === 'saltos');
  assert.equal(v2.length, 10);
  assert.equal(normalizeAnswer(plegadoV2, {}).ok, false);
  assert.equal(normalizeAnswer(plegadoV2, { photos: [{ slot: 'perfil', key: 'assessments/x.jpg' }] }).ok, true);
  assert.equal(normalizeAnswer(barra, { seconds: 25 }).ok, true);
  assert.equal(normalizeAnswer(barra, { seconds: 25, videoKey: 'assessments/barra.mp4' }).value.seconds, 25);
  assert.equal(normalizeAnswer(saltos, { reps: 18 }).ok, true);
  assert.equal(normalizeAnswer(saltos, { reps: 18, videoKey: 'assessments/saltos.mp4' }).ok, true);
  assert.equal(normalizeAnswer(plegadoV2, { couldNotDo: true }).ok, false);
});
