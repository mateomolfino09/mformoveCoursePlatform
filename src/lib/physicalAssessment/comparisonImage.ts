import { EXAMPLE_IMAGE_NONE, assessmentExamplePhotoKey } from './keys.mjs';

export function isExampleImageNone(value?: string | null) {
  return String(value || '').trim() === EXAMPLE_IMAGE_NONE;
}

export function storedExampleImage(value?: string | null) {
  const raw = String(value || '').trim();
  if (!raw || raw === EXAMPLE_IMAGE_NONE) return '';
  return raw;
}

export async function jpegFromFile(file: File) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No se pudo leer la imagen');
  context.drawImage(bitmap, 0, 0);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((next) => (next ? resolve(next) : reject(new Error('No se pudo convertir la imagen'))), 'image/jpeg', 0.92);
  });
  return { blob, width: canvas.width, height: canvas.height, size: blob.size };
}

export async function jpegFromVideo(video: HTMLVideoElement) {
  if (!video.videoWidth || !video.videoHeight) throw new Error('Esperá a que el video cargue');
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No se pudo capturar el fotograma');
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((next) => (next ? resolve(next) : reject(new Error('No se pudo capturar el fotograma'))), 'image/jpeg', 0.92);
  });
  return { blob, width: canvas.width, height: canvas.height, size: blob.size };
}

export function uploadJpeg(url: string, blob: Blob, contentType: string) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    request.setRequestHeader('Content-Type', contentType);
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : reject(new Error('La carga no se completó')));
    request.onerror = () => reject(new Error('No se pudo subir la imagen'));
    request.send(blob);
  });
}

export async function resolveAdminExampleSrc(stored?: string | null) {
  const value = storedExampleImage(stored);
  if (!value) return '';
  if (value.startsWith('/')) return value;
  if (!assessmentExamplePhotoKey(value)) return '';
  const res = await fetch(`/api/admin/physical-assessment/photos?key=${encodeURIComponent(value)}`, {
    credentials: 'include',
    cache: 'no-store',
  });
  const json = await res.json().catch(() => ({}));
  return res.ok && json.url ? String(json.url) : '';
}

export async function resolveStudentExampleSrc(slug: string, stored?: string | null) {
  const value = storedExampleImage(stored);
  if (!value) return '';
  if (value.startsWith('/')) return value;
  if (!assessmentExamplePhotoKey(value) || !slug) return '';
  const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/ejemplo?key=${encodeURIComponent(value)}`, {
    credentials: 'include',
    cache: 'no-store',
  });
  const json = await res.json().catch(() => ({}));
  return res.ok && json.url ? String(json.url) : '';
}

export async function resolveAdminComparisonSrc(key?: string | null) {
  const value = String(key || '').trim();
  if (!value) return '';
  const res = await fetch(`/api/admin/physical-assessment/photos?key=${encodeURIComponent(value)}`, {
    credentials: 'include',
    cache: 'no-store',
  });
  const json = await res.json().catch(() => ({}));
  return res.ok && json.url ? String(json.url) : '';
}

export async function uploadAssessmentJpeg({
  productId,
  scope,
  assessmentId,
  testId,
  side,
  blob,
}: {
  productId: string;
  scope: 'example' | 'comparison';
  assessmentId?: string;
  testId: string;
  side: 'before' | 'after';
  blob: Blob;
}) {
  const signed = await fetch('/api/admin/physical-assessment/photos', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'sign',
      productId,
      scope,
      assessmentId,
      testId,
      side,
      size: blob.size,
      contentType: 'image/jpeg',
    }),
  });
  const ticket = await signed.json().catch(() => ({}));
  if (!signed.ok) throw new Error(ticket.error || 'No se pudo preparar la carga');
  await uploadJpeg(ticket.uploadUrl, blob, ticket.contentType || 'image/jpeg');
  const confirmed = await fetch('/api/admin/physical-assessment/photos', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'confirm',
      productId,
      scope,
      assessmentId,
      testId,
      side,
      key: ticket.key,
      size: blob.size,
    }),
  });
  const stored = await confirmed.json().catch(() => ({}));
  if (!confirmed.ok) throw new Error(stored.error || 'La foto no llegó al almacenamiento');
  return String(stored.key || ticket.key);
}
