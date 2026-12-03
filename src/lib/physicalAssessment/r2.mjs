/**
 * Misma cuenta y bucket que los videos de entrenamiento. Las claves de esta
 * evaluación usan assessment/demo y assessment/preview. Cuando el catálogo
 * de ejercicios (training/demo, training/preview, TrainingMedia) esté en
 * producción, hay que unificar el editor y la colección, aceptando ambos
 * prefijos y sin borrar los objetos ya subidos.
 *
 * Reemplazar un video solo cambia la clave de ese lugar. El objeto anterior
 * queda en el bucket. Un video de prueba (placeholder) no se borra mientras
 * la introducción o alguna prueba todavía lo referencie.
 */
import { randomUUID } from 'node:crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  assessmentMediaKey,
  assessmentPhotoKey,
  buildAssessmentPhotoKey,
  validateAssessmentPhotoUpload,
  validateAssessmentUpload,
} from './keys.mjs';

export function r2Config() {
  const accountId = String(process.env.R2_ACCOUNT_ID || '').trim();
  const accessKeyId = String(process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = String(process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucket = String(process.env.R2_BUCKET || '').trim();
  const endpoint = String(process.env.R2_ENDPOINT || '').trim()
    || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');
  if (!accessKeyId || !secretAccessKey || !bucket || !endpoint) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket, endpoint };
}

function clientFor(config) {
  return new S3Client({
    region: 'auto',
    endpoint: config.endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
}

export async function signAssessmentUpload({ kind, size, contentType, fileName }) {
  const check = validateAssessmentUpload({ kind, size, contentType, fileName });
  if (!check.ok) return check;
  const config = r2Config();
  if (!config) return { ok: false, error: 'Falta la configuración de almacenamiento.' };
  const key = `assessment/${check.kind}/${randomUUID()}.mp4`;
  const command = new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    ContentType: 'video/mp4',
    ContentLength: check.size,
  });
  const uploadUrl = await getSignedUrl(clientFor(config), command, { expiresIn: 600 });
  return { ok: true, key, uploadUrl, contentType: 'video/mp4' };
}

export async function signAssessmentRead(key) {
  const safe = assessmentMediaKey(key);
  if (!safe) return { ok: false, error: 'Ese video no está disponible.' };
  const config = r2Config();
  if (!config) return { ok: false, error: 'Falta la configuración de almacenamiento.' };
  const command = new GetObjectCommand({ Bucket: config.bucket, Key: safe });
  const url = await getSignedUrl(clientFor(config), command, { expiresIn: 3600 });
  return { ok: true, url };
}

export async function headAssessmentObject(key) {
  const safe = assessmentMediaKey(key) || assessmentPhotoKey(key);
  if (!safe) return null;
  const config = r2Config();
  if (!config) return null;
  try {
    const head = await clientFor(config).send(new HeadObjectCommand({ Bucket: config.bucket, Key: safe }));
    return {
      size: Number(head.ContentLength) || 0,
      contentType: String(head.ContentType || ''),
    };
  } catch {
    return null;
  }
}

export async function signAssessmentPhotoUpload({ userId, assessmentId, testId, size, contentType }) {
  const check = validateAssessmentPhotoUpload({ size, contentType });
  if (!check.ok) return check;
  const key = buildAssessmentPhotoKey({ userId, assessmentId, testId });
  if (!key) return { ok: false, error: 'No se pudo armar la clave de la foto.' };
  const config = r2Config();
  if (!config) return { ok: false, error: 'Falta la configuración de almacenamiento.' };
  const command = new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    ContentType: 'image/jpeg',
    ContentLength: check.size,
  });
  const uploadUrl = await getSignedUrl(clientFor(config), command, { expiresIn: 600 });
  return { ok: true, key, uploadUrl, contentType: 'image/jpeg' };
}

export async function signAssessmentPhotoRead(key) {
  const safe = assessmentPhotoKey(key);
  if (!safe) return { ok: false, error: 'Esa foto no está disponible.' };
  const config = r2Config();
  if (!config) return { ok: false, error: 'Falta la configuración de almacenamiento.' };
  const command = new GetObjectCommand({ Bucket: config.bucket, Key: safe });
  const url = await getSignedUrl(clientFor(config), command, { expiresIn: 900 });
  return { ok: true, url };
}

export async function deleteAssessmentPhoto(key) {
  const safe = assessmentPhotoKey(key);
  if (!safe) return { ok: false, error: 'Esa foto no está disponible.' };
  const config = r2Config();
  if (!config) return { ok: false, error: 'Falta la configuración de almacenamiento.' };
  try {
    await clientFor(config).send(new DeleteObjectCommand({ Bucket: config.bucket, Key: safe }));
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'No se pudo borrar la foto.' };
  }
}
