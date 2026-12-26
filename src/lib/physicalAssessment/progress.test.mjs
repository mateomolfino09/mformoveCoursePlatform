import test from 'node:test';
import assert from 'node:assert/strict';
import { freshQuestions, freshTests } from './catalog.mjs';
import { applyProgress, buildComparison, progressSnapshot, selectComparisonRange } from './store.mjs';
import { canWriteAssessment, listWindows } from './schedule.mjs';

const definition = {
  tests: freshTests(),
  questions: freshQuestions(),
};

function completeBody(moment, sequence, stage) {
  const answers = {};
  for (const question of definition.questions) {
    if (!(question.moments || []).includes(moment)) continue;
    if (question.inputType === 'scale') answers[question.id] = String(5 + stage);
    else if (question.id === 'trains') answers[question.id] = 'Camino 3 veces';
    else if (question.id === 'goal') answers[question.id] = 'Moverme mejor';
    else if (question.id === 'reflection') answers[question.id] = 'Noto más control';
    else answers[question.id] = 'Sin molestias';
  }
  const results = definition.tests.map((test) => {
    if (test.resultType === 'level') return { testId: test.id, level: test.options[Math.min(stage, test.options.length - 1)].value };
    if (test.resultType === 'variant_reps') return { testId: test.id, variant: test.options[0].value, reps: 8 + stage };
    if (test.resultType === 'reps') return { testId: test.id, reps: 10 + stage };
    return { testId: test.id, secondsRight: 20 + stage, secondsLeft: 18 + stage };
  });
  return { action: 'complete', moment, sequence, answers, results };
}

test('una evaluación completa deja valores visibles en progreso', () => {
  const saved = applyProgress(definition, null, completeBody('week_0', 0, 0));
  assert.equal(saved.ok, true);
  assert.equal(saved.value.results.length, 6);
  assert.deepEqual(saved.value.results.map((item) => item.testId), definition.tests.map((test) => test.id));

  const later = applyProgress(definition, null, completeBody('week_12', 0, 2));
  assert.equal(later.ok, true);

  const attempts = [
    { id: 'a', ...saved.value, status: 'completed', completedAt: new Date('2026-04-04T15:00:00.000Z') },
    { id: 'b', ...later.value, status: 'completed', completedAt: new Date('2026-06-27T15:00:00.000Z') },
  ];
  const snapshot = progressSnapshot(definition, attempts);
  for (const test of snapshot.tests) {
    assert.equal(test.points.length, 2);
    assert.ok(test.points[0].text, `${test.id} inicial vacío`);
    assert.ok(test.points[1].text, `${test.id} semana 12 vacío`);
  }
  assert.deepEqual(snapshot.perception.map((item) => item.label), ['Percepción', 'Movilidad', 'Fuerza', 'Autonomía']);
  assert.equal(snapshot.perception[0].prompt, 'Qué tan bien percibís lo que pasa en tu cuerpo cuando te movés?');
  const unnamed = progressSnapshot({
    ...definition,
    questions: [
      ...definition.questions,
      { id: 'extra', group: 'perception', prompt: 'Qué tan cómodo te sentís en el piso?', shortLabel: '', inputType: 'scale', moments: ['week_0'] },
    ],
  }, attempts);
  assert.equal(unnamed.perception.find((item) => item.id === 'extra').label, 'Qué tan cómodo te sentís en el piso?');
  const comparison = buildComparison(definition.tests, attempts[0], attempts[1]);
  for (const row of comparison) {
    assert.ok(row.before, `${row.testId} before vacío`);
    assert.ok(row.after, `${row.testId} after vacío`);
    assert.ok(row.change, `${row.testId} change vacío`);
  }
});

test('con tres evaluaciones, comparar va de la inicial a la última y las opciones quedan en orden', () => {
  const first = applyProgress(definition, null, completeBody('week_0', 0, 0));
  const second = applyProgress(definition, null, completeBody('week_12', 0, 1));
  const third = applyProgress(definition, null, completeBody('follow_up', 1, 2));
  const attempts = [
    { id: 'follow', ...third.value, status: 'completed', completedAt: new Date('2026-09-19T15:00:00.000Z') },
    { id: 'start', ...first.value, status: 'completed', completedAt: new Date('2026-04-04T15:00:00.000Z') },
    { id: 'close', ...second.value, status: 'completed', completedAt: new Date('2026-06-27T15:00:00.000Z') },
  ];
  const range = selectComparisonRange(attempts);
  assert.equal(range.selected.from, 'start');
  assert.equal(range.selected.to, 'follow');
  assert.deepEqual(range.options.map((option) => option.label), ['Inicial', 'Semana 12', 'Seguimiento 1']);
  const swapped = selectComparisonRange(attempts, 'follow', 'close');
  assert.equal(swapped.selected.from, 'close');
  assert.equal(swapped.selected.to, 'follow');
});

