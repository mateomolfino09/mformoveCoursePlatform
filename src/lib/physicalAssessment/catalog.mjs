/** Pruebas de la evaluación física inicial. No dependen del entrenamiento. */

import { HOMBROS_EXAMPLE } from './hombrosExample.mjs';
import { EXAMPLE_IMAGE_NONE, assessmentExamplePhotoKey } from './keys.mjs';

export const DEFAULT_WEEK12_DAYS = 84;
export const DEFAULT_FOLLOW_UP_DAYS = 84;

export const RESULT_TYPES = [
  'level',
  'reps',
  'variant_reps',
  'seconds_bilateral',
  'seconds',
  'degrees',
  'photo_measure',
  'descriptive',
  'rubric',
];
export const PROTOCOL_V1 = 1;
export const PROTOCOL_V2 = 2;
export const ANGLE_UNITS = ['degrees', 'boolean'];
export const BODY_POINTS = [
  'nose', 'ear', 'shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'heel', 'toe',
];

/** Pruebas con foto de costado opcional (Parte A) y ángulos preparados para Parte B. */
export const PHOTO_TEST_IDS = ['plegado', 'sentadilla', 'hombros'];
export const STRENGTH_TEST_IDS = ['flexiones', 'barra', 'silla', 'saltos'];

export function assessmentUsesPhotoExamples(test) {
  if (!test) return false;
  if (STRENGTH_TEST_IDS.includes(test.id) || test.block === 'fuerza') return false;
  return test.photoEnabled === true || PHOTO_TEST_IDS.includes(test.id) || test.id === 'cadera' || test.block === 'movilidad';
}

/** Definiciones de ángulos de la Parte B (aún no se calculan). */
export const DEFAULT_TEST_ANGLES = {
  plegado: [
    {
      id: 'hip_flexion',
      name: 'Flexión de cadera',
      points: ['shoulder', 'hip', 'knee'],
      unit: 'degrees',
    },
  ],
  sentadilla: [
    {
      id: 'knee_angle',
      name: 'Ángulo de rodilla',
      points: ['hip', 'knee', 'ankle'],
      unit: 'degrees',
    },
    {
      id: 'hip_angle',
      name: 'Ángulo de cadera',
      points: ['shoulder', 'hip', 'knee'],
      unit: 'degrees',
    },
    {
      id: 'heel_raised',
      name: 'Talón levantado',
      points: ['heel', 'ankle', 'toe'],
      unit: 'boolean',
    },
  ],
  hombros: [
    {
      id: 'shoulder_flexion',
      name: 'Flexión de hombro',
      points: ['wrist', 'shoulder', 'hip'],
      unit: 'degrees',
    },
  ],
};

