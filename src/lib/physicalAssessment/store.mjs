import PhysicalAssessmentDefinition from '../../models/physicalAssessmentDefinitionModel.js';
import PhysicalAssessment from '../../models/physicalAssessmentModel.js';
import PhysicalAssessmentNotice from '../../models/physicalAssessmentNoticeModel.js';
import PhysicalAssessmentWindow from '../../models/physicalAssessmentWindowModel.js';
import {
  DEFAULT_FOLLOW_UP_DAYS,
  DEFAULT_WEEK12_DAYS,
  PHOTO_TEST_IDS,
  freshQuestions,
  freshTests,
  normalizeQuestions,
  normalizeTests,
} from './catalog.mjs';
import {
  describeChange,
  describePerceptionChange,
  describeResult,
  legacyFromAnswers,
  normalizeAnswer,
  normalizeAnswers,
} from './compare.mjs';
import { assessmentMediaKey, assessmentPhotoKey } from './keys.mjs';
import { canWriteAssessment, currentWindow, listWindows, momentLabel } from './schedule.mjs';

function productSlug(product) {
  return product?.cursoConfig?.slug || product?.slug || '';
}

let indexesReady = null;

export function ensureAssessmentIndexes() {
  if (!indexesReady) {
    indexesReady = (async () => {
      await PhysicalAssessment.updateMany({ sequence: { $exists: false } }, { $set: { sequence: 0 } });
      const indexes = await PhysicalAssessment.collection.indexes();
      const legacy = indexes.find((index) => index.unique && index.key?.moment === 1 && index.key?.sequence == null);
      if (legacy?.name) await PhysicalAssessment.collection.dropIndex(legacy.name);
    })().catch((error) => {
      indexesReady = null;
      throw error;
    });
  }
  return indexesReady;
}

export async function ensureDefinition(product, { create = false } = {}) {
  await ensureAssessmentIndexes();
  let existing = await PhysicalAssessmentDefinition.findOne({ productId: product._id });
  const isProgram = productSlug(product) === 'cuerpo-autonomo';
  if (!existing) {
    if (!create && !isProgram) return null;
    try {
      existing = await PhysicalAssessmentDefinition.create({
        productId: product._id,
        enabled: isProgram,
        week12AfterDays: DEFAULT_WEEK12_DAYS,
        followUpAfterDays: DEFAULT_FOLLOW_UP_DAYS,
        introVideoKey: '',
        tests: freshTests(),
        questions: freshQuestions(),
      });
    } catch (error) {
      if (error?.code === 11000) existing = await PhysicalAssessmentDefinition.findOne({ productId: product._id });
      else throw error;
    }
  }
  if (!existing) return null;
  let changed = false;
  if (!existing.tests?.length) {
    existing.tests = freshTests();
    existing.photoFeatureVersion = 1;
    changed = true;
  } else if (Number(existing.photoFeatureVersion || 0) < 1) {
    existing.tests = normalizeTests(existing.tests).map((test) => (
      PHOTO_TEST_IDS.includes(test.id)
        ? { ...test, photoEnabled: true }
        : test
    ));
    existing.photoFeatureVersion = 1;
    existing.markModified('tests');
    changed = true;
  }
  const ids = new Set((existing.questions || []).map((question) => question.id));
  if (!ids.size || freshQuestions().some((question) => !ids.has(question.id))) {
    existing.questions = normalizeQuestions(existing.questions);
    existing.markModified('questions');
    changed = true;
  }
  if (existing.followUpAfterDays == null) {
    existing.followUpAfterDays = DEFAULT_FOLLOW_UP_DAYS;
    changed = true;
  }
  const missingShort = (existing.questions || []).some((question) => {
    if (question.group !== 'perception') return false;
    return !String(question.shortLabel || '').trim();
  });
  if (missingShort) {
    existing.questions = normalizeQuestions(existing.questions);
    existing.markModified('questions');
    changed = true;
  }
  if (changed) {
    try {
      await existing.save();
    } catch (error) {
      if (error?.name !== 'VersionError') throw error;
      existing = await PhysicalAssessmentDefinition.findOne({ productId: product._id });
    }
  }
  return existing;
}

