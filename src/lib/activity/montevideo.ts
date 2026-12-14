const TZ = 'America/Montevideo';

/** Día civil YYYY-MM-DD en hora de Montevideo. */
export function dayKeyMontevideo(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Lunes de la semana civil (Montevideo) como Date UTC noon approx via parts. */
export function weekStartDayKeyMontevideo(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).formatToParts(date);

  const y = Number(parts.find((p) => p.type === 'year')?.value);
  const m = Number(parts.find((p) => p.type === 'month')?.value);
  const d = Number(parts.find((p) => p.type === 'day')?.value);
  const weekday = parts.find((p) => p.type === 'weekday')?.value || 'Mon';

  // en-CA weekday short: Mon, Tue, … Sun
  const map: Record<string, number> = {
    Mon: 0,
    Tue: 1,
    Wed: 2,
    Thu: 3,
    Fri: 4,
    Sat: 5,
    Sun: 6,
  };
  const offset = map[weekday] ?? 0;
  const utc = Date.UTC(y, m - 1, d) - offset * 24 * 60 * 60 * 1000;
  return dayKeyMontevideo(new Date(utc));
}

/** Clave estable de semana: YYYY-MM-DD del lunes (Montevideo). */
export function weekKeyMontevideo(date: Date = new Date()): string {
  return weekStartDayKeyMontevideo(date);
}

/** Los 7 dayKeys de la semana que contiene `date` (lun→dom). */
export function weekDayKeysMontevideo(date: Date = new Date()): string[] {
  const startKey = weekStartDayKeyMontevideo(date);
  const [y, m, d] = startKey.split('-').map(Number);
  const start = Date.UTC(y, m - 1, d);
  return Array.from({ length: 7 }, (_, i) =>
    dayKeyMontevideo(new Date(start + i * 24 * 60 * 60 * 1000))
  );
}