export const DEFAULT_TESTS = [
  {
    id: 'plegado',
    order: 1,
    name: 'Plegado hacia adelante',
    instruction: 'De pie, pies juntos, piernas estiradas. Bajá las manos hacia el piso, lento, sin rebotar, y quedate 3 segundos.',
    resultType: 'level',
    max: 5,
    options: [
      { value: '1', label: 'Rodillas', shortLabel: 'Rodillas' },
      { value: '2', label: 'Media canilla', shortLabel: 'Media canilla' },
      { value: '3', label: 'Tobillos', shortLabel: 'Tobillos' },
      { value: '4', label: 'Dedos de los pies', shortLabel: 'Dedos de los pies' },
      { value: '5', label: 'Palmas en el piso', shortLabel: 'Palmas' },
    ],
    photoEnabled: true,
    angles: DEFAULT_TEST_ANGLES.plegado,
  },
  {
    id: 'sentadilla',
    order: 2,
    name: 'Sentadilla profunda',
    instruction: 'Pies al ancho de la cadera. Bajá lo más posible y sostené 30 segundos.',
    resultType: 'level',
    max: 4,
    options: [
      { value: '1', label: 'No paso de media sentadilla', shortLabel: 'Media sentadilla' },
      { value: '2', label: 'Llego abajo con talones levantados', shortLabel: 'Abajo, talones arriba' },
      { value: '3', label: 'Abajo con talones apoyados pero necesito agarrarme', shortLabel: 'Abajo con apoyo' },
      { value: '4', label: 'Abajo con talones apoyados, sin ayuda, 30 s', shortLabel: 'Abajo, sin apoyo' },
    ],
    photoEnabled: true,
    angles: DEFAULT_TEST_ANGLES.sentadilla,
  },
  {
    id: 'flexiones',
    order: 3,
    name: 'Flexiones de brazos',
    instruction: 'Elegí la variante con la que puedas hacer al menos 5. Hacé el máximo de repeticiones seguidas, con buena técnica.',
    resultType: 'variant_reps',
    max: 100,
    options: [
      { value: 'pared', label: 'En pared', shortLabel: 'Pared' },
      { value: 'inclinadas', label: 'Inclinadas (mesa o silla)', shortLabel: 'Inclinadas' },
      { value: 'rodillas', label: 'Con rodillas', shortLabel: 'Rodillas' },
      { value: 'completas', label: 'Completas', shortLabel: 'Completas' },
    ],
    photoEnabled: false,
    angles: [],
  },
  {
    id: 'silla',
    order: 4,
    name: 'Levantarse y sentarse de una silla',
    instruction: 'Silla sin apoyabrazos contra la pared, brazos cruzados en el pecho. Contá cuántas veces te parás del todo y te volvés a sentar en 30 segundos.',
    resultType: 'reps',
    max: 60,
    options: [],
    photoEnabled: false,
    angles: [],
  },
  {
    id: 'equilibrio',
    order: 5,
    name: 'Equilibrio en una pierna',
    instruction: 'Descalzo, manos en la cintura, una pierna levantada. Cronometrá hasta que apoyes el pie o muevas las manos (máximo 60 s). Hacelo con cada pierna.',
    resultType: 'seconds_bilateral',
    max: 60,
    options: [],
    photoEnabled: false,
    angles: [],
  },
  {
    id: 'hombros',
    order: 6,
    name: 'Movilidad activa de hombros',
    instruction: 'De espalda a la pared, talones a un pie de distancia, zona lumbar apoyada. Subí los brazos estirados por delante hasta la pared sin despegar la espalda baja.',
    resultType: 'level',
    max: 4,
    options: [
      { value: '1', label: 'No llego a la pared', shortLabel: 'No llega' },
      { value: '2', label: 'Llego con los codos doblados', shortLabel: 'Codos doblados' },
      { value: '3', label: 'Toco la pared pero se despega la espalda baja', shortLabel: 'Pared, espalda se despega' },
      { value: '4', label: 'Toco la pared con brazos estirados y espalda apoyada', shortLabel: 'Brazos estirados' },
    ],
    photoEnabled: true,
    angles: DEFAULT_TEST_ANGLES.hombros,
  },
];

export const PROTOCOL_V2_ANGLES = {
  plegado: DEFAULT_TEST_ANGLES.plegado,
  sentadilla: DEFAULT_TEST_ANGLES.sentadilla,
  hombros: DEFAULT_TEST_ANGLES.hombros,
  cadera: [
    { id: 'hip_ir_left', name: 'Rotación interna izquierda', points: ['hip', 'knee', 'ankle'], unit: 'degrees' },
    { id: 'hip_er_left', name: 'Rotación externa izquierda', points: ['hip', 'knee', 'ankle'], unit: 'degrees' },
    { id: 'hip_ir_right', name: 'Rotación interna derecha', points: ['hip', 'knee', 'ankle'], unit: 'degrees' },
    { id: 'hip_er_right', name: 'Rotación externa derecha', points: ['hip', 'knee', 'ankle'], unit: 'degrees' },
  ],
};

export const ASSESSMENT_BLOCKS = [
  { id: 'movilidad', label: 'Movilidad' },
  { id: 'fuerza', label: 'Fuerza' },
  { id: 'capacidad', label: 'Capacidad de movimiento' },
];

export const ASSESSMENT_EXAMPLE_IMAGE = '/assessment/ejemplo-plegado.jpg';
export const DEFAULT_EXAMPLE_BEFORE = HOMBROS_EXAMPLE.before.src;
export const DEFAULT_EXAMPLE_AFTER = HOMBROS_EXAMPLE.after.src;

function examplePath(value, fallback = '') {
  const raw = String(value ?? '').trim();
  if (raw === EXAMPLE_IMAGE_NONE) return EXAMPLE_IMAGE_NONE;
  const stored = assessmentExamplePhotoKey(raw) || (raw.startsWith('/assessment/') ? text(raw, 240) : '');
  if (stored) return stored;
  return text(fallback, 240);
}

function isLegacyExamplePlaceholder(value) {
  const raw = String(value ?? '').trim();
  return !raw || raw === ASSESSMENT_EXAMPLE_IMAGE;
}

function defaultExampleImage(value, fallback) {
  if (String(value ?? '').trim() === EXAMPLE_IMAGE_NONE) return EXAMPLE_IMAGE_NONE;
  if (isLegacyExamplePlaceholder(value)) return examplePath('', fallback);
  return examplePath(value, fallback);
}

