/** Autorización del editor y aislamiento de registros de alumnos. Sin acceso a base. */

export function adminGate(user) {
  if (!user) return { ok: false, status: 401, error: 'No autorizado' };
  if (user.rol !== 'Admin') return { ok: false, status: 403, error: 'Solo administradores' };
  return { ok: true, status: 200 };
}

function entryVigente(entry, now) {
  const status = entry?.status ?? 'active';
  if (status !== 'active') return false;
  if (!entry?.expiresAt) return true;
  return new Date(entry.expiresAt).getTime() > now.getTime();
}

export function canAccessProduct(user, productId, now = new Date()) {
  if (!user || productId == null || productId === '') return false;
  if (user.rol === 'Admin') return true;
  const target = String(productId);
  return (user.cursosAdquiridos || []).some(
    (entry) => entry?.productoId?.toString() === target && entryVigente(entry, now)
  );
}

/**
 * El listado de un alumno siempre filtra userId + productId.
 * Un alumno no puede pedir el userId de otro. El admin tiene que nombrar a quién lee.
 */
export function scopeStudentLogs(actor, productId, requestedUserId, now = new Date()) {
  if (!actor?._id) return { ok: false, status: 401, error: 'No autorizado' };
  if (productId == null || productId === '') {
    return { ok: false, status: 400, error: 'productId requerido' };
  }

  const actorId = String(actor._id);
  const product = String(productId);

  if (actor.rol === 'Admin') {
    if (!requestedUserId) {
      return { ok: false, status: 400, error: 'userId requerido' };
    }
    return { ok: true, status: 200, query: { userId: String(requestedUserId), productId: product } };
  }

  if (!canAccessProduct(actor, product, now)) {
    return { ok: false, status: 403, error: 'Sin acceso a este producto' };
  }
  if (requestedUserId && String(requestedUserId) !== actorId) {
    return { ok: false, status: 403, error: 'No podés ver datos de otro alumno' };
  }
  return { ok: true, status: 200, query: { userId: actorId, productId: product } };
}
