/**
 * Goniómetro del plegado (flexión anterior de tronco).
 *
 * Referencias de MediaPipe Pose Landmarker, lado que mira a la cámara:
 * hombro (11/12), cadera (23/24) y rodilla (25/26).
 * El ángulo es el interior en la cadera, entre el tronco y el muslo,
 * calculado en píxeles de la imagen para no deformarlo por el aspecto.
 * Parado queda cerca de 180°. Un pliegue más profundo lo achica.
 * Esa dirección no se presenta como mejora: es solo la diferencia.
 */

export const POSE_MODEL_VERSION = 'pose-landmarker-lite-v1';
export const PLEGADO_ANGLE_ID = 'hip_flexion';
export const SHOULDER_ANGLE_ID = 'shoulder_flexion';
export const JOINT_CONFIDENCE = 0.55;

/**
 * Piloto: flexión activa de hombros.
 * Foto de perfil, plano sagital. Puntos: muñeca, hombro (vértice) y cadera.
 * El ángulo es el interior en el hombro, entre el brazo y el tronco.
 * Con el brazo al costado queda cerca de 0°. Al subir el brazo, crece.
 * No es la distancia de los dedos al suelo ni la flexión del tronco.
 * Un número mayor no se presenta como mejora.
 */
export const SHOULDER_FLEXION = {
  id: SHOULDER_ANGLE_ID,
  name: 'Flexión de hombro',
  capacity: 'Flexión activa de hombros',
  points: ['wrist', 'shoulder', 'hip'],
  plane: 'sagittal',
  orientation: 'profile',
};

const SIDE_INDEX = {
  left: { shoulder: 11, hip: 23, knee: 25, ankle: 27, ear: 7 },
  right: { shoulder: 12, hip: 24, knee: 26, ankle: 28, ear: 8 },
};
const NOSE = 0;
const LEFT_SHOULDER = 11;
const RIGHT_SHOULDER = 12;

export function clamp01(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.min(1, Math.max(0, number));
}

export function angleFromPixels(first, vertex, third) {
  const ab = { x: first.x - vertex.x, y: first.y - vertex.y };
  const cb = { x: third.x - vertex.x, y: third.y - vertex.y };
  const magnitude = Math.hypot(ab.x, ab.y) * Math.hypot(cb.x, cb.y);
  if (!magnitude) return null;
  const cosine = Math.min(1, Math.max(-1, (ab.x * cb.x + ab.y * cb.y) / magnitude));
  return Math.round((Math.acos(cosine) * 180) / Math.PI);
}