export function assessmentExampleImageValue(value) {
  const raw = String(value ?? '').trim();
  if (!raw || raw === EXAMPLE_IMAGE_NONE) return raw === EXAMPLE_IMAGE_NONE ? EXAMPLE_IMAGE_NONE : '';
  return assessmentExamplePhotoKey(raw) || (raw.startsWith('/assessment/') ? raw.slice(0, 240) : '');
}

function cleanExamplePoint(point, fallbackId) {
  const x = Number(point?.x);
  const y = Number(point?.y);
  const id = text(point?.id || fallbackId, 20);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !id) return null;
  return {
    id,
    x: Math.min(1, Math.max(0, x)),
    y: Math.min(1, Math.max(0, y)),
  };
}

export function normalizeExampleLandmarks(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const next = {};
  for (const [angleId, entry] of Object.entries(raw)) {
    const points = Array.isArray(entry?.points) ? entry.points.slice(0, 3).map((point) => (
      cleanExamplePoint(point, '')
    )) : [];
    if (points.length < 3 || points.some((point) => !point)) continue;
    const key = text(angleId, 40);
    if (!key) continue;
    next[key] = {
      points,
      side: entry?.side === 'right' ? 'right' : 'left',
      confidence: Number.isFinite(Number(entry?.confidence)) ? Number(entry.confidence) : 0,
      imageWidth: Math.max(0, Math.round(Number(entry?.imageWidth) || 0)),
      imageHeight: Math.max(0, Math.round(Number(entry?.imageHeight) || 0)),
    };
  }
  return next;
}

export function normalizeExampleAngles(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const next = {};
  for (const [angleId, value] of Object.entries(raw)) {
    const angle = Number(value);
    const key = text(angleId, 40);
    if (!key || !Number.isFinite(angle)) continue;
    next[key] = Math.round(angle);
  }
  return next;
}

function defaultExampleLandmarks(id, side) {
  if (id !== 'hombros') return {};
  const example = side === 'after' ? HOMBROS_EXAMPLE.after : HOMBROS_EXAMPLE.before;
  return {
    shoulder_flexion: {
      points: example.points.map((point) => ({ ...point })),
      side: 'left',
      confidence: 0,
      imageWidth: 0,
      imageHeight: 0,
    },
  };
}

function hasExamplePoints(landmarks) {
  return Object.values(landmarks || {}).some((entry) => Array.isArray(entry?.points) && entry.points.length === 3);
}

export function assessmentVideoClips(test) {
  const clips = [];
  const primary = {
    id: test?.id === 'cadera' ? 'interna' : 'principal',
    label: test?.id === 'cadera' ? 'Rotación interna' : '',
    demoVideoKey: String(test?.demoVideoKey || '').trim(),
    previewVideoKey: String(test?.previewVideoKey || '').trim(),
  };
  const secondary = {
    id: 'externa',
    label: 'Rotación externa',
    demoVideoKey: String(test?.demoVideoKeyAlt || '').trim(),
    previewVideoKey: String(test?.previewVideoKeyAlt || '').trim(),
  };
  if (primary.demoVideoKey || primary.previewVideoKey) clips.push(primary);
  if (secondary.demoVideoKey || secondary.previewVideoKey) clips.push(secondary);
  return clips;
}

export function assessmentExamplePair(test, clipId) {
  if (!assessmentUsesPhotoExamples(test)) {
    return {
      beforeSrc: '',
      afterSrc: '',
      beforeLandmarks: {},
      afterLandmarks: {},
      beforeAngles: {},
      afterAngles: {},
    };
  }
  const useAlt = clipId === 'externa';
  const beforeRaw = String(
    useAlt
      ? (test?.exampleBeforeImageAlt || '')
      : (test?.exampleBeforeImage || test?.exampleImage || '')
  ).trim();
  const afterRaw = String(useAlt ? (test?.exampleAfterImageAlt || '') : (test?.exampleAfterImage || '')).trim();
  const beforeSrc = beforeRaw === EXAMPLE_IMAGE_NONE ? '' : (assessmentExampleImageValue(beforeRaw) || '');
  const afterSrc = afterRaw === EXAMPLE_IMAGE_NONE ? '' : (assessmentExampleImageValue(afterRaw) || '');
  return {
    beforeSrc,
    afterSrc,
    beforeLandmarks: (useAlt ? test?.exampleBeforeLandmarksAlt : test?.exampleBeforeLandmarks) || {},
    afterLandmarks: (useAlt ? test?.exampleAfterLandmarksAlt : test?.exampleAfterLandmarks) || {},
    beforeAngles: (useAlt ? test?.exampleBeforeAnglesAlt : test?.exampleBeforeAngles) || {},
    afterAngles: (useAlt ? test?.exampleAfterAnglesAlt : test?.exampleAfterAngles) || {},
  };
}

