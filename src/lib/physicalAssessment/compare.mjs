import { PERCEPTION_QUESTIONS } from './catalog.mjs';

export function addDays(date, days) {
  const start = new Date(date);
  if (Number.isNaN(start.getTime())) return null;
  const next = new Date(start.getTime());
  next.setUTCDate(next.getUTCDate() + Math.max(0, Number(days) || 0));
  return next;
}

export function enrollmentStart(entries, productId) {
  const target = String(productId);
  const dates = (entries || [])
    .filter((entry) => {
      const id = entry?.productoId?._id || entry?.productoId;
      if (!id || String(id) !== target) return false;
      return (entry.status ?? 'active') === 'active';
    })
    .map((entry) => new Date(entry.fechaCompra || 0))
    .filter((date) => !Number.isNaN(date.getTime()));
  if (!dates.length) return null;
  return new Date(Math.min(...dates.map((date) => date.getTime())));
}

export function week12OpensAt(start, days) {
  if (!start) return null;
  return addDays(start, days);
}

function optionLabel(options, value) {
  const match = (options || []).find((option) => option.value === value);
  return match?.label || '';
}

function optionShort(test, value, snapshot) {
  const current = (test?.options || []).find((option) => option.value === value);
  if (current?.shortLabel) return current.shortLabel;
  const saved = (snapshot || []).find((option) => option.value === value);
  return saved?.shortLabel || saved?.label || current?.label || '';
}

function arrowNumbers(before, after) {
  if (before == null || after == null) return '';
  return `${before} → ${after}`;
}

export function describeResult(test, result) {
  if (!result) return '';
  if (result.couldNotDo) return 'No la pude hacer';
  if (result.level && test.resultType !== 'level') {
    const historical = optionLabel(result.optionsSnapshot || test.options, result.level);
    if (historical) return historical;
  }
  if (test.resultType === 'level') return optionLabel(result.optionsSnapshot || test.options, result.level) || '';
  if (test.resultType === 'reps') return result.reps == null ? '' : `${result.reps} repeticiones`;
  if (test.resultType === 'variant_reps') {
    const variant = optionLabel(result.optionsSnapshot || test.options, result.variant);
    const reps = result.reps == null ? '' : `${result.reps} repeticiones`;
    return [variant, reps].filter(Boolean).join(' · ');
  }
  if (test.resultType === 'seconds_bilateral') {
    const right = result.secondsRight == null ? '' : `${result.secondsRight} s derecha`;
    const left = result.secondsLeft == null ? '' : `${result.secondsLeft} s izquierda`;
    return [right, left].filter(Boolean).join(' · ');
  }
  if (test.resultType === 'seconds') return result.seconds == null ? '' : `${result.seconds} s`;
  if (test.resultType === 'degrees') return result.degrees == null ? angleSummary(result) : `${result.degrees}°`;
  if (test.resultType === 'photo_measure') return angleSummary(result) || (hasEvidence(result) ? 'Fotos registradas' : '');
  if (test.resultType === 'descriptive' || test.resultType === 'rubric') {
    const rubric = rubricSummary(result);
    return [result.description, rubric].filter(Boolean).join(' · ');
  }
  if (result.level) return optionLabel(result.optionsSnapshot || test.options, result.level) || '';
  return angleSummary(result);
}

function hasEvidence(result) {
  return Boolean(result?.photoKey || (result?.photos || []).some((photo) => photo?.key) || result?.videoKey);
}

function angleSummary(result) {
  const angles = result?.angles && typeof result.angles === 'object' ? result.angles : null;
  if (!angles) return '';
  return Object.entries(angles)
    .filter(([, value]) => value != null && value !== '')
    .map(([key, value]) => `${key}: ${value}${typeof value === 'number' ? '°' : ''}`)
    .join(' · ');
}

function rubricSummary(result) {
  const rubric = result?.rubric && typeof result.rubric === 'object' ? result.rubric : null;
  if (!rubric) return '';
  return Object.entries(rubric)
    .filter(([, value]) => value != null && value !== '')
    .map(([key, value]) => `${key} ${value}`)
    .join(' · ');
}

