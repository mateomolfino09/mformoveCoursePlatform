import assert from 'node:assert/strict';
import test from 'node:test';
import {
  angleFromNormalized,
  containedRect,
  describeAngleDelta,
  framingHint,
  measurementFromBody,
  measurementFromManual,
  measurementFromShoulder,
  readPlegadoPose,
  readShoulderPose,
} from './goniometer.mjs';

function pose(overrides = {}) {
  const points = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.1 }));
  const set = (index, x, y, visibility = 0.9) => {
    points[index] = { x, y, visibility };
  };
  set(0, 0.42, 0.18);
  set(7, 0.4, 0.2);
  set(8, 0.44, 0.2, 0.2);
  set(11, 0.4, 0.32);
  set(12, 0.43, 0.33, 0.3);
  set(23, 0.48, 0.52);
  set(24, 0.5, 0.53, 0.2);
  set(25, 0.46, 0.72);
  set(26, 0.5, 0.74, 0.2);
  set(27, 0.45, 0.88);
  set(28, 0.5, 0.9, 0.2);
  Object.entries(overrides).forEach(([index, value]) => {
    points[Number(index)] = value;
  });
  return points;
}

test('el ángulo usa los píxeles de la imagen y no el cuadrado normalizado', () => {
  const points = [
    { id: 'shoulder', x: 0, y: 0 },
    { id: 'hip', x: 0.5, y: 0.5 },
    { id: 'knee', x: 1, y: 0.5 },
  ];
  assert.equal(angleFromNormalized(points, 100, 100), 135);
  assert.equal(angleFromNormalized(points, 200, 100), 153);
});

test('un ángulo recto en píxeles sigue siendo 90', () => {
  const points = [
    { id: 'shoulder', x: 0, y: 0 },
    { id: 'hip', x: 0, y: 1 },
    { id: 'knee', x: 1, y: 1 },
  ];
  assert.equal(angleFromNormalized(points, 100, 100), 90);
  assert.equal(angleFromNormalized(points, 200, 100), 90);
});

test('el encuadre de perfil listo no depende del ángulo', () => {
  const reading = readPlegadoPose(pose(), 'left', 1080, 1920);
  assert.equal(reading.hint.id, 'ready');
  assert.equal(reading.points[0].id, 'shoulder');
  assert.equal(reading.points[1].id, 'hip');
  assert.equal(reading.points[2].id, 'knee');
  assert.ok(reading.angle > 0 && reading.angle < 180);
});

test('pide perfil cuando los hombros están abiertos de frente', () => {
  const landmarks = pose({
    11: { x: 0.3, y: 0.32, visibility: 0.9 },
    12: { x: 0.7, y: 0.32, visibility: 0.9 },
  });
  assert.equal(framingHint(landmarks, 'left', 1080, 1920).text, 'Colocate de perfil.');
});

test('un cuerpo chico pero entero no pide acercarse', () => {
  const landmarks = pose({
    0: { x: 0.42, y: 0.46, visibility: 0.9 },
    27: { x: 0.63, y: 0.6, visibility: 0.9 },
  });
  assert.equal(framingHint(landmarks, 'left', 472, 1024).id, 'ready');
});

test('pide el cuerpo entero si no se ven los pies', () => {
  const landmarks = pose({ 27: { x: 0.45, y: 0.88, visibility: 0.1 } });
  assert.equal(framingHint(landmarks, 'left', 1080, 1920).text, 'Asegurate de que se vea todo tu cuerpo.');
});

test('oculta la medición si la cadera no es confiable', () => {
  const landmarks = pose({ 23: { x: 0.48, y: 0.52, visibility: 0.2 } });
  const reading = readPlegadoPose(landmarks, 'left', 1080, 1920);
  assert.equal(reading.angle, null);
  assert.equal(reading.hint.text, 'No podemos detectar correctamente la articulación.');
});

test('la diferencia no se describe como mejora', () => {
  const text = describeAngleDelta(150, 110);
  assert.match(text, /menor/);
  assert.doesNotMatch(text, /mejor|peor|avance/i);
});