export const PHOTO_SLOT_LABELS = {
  perfil: 'Perfil',
  izquierda: 'Lado izquierdo',
  derecha: 'Lado derecho',
  interna_izquierda: 'Rotación interna izquierda',
  externa_izquierda: 'Rotación externa izquierda',
  interna_derecha: 'Rotación interna derecha',
  externa_derecha: 'Rotación externa derecha',
};

export const PROTOCOL_V2_TESTS = [
  {
    id: 'plegado',
    block: 'movilidad',
    order: 1,
    name: 'Plegado hacia adelante',
    instruction: 'De pie, pies juntos, piernas estiradas. Bajá las manos hacia el piso, lento, sin rebotar, y quedate 3 segundos. Sacá una foto de perfil con el cuerpo entero.',
    resultType: 'photo_measure',
    max: 5,
    options: [],
    photoEnabled: true,
    photoRequired: true,
    photoSlots: ['perfil'],
    videoEnabled: false,
    videoRequired: false,
    cameraGuide: 'Celular en vertical, a la altura de la cadera, a unos 3 metros, mirando tu costado. Que entre el cuerpo entero.',
    angles: PROTOCOL_V2_ANGLES.plegado,
  },
  {
    id: 'sentadilla',
    block: 'movilidad',
    order: 2,
    name: 'Sentadilla profunda',
    instruction: 'Pies al ancho de la cadera. Bajá lo más posible y sostené 3 segundos. Sacá una foto de perfil en el punto más bajo.',
    resultType: 'photo_measure',
    max: 4,
    options: [],
    photoEnabled: true,
    photoRequired: true,
    photoSlots: ['perfil'],
    videoEnabled: false,
    videoRequired: false,
    cameraGuide: 'Celular en vertical, de costado, a unos 3 metros. Que se vean talones, rodillas y cadera.',
    angles: PROTOCOL_V2_ANGLES.sentadilla,
  },
  {
    id: 'hombros',
    block: 'movilidad',
    order: 3,
    name: 'Flexión activa de hombros',
    instruction: 'De espalda a la pared, subí los brazos estirados por delante lo más alto que puedas sin despegar la zona lumbar. Sacá una foto de perfil.',
    resultType: 'photo_measure',
    max: 4,
    options: [],
    photoEnabled: true,
    photoRequired: true,
    photoSlots: ['perfil'],
    videoEnabled: false,
    videoRequired: false,
    cameraGuide: 'Celular en vertical, de costado. Que se vean cadera, hombro y muñeca.',
    angles: PROTOCOL_V2_ANGLES.hombros,
  },
  {
    id: 'cadera',
    block: 'movilidad',
    order: 4,
    name: 'Rotaciones activas de cadera',
    instruction: 'Sentado, rodilla a 90 grados. Rotá la cadera hacia adentro y hacia afuera, sin mover la pelvis. Sacá cuatro fotos de frente: interna y externa de cada pierna.',
    resultType: 'photo_measure',
    max: 4,
    options: [],
    photoEnabled: true,
    photoRequired: true,
    photoSlots: ['interna_izquierda', 'externa_izquierda', 'interna_derecha', 'externa_derecha'],
    videoEnabled: false,
    videoRequired: false,
    cameraGuide: 'Celular de frente, a la altura de la rodilla. Una toma por movimiento, con la pelvis quieta.',
    angles: PROTOCOL_V2_ANGLES.cadera,
  },
  {
    id: 'flexiones',
    block: 'fuerza',
    order: 5,
    name: 'Flexiones de brazos',
    instruction: 'Elegí la variante con la que puedas hacer al menos 5. Hacé el máximo de repeticiones seguidas, con buena técnica. Grabá un video lateral de la serie completa.',
    resultType: 'variant_reps',
    max: 100,
    options: [
      { value: 'pared', label: 'En pared', shortLabel: 'Pared' },
      { value: 'inclinadas', label: 'Inclinadas (mesa o silla)', shortLabel: 'Inclinadas' },
      { value: 'rodillas', label: 'Con rodillas', shortLabel: 'Rodillas' },
      { value: 'completas', label: 'Completas', shortLabel: 'Completas' },
    ],
    photoEnabled: false,
    photoRequired: false,
    photoSlots: [],
    videoEnabled: true,
    videoRequired: false,
    cameraGuide: 'Video lateral de la serie completa. Celular en vertical, a la altura de la cadera, a unos 3 metros. Que entre el cuerpo entero de principio a fin. MP4 o MOV, hasta 80 MB.',
    angles: [],
  },
  {
    id: 'barra',
    block: 'fuerza',
    order: 6,
    name: 'Suspensión en barra',
    instruction: 'Colgate de una barra con agarre firme, brazos estirados. Cronometrá hasta que sueltes. Anotá los segundos. Grabá un video de la suspensión completa, con el cuerpo y la barra visibles.',
    resultType: 'seconds',
    max: 180,
    options: [],
    photoEnabled: false,
    photoRequired: false,
    photoSlots: [],
    videoEnabled: true,
    videoRequired: false,
    cameraGuide: 'Video de la suspensión completa. Que se vean el cuerpo entero y la barra, desde que te colgás hasta que soltás. MP4 o MOV, hasta 80 MB.',
    angles: [],
  },
  {
    id: 'silla',
    block: 'fuerza',
    order: 7,
    name: 'Levantarse de una silla',
    instruction: 'Silla sin apoyabrazos contra la pared, brazos cruzados en el pecho. Contá cuántas veces te parás del todo y te volvés a sentar en 30 segundos. Grabá un video lateral de esos 30 segundos.',
    resultType: 'reps',
    max: 60,
    options: [],
    photoEnabled: false,
    photoRequired: false,
    photoSlots: [],
    videoEnabled: true,
    videoRequired: false,
    cameraGuide: 'Video lateral de los 30 segundos. Celular en vertical, a unos 3 metros. Que se vean la silla y el cuerpo entero. MP4 o MOV, hasta 80 MB.',
    angles: [],
  },
  {
    id: 'saltos',
    block: 'fuerza',
    order: 8,
    name: 'Saltos en sentadilla',
    instruction: 'Hacé sentadillas con salto durante 40 segundos. Contá las repeticiones completas. Grabá un video lateral continuo de esos 40 segundos, con el cuerpo entero.',
    resultType: 'reps',
    max: 80,
    options: [],
    photoEnabled: false,
    photoRequired: false,
    photoSlots: [],
    videoEnabled: true,
    videoRequired: false,
    cameraGuide: 'Video lateral continuo de 40 segundos. Celular en vertical, a la altura de la cadera, a unos 3 metros. Que entren cabeza, pies y el salto completo. MP4 o MOV, hasta 80 MB.',
    angles: [],
  },
  {
    id: 'equilibrio',
    block: 'capacidad',
    order: 9,
    name: 'Equilibrio unipodal',
    instruction: 'Descalzo, manos en la cintura, una pierna levantada. Cronometrá hasta que apoyes el pie o muevas las manos (máximo 60 s). Hacelo con cada pierna.',
    resultType: 'seconds_bilateral',
    max: 60,
    options: [],
    photoEnabled: false,
    photoRequired: false,
    photoSlots: [],
    videoEnabled: false,
    videoRequired: false,
    cameraGuide: '',
    angles: [],
  },
  {
    id: 'secuencia',
    block: 'capacidad',
    order: 10,
    name: 'Secuencia de movimiento',
    instruction: 'Hacé la secuencia completa tres veces, de pie y a un ritmo cómodo. Grabá un video de frente con las tres ejecuciones. Después describí cómo te sentiste.',
    resultType: 'descriptive',
    max: 10,
    options: [],
    photoEnabled: false,
    photoRequired: false,
    photoSlots: [],
    videoEnabled: true,
    videoRequired: false,
    cameraGuide: 'Video de frente con las tres ejecuciones completas. Celular en vertical, a unos 3 metros y a la altura del pecho. Que entre el cuerpo entero de principio a fin. MP4 o MOV, hasta 80 MB.',
    rubric: [
      { id: 'fluidez', name: 'Fluidez', max: 5 },
      { id: 'control', name: 'Control', max: 5 },
      { id: 'rango', name: 'Rango', max: 5 },
      { id: 'organizacion', name: 'Organización', max: 5 },
    ],
    angles: [],
  },
];

