import { trainingMediaKey } from './trainingMediaKey.mjs';

const STEPS = ['evaluaciones', 'variantes', 'confirmacion', 'completo'];

function text(value, max = 500) {
  return String(value ?? '').trim().slice(0, max);
}

export function initialTests(program) {
  const tests = Array.isArray(program?.tests) ? program.tests : [];
  const batteries = Array.isArray(program?.batteries) ? program.batteries : [];
  const moments = Array.isArray(program?.moments) ? program.moments : [];
  const moment = moments.find((item) => item?.timing === 'initial' && item?.batteryId);
  const battery = batteries.find((item) => item?.id === moment?.batteryId);
  if (!moment || !battery) return { moment: null, battery: null, tests: [] };
  const byId = new Map(tests.map((item) => [item.id, item]));
  return {
    moment,
    battery,
    tests: (battery.testIds || []).map((id) => byId.get(id)).filter(Boolean),
  };
}

export function sessionA1(program) {
  return openingSessions(program)[0] || null;
}

/** A, B y C del primer bloque. Si no usan esos códigos, las tres primeras sesiones. */
export function openingSessions(program) {
  const blocks = Array.isArray(program?.blocks) ? program.blocks : [];
  const block = blocks[0];
  if (!block) return [];
  const sessions = Array.isArray(block.sessions) ? block.sessions : [];
  const byCode = ['A', 'B', 'C']
    .map((code) => sessions.find((item) => text(item?.code, 12).toUpperCase() === code))
    .filter(Boolean);
  const picked = byCode.length ? byCode : sessions.slice(0, 3);
  return picked.map((session) => ({ block, session }));
}

function presentExercise(exercise) {
  return {
    id: exercise.id,
    name: text(exercise.name, 160) || 'Ejercicio',
    description: text(exercise.description, 300),
    variants: (exercise.variants || [])
      .filter(variantReady)
      .map((variant) => ({
        id: variant.id,
        name: text(variant.name, 160),
        prescription: text(variant.prescription, 500),
        rest: text(variant.rest, 160),
        demoVideoId: text(variant.demoVideoId, 40),
        previewVideoKey: trainingMediaKey(variant.previewVideoKey),
      })),
  };
}

function listedVariants(exercise) {
  return (exercise?.variants || []).filter((variant) => variant?.id);
}

/**
 * Ejercicios que todavía necesitan una elección.
 * Una sola variante no se pregunta. Una preferencia sigue valiendo si esa variante existe.
 */
export function sessionVariantPreparation(exercises, preferences) {
  const chosen = new Map(
    (Array.isArray(preferences) ? preferences : []).map((row) => [String(row?.exerciseId || ''), String(row?.variantId || '')])
  );
  const pending = [];
  const automatic = [];
  for (const exercise of exercises || []) {
    const variants = listedVariants(exercise);
    if (variants.length === 0) continue;
    const stored = chosen.get(exercise.id) || '';
    const compatible = variants.some((variant) => variant.id === stored);
    if (variants.length === 1) {
      if (!compatible) automatic.push({ exerciseId: exercise.id, variantId: variants[0].id });
      continue;
    }
    if (!compatible) pending.push(exercise);
  }
  return { pending, automatic };
}

/** Guarda la elección de cada ejercicio. La variante única entra sola y no queda como pendiente. */
export function applySessionVariantChoices(exercises, incoming) {
  const chosen = new Map(
    (Array.isArray(incoming) ? incoming : []).map((row) => [String(row?.exerciseId || ''), String(row?.variantId || '')])
  );
  const saved = [];
  const missing = [];
  for (const exercise of exercises || []) {
    const variants = listedVariants(exercise);
    if (variants.length === 0) continue;
    if (variants.length === 1) {
      saved.push({ exerciseId: exercise.id, variantId: variants[0].id });
      continue;
    }
    const variantId = chosen.get(exercise.id);
    if (!variants.some((variant) => variant.id === variantId)) missing.push(exercise);
    else saved.push({ exerciseId: exercise.id, variantId });
  }
  return { saved, missing };
}

export function resolveOpeningPreferences(exercises, incoming) {
  const chosen = new Map(
    (Array.isArray(incoming) ? incoming : []).map((row) => [String(row?.exerciseId || ''), String(row?.variantId || '')])
  );
  const saved = [];
  const missing = [];
  for (const exercise of exercises || []) {
    const variants = exercise?.variants || [];
    if (variants.length === 0) {
      missing.push(exercise);
      continue;
    }
    if (variants.length === 1) {
      saved.push({ exerciseId: exercise.id, variantId: variants[0].id });
      continue;
    }
    const variantId = chosen.get(exercise.id);
    if (!variants.some((variant) => variant.id === variantId)) missing.push(exercise);
    else saved.push({ exerciseId: exercise.id, variantId });
  }
  return { saved, missing };
}

