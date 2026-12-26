import PhysicalAssessmentDefinition from '../../models/physicalAssessmentDefinitionModel.js';
import PhysicalAssessment from '../../models/physicalAssessmentModel.js';
import PhysicalAssessmentNotice from '../../models/physicalAssessmentNoticeModel.js';
import PhysicalAssessmentWindow from '../../models/physicalAssessmentWindowModel.js';
import {
  DEFAULT_FOLLOW_UP_DAYS,
  DEFAULT_WEEK12_DAYS,
  PHOTO_TEST_IDS,
  PROTOCOL_V1,
  PROTOCOL_V2,
  freshProtocolV2Tests,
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
import { assessmentOwnerFilter, escuelaIdForAssessmentProduct } from './escuelaScope.mjs';
import { escuelaAssessmentSchedule, isAccessEntryVigente } from '../escuelaAccessRules.mjs';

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
  const escuelaId = await escuelaIdForAssessmentProduct(product);
  let existing = await PhysicalAssessmentDefinition.findOne({ productId: product._id });
  const isProgram = productSlug(product) === 'cuerpo-autonomo';
  if (!existing) {
    if (!create && !isProgram) return null;
    try {
      existing = await PhysicalAssessmentDefinition.create({
        productId: product._id,
        escuelaId,
        enabled: isProgram,
        week12AfterDays: DEFAULT_WEEK12_DAYS,
        followUpAfterDays: DEFAULT_FOLLOW_UP_DAYS,
        introVideoKey: '',
        protocolVersion: PROTOCOL_V2,
        tests: freshProtocolV2Tests(),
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
  if (escuelaId && String(existing.escuelaId || '') !== String(escuelaId)) {
    existing.escuelaId = escuelaId;
    changed = true;
  }
  if (Number(existing.protocolVersion || PROTOCOL_V1) < PROTOCOL_V2) {
    if (!existing.legacyTests?.length) {
      existing.legacyTests = existing.tests?.length ? existing.tests : freshTests();
      existing.markModified('legacyTests');
    }
    existing.tests = freshProtocolV2Tests();
    existing.protocolVersion = PROTOCOL_V2;
    existing.photoFeatureVersion = 2;
    existing.markModified('tests');
    changed = true;
  } else if (Number(existing.protocolVersion || PROTOCOL_V1) >= PROTOCOL_V2) {
    const catalog = new Map(freshProtocolV2Tests().map((test) => [test.id, test]));
    const legacyById = new Map((existing.legacyTests || []).map((test) => [test.id, test]));
    const synced = normalizeTests(existing.tests).map((test) => {
      const fresh = catalog.get(test.id);
      if (!fresh) return test;
      const slots = test.photoSlots || [];
      const oldHip = test.id === 'cadera' && slots.join(',') === 'izquierda,derecha';
      const staleGuide = !test.cameraGuide
        || (test.id === 'cadera' && /Una foto por lado/.test(test.cameraGuide))
        || (test.id === 'saltos' && /Grabá los 40 segundos completos/.test(test.cameraGuide) && !/lateral continuo/.test(test.cameraGuide))
        || (test.id === 'secuencia' && /durante toda la secuencia/.test(test.cameraGuide) && !/tres ejecuciones/.test(test.cameraGuide));
      const staleInstruction = (test.id === 'cadera' && /una foto de cada lado/.test(test.instruction || ''))
        || (test.id === 'saltos' && /video de costado/.test(test.instruction || '') && !/lateral continuo/.test(test.instruction || ''))
        || (test.id === 'secuencia' && /Grabá un video de frente, con el cuerpo entero/.test(test.instruction || ''));
      return {
        ...test,
        block: fresh.block || test.block || '',
        photoSlots: oldHip ? fresh.photoSlots : test.photoSlots,
        instruction: staleInstruction || (fresh.videoRequired && !/Grabá/.test(test.instruction || ''))
          ? fresh.instruction
          : test.instruction,
        cameraGuide: staleGuide || (fresh.videoRequired && !test.cameraGuide)
          ? fresh.cameraGuide
          : (test.cameraGuide || fresh.cameraGuide || ''),
        videoEnabled: fresh.videoEnabled === true ? true : test.videoEnabled,
        videoRequired: typeof fresh.videoRequired === 'boolean' ? fresh.videoRequired : test.videoRequired,
        exampleImage: test.exampleImage || fresh.exampleImage || '',
        exampleBeforeImage: test.exampleBeforeImage || fresh.exampleBeforeImage || test.exampleImage || '',
        exampleAfterImage: test.exampleAfterImage || fresh.exampleAfterImage || '',
        exampleBeforeImageAlt: test.exampleBeforeImageAlt || '',
        exampleAfterImageAlt: test.exampleAfterImageAlt || '',
        exampleBeforeLandmarks: Object.keys(test.exampleBeforeLandmarks || {}).length
          ? test.exampleBeforeLandmarks
          : (fresh.exampleBeforeLandmarks || {}),
        exampleAfterLandmarks: Object.keys(test.exampleAfterLandmarks || {}).length
          ? test.exampleAfterLandmarks
          : (fresh.exampleAfterLandmarks || {}),
        exampleBeforeLandmarksAlt: test.exampleBeforeLandmarksAlt || {},
        exampleAfterLandmarksAlt: test.exampleAfterLandmarksAlt || {},
        exampleBeforeAngles: test.exampleBeforeAngles || fresh.exampleBeforeAngles || {},
        exampleAfterAngles: test.exampleAfterAngles || fresh.exampleAfterAngles || {},
        exampleBeforeAnglesAlt: test.exampleBeforeAnglesAlt || {},
        exampleAfterAnglesAlt: test.exampleAfterAnglesAlt || {},
        demoVideoKey: test.demoVideoKey || legacyById.get(test.id)?.demoVideoKey || '',
        previewVideoKey: test.previewVideoKey || legacyById.get(test.id)?.previewVideoKey || '',
        demoVideoKeyAlt: test.demoVideoKeyAlt || '',
        previewVideoKeyAlt: test.previewVideoKeyAlt || '',
      };
    });
    const previous = JSON.stringify((existing.tests || []).map((test) => ({
      id: test.id,
      block: test.block || '',
      photoSlots: test.photoSlots || [],
      instruction: test.instruction || '',
      cameraGuide: test.cameraGuide || '',
      videoEnabled: test.videoEnabled === true,
      videoRequired: test.videoRequired === true,
      exampleImage: test.exampleImage || '',
      exampleBeforeImage: test.exampleBeforeImage || '',
      exampleAfterImage: test.exampleAfterImage || '',
      exampleBeforeImageAlt: test.exampleBeforeImageAlt || '',
      exampleAfterImageAlt: test.exampleAfterImageAlt || '',
      exampleBeforeLandmarks: test.exampleBeforeLandmarks || {},
      exampleAfterLandmarks: test.exampleAfterLandmarks || {},
      exampleBeforeLandmarksAlt: test.exampleBeforeLandmarksAlt || {},
      exampleAfterLandmarksAlt: test.exampleAfterLandmarksAlt || {},
      demoVideoKey: test.demoVideoKey || '',
      previewVideoKey: test.previewVideoKey || '',
      demoVideoKeyAlt: test.demoVideoKeyAlt || '',
      previewVideoKeyAlt: test.previewVideoKeyAlt || '',
    })));
    const next = JSON.stringify(synced.map((test) => ({
      id: test.id,
      block: test.block || '',
      photoSlots: test.photoSlots || [],
      instruction: test.instruction || '',
      cameraGuide: test.cameraGuide || '',
      videoEnabled: test.videoEnabled === true,
      videoRequired: test.videoRequired === true,
      exampleImage: test.exampleImage || '',
      exampleBeforeImage: test.exampleBeforeImage || '',
      exampleAfterImage: test.exampleAfterImage || '',
      exampleBeforeImageAlt: test.exampleBeforeImageAlt || '',
      exampleAfterImageAlt: test.exampleAfterImageAlt || '',
      exampleBeforeLandmarks: test.exampleBeforeLandmarks || {},
      exampleAfterLandmarks: test.exampleAfterLandmarks || {},
      exampleBeforeLandmarksAlt: test.exampleBeforeLandmarksAlt || {},
      exampleAfterLandmarksAlt: test.exampleAfterLandmarksAlt || {},
      demoVideoKey: test.demoVideoKey || '',
      previewVideoKey: test.previewVideoKey || '',
      demoVideoKeyAlt: test.demoVideoKeyAlt || '',
      previewVideoKeyAlt: test.previewVideoKeyAlt || '',
    })));
    if (previous !== next) {
      existing.tests = synced;
      existing.markModified('tests');
      changed = true;
    }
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

export function publicDefinition(definition, attempt = null) {
  const snapshotTests = attempt?.protocolSnapshot?.tests?.length ? attempt.protocolSnapshot.tests : null;
  const completedLegacy = !snapshotTests
    && attempt?.status === 'completed'
    && Number(attempt?.protocolVersion ?? PROTOCOL_V1) < PROTOCOL_V2
    && definition?.legacyTests?.length;
  const sourceTests = snapshotTests
    ? snapshotTests
    : completedLegacy
      ? definition.legacyTests
      : definition?.tests;
  const tests = normalizeTests(sourceTests).filter((test) => test.active);
  const liveById = new Map(normalizeTests(definition?.tests).map((test) => [test.id, test]));
  const questions = normalizeQuestions(definition?.questions).filter((question) => question.active);
  return {
    enabled: definition?.enabled !== false,
    protocolVersion: Number(definition?.protocolVersion || PROTOCOL_V2),
    week12AfterDays: Number(definition?.week12AfterDays ?? DEFAULT_WEEK12_DAYS),
    followUpAfterDays: Number(definition?.followUpAfterDays ?? DEFAULT_FOLLOW_UP_DAYS),
    introVideoKey: assessmentMediaKey(definition?.introVideoKey),
    tests: tests.map((test) => {
      const live = liveById.get(test.id);
      return {
        ...test,
        demoVideoKey: assessmentMediaKey(live ? live.demoVideoKey : test.demoVideoKey),
        previewVideoKey: assessmentMediaKey(live ? live.previewVideoKey : test.previewVideoKey),
        demoVideoKeyAlt: assessmentMediaKey(live ? live.demoVideoKeyAlt : test.demoVideoKeyAlt),
        previewVideoKeyAlt: assessmentMediaKey(live ? live.previewVideoKeyAlt : test.previewVideoKeyAlt),
        exampleImage: live ? (live.exampleImage || '') : (test.exampleImage || ''),
        exampleBeforeImage: live ? (live.exampleBeforeImage || '') : (test.exampleBeforeImage || ''),
        exampleAfterImage: live ? (live.exampleAfterImage || '') : (test.exampleAfterImage || ''),
        exampleBeforeImageAlt: live ? (live.exampleBeforeImageAlt || '') : (test.exampleBeforeImageAlt || ''),
        exampleAfterImageAlt: live ? (live.exampleAfterImageAlt || '') : (test.exampleAfterImageAlt || ''),
        exampleBeforeLandmarks: live ? (live.exampleBeforeLandmarks || {}) : (test.exampleBeforeLandmarks || {}),
        exampleAfterLandmarks: live ? (live.exampleAfterLandmarks || {}) : (test.exampleAfterLandmarks || {}),
        exampleBeforeLandmarksAlt: live ? (live.exampleBeforeLandmarksAlt || {}) : (test.exampleBeforeLandmarksAlt || {}),
        exampleAfterLandmarksAlt: live ? (live.exampleAfterLandmarksAlt || {}) : (test.exampleAfterLandmarksAlt || {}),
        exampleBeforeAngles: live ? (live.exampleBeforeAngles || {}) : (test.exampleBeforeAngles || {}),
        exampleAfterAngles: live ? (live.exampleAfterAngles || {}) : (test.exampleAfterAngles || {}),
        exampleBeforeAnglesAlt: live ? (live.exampleBeforeAnglesAlt || {}) : (test.exampleBeforeAnglesAlt || {}),
        exampleAfterAnglesAlt: live ? (live.exampleAfterAnglesAlt || {}) : (test.exampleAfterAnglesAlt || {}),
        photoEnabled: test.photoEnabled === true,
        photoRequired: test.photoRequired === true,
        photoSlots: test.photoSlots || [],
        videoEnabled: test.videoEnabled === true,
        videoRequired: test.videoRequired === true,
        cameraGuide: test.cameraGuide || '',
        rubric: test.rubric || [],
        angles: test.angles || [],
      };
    }),
    questions,
  };
}

export function editorDefinition(definition) {
  return {
    enabled: definition?.enabled !== false,
    week12AfterDays: Number(definition?.week12AfterDays ?? DEFAULT_WEEK12_DAYS),
    followUpAfterDays: Number(definition?.followUpAfterDays ?? DEFAULT_FOLLOW_UP_DAYS),
    introVideoKey: assessmentMediaKey(definition?.introVideoKey),
    protocolVersion: Number(definition?.protocolVersion || PROTOCOL_V2),
    tests: normalizeTests(definition?.tests?.length ? definition.tests : freshProtocolV2Tests()).map((test) => ({
      ...test,
      demoVideoKey: assessmentMediaKey(test.demoVideoKey),
      previewVideoKey: assessmentMediaKey(test.previewVideoKey),
      demoVideoKeyAlt: assessmentMediaKey(test.demoVideoKeyAlt),
      previewVideoKeyAlt: assessmentMediaKey(test.previewVideoKeyAlt),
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
    reviewStatus: doc.reviewStatus || (doc.status === 'completed' ? 'pending' : ''),
    reviewStartedAt: doc.reviewStartedAt || null,
    reviewedAt: doc.reviewedAt || null,
    step: doc.step || 'intro',
    testIndex: doc.testIndex || 0,
    startedAt: doc.startedAt,
    completedAt: doc.completedAt,
    context: doc.context || { trainsNow: '', goal: '', discomfort: '' },
    perception: doc.perception || {},
    reflection: doc.reflection || '',
    answers: doc.answers || [],
    results: doc.results || [],
    protocolVersion: doc.protocolVersion != null
      ? Number(doc.protocolVersion)
      : (doc.status === 'completed' ? PROTOCOL_V1 : PROTOCOL_V2),
    protocolSnapshot: doc.protocolSnapshot || null,
  };
}

export function hasActiveAccess(user, productId, now = new Date()) {
  if (user?.rol === 'Admin') return true;
  const escuelaMember = (user?.escuelasAdquiridas || []).some((entry) => isAccessEntryVigente(entry, now));
  if (escuelaMember) return true;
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
  const escuelaId = await escuelaIdForAssessmentProduct(product);
  for (const window of windows) {
    if (window.moment === 'week_0' || !window.open || window.completed) continue;
    await PhysicalAssessmentNotice.updateOne(
      { userId: user._id, productId: product._id, moment: window.moment, sequence: window.sequence },
      { $setOnInsert: { activatedAt: now, dismissedAt: null, escuelaId } },
      { upsert: true }
    );
  }
  return PhysicalAssessmentNotice.find(assessmentOwnerFilter(user._id, product._id, escuelaId)).lean();
}

export async function loadStudentState(user, product, now = new Date()) {
  const definitionDoc = await ensureDefinition(product);
  if (!definitionDoc || definitionDoc.enabled === false) return null;
  const definition = publicDefinition(definitionDoc);
  const escuelaId = await escuelaIdForAssessmentProduct(product);
  const owner = assessmentOwnerFilter(user._id, product._id, escuelaId);
  const [attemptDocs, manualDocs] = await Promise.all([
    PhysicalAssessment.find(owner).lean(),
    PhysicalAssessmentWindow.find(owner).lean(),
  ]);
  let notices = await PhysicalAssessmentNotice.find(owner).lean();
  const attempts = attemptDocs.map(presentAttempt);
  const inProgress = attempts.find((attempt) => attempt.status !== 'completed');
  const activeDefinition = publicDefinition(definitionDoc, inProgress);
  const access = hasActiveAccess(user, product._id, now);
  const scheduleDates = escuelaAssessmentSchedule(user);
  const assessmentReady = !scheduleDates.assessmentOpensAt
    || new Date(scheduleDates.assessmentOpensAt).getTime() <= now.getTime();
  const week0Activated = user?.rol === 'Admin'
    || notices.some((notice) => notice.moment === 'week_0')
    || attempts.some((attempt) => attempt.moment === 'week_0')
    || (access && assessmentReady);
  let windows = listWindows({
    attempts,
    week12AfterDays: definition.week12AfterDays,
    followUpAfterDays: definition.followUpAfterDays,
    manuals: manualDocs,
    now,
    hasAccess: access,
    week0Activated,
    ...scheduleDates,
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
    ...scheduleDates,
  });
  const current = currentWindow(windows);
  const initialStillDue = current?.moment === 'week_0' && !current.completed;
  const pending = !current
    ? null
    : initialStillDue
      ? current
      : notices.find((notice) => !notice.dismissedAt && notice.moment === current.moment && Number(notice.sequence || 0) === Number(current.sequence || 0));
  const week12 = windows.find((window) => window.moment === 'week_12');
  return {
    definition: activeDefinition,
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
  cadera: 'Cadera',
  barra: 'Barra',
  saltos: 'Saltos',
  secuencia: 'Secuencia',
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

export function progressSnapshot(definition, attempts, options = {}) {
  const includeOpen = options?.includeOpen === true;
  const completed = [...(attempts || [])]
    .filter((attempt) => attempt.status === 'completed' && attempt.completedAt)
    .sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt));
  const open = includeOpen
    ? [...(attempts || [])]
      .filter((attempt) => attempt.status === 'in_progress')
      .sort((a, b) => new Date(a.startedAt || a.updatedAt || 0) - new Date(b.startedAt || b.updatedAt || 0))
    : [];
  const visible = [...completed, ...open];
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
  const tests = progressTests(definition, visible).map((test) => ({
    id: test.id,
    name: test.name,
    resultType: test.resultType,
        photoEnabled: test.photoEnabled === true,
        videoEnabled: test.videoEnabled === true,
        block: test.block || '',
        points: visible.map((attempt) => {
      const result = (attempt.results || []).find((item) => item.testId === test.id);
      const snapshotTest = testForAttempt(definition, attempt, test);
      return {
        label: attempt.status === 'in_progress'
          ? `${momentLabel(attempt.moment, attempt.sequence)} · en curso`
          : momentLabel(attempt.moment, attempt.sequence),
        text: describeResult(snapshotTest, result),
        number: numericPoint(snapshotTest, result),
        variant: result?.variant || '',
        assessmentId: attempt.id,
        completedAt: attempt.completedAt || attempt.startedAt || null,
        photoKey: assessmentPhotoKey(result?.photoKey) || assessmentPhotoKey(result?.photos?.[0]?.key),
        photos: result?.photos || [],
        videoKey: result?.videoKey || '',
        photoMeta: result?.photoMeta || null,
        angles: result?.angles || null,
        landmarks: result?.landmarks || null,
        comparisonBeforeKey: result?.comparisonBeforeKey || '',
        comparisonAfterKey: result?.comparisonAfterKey || '',
        comparisonBeforeSource: result?.comparisonBeforeSource || '',
        comparisonAfterSource: result?.comparisonAfterSource || '',
        comparisonBeforeLandmarks: result?.comparisonBeforeLandmarks || {},
        comparisonAfterLandmarks: result?.comparisonAfterLandmarks || {},
        comparisonBeforeAngles: result?.comparisonBeforeAngles || {},
        comparisonAfterAngles: result?.comparisonAfterAngles || {},
        comparisonBeforeMeta: result?.comparisonBeforeMeta || null,
        comparisonAfterMeta: result?.comparisonAfterMeta || null,
        reviewStatus: attempt.reviewStatus || (attempt.status === 'completed' ? 'pending' : ''),
        levelIndex: levelIndex(snapshotTest, result),
        levelCount: snapshotTest.resultType === 'level' ? (snapshotTest.options || []).length : 0,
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

function inferHistoricalTest(result) {
  const resultType = result?.level
    ? 'level'
    : result?.variant
      ? 'variant_reps'
      : result?.reps != null
        ? 'reps'
        : result?.seconds != null
          ? 'seconds'
          : result?.secondsRight != null || result?.secondsLeft != null
            ? 'seconds_bilateral'
            : result?.description
              ? 'descriptive'
              : result?.degrees != null
                ? 'degrees'
                : 'level';
  return {
    id: result?.testId || '',
    name: result?.testId || '',
    resultType,
    options: result?.optionsSnapshot || [],
    photoEnabled: Boolean(result?.photoKey || (result?.photos || []).length),
  };
}

function testForAttempt(definition, attempt, fallbackTest) {
  const testId = fallbackTest?.id;
  const snapshot = (attempt?.protocolSnapshot?.tests || []).find((item) => item.id === testId);
  if (snapshot) return snapshot;
  const result = (attempt?.results || []).find((item) => item.testId === testId);
  if (result?.level && fallbackTest?.resultType !== 'level') {
    const legacy = (definition?.legacyTests || []).find((item) => item.id === testId);
    if (legacy) return legacy;
    return inferHistoricalTest(result);
  }
  if (!fallbackTest && result) return inferHistoricalTest(result);
  return fallbackTest;
}

function progressTests(definition, attempts) {
  const current = [...(definition?.tests || [])];
  const seen = new Set(current.map((test) => test.id));
  const extras = [];
  for (const attempt of attempts || []) {
    for (const test of attempt.protocolSnapshot?.tests || []) {
      if (!test?.id || seen.has(test.id)) continue;
      seen.add(test.id);
      extras.push(test);
    }
    for (const result of attempt.results || []) {
      if (!result?.testId || seen.has(result.testId)) continue;
      seen.add(result.testId);
      extras.push(inferHistoricalTest(result));
    }
  }
  return [...extras, ...current];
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
  if (test.resultType === 'seconds') return result.seconds ?? null;
  if (test.resultType === 'degrees') return result.degrees ?? null;
  return null;
}

export function definitionUsesKey(definition, key) {
  if (!key || !definition) return false;
  if (assessmentMediaKey(definition.introVideoKey) === key) return true;
  return (definition.tests || []).some((test) => (
    assessmentMediaKey(test.demoVideoKey) === key
    || assessmentMediaKey(test.previewVideoKey) === key
    || assessmentMediaKey(test.demoVideoKeyAlt) === key
    || assessmentMediaKey(test.previewVideoKeyAlt) === key
  ));
}

function mergeAssessmentPhotos(previousPhotos, incomingPhotos) {
  const merged = [];
  const indexBySlot = new Map();
  const push = (photo) => {
    const key = String(photo?.key || '').trim();
    if (!key) return;
    const slot = String(photo?.slot || 'perfil').trim() || 'perfil';
    if (indexBySlot.has(slot)) {
      merged[indexBySlot.get(slot)] = photo;
      return;
    }
    indexBySlot.set(slot, merged.length);
    merged.push(photo);
  };
  (Array.isArray(previousPhotos) ? previousPhotos : []).forEach(push);
  if (Array.isArray(incomingPhotos)) incomingPhotos.forEach(push);
  return merged;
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
    const previous = previousById.get(test.id);
    if (!raw) {
      if (previous) results.push(previous);
      continue;
    }
    const photos = mergeAssessmentPhotos(previous?.photos, raw.photos != null ? raw.photos : previous?.photos);
    const empty = raw.couldNotDo !== true && raw.level == null && raw.reps == null && !raw.variant && raw.secondsRight == null && raw.secondsLeft == null && raw.seconds == null && raw.degrees == null && !raw.description;
    if (empty && !raw.note && !raw.photoKey && !previous?.photoKey && !photos.length && !raw.videoKey && !previous?.videoKey) continue;
    const merged = {
      ...raw,
      photoKey: raw.photoKey != null ? raw.photoKey : previous?.photoKey,
      photoMeta: raw.photoMeta != null ? raw.photoMeta : previous?.photoMeta,
      photos,
      videoKey: raw.videoKey != null ? raw.videoKey : previous?.videoKey,
      angles: previous?.angles ?? null,
      landmarks: previous?.landmarks ?? null,
      angleSource: previous?.angleSource || '',
      modelVersion: previous?.modelVersion || '',
      comparisonBeforeKey: previous?.comparisonBeforeKey || '',
      comparisonAfterKey: previous?.comparisonAfterKey || '',
      comparisonBeforeSource: previous?.comparisonBeforeSource || '',
      comparisonAfterSource: previous?.comparisonAfterSource || '',
      comparisonBeforeLandmarks: previous?.comparisonBeforeLandmarks || {},
      comparisonAfterLandmarks: previous?.comparisonAfterLandmarks || {},
      comparisonBeforeAngles: previous?.comparisonBeforeAngles || {},
      comparisonAfterAngles: previous?.comparisonAfterAngles || {},
      comparisonBeforeMeta: previous?.comparisonBeforeMeta || {},
      comparisonAfterMeta: previous?.comparisonAfterMeta || {},
    };
    const checked = normalizeAnswer(test, merged);
    if (!checked.ok) {
      if (completing) return checked;
      if (previous) results.push(previous);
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
      protocolVersion: Number(definition.protocolVersion || current?.protocolVersion || PROTOCOL_V2),
      protocolSnapshot: completing || !current?.protocolSnapshot
        ? { version: Number(definition.protocolVersion || PROTOCOL_V2), tests: definition.tests, questions: definition.questions }
        : current.protocolSnapshot,
    },
  };
}

export function csvCell(value) {
  const text = String(value ?? '').replace(/"/g, '""');
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe}"`;
}