export function angleFromNormalized(points, width, height) {
  if (!Array.isArray(points) || points.length < 3) return null;
  const w = Number(width);
  const h = Number(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  const pixel = points.slice(0, 3).map((point) => {
    const x = clamp01(point?.x);
    const y = clamp01(point?.y);
    if (x == null || y == null) return null;
    return { x: x * w, y: y * h };
  });
  if (pixel.some((point) => !point)) return null;
  return angleFromPixels(pixel[0], pixel[1], pixel[2]);
}

export function containedRect(boxWidth, boxHeight, mediaWidth, mediaHeight) {
  const boxW = Number(boxWidth);
  const boxH = Number(boxHeight);
  const mediaW = Number(mediaWidth);
  const mediaH = Number(mediaHeight);
  if (![boxW, boxH, mediaW, mediaH].every((value) => value > 0)) {
    return { left: 0, top: 0, width: 0, height: 0 };
  }
  const boxAspect = boxW / boxH;
  const mediaAspect = mediaW / mediaH;
  if (mediaAspect > boxAspect) {
    const width = boxW;
    const height = boxW / mediaAspect;
    return { left: 0, top: (boxH - height) / 2, width, height };
  }
  const height = boxH;
  const width = boxH * mediaAspect;
  return { left: (boxW - width) / 2, top: 0, width, height };
}

export function pointerToNormalized(clientX, clientY, frameRect, mediaWidth, mediaHeight) {
  const localX = clientX - frameRect.left;
  const localY = clientY - frameRect.top;
  const contained = containedRect(frameRect.width, frameRect.height, mediaWidth, mediaHeight);
  if (!contained.width || !contained.height) return null;
  return {
    x: clamp01((localX - contained.left) / contained.width),
    y: clamp01((localY - contained.top) / contained.height),
  };
}

function visibility(point) {
  const value = Number(point?.visibility ?? point?.presence);
  return Number.isFinite(value) ? value : 0;
}

function landmark(list, index) {
  const point = list?.[index];
  if (!point) return null;
  const x = clamp01(point.x);
  const y = clamp01(point.y);
  if (x == null || y == null) return null;
  return { x, y, visibility: visibility(point) };
}

export function readPlegadoPose(landmarks, bodySide, imageWidth, imageHeight) {
  const side = bodySide === 'right' ? 'right' : 'left';
  const index = SIDE_INDEX[side];
  const shoulder = landmark(landmarks, index.shoulder);
  const hip = landmark(landmarks, index.hip);
  const knee = landmark(landmarks, index.knee);
  const confidence = Math.min(
    shoulder?.visibility ?? 0,
    hip?.visibility ?? 0,
    knee?.visibility ?? 0
  );
  const detected = confidence >= JOINT_CONFIDENCE && shoulder && hip && knee;
  const points = detected
    ? [
        { id: 'shoulder', x: shoulder.x, y: shoulder.y },
        { id: 'hip', x: hip.x, y: hip.y },
        { id: 'knee', x: knee.x, y: knee.y },
      ]
    : null;
  return {
    side,
    confidence,
    points,
    angle: points ? angleFromNormalized(points, imageWidth, imageHeight) : null,
    hint: framingHint(landmarks, side, imageWidth, imageHeight),
  };
}

export function framingHint(landmarks, side, imageWidth = 1, imageHeight = 1) {
  const index = SIDE_INDEX[side === 'right' ? 'right' : 'left'];
  const shoulder = landmark(landmarks, index.shoulder);
  const hip = landmark(landmarks, index.hip);
  const knee = landmark(landmarks, index.knee);
  const jointConfidence = Math.min(shoulder?.visibility ?? 0, hip?.visibility ?? 0, knee?.visibility ?? 0);
  if (!shoulder || !hip || !knee || jointConfidence < JOINT_CONFIDENCE) {
    return { id: 'joints', text: 'No podemos detectar correctamente la articulación.' };
  }
  const nose = landmark(landmarks, NOSE);
  const ear = landmark(landmarks, index.ear);
  const head = (nose?.visibility ?? 0) >= (ear?.visibility ?? 0) ? nose : ear;
  const ankle = landmark(landmarks, index.ankle);
  const headOk = head && head.visibility >= 0.4 && head.y > 0.02 && head.y < 0.62;
  const feetOk = ankle && ankle.visibility >= 0.4 && ankle.y > 0.45 && ankle.y < 0.98;
  if (!headOk || !feetOk) {
    return { id: 'body', text: 'Asegurate de que se vea todo tu cuerpo.' };
  }
  const span = ankle.y - head.y;
  if (head.y < 0.03 || ankle.y > 0.97) {
    return { id: 'close', text: 'Alejate un poco de la cámara.' };
  }
  if (span < 0.1) {
    return { id: 'far', text: 'Acercate un poco a la cámara.' };
  }
  const leftShoulder = landmark(landmarks, LEFT_SHOULDER);
  const rightShoulder = landmark(landmarks, RIGHT_SHOULDER);
  if (leftShoulder && rightShoulder && leftShoulder.visibility >= 0.4 && rightShoulder.visibility >= 0.4) {
    const width = Number(imageWidth) > 0 ? Number(imageWidth) : 1;
    const height = Number(imageHeight) > 0 ? Number(imageHeight) : 1;
    const gap = Math.abs(leftShoulder.x - rightShoulder.x) * width;
    const torso = Math.hypot((shoulder.x - hip.x) * width, (shoulder.y - hip.y) * height);
    if (torso > 8 && gap / torso > 0.55) {
      return { id: 'profile', text: 'Colocate de perfil.' };
    }
  }
  if (hip.x < 0.18 || hip.x > 0.82) {
    return { id: 'camera', text: 'Ajustá la posición de la cámara.' };
  }
  return { id: 'ready', text: 'El encuadre está listo.' };
}

export function smoothPoint(previous, next, alpha = 0.35) {
  if (!previous) return next;
  const mix = Math.min(1, Math.max(0.05, alpha));
  return {
    x: previous.x + (next.x - previous.x) * mix,
    y: previous.y + (next.y - previous.y) * mix,
  };
}

export function smoothPoints(previous, next, alpha = 0.35) {
  if (!Array.isArray(next) || next.length < 3) return previous || null;
  if (!Array.isArray(previous) || previous.length < 3) return next.map((point) => ({ ...point }));
  return next.map((point, index) => ({
    id: point.id,
    ...smoothPoint(previous[index], point, alpha),
  }));
}

export function describeAngleDelta(before, after) {
  const first = Number(before);
  const second = Number(after);
  if (!Number.isFinite(first) || !Number.isFinite(second)) return '';
  const delta = Math.round(second) - Math.round(first);
  const abs = Math.abs(delta);
  if (abs < 1) return 'Sin diferencia apreciable en el ángulo.';
  return `Diferencia: ${abs}°. El ángulo quedó ${delta < 0 ? 'menor' : 'mayor'}.`;
}

function cleanPoint(point) {
  const x = clamp01(point?.x);
  const y = clamp01(point?.y);
  const id = String(point?.id || '').trim().slice(0, 20);
  if (x == null || y == null || !id) return null;
  return { id, x, y };
}

export function measurementFromBody(body, width, height) {
  const source = body?.angleSource === 'manual' ? 'manual' : body?.angleSource === 'auto' ? 'auto' : '';
  const rawPoints = body?.landmarks?.hip_flexion?.points;
  if (!source || !Array.isArray(rawPoints)) return null;
  const points = rawPoints.slice(0, 3).map(cleanPoint);
  if (points.length < 3 || points.some((point) => !point)) return null;
  const ids = points.map((point) => point.id).join(',');
  if (ids !== 'shoulder,hip,knee') return null;
  const angle = angleFromNormalized(points, width, height);
  if (angle == null) return null;
  const side = body?.landmarks?.hip_flexion?.side === 'right' ? 'right' : 'left';
  const confidence = clamp01(body?.landmarks?.hip_flexion?.confidence);
  return {
    angles: { [PLEGADO_ANGLE_ID]: angle },
    landmarks: {
      hip_flexion: {
        points,
        side,
        confidence: confidence == null ? 0 : confidence,
      },
    },
    angleSource: source,
    modelVersion: POSE_MODEL_VERSION,
  };
}

const SHOULDER_INDEX = {
  left: { wrist: 15, shoulder: 11, hip: 23 },
  right: { wrist: 16, shoulder: 12, hip: 24 },
};

function shoulderSide(landmarks, side) {
  const index = SHOULDER_INDEX[side];
  const wrist = landmark(landmarks, index.wrist);
  const shoulder = landmark(landmarks, index.shoulder);
  const hip = landmark(landmarks, index.hip);
  const confidence = Math.min(wrist?.visibility ?? 0, shoulder?.visibility ?? 0, hip?.visibility ?? 0);
  if (!wrist || !shoulder || !hip || confidence < JOINT_CONFIDENCE) return null;
  return {
    side,
    confidence,
    points: [
      { id: 'wrist', x: wrist.x, y: wrist.y },
      { id: 'shoulder', x: shoulder.x, y: shoulder.y },
      { id: 'hip', x: hip.x, y: hip.y },
    ],
  };
}

export function readShoulderPose(landmarks, preferredSide) {
  const preferred = preferredSide === 'right' ? 'right' : preferredSide === 'left' ? 'left' : '';
  const order = preferred ? [preferred, preferred === 'left' ? 'right' : 'left'] : ['left', 'right'];
  for (const side of order) {
    const found = shoulderSide(landmarks, side);
    if (found) return found;
  }
  return null;
}

export const POINT_LABELS = {
  wrist: 'Muñeca',
  shoulder: 'Hombro',
  hip: 'Cadera',
  knee: 'Rodilla',
  ankle: 'Tobillo',
  heel: 'Talón',
  toe: 'Dedo',
};

export function measurementFromManual(body, width, height, angleId, expectedPoints) {
  const source = body?.angleSource === 'manual' ? 'manual' : body?.angleSource === 'auto' ? 'auto' : 'manual';
  const rawPoints = body?.landmarks?.[angleId]?.points;
  if (!Array.isArray(rawPoints) || !Array.isArray(expectedPoints) || expectedPoints.length !== 3) return null;
  const points = rawPoints.slice(0, 3).map(cleanPoint);
  if (points.length < 3 || points.some((point) => !point)) return null;
  if (points.map((point) => point.id).join(',') !== expectedPoints.join(',')) return null;
  const angle = angleFromNormalized(points, width, height);
  if (angle == null) return null;
  const side = body?.landmarks?.[angleId]?.side === 'right' ? 'right' : 'left';
  const confidence = clamp01(body?.landmarks?.[angleId]?.confidence);
  return {
    angles: { [angleId]: angle },
    landmarks: {
      [angleId]: {
        points,
        side,
        confidence: confidence == null ? 0 : confidence,
        imageWidth: Math.round(Number(width)),
        imageHeight: Math.round(Number(height)),
      },
    },
    angleSource: source,
    modelVersion: source === 'auto' ? POSE_MODEL_VERSION : 'goniometer-manual-v2',
  };
}

export function measurementFromShoulder(body, width, height) {
  const source = body?.angleSource === 'manual' ? 'manual' : body?.angleSource === 'auto' ? 'auto' : '';
  const rawPoints = body?.landmarks?.shoulder_flexion?.points;
  if (!source || !Array.isArray(rawPoints)) return null;
  const points = rawPoints.slice(0, 3).map(cleanPoint);
  if (points.length < 3 || points.some((point) => !point)) return null;
  if (points.map((point) => point.id).join(',') !== 'wrist,shoulder,hip') return null;
  const angle = angleFromNormalized(points, width, height);
  if (angle == null) return null;
  const side = body?.landmarks?.shoulder_flexion?.side === 'right' ? 'right' : 'left';
  const confidence = clamp01(body?.landmarks?.shoulder_flexion?.confidence);
  return {
    angles: { [SHOULDER_ANGLE_ID]: angle },
    landmarks: {
      shoulder_flexion: {
        points,
        side,
        confidence: confidence == null ? 0 : confidence,
        imageWidth: Math.round(Number(width)),
        imageHeight: Math.round(Number(height)),
      },
    },
    angleSource: source,
    modelVersion: source === 'auto' ? POSE_MODEL_VERSION : 'goniometer-manual-v2',
  };
}
