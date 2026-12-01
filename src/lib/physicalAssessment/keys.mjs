/**
 * Videos de la evaluación en el bucket privado mmove-training-videos.
 * Prefijos: assessment/demo y assessment/preview.
 *
 * Cuando el catálogo de ejercicios llegue a producción (claves training/demo
 * y training/preview, colección TrainingMedia), unificar la subida en un solo
 * editor y una sola colección que acepte los dos prefijos. No borrar los
 * objetos assessment/: las claves guardadas siguen siendo válidas y el
 * reproductor del alumno pide una URL firmada por clave.
 */
const KEY = /^assessment\/(demo|preview)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.mp4$/i;

export const DEMO_MAX_BYTES = 150 * 1024 * 1024;
export const PREVIEW_MAX_BYTES = 25 * 1024 * 1024;

export function assessmentMediaKey(value) {
  const key = String(value ?? '').trim();
  return KEY.test(key) ? key : '';
}

export function validateAssessmentUpload({ kind, size, contentType, fileName }) {
  const use = kind === 'preview' ? 'preview' : kind === 'demo' ? 'demo' : '';
  if (!use) return { ok: false, error: 'Indicá si el archivo es el video completo o el preview.' };
  const type = String(contentType || '').toLowerCase();
  const name = String(fileName || '').toLowerCase();
  if (type !== 'video/mp4' || !name.endsWith('.mp4')) {
    return { ok: false, error: 'El archivo tiene que ser un MP4 en H.264.' };
  }
  const bytes = Number(size);
  const max = use === 'preview' ? PREVIEW_MAX_BYTES : DEMO_MAX_BYTES;
  if (!Number.isFinite(bytes) || bytes <= 0 || bytes > max) {
    const limit = Math.round(max / (1024 * 1024));
    return { ok: false, error: `El archivo supera el máximo de ${limit} MB.` };
  }
  return { ok: true, kind: use, size: Math.round(bytes) };
}