export function describeChange(test, before, after) {
  if (!before || !after) return '';
  if (before.couldNotDo || after.couldNotDo) {
    return `${describeResult(test, before)} → ${describeResult(test, after)}`;
  }
  if (test.resultType === 'level') {
    const from = optionShort(test, before.level, before.optionsSnapshot);
    const to = optionShort(test, after.level, after.optionsSnapshot);
    if (!from || !to) return to || from;
    return `${from} → ${to}`;
  }
  if (test.resultType === 'reps') return arrowNumbers(before.reps, after.reps);
  if (test.resultType === 'variant_reps') {
    const from = optionShort(test, before.variant, before.optionsSnapshot);
    const to = optionShort(test, after.variant, after.optionsSnapshot);
    if (before.variant && after.variant && before.variant !== after.variant) {
      return `${describeResult(test, before)} → ${describeResult(test, after)}`;
    }
    const variant = to || from;
    return [variant, arrowNumbers(before.reps, after.reps)].filter(Boolean).join(' · ');
  }
  if (test.resultType === 'seconds_bilateral') {
    return [
      `derecha ${arrowNumbers(before.secondsRight, after.secondsRight)}`,
      `izquierda ${arrowNumbers(before.secondsLeft, after.secondsLeft)}`,
    ].join(' · ');
  }
  if (test.resultType === 'seconds') return arrowNumbers(before.seconds, after.seconds);
  if (test.resultType === 'degrees') return arrowNumbers(before.degrees, after.degrees);
  if (test.resultType === 'photo_measure' || test.resultType === 'descriptive' || test.resultType === 'rubric') {
    return `${describeResult(test, before)} → ${describeResult(test, after)}`;
  }
  return '';
}

function perceptionNumber(attempt, key) {
  if (attempt?.perception && attempt.perception[key] != null && attempt.perception[key] !== '') {
    return Number(attempt.perception[key]);
  }
  const found = (attempt?.answers || []).find((item) => item.questionId === key);
  if (!found || found.value === '' || found.value == null) return null;
  const number = Number(found.value);
  return Number.isFinite(number) ? number : null;
}

export function describePerceptionChange(before, after, questions = PERCEPTION_QUESTIONS) {
  const scales = (questions || PERCEPTION_QUESTIONS).filter((question) => (question.inputType || 'scale') === 'scale' || question.key);
  return scales.map((question) => {
    const key = question.id || question.key;
    const shortLabel = String(question.shortLabel || '').trim();
    return {
      key,
      label: shortLabel || question.prompt || question.label,
      prompt: question.prompt || question.label || '',
      shortLabel,
      change: arrowNumbers(perceptionNumber(before, key), perceptionNumber(after, key)),
    };
  });
}

export function normalizeAnswers(questions, moment, input, completing) {
  const applicable = (questions || []).filter((question) => question.active !== false && (question.moments || []).includes(moment));
  const source = input || {};
  const answers = [];
  for (const question of applicable) {
    const raw = source[question.id];
    if (question.inputType === 'scale') {
      if (raw == null || raw === '') {
        if (completing && question.required !== false) return { ok: false, error: 'Cada percepción va de 1 a 10.' };
        continue;
      }
      const number = Number(raw);
      if (!Number.isInteger(number) || number < 1 || number > 10) {
        return { ok: false, error: 'Cada percepción va de 1 a 10.' };
      }
      answers.push({ questionId: question.id, group: question.group, promptSnapshot: question.prompt, value: String(number) });
      continue;
    }
    const value = String(raw ?? '').trim().slice(0, question.inputType === 'short' ? 240 : 800);
    if (!value) {
      if (completing && question.required) return { ok: false, error: 'Falta responder una pregunta.' };
      continue;
    }
    answers.push({ questionId: question.id, group: question.group, promptSnapshot: question.prompt, value });
  }
  return { ok: true, value: answers };
}

export function legacyFromAnswers(answers) {
  const byId = Object.fromEntries((answers || []).map((answer) => [answer.questionId, answer.value]));
  const scale = (key) => (byId[key] ? Number(byId[key]) : null);
  return {
    context: {
      trainsNow: byId.trains || '',
      goal: byId.goal || '',
      discomfort: byId.discomfort || '',
    },
    perception: {
      awareness: scale('awareness'),
      mobility: scale('mobility'),
      strength: scale('strength'),
      autonomy: scale('autonomy'),
    },
    reflection: byId.reflection || '',
  };
}

