/**
 * Videos de la evaluación en el bucket privado mmove-training-videos.
 * Prefijos: assessment/demo, assessment/preview y assessment/photos.
 *
 * Cuando el catálogo de ejercicios llegue a producción (claves training/demo
 * y training/preview, colección TrainingMedia), unificar la subida en un solo
 * editor y una sola colección que acepte los dos prefijos. No borrar los
 * objetos assessment/: las claves guardadas siguen siendo válidas y el
 * reproductor del alumno pide una URL firmada por clave.
 */
const VIDEO_KEY = /^assessment\/(demo|preview)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.mp4$/i;
const PHOTO_KEY = /^assessment\/photos\/([a-f0-9]{24})\/([a-f0-9]{24})\/([a-z0-9_-]+)\.jpg$/i;
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const TEST_ID = /^[a-z0-9_-]{1,40}$/i;

export const DEMO_MAX_BYTES = 150 * 1024 * 1024;
export const PREVIEW_MAX_BYTES = 25 * 1024 * 1024;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

export function assessmentMediaKey(value) {
  const key = String(value ?? '').trim();
  return VIDEO_KEY.test(key) ? key : '';
}

export function assessmentPhotoKey(value) {
  const key = String(value ?? '').trim();
  return PHOTO_KEY.test(key) ? key : '';
}

export function parseAssessmentPhotoKey(value) {
  const key = assessmentPhotoKey(value);
  if (!key) return null;
  const match = key.match(PHOTO_KEY);
  if (!match) return null;
  return {
    key,
    userId: match[1].toLowerCase(),
    assessmentId: match[2].toLowerCase(),
    testId: match[3].toLowerCase(),
  };
}

export function buildAssessmentPhotoKey({ userId, assessmentId, testId }) {
  const uid = String(userId || '').trim().toLowerCase();
  const aid = String(assessmentId || '').trim().toLowerCase();
  const tid = String(testId || '').trim().toLowerCase();
  if (!OBJECT_ID.test(uid) || !OBJECT_ID.test(aid) || !TEST_ID.test(tid)) return '';
  return `assessment/photos/${uid}/${aid}/${tid}.jpg`;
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

export function validateAssessmentPhotoUpload({ size, contentType }) {
  const type = String(contentType || '').toLowerCase();
  if (type !== 'image/jpeg' && type !== 'image/jpg') {
    return { ok: false, error: 'La foto tiene que ser JPEG.' };
  }
  const bytes = Number(size);
  if (!Number.isFinite(bytes) || bytes <= 0 || bytes > PHOTO_MAX_BYTES) {
    return { ok: false, error: 'La foto supera el máximo de 5 MB.' };
  }
  return { ok: true, size: Math.round(bytes), contentType: 'image/jpeg' };
}
