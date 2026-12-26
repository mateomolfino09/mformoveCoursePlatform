/**
 * Aplica CORS al bucket privado de videos de entrenamiento.
 * No toca la base. Hay que tener R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY y R2_BUCKET.
 * Uso: node scripts/configureR2Cors.mjs
 */
import { PutBucketCorsCommand, S3Client } from '@aws-sdk/client-s3';

const accountId = String(process.env.R2_ACCOUNT_ID || '').trim();
const endpoint = String(process.env.R2_ENDPOINT || '').trim()
  || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');
const bucket = String(process.env.R2_BUCKET || '').trim();
const extra = String(process.env.NEXT_PUBLIC_BASE_URL || '').trim();

const origins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://mateomove.com',
  'https://www.mateomove.com',
];
if (extra.startsWith('https://') && !origins.includes(extra)) origins.push(extra);

if (!process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY || !bucket || !endpoint) {
  console.error('Faltan R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET o el endpoint.');
  process.exit(1);
}

const client = new S3Client({
  region: 'auto',
  endpoint,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

try {
  await client.send(new PutBucketCorsCommand({
    Bucket: bucket,
    CORSConfiguration: {
      CORSRules: [
        {
          AllowedOrigins: origins,
          AllowedMethods: ['GET', 'PUT', 'HEAD'],
          AllowedHeaders: ['content-type', 'content-length'],
          ExposeHeaders: ['ETag'],
          MaxAgeSeconds: 3600,
        },
      ],
    },
  }));
} catch (error) {
  const code = error?.Code || error?.name || 'Error';
  if (code === 'AccessDenied') {
    console.error('Cloudflare acepta el token para leer el bucket, pero rechazó el cambio de CORS. El token necesita permiso Admin Write sobre ese bucket, o la política se pega en R2 → bucket → Settings → CORS.');
    process.exit(1);
  }
  console.error(code);
  process.exit(1);
}

console.log('CORS aplicado. Orígenes:', origins.join(', '));
