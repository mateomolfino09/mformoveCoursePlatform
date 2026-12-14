import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

const base = process.env.TEST_BASE_URL || 'http://localhost:3000';
const routes = [
  { name: 'evaluacion', method: 'GET', path: '/api/curso/cuerpo-autonomo/evaluacion' },
  { name: 'evaluacion PUT', method: 'PUT', path: '/api/curso/cuerpo-autonomo/evaluacion', body: {} },
  { name: 'evaluacion/aviso', method: 'POST', path: '/api/curso/cuerpo-autonomo/evaluacion/aviso', body: { moment: 'follow_up', sequence: 2 } },
  { name: 'evaluacion/foto GET', method: 'GET', path: '/api/curso/cuerpo-autonomo/evaluacion/foto?key=x' },
  { name: 'evaluacion/foto POST', method: 'POST', path: '/api/curso/cuerpo-autonomo/evaluacion/foto', body: { action: 'consent' } },
  { name: 'evaluacion/video', method: 'GET', path: '/api/curso/cuerpo-autonomo/evaluacion/video?key=x' },
  { name: 'progreso', method: 'GET', path: '/api/curso/cuerpo-autonomo/progreso' },
];

function expiredToken() {
  const secret = process.env.NEXTAUTH_SECRET;
  assert.ok(secret, 'NEXTAUTH_SECRET');
  return jwt.sign(
    { userId: '6a2823360d4573f2cfab4c59', exp: Math.floor(Date.now() / 1000) - 30 },
    secret
  );
}

async function call(route, cookie) {
  const headers = { 'content-type': 'application/json' };
  if (cookie) headers.cookie = `userToken=${cookie}`;
  const res = await fetch(`${base}${route.path}`, {
    method: route.method,
    headers,
    body: route.body ? JSON.stringify(route.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

for (const route of routes) {
  test(`${route.name}: sin token responde 401`, async () => {
    const result = await call(route);
    assert.equal(result.status, 401);
    assert.equal(result.json.error, 'unauthorized');
  });

  test(`${route.name}: token mal formado responde 401`, async () => {
    const result = await call(route, 'no-es-un-jwt');
    assert.equal(result.status, 401);
    assert.equal(result.json.error, 'unauthorized');
  });

  test(`${route.name}: token vencido responde 401`, async () => {
    const result = await call(route, expiredToken());
    assert.equal(result.status, 401);
    assert.equal(result.json.error, 'unauthorized');
  });
}
