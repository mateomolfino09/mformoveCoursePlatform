import { randomUUID } from 'node:crypto';
import { emptyAdvanceRules } from './trainingAdvance.mjs';
import { trainingMediaKey } from './trainingMediaKey.mjs';

const ID_RE = /^[a-zA-Z0-9_-]{8,80}$/;
const RESULT_TYPES = new Set(['number', 'text', 'count', 'scale']);
const TIMINGS = new Set(['initial', 'block_end', 'final', 'custom']);
const MOMENT_TIMINGS = new Set(['initial', 'block_end', 'final']);
const LATERALITY = new Set(['none', 'bilateral']);

function keepId(id) {
  const value = String(id || '');
  return ID_RE.test(value) ? value : randomUUID();
}

function text(value, max) {
  return String(value ?? '').trim().slice(0, max);
}

function measurementFields(item) {
  const protocolVersion = Number(item?.protocolVersion);
  return {
    id: keepId(item?.id),
    name: text(item?.name, 160),
    instructions: text(item?.instructions, 2000),
    videoId: text(item?.videoId, 40),
    resultType: RESULT_TYPES.has(item?.resultType) ? item.resultType : 'number',
    unit: text(item?.unit, 40),
    laterality: LATERALITY.has(item?.laterality) ? item.laterality : 'none',
    conditions: text(item?.conditions, 500),
    comparabilityNote: text(item?.comparabilityNote, 500),
    objective: text(item?.objective, 500),
    required: item?.required === true,
    protocolVersion: Number.isInteger(protocolVersion) && protocolVersion > 0 ? protocolVersion : 1,
  };
}

export function emptyDraft() {
  return {
    blocks: [],
    assessments: [],
    tests: [],
    batteries: [],
    moments: [],
    advanceRules: emptyAdvanceRules(),
  };
}

export function measurementsComparable(left, right) {
  if (!left || !right) return false;
  const testId = text(left.testId, 80);
  if (!testId || testId !== text(right.testId, 80)) return false;
  if (Number(left.protocolVersion) !== Number(right.protocolVersion)) return false;
  if (text(left.unit, 40) !== text(right.unit, 40)) return false;
  if (text(left.conditions, 500) !== text(right.conditions, 500)) return false;
  return true;
}

export function measurementChangePercent(left, right) {
  if (!measurementsComparable(left, right)) return null;
  if (left.resultType === 'text' || right.resultType === 'text') return null;
  const from = Number(left.numericValue);
  const to = Number(right.numericValue);
  if (!Number.isFinite(from) || !Number.isFinite(to) || from === 0) return null;
  return ((to - from) / Math.abs(from)) * 100;
}

export function normalizeDraft(input) {
  const source = input && typeof input === 'object' ? input : {};
  const blocksIn = Array.isArray(source.blocks) ? source.blocks.slice(0, 24) : [];

  const blocks = blocksIn.map((block, blockIndex) => {
    const sessionsIn = Array.isArray(block?.sessions) ? block.sessions.slice(0, 12) : [];
    return {
      id: keepId(block?.id),
      order: blockIndex,
      title: text(block?.title, 160),
      durationHint: text(block?.durationHint, 160),
      sessions: sessionsIn.map((session, sessionIndex) => {
        const exercisesIn = Array.isArray(session?.exercises) ? session.exercises.slice(0, 40) : [];
        return {
          id: keepId(session?.id),
          order: sessionIndex,
          code: text(session?.code, 12),
          title: text(session?.title, 160),
          videoId: text(session?.videoId, 40),
          exercises: exercisesIn.map((exercise, exerciseIndex) => {
            const variantsIn = Array.isArray(exercise?.variants) ? exercise.variants.slice(0, 8) : [];
            return {
              id: keepId(exercise?.id),
              order: exerciseIndex,
              name: text(exercise?.name, 160),
              description: text(exercise?.description, 300),
              variants: variantsIn.map((variant) => ({
                id: keepId(variant?.id),
                name: text(variant?.name, 160),
                prescription: text(variant?.prescription, 500),
                rest: text(variant?.rest, 160),
                demoVideoId: text(variant?.demoVideoId, 40),
                demoVideoKey: trainingMediaKey(variant?.demoVideoKey),
                previewVideoKey: trainingMediaKey(variant?.previewVideoKey),
              })),
            };
          }),
        };
      }),
    };
  });

  const blockIds = new Set(blocks.map((block) => block.id));
  const assessmentsIn = Array.isArray(source.assessments) ? source.assessments.slice(0, 40) : [];
  const assessments = assessmentsIn.map((item) => ({
    ...measurementFields(item),
    required: Boolean(item?.required),
    blockId: blockIds.has(item?.blockId) ? item.blockId : '',
    timing: TIMINGS.has(item?.timing) ? item.timing : 'custom',
  }));

  const testsIn = Array.isArray(source.tests) ? source.tests.slice(0, 40) : [];
  const tests = testsIn.map((item) => measurementFields(item));
  const knownTests = new Set(tests.map((item) => item.id));

  const batteriesIn = Array.isArray(source.batteries) ? source.batteries.slice(0, 12) : [];
  const batteries = batteriesIn.map((item) => {
    const seen = new Set();
    const testIds = [];
    const incoming = Array.isArray(item?.testIds) ? item.testIds : [];
    for (const testId of incoming) {
      const value = String(testId || '');
      if (!knownTests.has(value) || seen.has(value)) continue;
      seen.add(value);
      testIds.push(value);
      if (testIds.length >= 40) break;
    }
    return {
      id: keepId(item?.id),
      name: text(item?.name, 160),
      testIds,
    };
  });
  const knownBatteries = new Set(batteries.map((item) => item.id));

  const momentsIn = Array.isArray(source.moments) ? source.moments.slice(0, 24) : [];
  const moments = momentsIn.map((item) => {
    const timing = MOMENT_TIMINGS.has(item?.timing) ? item.timing : 'initial';
    return {
      id: keepId(item?.id),
      batteryId: knownBatteries.has(item?.batteryId) ? item.batteryId : '',
      timing,
      blockId: timing === 'block_end' && blockIds.has(item?.blockId) ? item.blockId : '',
    };
  });

  const rulesIn = source.advanceRules && typeof source.advanceRules === 'object' ? source.advanceRules : {};
  const sessionCodes = Array.isArray(rulesIn.sessionCodes)
    ? [...new Set(rulesIn.sessionCodes.map((code) => text(code, 12)).filter(Boolean))].slice(0, 12)
    : [];
  let completions = rulesIn.completionsRequiredPerSession;
  if (completions === '' || completions === undefined || completions === null) {
    completions = null;
  } else {
    completions = Number(completions);
    completions = Number.isInteger(completions) && completions > 0 && completions <= 99 ? completions : null;
  }

  return {
    blocks,
    assessments,
    tests,
    batteries,
    moments,
    advanceRules: {
      sessionCodes,
      completionsRequiredPerSession: completions,
      advanceByCalendar: false,
      unlockAssessmentOnBlockComplete: rulesIn.unlockAssessmentOnBlockComplete !== false,
      assessmentBlocksNextBlock: rulesIn.assessmentBlocksNextBlock === true,
    },
  };
}
