/**
 * Verifica accesos de Escuela y Cuerpo Autónomo contra el servidor local y TEST.
 * Crea usuarios temporales, prueba permisos y los borra. No toca producción.
 *
 * Uso:
 *   node scripts/verifyEscuelaAccesosTest.mjs
 */

import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

dotenv.config();

const URI = process.env.MONGODB_URI;
const SECRET = process.env.NEXTAUTH_SECRET;
const BASE = process.env.VERIFY_BASE_URL || 'http://localhost:3000';
const PREFIX = 'audit-escuela-';

if (!URI || !URI.includes('clustertest')) {
  console.error('MONGODB_URI no apunta a clustertest (dev). Abortando.');
  process.exit(1);
}
if (!SECRET) {
  console.error('Falta NEXTAUTH_SECRET');
  process.exit(1);
}

const results = [];

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'OK' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

async function request(path, token) {
  const headers = {};
  if (token) headers.cookie = `userToken=${token}`;
  const res = await fetch(`${BASE}${path}`, { headers, redirect: 'manual' });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, location: res.headers.get('location'), json, text };
}

function tokenFor(userId) {
  return jwt.sign({ userId }, SECRET, { expiresIn: '1h' });
}

async function main() {
  const conn = await mongoose.createConnection(URI).asPromise();
  const users = conn.collection('users');
  const products = conn.collection('products');
  const schools = conn.collection('schools');
  const classes = conn.collection('courseclasses');
  const logs = conn.collection('practicelogs');

  const ca = await products.findOne({ 'cursoConfig.slug': 'cuerpo-autonomo' });
  const school = await schools.findOne({ slug: 'escuela-online' });
  if (!ca || !school) throw new Error('Faltan Cuerpo Autónomo o Escuela en TEST');

  const caClass = await classes.findOne({ productId: ca._id });
  const otherClass = await classes.findOne({ productId: { $ne: ca._id } });

  await users.deleteMany({ email: { $regex: `^${PREFIX}` } });
  await logs.deleteMany({ note: 'audit-escuela-history' });

  const now = new Date();
  const before = new Date('2026-12-01T00:00:00.000Z');
  const after = new Date('2026-12-19T12:00:00.000Z');
  const expiredAt = new Date('2026-12-15T00:00:00.000Z');

  const specs = [
    { key: 'none', cursosAdquiridos: [], escuelasAdquiridas: [] },
    {
      key: 'ca-historical',
      cursosAdquiridos: [
        { productoId: ca._id, fechaCompra: before, status: 'active', source: 'compra_unica' },
      ],
      escuelasAdquiridas: [],
    },
    {
      key: 'ca-new',
      cursosAdquiridos: [
        { productoId: ca._id, fechaCompra: after, status: 'active', source: 'compra_unica' },
      ],
      escuelasAdquiridas: [],
    },
    {
      key: 'ca-expired',
      cursosAdquiridos: [
        {
          productoId: ca._id,
          fechaCompra: before,
          status: 'active',
          expiresAt: expiredAt,
          source: 'suscripcion',
        },
      ],
      escuelasAdquiridas: [],
    },
    {
      key: 'escuela-only',
      cursosAdquiridos: [],
      escuelasAdquiridas: [
        {
          escuelaId: school._id,
          fechaInscripcion: now,
          status: 'active',
          source: 'manual',
        },
      ],
    },
    {
      key: 'both',
      cursosAdquiridos: [
        { productoId: ca._id, fechaCompra: after, status: 'active', source: 'compra_unica' },
      ],
      escuelasAdquiridas: [
        {
          escuelaId: school._id,
          fechaInscripcion: now,
          status: 'active',
          source: 'manual',
        },
      ],
    },
    {
      key: 'ca-new-plus-old-other',
      cursosAdquiridos: [
        {
          productoId: new mongoose.Types.ObjectId(),
          fechaCompra: before,
          status: 'active',
          source: 'manual',
        },
        { productoId: ca._id, fechaCompra: after, status: 'active', source: 'compra_unica' },
      ],
      escuelasAdquiridas: [],
    },
  ];

  const created = {};
  for (const spec of specs) {
    const doc = {
      name: spec.key,
      email: `${PREFIX}${spec.key}@example.com`,
      password: 'audit-temp-password',
      rol: 'User',
      validEmail: 'yes',
      cursosAdquiridos: spec.cursosAdquiridos,
      escuelasAdquiridas: spec.escuelasAdquiridas,
    };
    const inserted = await users.insertOne(doc);
    created[spec.key] = { id: inserted.insertedId, token: tokenFor(inserted.insertedId) };
  }

  await logs.insertOne({
    userId: created['ca-historical'].id,
    productId: ca._id,
    escuelaId: null,
    programRevision: 0,
    blockId: 'audit',
    sessionId: 'audit',
    sessionCode: 'A',
    status: 'completed',
    completedAt: now,
    note: 'audit-escuela-history',
    exercises: [],
    createdAt: now,
    updatedAt: now,
  });

  const publicEscuela = await request('/escuela');
  record('landing pública Escuela', publicEscuela.status === 200, `status ${publicEscuela.status}`);

  const publicCa = await request('/cuerpo-autonomo');
  record('landing pública CA', publicCa.status === 200, `status ${publicCa.status}`);

  const privateEscuela = await request('/escuela/inicio');
  record(
    ' /escuela/inicio sin sesión redirige',
    privateEscuela.status === 307 || privateEscuela.status === 302,
    `status ${privateEscuela.status} location ${privateEscuela.location || ''}`
  );

  const privateCa = await request('/cuerpo-autonomo/contenido');
  record(
    '/cuerpo-autonomo/contenido sin sesión redirige',
    privateCa.status === 307 || privateCa.status === 302,
    `status ${privateCa.status}`
  );

  const landingApi = await request('/api/escuela/landing');
  record(
    'API landing Escuela usa oferta de School',
    landingApi.status === 200 &&
      landingApi.json?.oferta?.pagoUnicoUsd === 175 &&
      landingApi.json?.oferta?.cuotaUsd === 48 &&
      landingApi.json?.oferta?.totalFinanciadoUsd === 192 &&
      landingApi.json?.cobroActivo === false,
    `status ${landingApi.status} cobroActivo=${landingApi.json?.cobroActivo}`
  );

  const unauthApis = [
    '/api/escuela/aprender',
    '/api/curso/cuerpo-autonomo/contenido',
    '/api/curso/cuerpo-autonomo/entrenamiento',
    '/api/curso/cuerpo-autonomo/entrenamiento/onboarding',
  ];
  for (const path of unauthApis) {
    const res = await request(path);
    const leaked = Boolean(res.json?.program || res.json?.modulos || res.json?.productos);
    record(`sin sesión ${path}`, res.status === 401 && !leaked, `status ${res.status}`);
  }

  if (caClass) {
    const res = await request(`/api/course-classes/${caClass._id}`);
    record(
      'clase CA sin sesión',
      res.status === 401 && !res.json?.videoUrl && !res.json?.name,
      `status ${res.status}`
    );
  }

  const matrix = [
    {
      key: 'none',
      escuela: 403,
      ca: 403,
      training: 403,
    },
    {
      key: 'ca-historical',
      escuela: 200,
      ca: 200,
      training: 200,
    },
    {
      key: 'ca-new',
      escuela: 403,
      ca: 200,
      training: 403,
    },
    {
      key: 'ca-expired',
      escuela: 403,
      ca: 403,
      training: 403,
    },
    {
      key: 'escuela-only',
      escuela: 200,
      ca: 200,
      training: 200,
    },
    {
      key: 'both',
      escuela: 200,
      ca: 200,
      training: 200,
    },
    {
      key: 'ca-new-plus-old-other',
      escuela: 403,
      ca: 200,
      training: 403,
    },
  ];

  for (const row of matrix) {
    const token = created[row.key].token;
    const aprender = await request('/api/escuela/aprender', token);
    const contenido = await request('/api/curso/cuerpo-autonomo/contenido', token);
    const training = await request('/api/curso/cuerpo-autonomo/entrenamiento', token);

    record(
      `${row.key} aprender`,
      aprender.status === row.escuela &&
        (row.escuela !== 200 || Array.isArray(aprender.json?.productos)),
      `status ${aprender.status}`
    );
    record(
      `${row.key} contenido CA`,
      contenido.status === row.ca &&
        (row.ca !== 200 || Array.isArray(contenido.json?.modulos) || Array.isArray(contenido.json?.clases) || Boolean(contenido.json?.nombre)),
      `status ${contenido.status} keys=${contenido.json ? Object.keys(contenido.json).join(',') : 'none'}`
    );
    record(
      `${row.key} entrenamiento`,
      training.status === row.training &&
        (row.training !== 200 || training.json?.visible === true || training.json?.visible === false) &&
        (row.training === 200 || !training.json?.program),
      `status ${training.status} visible=${training.json?.visible}`
    );

    if (caClass) {
      const classRes = await request(`/api/course-classes/${caClass._id}`, token);
      const expectClass = row.ca;
      record(
        `${row.key} clase CA por id`,
        classRes.status === expectClass && (expectClass === 200 || !classRes.json?.name),
        `status ${classRes.status}`
      );
    }
  }

  const historicalTraining = await request(
    '/api/curso/cuerpo-autonomo/entrenamiento',
    created['ca-historical'].token
  );
  const recovered = (historicalTraining.json?.logs || []).some(
    (log) => log.note === 'audit-escuela-history'
  );
  record(
    'historial físico recuperado por productId',
    historicalTraining.status === 200 && recovered,
    `logs=${(historicalTraining.json?.logs || []).length}`
  );

  const tamperSlug = await request(
    '/api/curso/curso-inexistente/contenido',
    created['ca-new'].token
  );
  record('slug inexistente', tamperSlug.status === 404, `status ${tamperSlug.status}`);

  const tamperTraining = await request(
    '/api/curso/laboratorio-del-cuerpo/entrenamiento',
    created['escuela-only'].token
  );
  record(
    'entrenamiento con slug ajeno',
    tamperTraining.status === 404 || tamperTraining.status === 403,
    `status ${tamperTraining.status}`
  );

  if (otherClass) {
    const other = await request(
      `/api/course-classes/${otherClass._id}`,
      created['ca-new'].token
    );
    record(
      'clase de otro producto por id',
      other.status === 403 || other.status === 404,
      `status ${other.status}`
    );
  }

  const fakeId = await request(
    '/api/course-classes/000000000000000000000000',
    created.both.token
  );
  record('id de clase inexistente', fakeId.status === 404, `status ${fakeId.status}`);

  await logs.deleteMany({ note: 'audit-escuela-history' });
  await users.deleteMany({ email: { $regex: `^${PREFIX}` } });
  await conn.close();

  const failed = results.filter((item) => !item.ok);
  console.log(`\n${results.length - failed.length}/${results.length} pruebas OK`);
  if (failed.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
