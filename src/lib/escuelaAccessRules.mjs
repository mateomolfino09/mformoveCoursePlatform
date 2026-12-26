/**
 * Reglas puras de pertenencia a la Escuela y compatibilidad histórica de Cuerpo Autónomo.
 * El puente solo aplica a compras vigentes de Cuerpo Autónomo anteriores al corte.
 */

export const ESCUELA_CA_COMPAT_CUTOFF = new Date('2026-12-19T03:00:00.000Z');
export const ESCUELA_ONLINE_SLUG = 'escuela-online';
export const CUERPO_AUTONOMO_SLUG = 'cuerpo-autonomo';

export function isAccessEntryAssigned(entry, now = new Date()) {
  const status = entry?.status ?? 'active';
  if (status !== 'active') return false;
  if (!entry?.expiresAt) return true;
  return new Date(entry.expiresAt).getTime() > now.getTime();
}

/** Habilitación de plataforma. Los accesos históricos sin el campo siguen usando `startsAt`. */
export function accessStartsAtOf(entry) {
  return entry?.accessStartsAt || entry?.startsAt || null;
}

export function isAccessEntryVigente(entry, now = new Date()) {
  if (!isAccessEntryAssigned(entry, now)) return false;
  const accessFrom = accessStartsAtOf(entry);
  if (accessFrom && new Date(accessFrom).getTime() > now.getTime()) return false;
  return true;
}

/**
 * Fechas de evaluación. Solo los accesos nuevos, con `accessStartsAt`, usan el inicio
 * oficial de formación para la semana 12. Los históricos conservan el cálculo anterior.
 */
export function escuelaAssessmentSchedule(user) {
  const entries = (user?.escuelasAdquiridas || []).filter(
    (entry) => (entry?.status ?? 'active') !== 'revoked'
  );
  const entry = entries[entries.length - 1];
  if (!entry) return { formationStartsAt: null, assessmentOpensAt: null };
  return {
    formationStartsAt: entry.accessStartsAt ? entry.startsAt || null : null,
    assessmentOpensAt: entry.assessmentOpensAt || null,
  };
}

export function productoIdString(productoId) {
  if (!productoId) return '';
  if (typeof productoId === 'string') return productoId;
  if (typeof productoId === 'object') {
    if (productoId._id) return String(productoId._id);
    if (typeof productoId.toString === 'function') {
      const value = productoId.toString();
      if (value && value !== '[object Object]') return value;
    }
  }
  return '';
}

export function cursoSlugFromProducto(productoId) {
  if (productoId && typeof productoId === 'object') {
    return productoId.cursoConfig?.slug;
  }
  return undefined;
}

export function isCuerpoAutonomoEntry(entry, caProductId) {
  const slug = cursoSlugFromProducto(entry?.productoId);
  if (slug) return slug === CUERPO_AUTONOMO_SLUG;
  const id = productoIdString(entry?.productoId);
  return Boolean(caProductId && id && id === String(caProductId));
}

export function userHasEscuelaMembership(user, now = new Date()) {
  if (!user) return false;
  return (user.escuelasAdquiridas || []).some((entry) => isAccessEntryVigente(entry, now));
}

export function userHasEscuelaAssignment(user, now = new Date()) {
  if (!user) return false;
  return (user.escuelasAdquiridas || []).some((entry) => isAccessEntryAssigned(entry, now));
}

/**
 * Compatibilidad de lectura para alumnos que compraron Cuerpo Autónomo antes del corte.
 * No usa otras compras, no trata la falta de fecha como un pase libre hacia la Escuela
 * cuando la compra no es de Cuerpo Autónomo, y no convierte una compra nueva en pertenencia.
 */
export function caPurchaseGrantsEscuelaCompat(
  user,
  caProductId,
  now = new Date(),
  cutoff = ESCUELA_CA_COMPAT_CUTOFF
) {
  if (!user) return false;
  return (user.cursosAdquiridos || []).some((entry) => {
    if (!isCuerpoAutonomoEntry(entry, caProductId)) return false;
    if (!isAccessEntryVigente(entry, now)) return false;
    if (!entry.fechaCompra) return true;
    return new Date(entry.fechaCompra).getTime() < cutoff.getTime();
  });
}

export function userBelongsToEscuelaSync(user, caProductId, now = new Date()) {
  if (!user) return false;
  if (user.rol === 'Admin') return true;
  if (userHasEscuelaMembership(user, now)) return true;
  return caPurchaseGrantsEscuelaCompat(user, caProductId, now);
}
