/**
 * Verifica asignación manual de Escuela, checkout inactivo y oferta en TEST.
 * No toca producción. No ejecuta cobros.
 */

import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

dotenv.config();

const URI = process.env.MONGODB_URI;
const SECRET = process.env.NEXTAUTH_SECRET;
const BASE = process.env.VERIFY_BASE_URL || 'http://localhost:3000';
const PREFIX = 'audit-escuela-ajustes-';

if (!URI || !URI.includes('clustertest')) {
  console.error('MONGODB_URI no apunta a clustertest (dev). Abortando.');
  process.exit(1);
}

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'OK' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

function tokenFor(userId) {
  return jwt.sign({ userId }, SECRET, { expiresIn: '1h' });
}

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.cookie = `userToken=${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text };
}

async function main() {
  const conn = await mongoose.createConnection(URI).asPromise();
  const users = conn.collection('users');
  const schools = conn.collection('schools');
  const products = conn.collection('products');
  const checkouts = conn.collection('escuelacheckouts');

  await users.deleteMany({ email: { $regex: `^${PREFIX}` } });

  const school = await schools.findOne({ slug: 'escuela-online' });
  const ca = await products.findOne({ 'cursoConfig.slug': 'cuerpo-autonomo' });
  if (!school || !ca) throw new Error('Faltan Escuela o Cuerpo Autónomo en TEST');

  record('cobroActivo sigue false', school.oferta?.cobroActivo !== true, String(school.oferta?.cobroActivo));
  record('pago único 175', Number(school.oferta?.pagoUnicoUsd) === 175);
  record('4x48 total 192', Number(school.oferta?.cuotaUsd) === 48 && Number(school.oferta?.totalFinanciadoUsd) === 192);
  record(
    'enlace Stripe pago único guardado',
    Boolean(school.oferta?.enlacesPago?.stripe?.pagoUnico),
    school.oferta?.enlacesPago?.stripe?.pagoUnico || 'vacío'
  );

  const adminInsert = await users.insertOne({
    name: 'Audit Admin',
    email: `${PREFIX}admin@example.com`,
    password: 'x',
    rol: 'Admin',
    active: true,
    escuelasAdquiridas: [],
    cursosAdquiridos: [],
  });
  const studentInsert = await users.insertOne({
    name: 'Audit CA',
    email: `${PREFIX}ca@example.com`,
    password: 'x',
    rol: 'User',
    active: true,
    escuelasAdquiridas: [],
    cursosAdquiridos: [
      {
        productoId: ca._id,
        fechaCompra: new Date('2026-12-20T00:00:00.000Z'),
        status: 'active',
        source: 'compra_unica',
      },
    ],
  });

  const adminToken = tokenFor(String(adminInsert.insertedId));
  const studentToken = tokenFor(String(studentInsert.insertedId));
  const email = `${PREFIX}ca@example.com`;

  const lookup = await request(`/api/admin/grant-escuela-access?email=${encodeURIComponent(email)}`, {
    token: adminToken,
  });
  record('admin puede buscar usuario', lookup.status === 200 && lookup.json?.user?.email === email);

  const grant = await request('/api/admin/grant-escuela-access', {
    method: 'POST',
    token: adminToken,
    body: {
      email,
      action: 'grant',
      durationKind: 'formacion',
      startsAt: '2027-01-05',
      expiresAt: '2027-03-30',
      source: 'manual',
    },
  });
  record('otorga Escuela a quien solo compró CA nuevo', grant.status === 200 && grant.json?.ok, grant.json?.message);

  const afterGrant = await users.findOne({ _id: studentInsert.insertedId });
  const entry = (afterGrant.escuelasAdquiridas || [])[0];
  record('no crea compra de curso ficticia', (afterGrant.cursosAdquiridos || []).length === 1);
  record('origen manual', entry?.source === 'manual');
  record(
    'fecha exacta de fin distinta de 3 meses',
    entry?.expiresAt && new Date(entry.expiresAt).toISOString().startsWith('2027-03-30')
  );
  record('no otorga CA extra', (afterGrant.cursosAdquiridos || []).length === 1);

  const extend = await request('/api/admin/grant-escuela-access', {
    method: 'POST',
    token: adminToken,
    body: { email, action: 'extend', expiresAt: '2027-04-15' },
  });
  record('extiende acceso', extend.status === 200 && extend.json?.ok, extend.json?.message);

  const renew = await request('/api/admin/grant-escuela-access', {
    method: 'POST',
    token: adminToken,
    body: {
      email,
      action: 'renew',
      durationKind: 'mensual',
      source: 'acuerdo_historico',
    },
  });
  record('renueva acceso', renew.status === 200 && renew.json?.ok, renew.json?.message);

  const afterRenew = await users.findOne({ _id: studentInsert.insertedId });
  const active = (afterRenew.escuelasAdquiridas || []).filter((e) => e.status === 'active');
  record('renovación deja un acceso activo', active.length === 1, `activos=${active.length}`);
  record('renovación registra acuerdo histórico', active[0]?.source === 'acuerdo_historico');

  const revoke = await request('/api/admin/grant-escuela-access', {
    method: 'DELETE',
    token: adminToken,
    body: { email },
  });
  record('revoca acceso', revoke.status === 200 && revoke.json?.ok, revoke.json?.message);

  const checkout = await request('/api/payments/escuela/checkout', {
    method: 'POST',
    token: studentToken,
    body: { plan: 'pago_unico', provider: 'stripe' },
  });
  record(
    'checkout no cobra con cobroActivo false',
    checkout.status === 403,
    `${checkout.status} ${checkout.json?.error || ''}`
  );

  const pending = await checkouts.countDocuments({ userId: studentInsert.insertedId });
  record('no quedó una operación de cobro', pending === 0, `count=${pending}`);

  const landing = await request('/api/escuela/landing');
  record('landing informa cobro inactivo', landing.json?.cobroActivo === false);
  record(
    'landing pública no expone enlaces de pago',
    !landing.json?.oferta?.enlacesPago && !landing.json?.oferta?.paymentLinks
  );

  await users.deleteMany({ email: { $regex: `^${PREFIX}` } });
  await conn.close();

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} ok`);
  if (failed.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