function variantReady(variant) {
  return Boolean(
    text(variant?.name, 160) ||
      text(variant?.prescription, 500) ||
      text(variant?.rest, 160) ||
      text(variant?.demoVideoId, 40) ||
      trainingMediaKey(variant?.previewVideoKey) ||
      trainingMediaKey(variant?.demoVideoKey)
  );
}

/** El recorrido obligatorio solo existe con una revisión publicada y completa. */
export function programOnboardingReady(program) {
  const { tests } = initialTests(program);
  const required = tests.filter((item) => item?.required === true);
  if (required.length === 0) return false;
  if (required.some((item) => !text(item?.instructions, 2000) || !text(item?.videoId, 40))) return false;
  const openings = openingSessions(program);
  if (openings.length < 3) return false;
  return openings.every(({ session }) => {
    const exercises = session?.exercises || [];
    if (exercises.length === 0) return false;
    return exercises.every((exercise) => (exercise.variants || []).some(variantReady));
  });
}

export function welcomeContinuesToOnboarding({ status, program }) {
  return status === 'published' && programOnboardingReady(program);
}

export function onboardingBlocksTraining({ status, program, progress }) {
  if (!welcomeContinuesToOnboarding({ status, program })) return false;
  if (!progress || progress.completedAt) return false;
  return true;
}

export function requiredTestsWithoutGuide(program) {
  const tests = Array.isArray(program?.tests) ? program.tests : [];
  return tests.filter(
    (item) => item?.required === true && (!text(item?.instructions, 2000) || !text(item?.videoId, 40))
  );
}

export function missingRequiredAnswers(tests, attempts) {
  return (tests || []).filter((test) => {
    if (test?.required !== true) return false;
    return !(attempts || []).some(
      (attempt) =>
        attempt?.testId === test.id &&
        (attempt.status === 'completed' || attempt.status === 'not_performed')
    );
  });
}

export function normalizeAssessmentEntry(test, body) {
  const notPerformed = body?.status === 'not_performed' || body?.performed === false;
  const notes = text(body?.notes, 500);
  const base = {
    testId: test.id,
    testName: text(test.name, 160),
    protocolVersion: Number(test.protocolVersion) > 0 ? Number(test.protocolVersion) : 1,
    unit: text(test.unit, 40),
    resultType: test.resultType || 'number',
    laterality: test.laterality || 'none',
    conditions: text(test.conditions, 500),
    notes,
  };
  if (notPerformed) {
    return { ok: true, entry: { ...base, status: 'not_performed', values: [] } };
  }

  const incoming = Array.isArray(body?.values) ? body.values : [];
  const values = incoming
    .map((value) => {
      const side = ['left', 'right', 'none'].includes(value?.side) ? value.side : 'none';
      if (test.resultType === 'text') {
        const textValue = text(value?.textValue, 500);
        return textValue ? { side, numericValue: null, textValue } : null;
      }
      if (value?.numericValue === '' || value?.numericValue == null) return null;
      const numericValue = Number(value.numericValue);
      return Number.isFinite(numericValue) ? { side, numericValue, textValue: '' } : null;
    })
    .filter(Boolean);
  if (values.length === 0) {
    return { ok: false, error: 'Cargá un resultado o indicá que no pudiste realizarla.' };
  }
  return { ok: true, entry: { ...base, status: 'completed', values } };
}

export function appendAssessmentAttempt(history, entry) {
  return [...(Array.isArray(history) ? history : []), entry];
}

export function nextOnboardingStep(step) {
  const index = STEPS.indexOf(step);
  if (index < 0 || index >= STEPS.length - 1) return 'completo';
  return STEPS[index + 1];
}