function normalizePhotoMeta(meta) {
  const source = meta && typeof meta === 'object' ? meta : {};
  const orientation = source.orientation === 'landscape' || source.orientation === 'portrait' ? source.orientation : '';
  const bodySide = source.bodySide === 'left' || source.bodySide === 'right' ? source.bodySide : '';
  const width = Number(source.width);
  const height = Number(source.height);
  const size = Number(source.size);
  const capturedAt = source.capturedAt ? new Date(source.capturedAt) : null;
  return {
    orientation,
    width: Number.isFinite(width) && width > 0 ? Math.round(width) : null,
    height: Number.isFinite(height) && height > 0 ? Math.round(height) : null,
    capturedAt: capturedAt && !Number.isNaN(capturedAt.getTime()) ? capturedAt : null,
    bodySide,
    researchAllowed: source.researchAllowed === true,
    contentType: 'image/jpeg',
    size: Number.isFinite(size) && size > 0 ? Math.round(size) : null,
  };
}

function attachPartBFields(base, input) {
  const photoKey = String(input?.photoKey || '').trim().slice(0, 220);
  const angleSource = input?.angleSource === 'auto' || input?.angleSource === 'manual' ? input.angleSource : '';
  const photos = Array.isArray(input?.photos)
    ? input.photos
        .map((photo) => ({
          slot: String(photo?.slot || '').trim().slice(0, 40),
          key: String(photo?.key || '').trim().slice(0, 220),
          meta: normalizePhotoMeta(photo?.meta),
        }))
        .filter((photo) => photo.key)
        .slice(0, 6)
    : [];
  return {
    ...base,
    photoKey: photoKey || photos[0]?.key || '',
    photoMeta: normalizePhotoMeta(input?.photoMeta || photos[0]?.meta),
    photos,
    videoKey: String(input?.videoKey || '').trim().slice(0, 220),
    angles: input?.angles && typeof input.angles === 'object' ? input.angles : null,
    landmarks: input?.landmarks && typeof input.landmarks === 'object' ? input.landmarks : null,
    angleSource,
    modelVersion: String(input?.modelVersion || '').trim().slice(0, 80),
    comparisonBeforeKey: String(input?.comparisonBeforeKey || '').trim().slice(0, 240),
    comparisonAfterKey: String(input?.comparisonAfterKey || '').trim().slice(0, 240),
    comparisonBeforeSource: input?.comparisonBeforeSource === 'frame' ? 'frame' : input?.comparisonBeforeSource === 'upload' ? 'upload' : '',
    comparisonAfterSource: input?.comparisonAfterSource === 'frame' ? 'frame' : input?.comparisonAfterSource === 'upload' ? 'upload' : '',
    comparisonBeforeLandmarks: input?.comparisonBeforeLandmarks && typeof input.comparisonBeforeLandmarks === 'object' ? input.comparisonBeforeLandmarks : {},
    comparisonAfterLandmarks: input?.comparisonAfterLandmarks && typeof input.comparisonAfterLandmarks === 'object' ? input.comparisonAfterLandmarks : {},
    comparisonBeforeAngles: input?.comparisonBeforeAngles && typeof input.comparisonBeforeAngles === 'object' ? input.comparisonBeforeAngles : {},
    comparisonAfterAngles: input?.comparisonAfterAngles && typeof input.comparisonAfterAngles === 'object' ? input.comparisonAfterAngles : {},
    comparisonBeforeMeta: normalizePhotoMeta(input?.comparisonBeforeMeta),
    comparisonAfterMeta: normalizePhotoMeta(input?.comparisonAfterMeta),
  };
}

function evidenceError(test, input) {
  if (input?.couldNotDo) return '';
  if (test.photoRequired) {
    const slots = Array.isArray(test.photoSlots) && test.photoSlots.length ? test.photoSlots : ['perfil'];
    const photos = Array.isArray(input?.photos) ? input.photos : [];
    const keys = new Set(photos.map((photo) => photo.slot || 'perfil'));
    const hasLegacy = Boolean(input?.photoKey) && slots.length === 1;
    const missing = slots.filter((slot) => !keys.has(slot) && !(hasLegacy && slot === slots[0]));
    if (missing.length) return `Falta la foto de ${test.name}.`;
  }
  if (test.videoRequired && !String(input?.videoKey || '').trim()) {
    return `Falta el video de ${test.name}.`;
  }
  return '';
}

