import {
  formatMentorshipAmount,
  mentorshipCurrencySymbol,
  type MentorshipBillingInterval,
  type MentorshipBudgetOption,
} from './mentorshipPricing';

export const MENTORSHIP_MODALIDAD_HABITUAL = 'habitual' as const;
export const MENTORSHIP_MODALIDAD_PERSONALIZADA_EN_VIVO = 'personalizada_en_vivo' as const;

export type MentorshipModalidad =
  | typeof MENTORSHIP_MODALIDAD_HABITUAL
  | typeof MENTORSHIP_MODALIDAD_PERSONALIZADA_EN_VIVO;

export const LIVE_MENTORSHIP_CHECKOUT_ERROR =
  'La mentoría personalizada en vivo se contrata por el período y la cantidad de encuentros elegidos. No se cobra como suscripción ni se renueva sola.';

export const LIVE_MENTORSHIP_NAME = 'Mentoría personalizada en vivo';

export const LIVE_MENTORSHIP_SUMMARY =
  'Modalidad online que combina la programación personalizada con el acompañamiento directo del profesor durante los entrenamientos, por videollamada.';

export const LIVE_MENTORSHIP_AUDIENCE =
  'Para quien busca un acompañamiento más cercano y prefiere entrenar junto al profesor.';

export const LIVE_MENTORSHIP_DISTRIBUTION_NOTE =
  'Dos encuentros por semana es la distribución habitual. La cantidad contratada es fija: no son sesiones ilimitadas según el calendario.';

export const LIVE_MENTORSHIP_CALLS_NOTE =
  'En la mentoría habitual las llamadas son de seguimiento. Acá cada encuentro contratado es un entrenamiento personalizado en vivo, de 60 minutos.';

export const LIVE_MENTORSHIP_BENEFITS = [
  'Evaluación inicial y definición de objetivos.',
  'Dos entrenamientos personalizados online por semana, como distribución habitual.',
  'Encuentros individuales de 60 minutos.',
  'Programación personalizada.',
  'Seguimiento por WhatsApp.',
  'Evaluación de avances y ajustes del programa.',
  'Material y ejercicios para la práctica independiente.',
] as const;

export type LiveMentorshipInterval = 'mensual' | 'trimestral';

export type LiveMentorshipPrice = {
  interval: LiveMentorshipInterval;
  price: number;
  currency: 'USD';
  duracionMeses: number;
  llamadasSeguimiento: number;
  entrenamientosEnVivo: number;
  duracionEntrenamientoMinutos: number;
};

/** Fuente única de la oferta en vivo. El seed de Mongo copia estos mismos datos. */
export const LIVE_MENTORSHIP_PRICES: LiveMentorshipPrice[] = [
  {
    interval: 'mensual',
    price: 360,
    currency: 'USD',
    duracionMeses: 1,
    llamadasSeguimiento: 0,
    entrenamientosEnVivo: 8,
    duracionEntrenamientoMinutos: 60,
  },
  {
    interval: 'trimestral',
    price: 990,
    currency: 'USD',
    duracionMeses: 3,
    llamadasSeguimiento: 0,
    entrenamientosEnVivo: 24,
    duracionEntrenamientoMinutos: 60,
  },
];

export function isPersonalizadaEnVivoPlan(
  plan: { modalidad?: string | null } | null | undefined,
): boolean {
  return plan?.modalidad === MENTORSHIP_MODALIDAD_PERSONALIZADA_EN_VIVO;
}

/** Los planes viejos no tienen modalidad: siguen siendo la mentoría habitual. */
export function habitualMentorshipQuery() {
  return { modalidad: { $ne: MENTORSHIP_MODALIDAD_PERSONALIZADA_EN_VIVO } };
}

export function liveMentorshipPrice(interval: LiveMentorshipInterval): LiveMentorshipPrice {
  const price = LIVE_MENTORSHIP_PRICES.find((entry) => entry.interval === interval);
  if (!price) {
    throw new Error(`Precio en vivo no definido para ${interval}`);
  }
  return price;
}

export function liveMentorshipMonthlyEquivalent(price: LiveMentorshipPrice): number {
  return Math.round(price.price / price.duracionMeses);
}

/** Ahorro del trimestral contra tres meses pagos por separado al precio mensual. */
export function liveMentorshipQuarterlySavings(): number {
  const monthly = liveMentorshipPrice('mensual');
  const quarterly = liveMentorshipPrice('trimestral');
  return monthly.price * quarterly.duracionMeses - quarterly.price;
}

export function formatLiveMentorshipMoney(amount: number, currency = 'USD'): string {
  return `${mentorshipCurrencySymbol(currency)} ${formatMentorshipAmount(amount)}`;
}

export function liveMentorshipApplyHref(interval: LiveMentorshipInterval): string {
  return `/mentoria/consulta?oferta=${MENTORSHIP_MODALIDAD_PERSONALIZADA_EN_VIVO}&intervalo=${interval}`;
}

export function liveMentorshipOptionValue(price: LiveMentorshipPrice): string {
  const sym = mentorshipCurrencySymbol(price.currency);
  return `Mentoría personalizada en vivo — ${price.interval} — ${sym} ${price.price} — ${price.entrenamientosEnVivo} entrenamientos de ${price.duracionEntrenamientoMinutos} min`;
}