export function publicDefinition(definition) {
  const tests = normalizeTests(definition?.tests).filter((test) => test.active);
  const questions = normalizeQuestions(definition?.questions).filter((question) => question.active);
  return {
    enabled: definition?.enabled !== false,
    week12AfterDays: Number(definition?.week12AfterDays ?? DEFAULT_WEEK12_DAYS),
    followUpAfterDays: Number(definition?.followUpAfterDays ?? DEFAULT_FOLLOW_UP_DAYS),
    introVideoKey: assessmentMediaKey(definition?.introVideoKey),
    tests: tests.map((test) => ({
      ...test,
      demoVideoKey: assessmentMediaKey(test.demoVideoKey),
      previewVideoKey: assessmentMediaKey(test.previewVideoKey),
      photoEnabled: test.photoEnabled === true,
      angles: test.angles || [],
    })),
    questions,
  };
}

export function editorDefinition(definition) {
  return {
    enabled: definition?.enabled !== false,
    week12AfterDays: Number(definition?.week12AfterDays ?? DEFAULT_WEEK12_DAYS),
    followUpAfterDays: Number(definition?.followUpAfterDays ?? DEFAULT_FOLLOW_UP_DAYS),
    introVideoKey: assessmentMediaKey(definition?.introVideoKey),
    tests: normalizeTests(definition?.tests?.length ? definition.tests : freshTests()).map((test) => ({
      ...test,
      demoVideoKey: assessmentMediaKey(test.demoVideoKey),
      previewVideoKey: assessmentMediaKey(test.previewVideoKey),
      photoEnabled: test.photoEnabled === true,
      angles: test.angles || [],
    })),
    questions: normalizeQuestions(definition?.questions),
  };
}

export function consentForProduct(user, productId) {
  const entry = (user?.assessmentPhotoConsents || []).find((item) => String(item.productId) === String(productId));
  if (!entry) return { privacyAcceptedAt: null, researchAcceptedAt: null, declinedAt: null };
  return {
    privacyAcceptedAt: entry.privacyAcceptedAt || null,
    researchAcceptedAt: entry.researchAcceptedAt || null,
    declinedAt: entry.declinedAt || null,
  };
}

function presentAttempt(doc) {
  if (!doc) return null;
  return {
    id: String(doc._id || ''),
    moment: doc.moment,
    sequence: Number(doc.sequence || 0),
    status: doc.status,
    step: doc.step || 'intro',
    testIndex: doc.testIndex || 0,
    startedAt: doc.startedAt,
    completedAt: doc.completedAt,
    context: doc.context || { trainsNow: '', goal: '', discomfort: '' },
    perception: doc.perception || {},
    reflection: doc.reflection || '',
    answers: doc.answers || [],
    results: doc.results || [],
  };
}

export function hasActiveAccess(user, productId, now = new Date()) {
  if (user?.rol === 'Admin') return true;
  const target = String(productId);
  return (user?.cursosAdquiridos || []).some((entry) => {
    const id = entry?.productoId?._id || entry?.productoId;
    if (!id || String(id) !== target) return false;
    if ((entry.status ?? 'active') !== 'active') return false;
    if (!entry.expiresAt) return true;
    return new Date(entry.expiresAt).getTime() > now.getTime();
  });
}

function noticeCopy(window) {
  const label = momentLabel(window.moment, window.sequence);
  return {
    moment: window.moment,
    sequence: window.sequence,
    title: window.moment === 'week_0' ? 'Antes de empezar: tu evaluación inicial' : `Ya podés hacer tu evaluación: ${label}`,
    detail: 'No es un examen ni un diagnóstico. Lleva unos 15 minutos. Necesitás una silla, una pared y un cronómetro.',
  };
}