export const PERCEPTION_QUESTIONS = [
  { key: 'awareness', label: 'Qué tan bien percibís lo que pasa en tu cuerpo cuando te movés?', shortLabel: 'Percepción' },
  { key: 'mobility', label: 'Qué tan libre sentís tu movilidad en el día a día?', shortLabel: 'Movilidad' },
  { key: 'strength', label: 'Qué tan fuerte te sentís?', shortLabel: 'Fuerza' },
  { key: 'autonomy', label: 'Qué tan capaz te sentís de armarte tu propio entrenamiento?', shortLabel: 'Autonomía' },
];

const ALL_MOMENTS = ['week_0', 'week_12', 'follow_up'];
const AFTER_INITIAL = ['week_12', 'follow_up'];

export const DEFAULT_QUESTIONS = [
  { id: 'trains', group: 'context', order: 1, prompt: 'Hoy entrenás algo? Qué y cuántas veces por semana', inputType: 'short', required: true, moments: ['week_0'] },
  { id: 'goal', group: 'context', order: 2, prompt: 'Qué te gustaría lograr con tu cuerpo en estas 12 semanas?', inputType: 'long', required: true, moments: ['week_0'] },
  { id: 'discomfort', group: 'context', order: 3, prompt: 'Tenés alguna molestia o lesión que tengamos que tener en cuenta?', inputType: 'long', required: false, moments: ['week_0'] },
  { id: 'awareness', group: 'perception', order: 4, prompt: 'Qué tan bien percibís lo que pasa en tu cuerpo cuando te movés?', shortLabel: 'Percepción', inputType: 'scale', required: true, moments: ALL_MOMENTS },
  { id: 'mobility', group: 'perception', order: 5, prompt: 'Qué tan libre sentís tu movilidad en el día a día?', shortLabel: 'Movilidad', inputType: 'scale', required: true, moments: ALL_MOMENTS },
  { id: 'strength', group: 'perception', order: 6, prompt: 'Qué tan fuerte te sentís?', shortLabel: 'Fuerza', inputType: 'scale', required: true, moments: ALL_MOMENTS },
  { id: 'autonomy', group: 'perception', order: 7, prompt: 'Qué tan capaz te sentís de armarte tu propio entrenamiento?', shortLabel: 'Autonomía', inputType: 'scale', required: true, moments: ALL_MOMENTS },
  { id: 'reflection', group: 'reflection', order: 8, prompt: 'Qué cambios notás en tu cuerpo o en tu día a día desde la última evaluación?', inputType: 'long', required: false, moments: AFTER_INITIAL },
];

