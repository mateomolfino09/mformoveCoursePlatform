import PhysicalAssessmentDefinition from '../../models/physicalAssessmentDefinitionModel.js';
import PhysicalAssessment from '../../models/physicalAssessmentModel.js';
import { DEFAULT_WEEK12_DAYS, freshTests, normalizeTests } from './catalog.mjs';
import {
  describeChange,
  describePerceptionChange,
  describeResult,
  enrollmentStart,
  normalizeAnswer,
  normalizeContext,
  normalizePerception,
  week12OpensAt,
} from './compare.mjs';
import { assessmentMediaKey } from './keys.mjs';

function productSlug(product) {
  return product?.cursoConfig?.slug || product?.slug || '';
}

export async function ensureDefinition(product, { create = false } = {}) {
  const existing = await PhysicalAssessmentDefinition.findOne({ productId: product._id });
  if (existing) return existing;
  const isProgram = productSlug(product) === 'cuerpo-autonomo';
  if (!create && !isProgram) return null;
  try {
    return await PhysicalAssessmentDefinition.create({
      productId: product._id,
      enabled: isProgram,
      week12AfterDays: DEFAULT_WEEK12_DAYS,
      introVideoKey: '',
      tests: freshTests(),
    });
  } catch (error) {
    if (error?.code === 11000) return PhysicalAssessmentDefinition.findOne({ productId: product._id });
    throw error;
  }
}

export function publicDefinition(definition) {
  const tests = normalizeTests(definition?.tests).filter((test) => test.active);
  return {
    enabled: definition?.enabled !== false,
    week12AfterDays: Number(definition?.week12AfterDays) || DEFAULT_WEEK12_DAYS,
    introVideoKey: assessmentMediaKey(definition?.introVideoKey),
    tests: tests.map((test) => ({
      ...test,
      demoVideoKey: assessmentMediaKey(test.demoVideoKey),
      previewVideoKey: assessmentMediaKey(test.previewVideoKey),
    })),
  };
}

function presentAttempt(doc) {
  if (!doc) return null;
  return {
    moment: doc.moment,
    status: doc.status,
    step: doc.step || 'intro',
    testIndex: doc.testIndex || 0,
    startedAt: doc.startedAt,
    completedAt: doc.completedAt,
    context: doc.context || { trainsNow: '', goal: '', discomfort: '' },
    perception: doc.perception || {},
    results: doc.results || [],
  };
}

export function scheduleFor(user, productId, days, now = new Date()) {
  const start = enrollmentStart(user?.cursosAdquiridos, productId) || (user?.rol === 'Admin' ? now : null);
  const opens = week12OpensAt(start, days);
  return {
    startAt: start,
    week12OpensAt: opens,
    week12Open: Boolean(opens && opens.getTime() <= now.getTime()),
  };
}

export async function loadStudentState(user, product) {
  const definitionDoc = await ensureDefinition(product);
  if (!definitionDoc || definitionDoc.enabled === false) return null;
  const definition = publicDefinition(definitionDoc);
  const attempts = await PhysicalAssessment.find({ userId: user._id, productId: product._id }).lean();
  const week0 = presentAttempt(attempts.find((item) => item.moment === 'week_0'));
  const week12 = presentAttempt(attempts.find((item) => item.moment === 'week_12'));
  const schedule = scheduleFor(user, product._id, definition.week12AfterDays);
  const comparison = week0?.status === 'completed' && week12?.status === 'completed'
    ? buildComparison(definition.tests, week0, week12)
    : [];
  return { definition, week0, week12, schedule, comparison };
}