async function ensureOpenNotices(user, product, windows) {
  const now = new Date();
  for (const window of windows) {
    if (window.moment === 'week_0' || !window.open || window.completed) continue;
    await PhysicalAssessmentNotice.updateOne(
      { userId: user._id, productId: product._id, moment: window.moment, sequence: window.sequence },
      { $setOnInsert: { activatedAt: now, dismissedAt: null } },
      { upsert: true }
    );
  }
  return PhysicalAssessmentNotice.find({ userId: user._id, productId: product._id }).lean();
}

export async function loadStudentState(user, product, now = new Date()) {
  const definitionDoc = await ensureDefinition(product);
  if (!definitionDoc || definitionDoc.enabled === false) return null;
  const definition = publicDefinition(definitionDoc);
  const [attemptDocs, manualDocs] = await Promise.all([
    PhysicalAssessment.find({ userId: user._id, productId: product._id }).lean(),
    PhysicalAssessmentWindow.find({ userId: user._id, productId: product._id }).lean(),
  ]);
  let notices = await PhysicalAssessmentNotice.find({ userId: user._id, productId: product._id }).lean();
  const attempts = attemptDocs.map(presentAttempt);
  const week0Activated = user?.rol === 'Admin'
    || notices.some((notice) => notice.moment === 'week_0')
    || attempts.some((attempt) => attempt.moment === 'week_0');
  const access = hasActiveAccess(user, product._id, now);
  let windows = listWindows({
    attempts,
    week12AfterDays: definition.week12AfterDays,
    followUpAfterDays: definition.followUpAfterDays,
    manuals: manualDocs,
    now,
    hasAccess: access,
    week0Activated,
  });
  notices = await ensureOpenNotices(user, product, windows);
  windows = listWindows({
    attempts,
    week12AfterDays: definition.week12AfterDays,
    followUpAfterDays: definition.followUpAfterDays,
    manuals: manualDocs,
    now,
    hasAccess: access,
    week0Activated,
  });
  const current = currentWindow(windows);
  const pending = current
    ? notices.find((notice) => !notice.dismissedAt && notice.moment === current.moment && Number(notice.sequence || 0) === Number(current.sequence || 0))
    : null;
  const week12 = windows.find((window) => window.moment === 'week_12');
  return {
    definition,
    attempts,
    windows,
    current,
    notice: pending ? noticeCopy(current) : null,
    week0: attempts.find((attempt) => attempt.moment === 'week_0') || null,
    week12: attempts.find((attempt) => attempt.moment === 'week_12') || null,
    photoConsent: consentForProduct(user, product._id),
    schedule: {
      week12OpensAt: week12?.opensAt || null,
      week12Open: Boolean(week12?.open),
      followUpAfterDays: definition.followUpAfterDays,
    },
  };
}

export async function dismissAssessmentNotice(userId, productId, moment, sequence = 0) {
  await PhysicalAssessmentNotice.updateOne(
    { userId, productId, moment, sequence: Number(sequence || 0) },
    { $set: { dismissedAt: new Date() } }
  );
}

export { canWriteAssessment };

function resultMap(attempt) {
  return new Map((attempt?.results || []).map((result) => [result.testId, result]));
}

export function orderedCompleted(attempts) {
  return [...(attempts || [])]
    .filter((attempt) => attempt.status === 'completed' && attempt.completedAt)
    .sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt));
}

export function selectComparisonRange(attempts, fromId = '', toId = '') {
  const completed = orderedCompleted(attempts);
  let before = completed.find((attempt) => attempt.id === fromId) || completed[0] || null;
  let after = completed.find((attempt) => attempt.id === toId) || completed[completed.length - 1] || null;
  if (before && after && new Date(before.completedAt).getTime() > new Date(after.completedAt).getTime()) {
    const swap = before;
    before = after;
    after = swap;
  }
  return {
    completed,
    before,
    after,
    options: completed.map((attempt) => ({
      id: attempt.id,
      label: momentLabel(attempt.moment, attempt.sequence),
      completedAt: attempt.completedAt,
    })),
    selected: { from: before?.id || '', to: after?.id || '' },
  };
}