test('el servidor recalcula el ángulo y descarta puntos que no son los tres del plegado', () => {
  const saved = measurementFromBody({
    angleSource: 'manual',
    landmarks: {
      hip_flexion: {
        side: 'left',
        confidence: 0.8,
        points: [
          { id: 'shoulder', x: 0, y: 0 },
          { id: 'hip', x: 0, y: 1 },
          { id: 'knee', x: 1, y: 1 },
        ],
      },
    },
    angles: { hip_flexion: 10 },
  }, 400, 800);
  assert.equal(saved.angles.hip_flexion, 90);
  assert.equal(saved.angleSource, 'manual');
  assert.equal(measurementFromBody({
    angleSource: 'auto',
    landmarks: { hip_flexion: { points: [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 1, y: 1 }, { id: 'c', x: 0, y: 1 }] } },
  }, 100, 100), null);
});

test('la flexión de hombro usa muñeca, hombro y cadera del lado visible', () => {
  const landmarks = pose({
    15: { x: 0.42, y: 0.18, visibility: 0.95 },
    11: { x: 0.4, y: 0.32, visibility: 0.95 },
    23: { x: 0.48, y: 0.52, visibility: 0.95 },
    16: { x: 0.44, y: 0.2, visibility: 0.2 },
    12: { x: 0.43, y: 0.33, visibility: 0.2 },
    24: { x: 0.5, y: 0.53, visibility: 0.2 },
  });
  const reading = readShoulderPose(landmarks, 'left');
  assert.equal(reading.side, 'left');
  assert.equal(reading.points.map((point) => point.id).join(','), 'wrist,shoulder,hip');
});

test('si la detección de hombro no es confiable no inventa puntos', () => {
  const landmarks = pose({
    15: { x: 0.42, y: 0.18, visibility: 0.2 },
    16: { x: 0.44, y: 0.2, visibility: 0.2 },
  });
  assert.equal(readShoulderPose(landmarks, 'left'), null);
});

test('el servidor recalcula la flexión de hombro en píxeles de la foto', () => {
  const saved = measurementFromShoulder({
    angleSource: 'manual',
    landmarks: {
      shoulder_flexion: {
        side: 'left',
        confidence: 0.8,
        points: [
          { id: 'wrist', x: 0, y: 0 },
          { id: 'shoulder', x: 0, y: 1 },
          { id: 'hip', x: 1, y: 1 },
        ],
      },
    },
    angles: { shoulder_flexion: 12 },
  }, 400, 800);
  assert.equal(saved.angles.shoulder_flexion, 90);
  assert.equal(saved.landmarks.shoulder_flexion.imageWidth, 400);
  assert.equal(saved.landmarks.shoulder_flexion.imageHeight, 800);
  assert.equal(measurementFromShoulder({
    angleSource: 'auto',
    landmarks: { shoulder_flexion: { points: [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 1, y: 1 }, { id: 'c', x: 0, y: 1 }] } },
  }, 100, 100), null);
});

test('el mismo trío normalizado cambia de ángulo si la foto no es cuadrada y se mide en porcentajes', () => {
  const points = [
    { id: 'wrist', x: 0.2, y: 0.2 },
    { id: 'shoulder', x: 0.2, y: 0.5 },
    { id: 'hip', x: 0.5, y: 0.5 },
  ];
  assert.equal(angleFromNormalized(points, 1000, 1000), 90);
  assert.equal(angleFromNormalized(points, 500, 1000), 90);
});

test('la medición manual recalcula el ángulo y no acepta un valor inventado', () => {
  const saved = measurementFromManual({
    angleSource: 'manual',
    landmarks: {
      shoulder_flexion: {
        points: [
          { id: 'wrist', x: 0, y: 0 },
          { id: 'shoulder', x: 0, y: 1 },
          { id: 'hip', x: 1, y: 1 },
        ],
      },
    },
    angles: { shoulder_flexion: 12 },
  }, 400, 800, 'shoulder_flexion', ['wrist', 'shoulder', 'hip']);
  assert.equal(saved.angles.shoulder_flexion, 90);
  assert.equal(saved.angleSource, 'manual');
});

test('object-contain centra la imagen sin recortarla', () => {
  const wide = containedRect(200, 100, 400, 100);
  assert.equal(wide.top, 25);
  assert.equal(wide.height, 50);
  const tall = containedRect(100, 200, 100, 400);
  assert.equal(tall.left, 25);
  assert.equal(tall.width, 50);
});
