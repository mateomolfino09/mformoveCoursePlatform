/**
 * Sube los videos oficiales de evaluación a R2 (bucket privado) y los asocia
 * a la definición de Cuerpo Autónomo en la DB de TEST.
 *
 * Uso:
 *   node --env-file=.env scripts/uploadAssessmentOfficialVideos.mjs
 *   node --env-file=.env scripts/uploadAssessmentOfficialVideos.mjs --skip-transcode
 *   node --env-file=.env scripts/uploadAssessmentOfficialVideos.mjs --only=hombros
 */
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import mongoose from 'mongoose';
import PhysicalAssessmentMedia from '../src/models/physicalAssessmentMediaModel.js';
import Product from '../src/models/productModel.js';
import { ensureDefinition } from '../src/lib/physicalAssessment/store.mjs';
import { DEMO_MAX_BYTES, PREVIEW_MAX_BYTES, assessmentMediaKey } from '../src/lib/physicalAssessment/keys.mjs';
import { r2Config } from '../src/lib/physicalAssessment/r2.mjs';

const SOURCE_DIR =
  process.env.ASSESSMENT_VIDEO_DIR
  || '/Users/mateomolfinoximenez/Documents/Mateo/MMOVE/Productos/Cuerpo Autónomo/Entrenamiento/Evaluaciones';

const TMP_DIR = join(process.cwd(), '.tmp', 'assessment-videos');
const SKIP_TRANSCODE = process.argv.includes('--skip-transcode');
const ONLY = (process.argv.find((arg) => arg.startsWith('--only=')) || '').slice('--only='.length);

/** Mapeo archivo → slot de la evaluación. */
const JOBS = [
  { file: 'INTRO.mp4', slot: 'intro', kind: 'demo' },
  { file: 'PLEGADO FULL.mp4', slot: 'plegado', kind: 'demo' },
  { file: 'PLEGADO PREVIEW.mp4', slot: 'plegado', kind: 'preview' },
  { file: 'SENTADILLA FULL.mp4', slot: 'sentadilla', kind: 'demo' },
  { file: 'SENTADILLA PREVIEW.mp4', slot: 'sentadilla', kind: 'preview' },
  { file: 'FLEXIONES FULL.mp4', slot: 'flexiones', kind: 'demo' },
  { file: 'FLEXIONES PREVIEW.mp4', slot: 'flexiones', kind: 'preview' },
  { file: 'LEVANTARSE FULL.mp4', slot: 'silla', kind: 'demo' },
  { file: 'LEVANTARSE PREVIEW.mp4', slot: 'silla', kind: 'preview' },
  { file: 'EQUILIBRIO FULL.mp4', slot: 'equilibrio', kind: 'demo' },
  { file: 'EQUILIBRIO PREVIEW.mp4', slot: 'equilibrio', kind: 'preview' },
  { file: 'HOMBROS FULL.mp4', slot: 'hombros', kind: 'demo' },
  { file: 'HOMBROS PREVIEW.mp4', slot: 'hombros', kind: 'preview' },
];

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} salió con ${code}`))));
  });
}

async function transcode(inputPath, outputPath, kind) {
  const crf = kind === 'preview' ? '26' : '23';
  await run('ffmpeg', [
    '-y',
    '-i', inputPath,
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-preset', 'medium',
    '-crf', crf,
    '-vf', "scale='min(1920,iw)':-2",
    '-c:a', 'aac',
    '-b:a', '128k',
    '-movflags', '+faststart',
    outputPath,
  ]);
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

async function uploadFile(config, localPath, kind, fileName) {
  const size = statSync(localPath).size;
  const max = kind === 'preview' ? PREVIEW_MAX_BYTES : DEMO_MAX_BYTES;
  if (size <= 0 || size > max) {
    throw new Error(`${fileName}: tamaño ${size} fuera de rango (máx ${max})`);
  }
  const key = `assessment/${kind}/${randomUUID()}.mp4`;
  await clientFor(config).send(new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    Body: createReadStream(localPath),
    ContentType: 'video/mp4',
    ContentLength: size,
  }));
  await PhysicalAssessmentMedia.updateOne(
    { key },
    {
      $setOnInsert: {
        key,
        kind,
        fileName,
        size,
        contentType: 'video/mp4',
        placeholder: false,
      },
    },
    { upsert: true }
  );
  return { key, size };
}

async function main() {
  const config = r2Config();
  if (!config) throw new Error('Falta configuración R2');
  if (!existsSync(SOURCE_DIR)) throw new Error(`No está la carpeta: ${SOURCE_DIR}`);
  mkdirSync(TMP_DIR, { recursive: true });

  await mongoose.connect(process.env.MONGODB_URI);
  const dbName = mongoose.connection.db.databaseName;
  if (dbName !== 'test') {
    throw new Error(`Abortado: DB es "${dbName}", solo se permite "test"`);
  }

  const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': 'cuerpo-autonomo' })
    .select('nombre cursoConfig')
    .lean();
  if (!product) throw new Error('No está el producto cuerpo-autonomo en test');
  const definition = await ensureDefinition({ ...product, cursoConfig: product.cursoConfig }, { create: true });

  const jobs = ONLY ? JOBS.filter((job) => job.slot === ONLY) : JOBS;
  if (!jobs.length) throw new Error(`No hay videos para --only=${ONLY}`);

  const uploaded = [];
  for (const job of jobs) {
    const sourcePath = join(SOURCE_DIR, job.file);
    if (!existsSync(sourcePath)) {
      console.warn(`SKIP falta archivo: ${job.file}`);
      continue;
    }
    const safeName = basename(job.file).replace(/\s+/g, '_').replace(/[^\w.-]/g, '');
    const outPath = join(TMP_DIR, `${job.slot}-${job.kind}-${safeName}`);
    console.log(`\n→ ${job.file} (${job.slot}/${job.kind})`);
    if (SKIP_TRANSCODE) {
      // no recomendado: los originales son HEVC y Chrome no los reproduce
      await run('cp', [sourcePath, outPath]);
    } else {
      await transcode(sourcePath, outPath, job.kind);
    }
    const result = await uploadFile(config, outPath, job.kind, job.file);
    console.log(`  subido ${result.key} (${Math.round(result.size / 1024 / 1024)} MB)`);
    uploaded.push({ ...job, ...result });
  }

  if (!uploaded.length) throw new Error('No se subió ningún video');

  const bySlot = Object.fromEntries(
    uploaded.map((item) => [`${item.slot}:${item.kind}`, item.key])
  );

  if (bySlot['intro:demo']) {
    definition.introVideoKey = assessmentMediaKey(bySlot['intro:demo']);
  }
  definition.tests = (definition.tests || []).map((test) => {
    const demo = bySlot[`${test.id}:demo`];
    const preview = bySlot[`${test.id}:preview`];
    return {
      ...(typeof test.toObject === 'function' ? test.toObject() : test),
      demoVideoKey: demo ? assessmentMediaKey(demo) : (test.demoVideoKey || ''),
      previewVideoKey: preview ? assessmentMediaKey(preview) : (test.previewVideoKey || ''),
    };
  });
  definition.markModified('tests');
  await definition.save();

  console.log('\nAsociado en test:');
  console.log(JSON.stringify({
    introVideoKey: definition.introVideoKey,
    tests: definition.tests.map((t) => ({
      id: t.id,
      demoVideoKey: t.demoVideoKey || '',
      previewVideoKey: t.previewVideoKey || '',
    })),
  }, null, 2));

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
