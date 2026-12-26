/** Claves de videos de entrenamiento en R2. No son URLs. */

export const DEMO_MAX_BYTES = 150 * 1024 * 1024;
export const PREVIEW_MAX_BYTES = 25 * 1024 * 1024;

const KEY = /^training\/(demo|preview)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.mp4$/i;

export function trainingMediaKey(value) {
  const key = String(value ?? '').trim();
  return KEY.test(key) ? key : '';
}

export function validateTrainingUpload({ kind, size, contentType, fileName }) {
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
