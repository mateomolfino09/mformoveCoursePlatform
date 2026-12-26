/** Lo que puede ver un alumno. Nunca lee el borrador. */

export function studentProgramView({
  entrenamientoHabilitado,
  status,
  publishedSnapshot,
  isAdmin = false,
}) {
  if (entrenamientoHabilitado !== true) {
    return { visible: false, preview: false, program: null };
  }
  const snapshot =
    publishedSnapshot && typeof publishedSnapshot === 'object' ? publishedSnapshot : null;
  if (!snapshot) return { visible: false, preview: false, program: null };
  if (status === 'published') return { visible: true, preview: false, program: snapshot };
  if (isAdmin) return { visible: true, preview: true, program: snapshot };
  return { visible: false, preview: false, program: null };
}

function text(value) {
  return String(value ?? '').trim();
}

export function toStudentProgram(snapshot) {
  const blocks = (Array.isArray(snapshot?.blocks) ? snapshot.blocks : []).map((block, blockIndex) => ({
    id: text(block?.id) || `bloque-${blockIndex + 1}`,
    title: text(block?.title) || `Bloque ${blockIndex + 1}`,
    durationHint: text(block?.durationHint),
    sessions: (Array.isArray(block?.sessions) ? block.sessions : []).map((session, sessionIndex) => ({
      id: text(session?.id) || `sesion-${blockIndex + 1}-${sessionIndex + 1}`,
      code: text(session?.code),
      title: text(session?.title) || 'Sesión',
      videoId: text(session?.videoId),
      exercises: (Array.isArray(session?.exercises) ? session.exercises : []).map((exercise, exerciseIndex) => ({
        id: text(exercise?.id) || `ejercicio-${sessionIndex + 1}-${exerciseIndex + 1}`,
        name: text(exercise?.name) || 'Ejercicio',
        description: text(exercise?.description),
        variants: (Array.isArray(exercise?.variants) ? exercise.variants : [])
          .map((variant, variantIndex) => ({
            id: text(variant?.id) || `variante-${variantIndex + 1}`,
            name: text(variant?.name),
            prescription: text(variant?.prescription),
            rest: text(variant?.rest),
            demoVideoId: text(variant?.demoVideoId),
            demoVideoKey: text(variant?.demoVideoKey),
            previewVideoKey: text(variant?.previewVideoKey),
          }))
          .filter((variant) => variant.name || variant.prescription || variant.rest || variant.demoVideoId || variant.demoVideoKey || variant.previewVideoKey),
      })),
    })),
  }));
  const titles = new Map(blocks.map((block) => [block.id, block.title]));
  const assessments = (Array.isArray(snapshot?.assessments) ? snapshot.assessments : []).map(
    (item, index) => ({
      id: text(item?.id) || `evaluacion-${index + 1}`,
      name: text(item?.name) || 'Evaluación',
      timing: text(item?.timing),
      blockTitle: titles.get(text(item?.blockId)) || '',
    })
  );
  return { blocks, assessments };
}

export function describeTrainingStart(program) {
  const blocks = Array.isArray(program?.blocks) ? program.blocks : [];
  if (blocks.length === 0) return { kind: 'sin-bloques' };
  for (let blockIndex = 0; blockIndex < blocks.length; blockIndex += 1) {
    const sessions = blocks[blockIndex].sessions || [];
    if (sessions.length > 0) {
      return {
        kind: 'inicio',
        blockId: blocks[blockIndex].id,
        sessionId: sessions[0].id,
      };
    }
  }
  return { kind: 'sin-sesiones' };
}

export function presentAttempt(doc) {
  const status = ['completed', 'not_performed', 'draft'].includes(doc?.status) ? doc.status : 'completed';
  return {
    id: String(doc?._id || ''),
    testId: text(doc?.testId),
    testName: text(doc?.testName),
    momentId: text(doc?.momentId),
    status,
    notes: text(doc?.notes),
    recordedAt: doc?.recordedAt ? new Date(doc.recordedAt).toISOString() : null,
    unit: text(doc?.unit),
    resultType: text(doc?.resultType) || 'number',
    protocolVersion: Number(doc?.protocolVersion) > 0 ? Number(doc.protocolVersion) : 1,
    values: (Array.isArray(doc?.values) ? doc.values : []).map((value) => ({
      side: text(value?.side) || 'none',
      numericValue: typeof value?.numericValue === 'number' ? value.numericValue : null,
      textValue: text(value?.textValue),
    })),
  };
}
