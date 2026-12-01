/** Pruebas de la evaluación física inicial. No dependen del entrenamiento. */

export const DEFAULT_WEEK12_DAYS = 84;

export const RESULT_TYPES = ['level', 'reps', 'variant_reps', 'seconds_bilateral'];

export const DEFAULT_TESTS = [
  {
    id: 'plegado',
    order: 1,
    name: 'Plegado hacia adelante',
    instruction: 'De pie, pies juntos, piernas estiradas. Bajá las manos hacia el piso, lento, sin rebotar, y quedate 3 segundos.',
    resultType: 'level',
    max: 5,
    options: [
      { value: '1', label: 'Rodillas' },
      { value: '2', label: 'Media canilla' },
      { value: '3', label: 'Tobillos' },
      { value: '4', label: 'Dedos de los pies' },
      { value: '5', label: 'Palmas en el piso' },
    ],
  },
  {
    id: 'sentadilla',
    order: 2,
    name: 'Sentadilla profunda',
    instruction: 'Pies al ancho de la cadera. Bajá lo más posible y sostené 30 segundos.',
    resultType: 'level',
    max: 4,
    options: [
      { value: '1', label: 'No paso de media sentadilla' },
      { value: '2', label: 'Llego abajo con talones levantados' },
      { value: '3', label: 'Abajo con talones apoyados pero necesito agarrarme' },
      { value: '4', label: 'Abajo con talones apoyados, sin ayuda, 30 s' },
    ],
  },
  {
    id: 'flexiones',
    order: 3,
    name: 'Flexiones de brazos',
    instruction: 'Elegí la variante con la que puedas hacer al menos 5. Hacé el máximo de repeticiones seguidas, con buena técnica.',
    resultType: 'variant_reps',
    max: 100,
    options: [
      { value: 'pared', label: 'En pared' },
      { value: 'inclinadas', label: 'Inclinadas (mesa o silla)' },
      { value: 'rodillas', label: 'Con rodillas' },
      { value: 'completas', label: 'Completas' },
    ],
  },
  {
    id: 'silla',
    order: 4,
    name: 'Levantarse y sentarse de una silla',
    instruction: 'Silla sin apoyabrazos contra la pared, brazos cruzados en el pecho. Contá cuántas veces te parás del todo y te volvés a sentar en 30 segundos.',
    resultType: 'reps',
    max: 60,
    options: [],
  },
  {
    id: 'equilibrio',
    order: 5,
    name: 'Equilibrio en una pierna',
    instruction: 'Descalzo, manos en la cintura, una pierna levantada. Cronometrá hasta que apoyes el pie o muevas las manos (máximo 60 s). Hacelo con cada pierna.',
    resultType: 'seconds_bilateral',
    max: 60,
    options: [],
  },
  {
    id: 'hombros',
    order: 6,
    name: 'Movilidad activa de hombros',
    instruction: 'De espalda a la pared, talones a un pie de distancia, zona lumbar apoyada. Subí los brazos estirados por delante hasta la pared sin despegar la espalda baja.',
    resultType: 'level',
    max: 4,
    options: [
      { value: '1', label: 'No llego a la pared' },
      { value: '2', label: 'Llego con los codos doblados' },
      { value: '3', label: 'Toco la pared pero se despega la espalda baja' },
      { value: '4', label: 'Toco la pared con brazos estirados y espalda apoyada' },
    ],
  },
];

export const PERCEPTION_QUESTIONS = [
  { key: 'awareness', label: 'Qué tan bien percibís lo que pasa en tu cuerpo cuando te movés?' },
  { key: 'mobility', label: 'Qué tan libre sentís tu movilidad en el día a día?' },
  { key: 'strength', label: 'Qué tan fuerte te sentís?' },
  { key: 'autonomy', label: 'Qué tan capaz te sentís de armarte tu propio entrenamiento?' },
];

function text(value, max) {
  return String(value ?? '').trim().slice(0, max);
}

export function freshTests() {
  return DEFAULT_TESTS.map((test) => ({
    ...test,
    options: test.options.map((option) => ({ ...option })),
    demoVideoKey: '',
    previewVideoKey: '',
    active: true,
  }));
}

export function normalizeOptions(options) {
  if (!Array.isArray(options)) return [];
  return options
    .map((option) => ({
      value: text(option?.value, 40),
      label: text(option?.label, 160),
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
      return {
        id: text(test?.id || fallback?.id || `prueba-${index + 1}`, 40),
        order: Number.isFinite(Number(test?.order)) ? Number(test.order) : index + 1,
        name: text(test?.name || fallback?.name, 160),
        instruction: text(test?.instruction || fallback?.instruction, 800),
        resultType,
        max: Math.min(100, Math.max(1, Math.round(max) || 1)),
        options: normalizeOptions(test?.options?.length ? test.options : fallback?.options),
        demoVideoKey: text(test?.demoVideoKey, 180),
        previewVideoKey: text(test?.previewVideoKey, 180),
        active: test?.active !== false,
      };
    })
    .filter((test) => test.id && test.name)
    .sort((a, b) => a.order - b.order);
}
