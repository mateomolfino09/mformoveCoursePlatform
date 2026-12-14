import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bucketProcessWeeks,
  civilWeekStart,
  processWeekIndex,
  progressConsistencyErrors,
  recentCivilWeekStarts,
  summarizePractice,
  summarizeVisibleDays,
} from './progressConsistency.mjs';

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

test('proceso completo: la práctica posterior queda en su semana real y no en S12', () => {
  const processStart = '2026-04-04T15:00:00.000Z';
  const days = [
    '2026-04-06',
    '2026-06-22',
    '2026-09-18',
    '2026-09-20',
    '2026-09-28',
    '2026-10-05',
    '2026-12-08',
  ];
  const byProcess = bucketProcessWeeks(processStart, days);
  assert.deepEqual(byProcess['1'], ['2026-04-06']);
  assert.ok((byProcess['12'] || []).includes('2026-06-22'));
  for (const dayKey of days) {
    const week = processWeekIndex(processStart, dayKey);
    if (week > 12) {
      for (const list of Object.values(byProcess)) {
        assert.equal(list.includes(dayKey), false);
      }
    }
  }
  const later = ['2026-09-18', '2026-09-28', '2026-10-05', '2026-12-08'];
  const starts = new Set(later.map((dayKey) => civilWeekStart(dayKey)));
  assert.equal(starts.size, 4);
  const window = recentCivilWeekStarts('2026-12-14');
  assert.equal(window.length, 12);
  assert.equal(window[0], '2026-09-28');
  assert.equal(window[11], '2026-12-14');
  const visible = later.filter((dayKey) => window.includes(civilWeekStart(dayKey)));
  assert.deepEqual(visible, ['2026-09-28', '2026-10-05', '2026-12-08']);
  const line = summarizeVisibleDays(visible, {
    '2026-09-28': 14,
    '2026-10-05': 20,
    '2026-12-08': 0,
  });
  assert.equal(line.practiceDays, 3);
  assert.equal(line.paintedWeeks, 3);
  assert.equal(line.showMinutes, false);
  assert.equal(line.practiceMinutes, 34);
});

test('un día sin minutos cuenta como día y no suma minutos', () => {
  const line = summarizeVisibleDays(['2026-01-06', '2026-01-08'], {
    '2026-01-06': 25,
    '2026-01-08': 0,
  });
  assert.equal(line.practiceDays, 2);
  assert.equal(line.practiceMinutes, 25);
  assert.equal(line.showMinutes, false);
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
