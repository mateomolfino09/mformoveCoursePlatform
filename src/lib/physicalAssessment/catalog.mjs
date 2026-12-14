/** Pruebas de la evaluación física inicial. No dependen del entrenamiento. */

export const DEFAULT_WEEK12_DAYS = 84;
export const DEFAULT_FOLLOW_UP_DAYS = 84;

export const RESULT_TYPES = ['level', 'reps', 'variant_reps', 'seconds_bilateral'];
export const ANGLE_UNITS = ['degrees', 'boolean'];
export const BODY_POINTS = [
  'nose', 'ear', 'shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'heel', 'toe',
];

/** Pruebas con foto de costado opcional (Parte A) y ángulos preparados para Parte B. */
export const PHOTO_TEST_IDS = ['plegado', 'sentadilla', 'hombros'];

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

export function freshTests() {
  return DEFAULT_TESTS.map((test) => ({
    ...test,
    options: test.options.map((option) => ({ ...option })),
    angles: normalizeAngles(test.angles, DEFAULT_TEST_ANGLES[test.id] || []),
    photoEnabled: test.photoEnabled === true,
    demoVideoKey: '',
    previewVideoKey: '',
    active: true,
  }));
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

export function normalizeTests(tests) {
  const source = Array.isArray(tests) && tests.length ? tests : freshTests();
  return source
    .map((test, index) => {
      const fallback = DEFAULT_TESTS.find((item) => item.id === test?.id) || DEFAULT_TESTS[index];
      const resultType = RESULT_TYPES.includes(test?.resultType) ? test.resultType : fallback?.resultType || 'level';
      const max = Number(test?.max ?? fallback?.max ?? 100);
      const id = text(test?.id || fallback?.id || `prueba-${index + 1}`, 40);
      const defaultAngles = DEFAULT_TEST_ANGLES[fallback?.id || id] || [];
      const photoEnabled = typeof test?.photoEnabled === 'boolean'
        ? test.photoEnabled
        : Boolean(fallback?.photoEnabled) || PHOTO_TEST_IDS.includes(id);
      return {
        id,
        order: Number.isFinite(Number(test?.order)) ? Number(test.order) : index + 1,
        name: text(test?.name || fallback?.name, 160),
        instruction: text(test?.instruction || fallback?.instruction, 800),
        resultType,
        max: Math.min(100, Math.max(1, Math.round(max) || 1)),
        options: normalizeOptions(test?.options?.length ? test.options : fallback?.options).map((option) => {
          if (option.shortLabel && option.shortLabel !== option.label) return option;
          const fallbackOption = (fallback?.options || []).find((item) => item.value === option.value);
          return { ...option, shortLabel: fallbackOption?.shortLabel || option.shortLabel || option.label };
        }),
        demoVideoKey: text(test?.demoVideoKey, 180),
        previewVideoKey: text(test?.previewVideoKey, 180),
        photoEnabled,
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