export function listPublishIssues(program) {
  const issues = [];
  const blocks = Array.isArray(program?.blocks) ? program.blocks : [];
  if (blocks.length === 0) issues.push({ area: 'entrenamientos', message: 'No hay bloques.' });
  for (const block of blocks) {
    const blockName = text(block?.title, 160) || 'Bloque sin título';
    const sessions = Array.isArray(block?.sessions) ? block.sessions : [];
    if (sessions.length === 0) {
      issues.push({ area: 'entrenamientos', blockId: block.id, message: `${blockName} no tiene sesiones.` });
    }
    for (const session of sessions) {
      const code = text(session?.code, 12);
      const title = text(session?.title, 160);
      const sessionName = !title
        ? code || 'Sesión sin nombre'
        : !code || title.toUpperCase().startsWith(code.toUpperCase())
          ? title
          : `${code} ${title}`;
      const where = `${blockName} · ${sessionName}`;
      if (!text(session?.code, 12) || !text(session?.title, 160)) {
        issues.push({
          area: 'entrenamientos',
          blockId: block.id,
          sessionId: session.id,
          message: `${where} está incompleta: faltan el código o el nombre.`,
        });
      }
      const exercises = Array.isArray(session?.exercises) ? session.exercises : [];
      if (exercises.length === 0) {
        issues.push({ area: 'entrenamientos', blockId: block.id, sessionId: session.id, message: `${where} no tiene ejercicios.` });
      }
      for (const exercise of exercises) {
        const hasVariant = (exercise.variants || []).some((variant) => text(variant?.name, 160));
        if (!hasVariant) {
          issues.push({
            area: 'entrenamientos',
            blockId: block.id,
            sessionId: session.id,
            message: `${text(exercise?.name, 160) || 'Un ejercicio'} en ${where} no tiene variantes.`,
          });
        }
      }
    }
  }
  for (const test of program?.tests || []) {
    if (test?.required === true && (!text(test.instructions, 2000) || !text(test.videoId, 40))) {
      issues.push({
        area: 'evaluaciones',
        message: `La evaluación obligatoria «${text(test.name, 160) || 'sin nombre'}» no tiene instrucciones o video.`,
      });
    }
  }
  for (const battery of program?.batteries || []) {
    if (!(battery.testIds || []).length) {
      issues.push({ area: 'evaluaciones', message: `La batería «${text(battery.name, 160) || 'sin nombre'}» no tiene pruebas.` });
    }
  }
  for (const moment of program?.moments || []) {
    if (!moment?.batteryId) issues.push({ area: 'evaluaciones', message: 'Hay un momento sin batería.' });
    if (moment?.timing === 'block_end' && !moment.blockId) {
      issues.push({ area: 'evaluaciones', message: 'Un momento de fin de bloque no indica cuál bloque.' });
    }
  }
  const { tests } = initialTests(program);
  if (!tests.length) {
    issues.push({ area: 'configuracion', message: 'El onboarding no tiene una batería inicial con pruebas.' });
  }
  const openings = openingSessions(program);
  const pending = openings.filter(({ session }) => {
    const exercises = session?.exercises || [];
    if (exercises.length === 0) return true;
    return exercises.some((exercise) => !(exercise.variants || []).some((variant) => text(variant?.name, 160)));
  });
  if (openings.length < 3 || pending.length > 0) {
    issues.push({
      area: 'configuracion',
      blockId: openings[0]?.block?.id,
      sessionId: pending[0]?.session?.id || openings[0]?.session?.id,
      message: 'Las sesiones A, B y C del primer bloque necesitan una variante en cada ejercicio para el onboarding.',
    });
  }
  return issues;
}

export function trainingWelcomeParagraph(courseName) {
  const name = text(courseName, 160) || 'Cuerpo Autónomo';
  return `¡Bienvenido a ${name}! Antes de empezar a entrenar, vamos a conocer tu punto de partida. Preparé algunas evaluaciones sencillas, con videos que te muestran cómo realizarlas. Después vas a elegir las variantes de los ejercicios con las que querés comenzar. Toda esa información quedará guardada en tu perfil para que puedas reconocer tus avances a lo largo del proceso.`;
}

export function presentOnboardingProgram(program) {
  const { moment, battery, tests } = initialTests(program);
  const sessions = openingSessions(program).map(({ block, session }) => ({
    blockId: block.id,
    sessionId: session.id,
    code: text(session.code, 12),
    title: text(session.title, 160) || 'Sesión',
    exercises: (session.exercises || []).map(presentExercise),
  }));
  return {
    ready: programOnboardingReady(program),
    momentId: moment?.id || '',
    batteryId: battery?.id || '',
    tests: tests.map((item) => ({
      id: item.id,
      name: text(item.name, 160) || 'Evaluación',
      objective: text(item.objective, 500),
      instructions: text(item.instructions, 2000),
      videoId: text(item.videoId, 40),
      resultType: item.resultType || 'number',
      unit: text(item.unit, 40),
      laterality: item.laterality || 'none',
      required: item.required === true,
      protocolVersion: Number(item.protocolVersion) > 0 ? Number(item.protocolVersion) : 1,
    })),
    session: sessions[0] || null,
    sessions,
  };
}
