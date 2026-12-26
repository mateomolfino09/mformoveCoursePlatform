import { evaluateBlockAdvance } from './trainingAdvance.mjs';

const STATUSES = new Set(['completed', 'partial', 'not_done']);

export function isOptionalChallenge(exercise) {
  const name = String(exercise?.name || '').toLowerCase();
  const description = String(exercise?.description || '').toLowerCase();
  return name.includes('desaf') || description.includes('opcional');
}

export function completionsFromLogs(logs) {
  const counts = {};
  for (const log of logs || []) {
    const status = log?.status || 'completed';
    if (status !== 'completed') continue;
    const code = String(log.sessionCode || '').trim();
    if (!code) continue;
    counts[code] = (counts[code] || 0) + 1;
  }
  return counts;
}

function codesOf(rules) {
  if (!Array.isArray(rules?.sessionCodes)) return [];
  return rules.sessionCodes.map((code) => String(code || '').trim()).filter(Boolean);
}

/**
 * La próxima sesión sale de las completadas, en orden A→B→C.
 * Una parcial o una no realizada no avanza ni cierra el bloque.
 * El calendario no interviene.
 */
export function nextTrainingStep({ blocks, rules, logs }) {
  const list = Array.isArray(blocks) ? blocks : [];
  const withSessions = list.filter((block) => (block.sessions || []).length > 0);
  if (list.length === 0) return { kind: 'sin-bloques' };
  if (withSessions.length === 0) return { kind: 'sin-sesiones' };

  const codes = codesOf(rules);
  const required = Number(rules?.completionsRequiredPerSession);
  const cap = Number.isInteger(required) && required > 0 ? required : null;

  for (const block of withSessions) {
    const blockLogs = (logs || []).filter((log) => log.blockId === block.id);
    const counts = completionsFromLogs(blockLogs);
    const advance = evaluateBlockAdvance({ rules, completionsByCode: counts });
    if (advance.configured && advance.blockComplete && advance.nextBlockEligible) continue;

    let code = '';
    if (codes.length) {
      const open = codes.filter((candidate) => !cap || (counts[candidate] || 0) < cap);
      open.sort((left, right) => (counts[left] || 0) - (counts[right] || 0));
      code = open[0] || '';
    }
    const session =
      (code && block.sessions.find((item) => item.code === code)) || block.sessions[0];
    return {
      kind: 'sesion',
      blockId: block.id,
      sessionId: session.id,
      sessionCode: session.code || code,
      counts,
      blockComplete: false,
    };
  }

  return { kind: 'programa-completo' };
}

export function normalizePracticeEntry(session, body) {
  const statusIn = STATUSES.has(body?.status) ? body.status : 'partial';
  const known = new Map((session?.exercises || []).map((exercise) => [exercise.id, exercise]));
  const incoming = Array.isArray(body?.exercises) ? body.exercises : [];
  const exercises = [];

  for (const row of incoming) {
    const exercise = known.get(String(row?.exerciseId || ''));
    if (!exercise) continue;
    const variant = (exercise.variants || []).find((item) => item.id === String(row?.variantId || '')) || null;
    const skipped = row?.skipped === true;
    const confirmed = row?.confirmed === true && !skipped;
    const repsNumber = Number(row?.reps);
    const secondsNumber = Number(row?.seconds);
    const effortNumber = Number(row?.effort);
    exercises.push({
      exerciseId: exercise.id,
      variantId: variant?.id || '',
      variantName: variant?.name || '',
      prescription: variant?.prescription || '',
      reps: confirmed && Number.isFinite(repsNumber) ? Math.max(0, Math.round(repsNumber)) : null,
      seconds: confirmed && Number.isFinite(secondsNumber) ? Math.max(0, Math.round(secondsNumber)) : null,
      loadOrAssistance: confirmed ? String(row?.loadOrAssistance || '').trim().slice(0, 80) : '',
      effort: Number.isInteger(effortNumber) && effortNumber >= 1 && effortNumber <= 10 ? effortNumber : null,
      skipped,
      confirmed,
    });
  }

  let status = statusIn;
  if (status === 'completed') {
    const required = exercises.filter((item) => !isOptionalChallenge(known.get(item.exerciseId)));
    const missing =
      required.length === 0 ||
      required.every((item) => item.skipped) ||
      required.some((item) => !item.skipped && !item.confirmed);
    if (missing) status = 'partial';
  }

  return {
    status,
    note: String(body?.note || '').trim().slice(0, 500),
    exercises,
    countsAsCompletion: status === 'completed',
  };
}