export function cardForState(slug, state) {
  if (!state) return null;
  const href = `/${encodeURIComponent(slug)}/evaluacion`;
  const { week0, week12, schedule } = state;
  if (!week0 || week0.status !== 'completed') {
    return {
      href,
      eyebrow: '15 min',
      title: week0 ? 'Seguí tu evaluación inicial' : 'Antes de empezar: tu evaluación inicial',
      detail: 'No es un examen ni un diagnóstico. Se hace en casa y podés retomarla si la cortás.',
    };
  }
  if (week12?.status === 'completed') {
    return {
      href: `${href}?ver=comparacion`,
      eyebrow: 'Tu progreso',
      title: 'Mirá tu comparación',
      detail: 'Semana 0 y semana 12, prueba por prueba.',
    };
  }
  if (schedule.week12Open) {
    return {
      href: `${href}?moment=week_12`,
      eyebrow: '15 min',
      title: week12 ? 'Seguí tu evaluación de cierre' : 'Tu evaluación de las 12 semanas',
      detail: 'El mismo recorrido de la semana 0, para ver qué cambió.',
    };
  }
  const when = schedule.week12OpensAt
    ? schedule.week12OpensAt.toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })
    : '';
  return {
    href,
    eyebrow: 'Más adelante',
    title: 'La evaluación de cierre todavía no abre',
    detail: when ? `Se habilita el ${when}.` : 'Se habilita a las 12 semanas de tu inicio.',
  };
}

function resultMap(attempt) {
  return new Map((attempt?.results || []).map((result) => [result.testId, result]));
}

export function buildComparison(tests, week0, week12) {
  const before = resultMap(week0);
  const after = resultMap(week12);
  return tests.map((test) => ({
    testId: test.id,
    name: test.name,
    before: describeResult(test, before.get(test.id)),
    after: describeResult(test, after.get(test.id)),
    change: describeChange(test, before.get(test.id), after.get(test.id)),
  })).concat();
}

export function perceptionComparison(week0, week12) {
  return describePerceptionChange(week0?.perception, week12?.perception);
}

export function definitionUsesKey(definition, key) {
  if (!key || !definition) return false;
  if (assessmentMediaKey(definition.introVideoKey) === key) return true;
  return (definition.tests || []).some((test) => (
    assessmentMediaKey(test.demoVideoKey) === key || assessmentMediaKey(test.previewVideoKey) === key
  ));
}

export function applyProgress(definition, current, body) {
  const moment = body?.moment === 'week_12' ? 'week_12' : 'week_0';
  const completing = body?.action === 'complete';
  const tests = definition.tests.filter((test) => test.active !== false);
  const incoming = Array.isArray(body?.results) ? body.results : current?.results || [];
  const byId = new Map(incoming.map((result) => [result.testId, result]));
  const results = [];
  for (const test of tests) {
    const raw = byId.get(test.id);
    if (!raw) continue;
    const empty = raw.couldNotDo !== true && raw.level == null && raw.reps == null && !raw.variant && raw.secondsRight == null && raw.secondsLeft == null;
    if (empty && !raw.note) continue;
    const checked = normalizeAnswer(test, raw);
    if (!checked.ok) {
      if (completing) return checked;
      continue;
    }
    results.push(checked.value);
  }
  const context = normalizeContext(body?.context ?? current?.context, moment);
  const perceptionInput = body?.perception ?? current?.perception;
  const hasPerception = PERCEPTION_FILLED(perceptionInput);
  let perception = current?.perception || {};
  if (hasPerception) {
    const checked = normalizePerception(perceptionInput);
    if (checked.ok) perception = checked.value;
    else if (completing) return checked;
  }
  if (completing) {
    if (moment === 'week_0' && (!context.trainsNow || !context.goal)) {
      return { ok: false, error: 'Contanos qué entrenás hoy y qué te gustaría lograr.' };
    }
    if (results.length < tests.length) return { ok: false, error: 'Falta responder una prueba, o marcar que no se pudo hacer.' };
    const perceptionCheck = normalizePerception(perception);
    if (!perceptionCheck.ok) return perceptionCheck;
    perception = perceptionCheck.value;
  }
  return {
    ok: true,
    value: {
      moment,
      status: completing ? 'completed' : 'in_progress',
      step: String(body?.step || current?.step || 'intro').slice(0, 40),
      testIndex: Math.max(0, Number(body?.testIndex) || 0),
      context,
      perception,
      results,
      completedAt: completing ? new Date() : null,
    },
  };
}

function PERCEPTION_FILLED(input) {
  return ['awareness', 'mobility', 'strength', 'autonomy'].some((key) => input?.[key] != null && input[key] !== '');
}

export function csvCell(value) {
  const text = String(value ?? '').replace(/"/g, '""');
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe}"`;
}