const HIGHLIGHT_NAMES = {
  plegado: 'Plegado',
  sentadilla: 'Sentadilla',
  flexiones: 'Flexiones',
  silla: 'Silla',
  equilibrio: 'Equilibrio',
  hombros: 'Hombros',
};

export function highlightChanges(tests, previous, current, limit = 3) {
  if (!previous || !current) return [];
  return buildComparison(tests, previous, current)
    .filter((row) => row.change && row.before !== row.after)
    .slice(0, limit)
    .map((row) => `${HIGHLIGHT_NAMES[row.testId] || row.name}: ${row.change}`);
}

export function buildComparison(tests, beforeAttempt, afterAttempt) {
  const before = resultMap(beforeAttempt);
  const after = resultMap(afterAttempt);
  return tests.map((test) => ({
    testId: test.id,
    name: test.name,
    resultType: test.resultType,
    before: describeResult(test, before.get(test.id)),
    after: describeResult(test, after.get(test.id)),
    change: describeChange(test, before.get(test.id), after.get(test.id)),
  }));
}

export function perceptionComparison(before, after, questions) {
  return describePerceptionChange(before, after, questions);
}

export function progressSnapshot(definition, attempts) {
  const completed = [...(attempts || [])]
    .filter((attempt) => attempt.status === 'completed' && attempt.completedAt)
    .sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt));
  const timeline = completed.map((attempt) => ({
    id: attempt.id,
    moment: attempt.moment,
    sequence: attempt.sequence,
    label: momentLabel(attempt.moment, attempt.sequence),
    completedAt: attempt.completedAt,
    context: attempt.context,
    reflection: attempt.reflection,
    answers: attempt.answers || [],
  }));
  const tests = (definition?.tests || []).map((test) => ({
    id: test.id,
    name: test.name,
    resultType: test.resultType,
    photoEnabled: test.photoEnabled === true,
    points: completed.map((attempt) => {
      const result = (attempt.results || []).find((item) => item.testId === test.id);
      return {
        label: momentLabel(attempt.moment, attempt.sequence),
        text: describeResult(test, result),
        number: numericPoint(test, result),
        assessmentId: attempt.id,
        completedAt: attempt.completedAt,
        photoKey: assessmentPhotoKey(result?.photoKey),
        photoMeta: result?.photoMeta || null,
        angles: result?.angles || null,
        levelIndex: levelIndex(test, result),
        levelCount: test.resultType === 'level' ? (test.options || []).length : 0,
      };
    }),
  }));
  const scales = normalizeQuestions(definition?.questions).filter((question) => question.group === 'perception');
  const perception = scales.map((question) => ({
    id: question.id,
    label: String(question.shortLabel || '').trim() || question.prompt,
    prompt: question.prompt,
    shortLabel: String(question.shortLabel || '').trim(),
    points: completed.map((attempt) => ({
      label: momentLabel(attempt.moment, attempt.sequence),
      assessmentId: attempt.id,
      number: perceptionNumber(attempt, question.id),
    })),
  }));
  return { timeline, tests, perception, completed };
}

function perceptionNumber(attempt, key) {
  if (attempt?.perception?.[key] != null && attempt.perception[key] !== '') return Number(attempt.perception[key]);
  const found = (attempt?.answers || []).find((item) => item.questionId === key);
  if (!found || found.value === '') return null;
  const number = Number(found.value);
  return Number.isFinite(number) ? number : null;
}

function levelIndex(test, result) {
  if (!result || result.couldNotDo || test.resultType !== 'level') return null;
  const index = (test.options || []).findIndex((option) => option.value === result.level);
  return index >= 0 ? index : null;
}

function numericPoint(test, result) {
  if (!result || result.couldNotDo) return null;
  if (test.resultType === 'reps' || test.resultType === 'variant_reps') return result.reps ?? null;
  if (test.resultType === 'seconds_bilateral') {
    if (result.secondsRight == null || result.secondsLeft == null) return null;
    return Math.round((Number(result.secondsRight) + Number(result.secondsLeft)) / 2);
  }
  return null;
}