export function normalizeAnswer(test, input) {
  const couldNotDo = input?.couldNotDo === true;
  const note = String(input?.note ?? '').trim().slice(0, 500);
  const optionsSnapshot = (test.options || []).map((option) => ({
    value: option.value,
    label: option.label,
    shortLabel: option.shortLabel || option.label,
  }));
  const base = attachPartBFields({
    testId: test.id,
    level: '',
    reps: null,
    variant: '',
    secondsRight: null,
    secondsLeft: null,
    seconds: null,
    degrees: null,
    description: '',
    rubric: null,
    couldNotDo,
    note,
    optionsSnapshot,
  }, input);
  if (couldNotDo) {
    if (!note) return { ok: false, error: `Contá por qué no pudiste hacer ${test.name}.` };
    return { ok: true, value: base };
  }
  const evidence = evidenceError(test, input);
  if (evidence) return { ok: false, error: evidence };
  const max = test.max || 100;
  const integer = (value) => {
    if (value === '' || value == null) return { ok: false };
    const number = Number(value);
    if (!Number.isInteger(number) || number < 0 || number > max) return { ok: false };
    return { ok: true, number };
  };
  if (test.resultType === 'level') {
    const level = String(input?.level ?? '');
    if (!test.options.some((option) => option.value === level)) {
      return { ok: false, error: `Elegí un nivel en ${test.name}.` };
    }
    return { ok: true, value: attachPartBFields({ ...base, level }, input) };
  }
  if (test.resultType === 'reps') {
    const reps = integer(input?.reps);
    if (!reps.ok) return { ok: false, error: `Las repeticiones de ${test.name} van de 0 a ${max}.` };
    return { ok: true, value: attachPartBFields({ ...base, reps: reps.number }, input) };
  }
  if (test.resultType === 'variant_reps') {
    const variant = String(input?.variant ?? '');
    const reps = integer(input?.reps);
    if (!test.options.some((option) => option.value === variant) || !reps.ok) {
      return { ok: false, error: `Completá la variante y las repeticiones de ${test.name}.` };
    }
    return { ok: true, value: attachPartBFields({ ...base, variant, reps: reps.number }, input) };
  }
  if (test.resultType === 'seconds') {
    const seconds = integer(input?.seconds);
    if (!seconds.ok) return { ok: false, error: `Los segundos de ${test.name} van de 0 a ${max}.` };
    return { ok: true, value: attachPartBFields({ ...base, seconds: seconds.number }, input) };
  }
  if (test.resultType === 'photo_measure' || test.resultType === 'degrees') {
    const degrees = input?.degrees == null || input?.degrees === '' ? null : Number(input.degrees);
    return { ok: true, value: attachPartBFields({ ...base, degrees: Number.isFinite(degrees) ? degrees : null }, input) };
  }
  if (test.resultType === 'descriptive' || test.resultType === 'rubric') {
    const description = String(input?.description ?? input?.note ?? '').trim().slice(0, 800);
    if (!description) return { ok: false, error: `Describí cómo te fue en ${test.name}.` };
    const rubric = input?.rubric && typeof input.rubric === 'object' ? input.rubric : null;
    return { ok: true, value: attachPartBFields({ ...base, description, rubric }, input) };
  }
  const right = integer(input?.secondsRight);
  const left = integer(input?.secondsLeft);
  if (!right.ok || !left.ok) return { ok: false, error: `Los segundos de ${test.name} van de 0 a ${max} en cada pierna.` };
  return { ok: true, value: attachPartBFields({ ...base, secondsRight: right.number, secondsLeft: left.number }, input) };
}

export function normalizePerception(input) {
  const perception = {};
  for (const question of PERCEPTION_QUESTIONS) {
    const number = Number(input?.[question.key]);
    if (!Number.isInteger(number) || number < 1 || number > 10) {
      return { ok: false, error: 'Cada percepción va de 1 a 10.' };
    }
    perception[question.key] = number;
  }
  return { ok: true, value: perception };
}

export function normalizeContext(input, moment) {
  if (moment !== 'week_0') return { trainsNow: '', goal: '', discomfort: '' };
  return {
    trainsNow: String(input?.trainsNow ?? '').trim().slice(0, 240),
    goal: String(input?.goal ?? '').trim().slice(0, 800),
    discomfort: String(input?.discomfort ?? '').trim().slice(0, 800),
  };
}