function text(value, max) {
  return String(value ?? '').trim().slice(0, max);
}

export function normalizeAngles(angles, fallback = []) {
  const source = Array.isArray(angles) && angles.length ? angles : fallback;
  return source
    .map((angle, index) => {
      const unit = ANGLE_UNITS.includes(angle?.unit) ? angle.unit : 'degrees';
      const points = Array.isArray(angle?.points)
        ? angle.points.map((point) => text(point, 40)).filter((point) => BODY_POINTS.includes(point) || point).slice(0, 3)
        : [];
      return {
        id: text(angle?.id || `angulo-${index + 1}`, 40),
        name: text(angle?.name, 160),
        points,
        unit,
      };
    })
    .filter((angle) => angle.id && angle.name)
    .slice(0, 8);
}

function cloneTest(test, fallbackAngles = []) {
  return {
    ...test,
    options: (test.options || []).map((option) => ({ ...option })),
    angles: normalizeAngles(test.angles, fallbackAngles),
    photoEnabled: test.photoEnabled === true,
    photoRequired: test.photoRequired === true,
    block: test.block || '',
    photoSlots: Array.isArray(test.photoSlots) ? [...test.photoSlots] : [],
    videoEnabled: test.videoEnabled === true,
    videoRequired: test.videoRequired === true,
    cameraGuide: test.cameraGuide || '',
    rubric: Array.isArray(test.rubric) ? test.rubric.map((item) => ({ ...item })) : [],
    demoVideoKey: '',
    previewVideoKey: '',
    demoVideoKeyAlt: '',
    previewVideoKeyAlt: '',
    active: true,
  };
}

export function freshTests() {
  return DEFAULT_TESTS.map((test) => cloneTest(test, DEFAULT_TEST_ANGLES[test.id] || []));
}

export function freshProtocolV2Tests() {
  return PROTOCOL_V2_TESTS.map((test) => cloneTest(test, PROTOCOL_V2_ANGLES[test.id] || test.angles || []));
}

export function freshQuestions() {
  return DEFAULT_QUESTIONS.map((question) => ({
    ...question,
    shortLabel: question.shortLabel || '',
    moments: [...question.moments],
    active: true,
  }));
}

export function normalizeOptions(options) {
  if (!Array.isArray(options)) return [];
  return options
    .map((option) => ({
      value: text(option?.value, 40),
      label: text(option?.label, 160),
      shortLabel: text(option?.shortLabel || option?.label, 80),
    }))
    .filter((option) => option.value && option.label)
    .slice(0, 8);
}