export function definitionUsesKey(definition, key) {
  if (!key || !definition) return false;
  if (assessmentMediaKey(definition.introVideoKey) === key) return true;
  return (definition.tests || []).some((test) => (
    assessmentMediaKey(test.demoVideoKey) === key || assessmentMediaKey(test.previewVideoKey) === key
  ));
}

function answersInput(body, current) {
  if (body?.answers && typeof body.answers === 'object') return body.answers;
  const legacy = {};
  const context = body?.context ?? current?.context;
  const perception = body?.perception ?? current?.perception;
  if (context) {
    legacy.trains = context.trainsNow;
    legacy.goal = context.goal;
    legacy.discomfort = context.discomfort;
  }
  if (perception) {
    legacy.awareness = perception.awareness;
    legacy.mobility = perception.mobility;
    legacy.strength = perception.strength;
    legacy.autonomy = perception.autonomy;
  }
  if (body?.reflection || current?.reflection) legacy.reflection = body?.reflection ?? current?.reflection;
  return legacy;
}

export function applyProgress(definition, current, body) {
  const moment = ['week_0', 'week_12', 'follow_up'].includes(body?.moment) ? body.moment : 'week_0';
  const sequence = moment === 'follow_up' ? Math.max(1, Number(body?.sequence) || 1) : 0;
  const completing = body?.action === 'complete';
  const tests = (definition.tests || []).filter((test) => test.active !== false);
  const incoming = Array.isArray(body?.results) ? body.results : current?.results || [];
  const byId = new Map(incoming.map((result) => [result.testId, result]));
  const results = [];
  const previousById = new Map((current?.results || []).map((result) => [result.testId, result]));
  for (const test of tests) {
    const raw = byId.get(test.id);
    if (!raw) continue;
    const previous = previousById.get(test.id);
    const empty = raw.couldNotDo !== true && raw.level == null && raw.reps == null && !raw.variant && raw.secondsRight == null && raw.secondsLeft == null;
    if (empty && !raw.note && !raw.photoKey && !previous?.photoKey) continue;
    const merged = {
      ...raw,
      photoKey: raw.photoKey != null ? raw.photoKey : previous?.photoKey,
      photoMeta: raw.photoMeta != null ? raw.photoMeta : previous?.photoMeta,
      angles: raw.angles != null ? raw.angles : previous?.angles,
      landmarks: raw.landmarks != null ? raw.landmarks : previous?.landmarks,
      angleSource: raw.angleSource != null ? raw.angleSource : previous?.angleSource,
      modelVersion: raw.modelVersion != null ? raw.modelVersion : previous?.modelVersion,
    };
    const checked = normalizeAnswer(test, merged);
    if (!checked.ok) {
      if (completing) return checked;
      continue;
    }
    if (checked.value.photoKey && !assessmentPhotoKey(checked.value.photoKey)) {
      checked.value.photoKey = assessmentPhotoKey(previous?.photoKey) || '';
      if (!checked.value.photoKey) checked.value.photoMeta = {};
    }
    results.push(checked.value);
  }
  const checkedAnswers = normalizeAnswers(definition.questions, moment, answersInput(body, current), completing);
  if (!checkedAnswers.ok) return checkedAnswers;
  const legacy = legacyFromAnswers(checkedAnswers.value);
  if (completing && results.length < tests.length) {
    return { ok: false, error: 'Falta responder una prueba, o marcar que no se pudo hacer.' };
  }
  return {
    ok: true,
    value: {
      moment,
      sequence,
      status: completing ? 'completed' : 'in_progress',
      step: String(body?.step || current?.step || 'intro').slice(0, 40),
      testIndex: Math.max(0, Number(body?.testIndex) || 0),
      context: legacy.context,
      perception: legacy.perception,
      reflection: legacy.reflection,
      answers: checkedAnswers.value,
      results,
      completedAt: completing ? new Date() : current?.completedAt || null,
    },
  };
}

export function csvCell(value) {
  const text = String(value ?? '').replace(/"/g, '""');
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe}"`;
}
