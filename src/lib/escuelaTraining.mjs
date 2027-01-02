import { randomUUID } from 'node:crypto';

const ID_RE = /^[a-zA-Z0-9_-]{4,80}$/;
const TZ = 'America/Montevideo';

function keepId(id) {
  const value = String(id || '');
  return ID_RE.test(value) ? value : randomUUID();
}

function text(value, max) {
  return String(value ?? '').trim().slice(0, max);
}

function intIn(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isInteger(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

export function dayKey(value, timeZone = TZ) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function dayStamp(key) {
  const [year, month, day] = String(key || '').split('-').map(Number);
  if (!year || !month || !day) return null;
  return Date.UTC(year, month - 1, day);
}

export function addDays(key, days) {
  const stamp = dayStamp(key);
  if (stamp == null) return '';
  return new Date(stamp + days * 86400000).toISOString().slice(0, 10);
}

export function weekNumber(startsAt, now = new Date()) {
  const start = calendarDayKey(startsAt);
  const today = dayKey(now);
  const startStamp = dayStamp(start);
  const todayStamp = dayStamp(today);
  if (startStamp == null || todayStamp == null) return 0;
  const diff = Math.floor((todayStamp - startStamp) / 86400000);
  if (diff < 0) return 0;
  return Math.floor(diff / 7) + 1;
}

function categoriaClase(clase) {
  const raw = String(clase?.categoria || '')
    .trim()
    .toLowerCase();
  if (raw === 'fuerza' || raw === 'movilidad' || raw === 'movimiento') return raw;
  const codigo = String(clase?.codigo || '')
    .trim()
    .toUpperCase();
  if (codigo.startsWith('A')) return 'fuerza';
  if (codigo.startsWith('B')) return 'movilidad';
  if (codigo.startsWith('C')) return 'movimiento';
  return '';
}

function dateOrNull(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (dateOnly) {
      const date = new Date(`${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}T00:00:00-03:00`);
      return Number.isNaN(date.getTime()) ? null : date;
    }
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Día calendario en Uruguay. Una fecha guardada a medianoche UTC se lee como ese día, no el anterior. */
export function calendarDayKey(value) {
  if (!value) return '';
  if (typeof value === 'string') {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (dateOnly) return `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  if (
    date.getUTCHours() === 0 &&
    date.getUTCMinutes() === 0 &&
    date.getUTCSeconds() === 0 &&
    date.getUTCMilliseconds() === 0
  ) {
    return date.toISOString().slice(0, 10);
  }
  return dayKey(date);
}

export function defaultPrograma() {
  const rangos = [
    [1, 3],
    [4, 6],
    [7, 9],
    [10, 12],
  ];
  return {
    periodos: rangos.map(([desde, hasta], index) => ({
      id: `bloque-${index + 1}`,
      orden: index,
      titulo: `Período ${index + 1}`,
      semanaDesde: desde,
      semanaHasta: hasta,
      publicado: false,
      disponibleDesde: null,
      clases: [],
    })),
    cohortes: [
      {
        id: 'cohorte-enero-2027',
        slug: 'enero-2027',
        nombre: 'Enero 2027',
        empieza: new Date('2027-01-05T12:00:00.000Z'),
        activa: true,
      },
    ],
  };
}

export function normalizePrograma(input) {
  const source = input && typeof input === 'object' ? input : {};
  const periodosIn = Array.isArray(source.periodos)
    ? source.periodos.slice(0, 12)
    : Array.isArray(source.bloques)
      ? source.bloques.slice(0, 12)
      : [];
  const periodos = periodosIn.map((block, blockIndex) => {
    const clasesIn = Array.isArray(block?.clases) ? block.clases.slice(0, 8) : [];
    const semanaDesde = intIn(block?.semanaDesde, 1, 52, blockIndex * 3 + 1);
    const semanaHasta = Math.max(semanaDesde, intIn(block?.semanaHasta, 1, 52, semanaDesde + 2));
    return {
      id: keepId(block?.id),
      orden: blockIndex,
      titulo: text(block?.titulo, 160),
      semanaDesde,
      semanaHasta,
      publicado: block?.publicado === true,
      disponibleDesde: dateOrNull(block?.disponibleDesde),
      clases: clasesIn.map((clase, classIndex) => ({
        id: keepId(clase?.id),
        orden: classIndex,
        codigo: text(clase?.codigo, 12),
        categoria: categoriaClase(clase),
        titulo: text(clase?.titulo, 160),
        descripcion: text(clase?.descripcion, 2000),
        duracionMinutos: intIn(clase?.duracionMinutos, 0, 300, 0),
        publicada: clase?.publicada === true,
        disponibleDesde: dateOrNull(clase?.disponibleDesde),
        videoUrl: text(clase?.videoUrl, 500),
        videoId: text(clase?.videoId, 40),
        videoThumbnail: text(clase?.videoThumbnail, 500),
        fuenteClaseId: text(clase?.fuenteClaseId, 40),
        fuenteProductoSlug: text(clase?.fuenteProductoSlug, 80),
        prueba: clase?.prueba === true,
      })),
    };
  });

  const cohortesIn = Array.isArray(source.cohortes) ? source.cohortes.slice(0, 12) : [];
  const cohortes = cohortesIn.map((cohort) => ({
    id: keepId(cohort?.id),
    slug: text(cohort?.slug, 80).toLowerCase(),
    nombre: text(cohort?.nombre, 160),
    empieza: dateOrNull(cohort?.empieza),
    activa: cohort?.activa !== false,
  }));

  return { periodos, cohortes };
}

export function resolveCohorte(programa, userCohorte) {
  const cohortes = (programa?.cohortes || []).filter((item) => item?.activa !== false);
  const wanted = String(userCohorte || '').trim().toLowerCase();
  if (wanted) {
    const match = cohortes.find((item) => item.slug === wanted);
    if (match) return match;
  }
  return cohortes[0] || null;
}

export function latestEscuelaMembership(user, escuelaId) {
  const wanted = String(escuelaId || '');
  const entries = (user?.escuelasAdquiridas || []).filter((entry) => {
    const id = entry?.escuelaId?._id || entry?.escuelaId;
    return String(id || '') === wanted && (entry?.status || 'active') === 'active';
  });
  return entries[entries.length - 1] || null;
}

/** El inicio de formación del alumno manda sobre la fecha de la camada. */
export function resolveCohorteAlumno(programa, membership) {
  const base = resolveCohorte(programa, membership?.cohorte || '');
  const empieza = membership?.startsAt || base?.empieza || null;
  if (!base && !empieza) return null;
  return {
    id: base?.id || '',
    slug: base?.slug || '',
    nombre: base?.nombre || '',
    activa: base ? base.activa !== false : true,
    empieza,
  };
}

function openedByDate(disponibleDesde, todayKey) {
  const key = calendarDayKey(disponibleDesde);
  if (!key) return false;
  return todayKey >= key;
}

function dateStillClosed(disponibleDesde, todayKey) {
  const key = calendarDayKey(disponibleDesde);
  return Boolean(key && todayKey < key);
}

export function bloqueAbierto(block, cohorte, now = new Date(), preview = false) {
  if (!block) return false;
  if (!block.publicado && !preview) return false;
  const today = dayKey(now);
  const cohortDay = calendarDayKey(cohorte?.empieza);
  if (cohortDay && today < cohortDay && !preview) return false;
  if (dateStillClosed(block.disponibleDesde, today) && !preview) return false;
  if (openedByDate(block.disponibleDesde, today)) return true;
  if (!cohorte?.empieza) return preview;
  const week = weekNumber(cohorte.empieza, now);
  return week >= Number(block.semanaDesde || 1);
}

export function claseVisible(clase, blockOpen, now = new Date(), preview = false) {
  if (!clase || !blockOpen) return false;
  if (!clase.publicada && !preview) return false;
  const desde = calendarDayKey(clase.disponibleDesde);
  if (desde && dayKey(now) < desde && !preview) return false;
  return Boolean(clase.videoId || clase.videoUrl || preview);
}

function formatApertura(day) {
  if (!day) return '';
  const [year, month, date] = day.split('-').map(Number);
  if (!year || !month || !date) return '';
  return new Date(Date.UTC(year, month - 1, date, 15)).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

export function proximaApertura(programa, cohorte, now = new Date()) {
  const today = dayKey(now);
  const candidates = [];
  const cohortDay = calendarDayKey(cohorte?.empieza);
  if (cohortDay && today < cohortDay) candidates.push(cohortDay);
  for (const block of programa?.periodos || programa?.bloques || []) {
    if (!block?.publicado) continue;
    const blockDay = calendarDayKey(block.disponibleDesde);
    if (blockDay && today < blockDay) candidates.push(blockDay);
    for (const clase of block.clases || []) {
      if (!clase?.publicada) continue;
      const classDay = calendarDayKey(clase.disponibleDesde);
      if (classDay && today < classDay) candidates.push(classDay);
    }
  }
  candidates.sort();
  return candidates[0] || null;
}

export function mensajeClasesCerradas(programa, cohorte, now = new Date()) {
  const day = proximaApertura(programa, cohorte, now);
  if (!day) return '';
  const label = formatApertura(day);
  return label ? `Las clases se abren el ${label}.` : '';
}

export function bloqueActual(programa, cohorte, now = new Date(), preview = false) {
  const week = cohorte?.empieza ? weekNumber(cohorte.empieza, now) : 0;
  const open = (programa?.periodos || programa?.bloques || []).filter((block) =>
    bloqueAbierto(block, cohorte, now, preview)
  );
  if (!open.length) return null;
  if (week > 0) {
    const containing = open.find(
      (block) => week >= Number(block.semanaDesde) && week <= Number(block.semanaHasta)
    );
    if (containing) return containing;
  }
  return open[open.length - 1];
}

function presentClase(clase, logs, locked = false) {
  const propios = (logs || []).filter((log) => log.sessionId === clase.id && log.status === 'completed');
  const last = propios[0] || null;
  return {
    id: clase.id,
    codigo: clase.codigo,
    categoria: clase.categoria || categoriaClase(clase),
    titulo: clase.titulo,
    descripcion: clase.descripcion,
    duracionMinutos: clase.duracionMinutos || 0,
    videoId: locked ? '' : clase.videoId || '',
    videoUrl: locked ? '' : clase.videoUrl || '',
    videoThumbnail: clase.videoThumbnail || '',
    prueba: clase.prueba === true,
    realizadas: propios.length,
    ultima: last?.completedAt || null,
    bloqueada: locked === true,
  };
}

function clasePublicada(clase, preview = false) {
  if (!clase) return false;
  if (!clase.publicada && !preview) return false;
  return true;
}

export function vistaAlumno({ programa, cohorte, logs = [], now = new Date(), preview = false }) {
  const week = cohorte?.empieza ? weekNumber(cohorte.empieza, now) : 0;
  const cohortDay = calendarDayKey(cohorte?.empieza);
  const antesDeEmpezar = Boolean(cohortDay && dayKey(now) < cohortDay);
  const lockByStart = antesDeEmpezar && !preview;
  const actual = lockByStart ? null : bloqueActual(programa, cohorte, now, preview);
  const periodos = [];
  for (const block of programa?.periodos || programa?.bloques || []) {
    if (lockByStart) {
      if (!block?.publicado && !preview) continue;
      const clases = (block.clases || [])
        .filter((clase) => clasePublicada(clase, preview))
        .map((clase) => presentClase(clase, logs, true));
      if (!clases.length && !preview) continue;
      periodos.push({
        id: block.id,
        titulo: block.titulo,
        semanaDesde: block.semanaDesde,
        semanaHasta: block.semanaHasta,
        actual: false,
        bloqueado: true,
        clases,
      });
      continue;
    }
    if (!bloqueAbierto(block, cohorte, now, preview)) continue;
    const clases = (block.clases || [])
      .filter((clase) => claseVisible(clase, true, now, preview))
      .map((clase) => presentClase(clase, logs, false));
    periodos.push({
      id: block.id,
      titulo: block.titulo,
      semanaDesde: block.semanaDesde,
      semanaHasta: block.semanaHasta,
      actual: actual?.id === block.id,
      bloqueado: false,
      clases,
    });
  }
  const periodoActual = actual
    ? {
        id: actual.id,
        titulo: actual.titulo,
        semanaDesde: actual.semanaDesde,
        semanaHasta: actual.semanaHasta,
      }
    : null;
  const clasesCerradas = lockByStart || periodos.length === 0;
  const abreEl = clasesCerradas ? proximaApertura(programa, cohorte, now) : null;
  return {
    preview,
    semanaActual: week,
    antesDeEmpezar,
    clasesCerradas,
    abreEl,
    mensajeCierre: clasesCerradas ? mensajeClasesCerradas(programa, cohorte, now) : '',
    cohorte: cohorte
      ? {
          slug: cohorte.slug,
          nombre: cohorte.nombre,
          empieza: cohorte.empieza ? new Date(cohorte.empieza).toISOString() : null,
        }
      : null,
    periodoActual,
    periodos,
  };
}
