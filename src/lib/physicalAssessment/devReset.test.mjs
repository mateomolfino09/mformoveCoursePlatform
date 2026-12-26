import assert from 'node:assert/strict';
import test from 'node:test';
import { freshProtocolV2Tests, normalizeTests } from './catalog.mjs';
import { assessmentDevResetAllowed, isAssessmentTestEmail } from './devReset.mjs';

test('la batería v2 queda en tres bloques sin cambiar los identificadores', () => {
  const tests = freshProtocolV2Tests();
  assert.deepEqual(tests.map((item) => item.id), [
    'plegado',
    'sentadilla',
    'hombros',
    'cadera',
    'flexiones',
    'barra',
    'silla',
    'saltos',
    'equilibrio',
    'secuencia',
  ]);
  assert.deepEqual(
    tests.filter((item) => item.block === 'movilidad').map((item) => item.id),
    ['plegado', 'sentadilla', 'hombros', 'cadera']
  );
  assert.deepEqual(
    tests.filter((item) => item.block === 'fuerza').map((item) => item.id),
    ['flexiones', 'barra', 'silla', 'saltos']
  );
  assert.deepEqual(
    tests.filter((item) => item.block === 'capacidad').map((item) => item.id),
    ['equilibrio', 'secuencia']
  );
  assert.deepEqual(tests.find((item) => item.id === 'cadera').photoSlots, [
    'interna_izquierda',
    'externa_izquierda',
    'interna_derecha',
    'externa_derecha',
  ]);
  assert.equal(tests.find((item) => item.id === 'plegado').demoVideoKey, '');
  assert.equal(tests.find((item) => item.id === 'saltos').videoEnabled, true);
  assert.equal(tests.find((item) => item.id === 'flexiones').videoEnabled, true);
  assert.equal(tests.find((item) => item.id === 'barra').videoEnabled, true);
  assert.equal(tests.find((item) => item.id === 'silla').videoEnabled, true);
  assert.equal(tests.find((item) => item.id === 'saltos').videoRequired, false);
  assert.equal(tests.find((item) => item.id === 'flexiones').videoRequired, false);
  assert.equal(tests.find((item) => item.id === 'barra').videoRequired, false);
  assert.equal(tests.find((item) => item.id === 'silla').videoRequired, false);
  assert.equal(normalizeTests(tests).find((item) => item.id === 'flexiones').exampleBeforeImage, '');
  assert.equal(Boolean(normalizeTests(tests).find((item) => item.id === 'plegado').exampleBeforeImage), true);
  assert.match(tests.find((item) => item.id === 'secuencia').cameraGuide, /tres ejecuciones/);
});

test('el reinicio de evaluación solo se habilita fuera de producción y sobre la base de prueba', () => {
  const previous = {
    NODE_ENV: process.env.NODE_ENV,
    VERCEL_ENV: process.env.VERCEL_ENV,
    MONGODB_URI: process.env.MONGODB_URI,
  };
  process.env.NODE_ENV = 'development';
  delete process.env.VERCEL_ENV;
  process.env.MONGODB_URI = 'mongodb+srv://example.clustertest.mongodb.net/test';
  assert.equal(assessmentDevResetAllowed(), true);
  process.env.NODE_ENV = 'production';
  assert.equal(assessmentDevResetAllowed(), false);
  process.env.NODE_ENV = 'development';
  process.env.VERCEL_ENV = 'production';
  assert.equal(assessmentDevResetAllowed(), false);
  delete process.env.VERCEL_ENV;
  process.env.MONGODB_URI = 'mongodb+srv://example.cluster0.mongodb.net/prod';
  assert.equal(assessmentDevResetAllowed(), false);
  assert.equal(isAssessmentTestEmail('evaluacion.test@example.com'), true);
  assert.equal(isAssessmentTestEmail('mformovers@gmail.com'), false);
  process.env.NODE_ENV = previous.NODE_ENV;
  if (previous.VERCEL_ENV == null) delete process.env.VERCEL_ENV;
  else process.env.VERCEL_ENV = previous.VERCEL_ENV;
  if (previous.MONGODB_URI == null) delete process.env.MONGODB_URI;
  else process.env.MONGODB_URI = previous.MONGODB_URI;
});