function catalogFallback(id, index) {
  return PROTOCOL_V2_TESTS.find((item) => item.id === id)
    || DEFAULT_TESTS.find((item) => item.id === id)
    || PROTOCOL_V2_TESTS[index]
    || DEFAULT_TESTS[index];
}

export function normalizeTests(tests) {
  const source = Array.isArray(tests) && tests.length ? tests : freshProtocolV2Tests();
  return source
    .map((test, index) => {
      const fallback = catalogFallback(test?.id, index);
      const resultType = RESULT_TYPES.includes(test?.resultType) ? test.resultType : fallback?.resultType || 'level';
      const max = Number(test?.max ?? fallback?.max ?? 100);
      const id = text(test?.id || fallback?.id || `prueba-${index + 1}`, 40);
      const defaultAngles = PROTOCOL_V2_ANGLES[id] || DEFAULT_TEST_ANGLES[fallback?.id || id] || [];
      const photoEnabled = typeof test?.photoEnabled === 'boolean'
        ? test.photoEnabled
        : Boolean(fallback?.photoEnabled) || PHOTO_TEST_IDS.includes(id);
      const photoSlots = Array.isArray(test?.photoSlots) && test.photoSlots.length
        ? test.photoSlots.map((slot) => text(slot, 40)).filter(Boolean).slice(0, 4)
        : (fallback?.photoSlots || (photoEnabled ? ['perfil'] : []));
      const photoExamples = assessmentUsesPhotoExamples({ id, block: test?.block || fallback?.block, photoEnabled });
      const exampleBeforeImage = photoExamples
        ? defaultExampleImage(test?.exampleBeforeImage || test?.exampleImage, DEFAULT_EXAMPLE_BEFORE)
        : '';
      const exampleAfterImage = photoExamples
        ? defaultExampleImage(test?.exampleAfterImage, DEFAULT_EXAMPLE_AFTER)
        : '';
      const exampleImage = exampleBeforeImage === EXAMPLE_IMAGE_NONE
        ? EXAMPLE_IMAGE_NONE
        : (exampleBeforeImage || (photoExamples ? defaultExampleImage(test?.exampleImage, DEFAULT_EXAMPLE_BEFORE) : ''));
      return {
        id,
        order: Number.isFinite(Number(test?.order)) ? Number(test.order) : index + 1,
        name: text(test?.name || fallback?.name, 160),
        instruction: text(
          (STRENGTH_TEST_IDS.includes(id) && fallback?.instruction && !/Grabá/.test(test?.instruction || ''))
            ? fallback.instruction
            : (test?.instruction || fallback?.instruction),
          800
        ),
        resultType,
        max: Math.min(300, Math.max(1, Math.round(max) || 1)),
        options: normalizeOptions(test?.options?.length ? test.options : fallback?.options).map((option) => {
          if (option.shortLabel && option.shortLabel !== option.label) return option;
          const fallbackOption = (fallback?.options || []).find((item) => item.value === option.value);
          return { ...option, shortLabel: fallbackOption?.shortLabel || option.shortLabel || option.label };
        }),
        demoVideoKey: text(test?.demoVideoKey, 180),
        previewVideoKey: text(test?.previewVideoKey, 180),
        demoVideoKeyAlt: text(test?.demoVideoKeyAlt, 180),
        previewVideoKeyAlt: text(test?.previewVideoKeyAlt, 180),
        photoEnabled,
        photoRequired: typeof test?.photoRequired === 'boolean' ? test.photoRequired : Boolean(fallback?.photoRequired),
        block: ['movilidad', 'fuerza', 'capacidad'].includes(test?.block)
          ? test.block
          : (['movilidad', 'fuerza', 'capacidad'].includes(fallback?.block) ? fallback.block : ''),
        photoSlots,
        videoEnabled: STRENGTH_TEST_IDS.includes(id) || id === 'secuencia'
          ? true
          : (typeof test?.videoEnabled === 'boolean' ? test.videoEnabled : Boolean(fallback?.videoEnabled)),
        videoRequired: STRENGTH_TEST_IDS.includes(id) || id === 'secuencia'
          ? false
          : (typeof test?.videoRequired === 'boolean' ? test.videoRequired : Boolean(fallback?.videoRequired)),
        cameraGuide: text(
          (STRENGTH_TEST_IDS.includes(id) && fallback?.cameraGuide && !/MP4 o MOV/.test(test?.cameraGuide || ''))
            ? fallback.cameraGuide
            : (test?.cameraGuide || fallback?.cameraGuide),
          400
        ),
        exampleImage,
        exampleBeforeImage,
        exampleAfterImage,
        exampleBeforeImageAlt: id === 'cadera'
          ? (String(test?.exampleBeforeImageAlt || '').trim() === EXAMPLE_IMAGE_NONE
            ? EXAMPLE_IMAGE_NONE
            : (assessmentExampleImageValue(test?.exampleBeforeImageAlt) || ''))
          : '',
        exampleAfterImageAlt: id === 'cadera'
          ? (String(test?.exampleAfterImageAlt || '').trim() === EXAMPLE_IMAGE_NONE
            ? EXAMPLE_IMAGE_NONE
            : (assessmentExampleImageValue(test?.exampleAfterImageAlt) || ''))
          : '',
        exampleBeforeLandmarks: hasExamplePoints(normalizeExampleLandmarks(test?.exampleBeforeLandmarks))
          ? normalizeExampleLandmarks(test?.exampleBeforeLandmarks)
          : (id === 'hombros' && exampleBeforeImage === HOMBROS_EXAMPLE.before.src
            ? defaultExampleLandmarks(id, 'before')
            : {}),
        exampleAfterLandmarks: hasExamplePoints(normalizeExampleLandmarks(test?.exampleAfterLandmarks))
          ? normalizeExampleLandmarks(test?.exampleAfterLandmarks)
          : (id === 'hombros' && exampleAfterImage === HOMBROS_EXAMPLE.after.src
            ? defaultExampleLandmarks(id, 'after')
            : {}),
        exampleBeforeLandmarksAlt: normalizeExampleLandmarks(test?.exampleBeforeLandmarksAlt),
        exampleAfterLandmarksAlt: normalizeExampleLandmarks(test?.exampleAfterLandmarksAlt),
        exampleBeforeAngles: normalizeExampleAngles(test?.exampleBeforeAngles),
        exampleAfterAngles: normalizeExampleAngles(test?.exampleAfterAngles),
        exampleBeforeAnglesAlt: normalizeExampleAngles(test?.exampleBeforeAnglesAlt),
        exampleAfterAnglesAlt: normalizeExampleAngles(test?.exampleAfterAnglesAlt),
        rubric: Array.isArray(test?.rubric) && test.rubric.length
          ? test.rubric.map((item, rubricIndex) => ({
              id: text(item?.id || `item-${rubricIndex + 1}`, 40),
              name: text(item?.name, 80),
              max: Math.min(10, Math.max(1, Number(item?.max) || 5)),
            })).filter((item) => item.id && item.name)
          : (fallback?.rubric || []),
        angles: normalizeAngles(
          Array.isArray(test?.angles) && test.angles.length ? test.angles : fallback?.angles,
          defaultAngles
        ),
        active: test?.active !== false,
      };
    })
    .filter((test) => test.id && test.name)
    .sort((a, b) => a.order - b.order);
}

