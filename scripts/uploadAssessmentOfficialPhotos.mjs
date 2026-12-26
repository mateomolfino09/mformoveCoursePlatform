/**
 * Sube las fotos oficiales de ejemplo a R2 y las asocia a la definición
 * de Cuerpo Autónomo en la DB de TEST.
 *
 * Uso:
 *   node --env-file=.env scripts/uploadAssessmentOfficialPhotos.mjs
 */
import { readFileSync, existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import mongoose from 'mongoose';
import Product from '../src/models/productModel.js';
import { ensureDefinition } from '../src/lib/physicalAssessment/store.mjs';
import {
  EXAMPLE_IMAGE_NONE,
  PHOTO_MAX_BYTES,
  buildAssessmentExamplePhotoKey,
  validateAssessmentPhotoUpload,
} from '../src/lib/physicalAssessment/keys.mjs';
import { r2Config } from '../src/lib/physicalAssessment/r2.mjs';

const ASSETS =
  '/Users/mateomolfinoximenez/.cursor/projects/Users-mateomolfinoximenez-Documents-Proyectos-nosync-mformoveCoursePlatform/assets';

const JOBS = [
  {
    file: `${ASSETS}/Plegado_hacia_adelante_POST-2d903def-2e9d-429e-80ff-4756fee228e4.jpg`,
    testId: 'plegado',
    side: 'after',
  },
  {
    file: `${ASSETS}/Sentadilla_profunda_PRE-70e5e3aa-8b89-4839-9194-4812ed9ca7d9.jpg`,
    testId: 'sentadilla',
    side: 'before',
  },
  {
    file: `${ASSETS}/Sentadilla_profunda_POST-57569948-5d70-44c2-90fd-bd4c3582a7d2.jpg`,
    testId: 'sentadilla',
    side: 'after',
  },
  {
    file: `${ASSETS}/Rotaciones_de_cadera_INT_PRE-e6afd917-bfc5-4ac6-a2d0-8e63f2364b3e.jpg`,
    testId: 'cadera',
    side: 'before',
  },
  {
    file: `${ASSETS}/Rotaciones_de_cadera_INT_POST-d3989a53-6b82-4745-ae87-169c55aa213e.jpg`,
    testId: 'cadera',
    side: 'after',
  },
  {
    file: `${ASSETS}/Rotaciones_de_cadera_EXT_PRE-2eac6616-5b47-41b2-be53-121b2431ccf6.jpg`,
    testId: 'cadera',
    side: 'before',
    alt: true,
  },
  {
    file: `${ASSETS}/Rotaciones_de_cadera_EXT_POST-561fa7d9-4b32-444e-acf2-410352e201ea.jpg`,
    testId: 'cadera',
    side: 'after',
    alt: true,
  },
];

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

async function uploadJpeg(config, filePath) {
  const bytes = readFileSync(filePath);
  const check = validateAssessmentPhotoUpload({ size: bytes.length, contentType: 'image/jpeg' });
  if (!check.ok) throw new Error(`${filePath}: ${check.error}`);
  if (bytes.length > PHOTO_MAX_BYTES) throw new Error(`${filePath}: supera 5 MB`);
  const key = buildAssessmentExamplePhotoKey(randomUUID());
  await clientFor(config).send(new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    Body: bytes,
    ContentType: 'image/jpeg',
    ContentLength: bytes.length,
  }));
  return key;
}

function imageField(job) {
  if (job.alt) return job.side === 'after' ? 'exampleAfterImageAlt' : 'exampleBeforeImageAlt';
  return job.side === 'after' ? 'exampleAfterImage' : 'exampleBeforeImage';
}

function landmarksField(job) {
  if (job.alt) return job.side === 'after' ? 'exampleAfterLandmarksAlt' : 'exampleBeforeLandmarksAlt';
  return job.side === 'after' ? 'exampleAfterLandmarks' : 'exampleBeforeLandmarks';
}

function anglesField(job) {
  if (job.alt) return job.side === 'after' ? 'exampleAfterAnglesAlt' : 'exampleBeforeAnglesAlt';
  return job.side === 'after' ? 'exampleAfterAngles' : 'exampleBeforeAngles';
}

async function main() {
  const config = r2Config();
  if (!config) throw new Error('Falta configuración R2');

  const mongoUri = String(process.env.MONGODB_URI || '');
  if (!mongoUri.toLowerCase().includes('clustertest')) {
    throw new Error('Abortado: MONGODB_URI no apunta a clustertest');
  }
  await mongoose.connect(mongoUri);
  const dbName = mongoose.connection.db.databaseName;
  if (dbName !== 'test') {
    throw new Error(`Abortado: DB es "${dbName}", solo se permite "test"`);
  }

  const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': 'cuerpo-autonomo' })
    .select('nombre cursoConfig')
    .lean();
  if (!product) throw new Error('No está el producto cuerpo-autonomo en test');
  const definition = await ensureDefinition({ ...product, cursoConfig: product.cursoConfig }, { create: true });

  const uploaded = [];
  for (const job of JOBS) {
    if (!existsSync(job.file)) throw new Error(`Falta archivo: ${job.file}`);
    const key = await uploadJpeg(config, job.file);
    uploaded.push({ ...job, key });
    console.log(`subido ${job.testId}${job.alt ? '-alt' : ''}/${job.side} ${key}`);
  }

  definition.tests = (definition.tests || []).map((test) => {
    const plain = typeof test.toObject === 'function' ? test.toObject() : test;
    const jobs = uploaded.filter((job) => job.testId === plain.id);
    if (!jobs.length) return plain;
    const next = { ...plain };
    if (plain.id === 'plegado') {
      next.exampleBeforeImage = EXAMPLE_IMAGE_NONE;
      next.exampleImage = EXAMPLE_IMAGE_NONE;
      next.exampleBeforeLandmarks = {};
      next.exampleBeforeAngles = {};
    }
    for (const job of jobs) {
      next[imageField(job)] = job.key;
      next[landmarksField(job)] = {};
      next[anglesField(job)] = {};
      if (!job.alt && job.side === 'before') next.exampleImage = job.key;
    }
    if (plain.id === 'sentadilla' || plain.id === 'cadera') {
      next.exampleAfterLandmarks = {};
      next.exampleAfterAngles = {};
      next.exampleBeforeLandmarks = {};
      next.exampleBeforeAngles = {};
    }
    if (plain.id === 'cadera') {
      next.exampleBeforeLandmarksAlt = {};
      next.exampleAfterLandmarksAlt = {};
      next.exampleBeforeAnglesAlt = {};
      next.exampleAfterAnglesAlt = {};
    }
    return next;
  });
  definition.markModified('tests');
  await definition.save();

  console.log('\nAsociado en test:');
  console.log(JSON.stringify({
    tests: definition.tests
      .filter((test) => ['plegado', 'sentadilla', 'hombros', 'cadera'].includes(test.id))
      .map((test) => ({
        id: test.id,
        exampleBeforeImage: test.exampleBeforeImage || '',
        exampleAfterImage: test.exampleAfterImage || '',
        exampleBeforeImageAlt: test.exampleBeforeImageAlt || '',
        exampleAfterImageAlt: test.exampleAfterImageAlt || '',
      })),
  }, null, 2));

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
