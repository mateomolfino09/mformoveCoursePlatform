import test from 'node:test';
import assert from 'node:assert/strict';
import { progressConsistencyErrors, summarizePractice } from './progressConsistency.mjs';

test('resumen, línea de constancia y grilla salen de los mismos días', () => {
  const stats = {
    classesCompleted: 4,
    practiceMinutesTotal: 158,
    practiceDaysByProcessWeek: {
      '1': ['2026-01-06', '2026-01-08', '2026-01-10'],
      '2': ['2026-01-13', '2026-01-15'],
      '3': ['2026-01-20', '2026-01-22'],
    },
    practiceMinutesByDayKey: {
      '2026-01-06': 25,
      '2026-01-08': 8,
      '2026-01-10': 40,
      '2026-01-13': 18,
      '2026-01-15': 12,
      '2026-01-20': 35,
      '2026-01-22': 20,
    },
  };
  const summary = summarizePractice(stats);
  assert.equal(summary.practiceDaysTotal, 7);
  assert.equal(summary.paintedWeeks, 3);
  assert.equal(summary.practiceMinutesTotal, 158);
  assert.deepEqual(progressConsistencyErrors(stats), []);
});

test('clases hechas no pueden dejar los días de práctica en cero', () => {
  const errors = progressConsistencyErrors({
    classesCompleted: 15,
    practiceMinutesTotal: 722,
    practiceDaysByProcessWeek: {},
    practiceMinutesByDayKey: {},
  });
  assert.ok(errors.some((error) => error.includes('clases hechas')));
});