test('no se puede escribir un seguimiento sin semana 12, ni antes de opensAt', () => {
  const week0 = {
    moment: 'week_0',
    sequence: 0,
    status: 'completed',
    completedAt: new Date('2026-04-04T15:00:00.000Z'),
  };
  const earlyFollow = listWindows({
    attempts: [week0, { moment: 'follow_up', sequence: 1, status: 'completed', completedAt: new Date('2026-05-01T15:00:00.000Z') }],
    now: new Date('2026-12-12T15:00:00.000Z'),
    hasAccess: true,
    week0Activated: true,
  });
  assert.equal(earlyFollow.some((window) => window.moment === 'follow_up'), false);

  const week12 = {
    moment: 'week_12',
    sequence: 0,
    status: 'completed',
    completedAt: new Date('2026-06-27T15:00:00.000Z'),
  };
  const windows = listWindows({
    attempts: [week0, week12],
    followUpAfterDays: 84,
    now: new Date('2026-07-01T15:00:00.000Z'),
    hasAccess: true,
    week0Activated: true,
  });
  const denied = canWriteAssessment({
    windows,
    attempts: [week0, week12],
    moment: 'follow_up',
    sequence: 1,
    now: new Date('2026-07-01T15:00:00.000Z'),
  });
  assert.equal(denied.ok, false);

  const manuals = [{ moment: 'follow_up', sequence: 1, opensAt: new Date('2026-07-01T12:00:00.000Z'), manual: true }];
  const manualWindows = listWindows({
    attempts: [week0, week12],
    followUpAfterDays: 84,
    manuals,
    now: new Date('2026-07-01T15:00:00.000Z'),
    hasAccess: true,
    week0Activated: true,
  });
  const allowed = canWriteAssessment({
    windows: manualWindows,
    attempts: [week0, week12],
    moment: 'follow_up',
    sequence: 1,
    now: new Date('2026-07-01T15:00:00.000Z'),
  });
  assert.equal(allowed.ok, true);
  assert.equal(manualWindows.find((window) => window.moment === 'follow_up').manual, true);
});

test('el admin puede ver videos y resultados de una evaluación todavía en curso', () => {
  const attempts = [{
    id: 'open',
    moment: 'week_0',
    sequence: 0,
    status: 'in_progress',
    startedAt: new Date('2026-12-23T12:00:00.000Z'),
    results: [{ testId: 'silla', reps: 14, videoKey: 'assessment/evidence/u/a/silla.mp4' }],
  }];
  const hidden = progressSnapshot(definition, attempts);
  assert.equal(hidden.tests.find((test) => test.id === 'silla').points.length, 0);
  const visible = progressSnapshot(definition, attempts, { includeOpen: true });
  const point = visible.tests.find((test) => test.id === 'silla').points[0];
  assert.equal(point.videoKey, 'assessment/evidence/u/a/silla.mp4');
  assert.match(point.text, /14 repeticiones/);
  assert.match(point.label, /en curso/);
});

test('un resultado histórico conserva su prueba original aunque el protocolo actual sea otro', () => {
  const snapshot = progressSnapshot(
    { tests: [{ id: 'plegado', name: 'Plegado hacia adelante', resultType: 'photo_measure', options: [] }], questions: [] },
    [{
      id: 'old',
      moment: 'week_0',
      sequence: 0,
      status: 'completed',
      completedAt: new Date('2026-04-04T15:00:00.000Z'),
      results: [
        { testId: 'tobillos', level: 'tobillos', optionsSnapshot: [{ value: 'tobillos', label: 'Tobillos' }] },
        { testId: 'plegado', level: '3', optionsSnapshot: [{ value: '3', label: 'Tobillos' }] },
      ],
    }]
  );
  assert.equal(snapshot.tests.some((test) => test.id === 'tobillos'), true);
  assert.equal(snapshot.tests.find((test) => test.id === 'tobillos').points[0].text, 'Tobillos');
  assert.equal(snapshot.tests.find((test) => test.id === 'plegado').points[0].text, 'Tobillos');
});