export function normalizeQuestions(questions) {
  const source = Array.isArray(questions) ? questions : [];
  const byId = new Map(source.map((question) => [text(question?.id, 40), question]));
  const seeded = freshQuestions().map((question) => {
    const incoming = byId.get(question.id);
    if (!incoming) return question;
    const shortLabel = text(incoming.shortLabel, 80) || question.shortLabel || '';
    return {
      ...question,
      prompt: text(incoming.prompt || question.prompt, 300),
      shortLabel,
      order: Number.isFinite(Number(incoming.order)) ? Number(incoming.order) : question.order,
      active: incoming.active !== false,
      required: incoming.required === true || (incoming.required !== false && question.required),
    };
  });
  source.forEach((incoming, index) => {
    const id = text(incoming?.id, 40);
    if (!id || DEFAULT_QUESTIONS.some((question) => question.id === id)) return;
    const group = ['context', 'perception', 'reflection'].includes(incoming?.group) ? incoming.group : 'context';
    const inputType = ['short', 'long', 'scale'].includes(incoming?.inputType) ? incoming.inputType : 'long';
    const moments = Array.isArray(incoming?.moments)
      ? incoming.moments.filter((moment) => ALL_MOMENTS.includes(moment))
      : ['week_0'];
    seeded.push({
      id,
      group,
      order: Number.isFinite(Number(incoming?.order)) ? Number(incoming.order) : 20 + index,
      prompt: text(incoming?.prompt, 300),
      shortLabel: text(incoming?.shortLabel, 80),
      inputType,
      required: incoming?.required === true,
      moments: moments.length ? moments : ['week_0'],
      active: incoming?.active !== false,
    });
  });
  return seeded.filter((question) => question.prompt).sort((a, b) => a.order - b.order);
}
