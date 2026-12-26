/** Reglas de avance de un programa. Los números no son globales: vienen del documento. */

export function emptyAdvanceRules() {
  return {
    sessionCodes: [],
    completionsRequiredPerSession: null,
    advanceByCalendar: false,
    unlockAssessmentOnBlockComplete: true,
    assessmentBlocksNextBlock: false,
  };
}

function cleanCodes(rules) {
  if (!Array.isArray(rules?.sessionCodes)) return [];
  return rules.sessionCodes.map((code) => String(code || '').trim()).filter(Boolean);
}

/**
 * Un bloque se completa solo si cada código configurado alcanza el mínimo.
 * Los días transcurridos no completan el bloque.
 * La evaluación del bloque queda pendiente y, por defecto, no frena el siguiente.
 */
export function evaluateBlockAdvance({
  rules,
  completionsByCode = {},
  calendarDaysElapsed = 0,
  blockAssessmentCompleted = false,
}) {
  const codes = cleanCodes(rules);
  const required = Number(rules?.completionsRequiredPerSession);
  const configured = codes.length > 0 && Number.isInteger(required) && required > 0;
  const countsMet =
    configured &&
    codes.every((code) => (Number(completionsByCode?.[code]) || 0) >= required);

  const blockComplete = countsMet;
  const assessmentStatus =
    blockComplete && rules?.unlockAssessmentOnBlockComplete !== false ? 'pending' : 'locked';

  let nextBlockEligible = blockComplete;
  if (blockComplete && rules?.assessmentBlocksNextBlock === true && !blockAssessmentCompleted) {
    nextBlockEligible = false;
  }

  return {
    configured,
    blockComplete,
    nextBlockEligible,
    assessmentStatus,
    calendarDaysElapsed: Number(calendarDaysElapsed) || 0,
    calendarAdvancedBlock: false,
  };
}

export function publishProgram(program, now = new Date()) {
  const revision = (Number(program?.revision) || 0) + 1;
  return {
    ...program,
    status: 'published',
    revision,
    publishedSnapshot: structuredClone(program?.draft ?? null),
    revisionLog: [
      ...(Array.isArray(program?.revisionLog) ? program.revisionLog : []),
      { revision, publishedAt: now.toISOString() },
    ],
  };
}

export function unpublishProgram(program) {
  return {
    ...program,
    status: 'draft',
  };
}

export function saveDraft(program, draft) {
  return {
    ...program,
    draft,
    revision: program?.revision ?? 0,
    publishedSnapshot: program?.publishedSnapshot ?? null,
    revisionLog: program?.revisionLog ?? [],
  };
}
