export const ESCUELA_DURATION_KINDS = [
  'mensual',
  'formacion',
  'anual',
  'personalizada',
  'indefinida',
] as const;

export type EscuelaDurationKind = (typeof ESCUELA_DURATION_KINDS)[number];

export function isEscuelaDurationKind(value: unknown): value is EscuelaDurationKind {
  return ESCUELA_DURATION_KINDS.includes(value as EscuelaDurationKind);
}

export function addCalendarMonths(from: Date, months: number): Date {
  const next = new Date(from.getTime());
  next.setMonth(next.getMonth() + months);
  return next;
}

export function parseOptionalDate(value: unknown): Date | null {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const text = String(value).trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const date = dateOnly
    ? new Date(`${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}T00:00:00-03:00`)
    : new Date(text);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

/**
 * Ventana de acceso. Formación usa 3 meses calendario por defecto, pero la fecha
 * exacta de fin se puede fijar a mano porque 12 semanas y 3 meses no coinciden.
 */
export function resolveEscuelaAccessWindow(input: {
  durationKind: EscuelaDurationKind;
  startsAt?: Date | string | null;
  expiresAt?: Date | string | null;
  accessStartsAt?: Date | string | null;
  assessmentOpensAt?: Date | string | null;
  now?: Date;
}): {
  startsAt: Date;
  expiresAt: Date | null;
  accessStartsAt: Date;
  assessmentOpensAt: Date;
} {
  const now = input.now ?? new Date();
  const startsAt = parseOptionalDate(input.startsAt) ?? now;
  const accessStartsAt = parseOptionalDate(input.accessStartsAt) ?? startsAt;
  const assessmentOpensAt = parseOptionalDate(input.assessmentOpensAt) ?? accessStartsAt;
  const explicitEnd = parseOptionalDate(input.expiresAt);

  if (assessmentOpensAt.getTime() < accessStartsAt.getTime()) {
    throw new Error('La evaluación inicial no puede abrir antes de habilitar el acceso');
  }

  const finish = (expiresAt: Date | null) => {
    if (expiresAt && accessStartsAt.getTime() >= expiresAt.getTime()) {
      throw new Error('La habilitación del acceso tiene que ser anterior al fin');
    }
    if (expiresAt && assessmentOpensAt.getTime() >= expiresAt.getTime()) {
      throw new Error('La evaluación inicial tiene que abrir antes del fin');
    }
    return { startsAt, expiresAt, accessStartsAt, assessmentOpensAt };
  };

  if (input.durationKind === 'indefinida') {
    return finish(null);
  }

  if (input.durationKind === 'personalizada') {
    if (!explicitEnd) {
      throw new Error('La duración personalizada necesita fecha de inicio y de fin');
    }
    if (explicitEnd.getTime() <= startsAt.getTime()) {
      throw new Error('La fecha de fin tiene que ser posterior al inicio');
    }
    return finish(explicitEnd);
  }

  if (explicitEnd) {
    if (explicitEnd.getTime() <= startsAt.getTime()) {
      throw new Error('La fecha de fin tiene que ser posterior al inicio');
    }
    return finish(explicitEnd);
  }

  const months =
    input.durationKind === 'mensual' ? 1 : input.durationKind === 'anual' ? 12 : 3;
  return finish(addCalendarMonths(startsAt, months));
}

/** Acceso pago de la oferta: fecha exacta si está configurada; si no, meses desde el alta. */
export function resolvePaidEscuelaAccessExpiry(input: {
  accesoHasta?: Date | string | null;
  accesoDuracionMeses?: number | null;
  from?: Date;
}): Date | null {
  const exact = parseOptionalDate(input.accesoHasta);
  if (exact) return exact;
  const months = Number(input.accesoDuracionMeses);
  if (!Number.isFinite(months) || months <= 0) return addCalendarMonths(input.from ?? new Date(), 3);
  return addCalendarMonths(input.from ?? new Date(), Math.floor(months));
}