export function buildLiveMentorshipBudgetOptions(): MentorshipBudgetOption[] {
  const quarterly = liveMentorshipPrice('trimestral');
  const savings = liveMentorshipQuarterlySavings();
  const quarterlyMonthly = liveMentorshipMonthlyEquivalent(quarterly);

  return LIVE_MENTORSHIP_PRICES.map((price) => {
    const sym = mentorshipCurrencySymbol(price.currency);
    const amount = formatMentorshipAmount(price.price);
    const meetings = `${price.entrenamientosEnVivo} entrenamientos individuales de ${price.duracionEntrenamientoMinutos} minutos`;

    if (price.interval === 'mensual') {
      return {
        value: liveMentorshipOptionValue(price),
        label: `Mentoría personalizada en vivo · mensual (${sym} ${amount} · ${price.entrenamientosEnVivo} encuentros)`,
        description: `${price.duracionMeses} mes · ${meetings}. ${LIVE_MENTORSHIP_DISTRIBUTION_NOTE} Se contrata ese período; no se renueva sola.`,
        monthlyEquivalent: price.price,
        discountPercent: 0,
        interval: price.interval,
        modalidad: MENTORSHIP_MODALIDAD_PERSONALIZADA_EN_VIVO,
      };
    }

    return {
      value: liveMentorshipOptionValue(price),
      label: `Mentoría personalizada en vivo · trimestral (${sym} ${amount} · ${price.entrenamientosEnVivo} encuentros)`,
      description: `${price.duracionMeses} meses · ${meetings}. Equivale a ${sym} ${formatMentorshipAmount(quarterlyMonthly)} por mes y ahorrás ${sym} ${formatMentorshipAmount(savings)} respecto de tres meses al precio mensual. ${LIVE_MENTORSHIP_DISTRIBUTION_NOTE} Se contrata ese período; no se renueva sola.`,
      monthlyEquivalent: quarterlyMonthly,
      discountPercent: 0,
      interval: price.interval,
      modalidad: MENTORSHIP_MODALIDAD_PERSONALIZADA_EN_VIVO,
    };
  });
}

export function findLiveMentorshipBudgetOption(
  interval: string | null | undefined,
): MentorshipBudgetOption | null {
  if (interval !== 'mensual' && interval !== 'trimestral') return null;
  return (
    buildLiveMentorshipBudgetOptions().find((option) => option.interval === interval) ?? null
  );
}

export function withLiveMentorshipBudgetOptions(
  habitual: MentorshipBudgetOption[],
): MentorshipBudgetOption[] {
  const seen = new Set(habitual.map((option) => option.value));
  const live = buildLiveMentorshipBudgetOptions().filter((option) => !seen.has(option.value));
  return [...habitual, ...live];
}

export function addCalendarMonths(start: Date, months: number): Date {
  const end = new Date(start.getTime());
  end.setMonth(end.getMonth() + months);
  return end;
}

export type MentorshipContractSnapshot = {
  modalidad: MentorshipModalidad;
  duracionMeses?: number;
  llamadasSeguimientoContratadas?: number;
  entrenamientosEnVivoContratados?: number;
  duracionEntrenamientoMinutos?: number;
  endDate?: Date;
};

type PlanPriceLike = {
  interval?: string;
  duracionMeses?: number;
  llamadasSeguimiento?: number;
  entrenamientosEnVivo?: number;
  duracionEntrenamientoMinutos?: number;
};

export function contractSnapshotFromPlan(
  plan: { modalidad?: string | null; prices?: PlanPriceLike[] } | null | undefined,
  interval: string,
  startDate: Date,
): MentorshipContractSnapshot {
  const price = plan?.prices?.find((entry) => entry.interval === interval);
  if (!isPersonalizadaEnVivoPlan(plan) || !price) {
    return { modalidad: MENTORSHIP_MODALIDAD_HABITUAL };
  }

  const duracionMeses = Number(price.duracionMeses) || (interval === 'trimestral' ? 3 : 1);

  return {
    modalidad: MENTORSHIP_MODALIDAD_PERSONALIZADA_EN_VIVO,
    duracionMeses,
    llamadasSeguimientoContratadas: Number(price.llamadasSeguimiento) || 0,
    entrenamientosEnVivoContratados: Number(price.entrenamientosEnVivo) || 0,
    duracionEntrenamientoMinutos: Number(price.duracionEntrenamientoMinutos) || undefined,
    endDate: addCalendarMonths(startDate, duracionMeses),
  };
}

export function liveMentorshipPlanDocument() {
  return {
    name: LIVE_MENTORSHIP_NAME,
    description: `${LIVE_MENTORSHIP_SUMMARY} ${LIVE_MENTORSHIP_AUDIENCE} ${LIVE_MENTORSHIP_DISTRIBUTION_NOTE} ${LIVE_MENTORSHIP_CALLS_NOTE}`,
    features: [...LIVE_MENTORSHIP_BENEFITS],
    level: 'practitioner',
    modalidad: MENTORSHIP_MODALIDAD_PERSONALIZADA_EN_VIVO,
    active: true,
    proveedoresHabilitados: [],
    descuentoCuerpoAutonomo: {
      activo: false,
      porcentajeCorto: 0,
      porcentajeAnual: 0,
    },
    prices: LIVE_MENTORSHIP_PRICES.map((price) => ({
      interval: price.interval,
      price: price.price,
      currency: price.currency,
      stripePriceId: `sin_cobro_automatico_personalizada_en_vivo_${price.interval}`,
      duracionMeses: price.duracionMeses,
      llamadasSeguimiento: price.llamadasSeguimiento,
      entrenamientosEnVivo: price.entrenamientosEnVivo,
      duracionEntrenamientoMinutos: price.duracionEntrenamientoMinutos,
      opcionesPago: [],
    })),
  };
}

export function liveMentorshipIntervalLabel(interval: MentorshipBillingInterval | LiveMentorshipInterval): string {
  if (interval === 'mensual') return 'Mensual';
  if (interval === 'trimestral') return 'Trimestral';
  return 'Anual';
}
