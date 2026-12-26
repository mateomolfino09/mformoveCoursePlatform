'use client';

const WASM_PATH = '/assessment/pose/wasm';
const MODEL_PATH = '/assessment/pose/pose_landmarker_lite.task';

type PosePoint = { x: number; y: number; visibility?: number; presence?: number };
type DetectableImage = HTMLImageElement | HTMLCanvasElement;

type Landmarker = {
  detect: (image: DetectableImage) => { landmarks?: PosePoint[][] };
  close: () => void;
};

let landmarker: Landmarker | null = null;
let loading: Promise<Landmarker> | null = null;

async function createLandmarker() {
  const vision = await import('@mediapipe/tasks-vision');
  const files = await vision.FilesetResolver.forVisionTasks(WASM_PATH);
  const options = {
    baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' as const },
    runningMode: 'IMAGE' as const,
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
  };
  try {
    return await vision.PoseLandmarker.createFromOptions(files, options);
  } catch {
    return vision.PoseLandmarker.createFromOptions(files, {
      ...options,
      baseOptions: { ...options.baseOptions, delegate: 'CPU' },
    });
  }
}

export async function getPoseLandmarker() {
  if (landmarker) return landmarker;
  if (!loading) {
    loading = createLandmarker().then((created) => {
      landmarker = created as Landmarker;
      return landmarker;
    }).catch((error) => {
      loading = null;
      throw error;
    });
  }
  return loading;
}

export function releasePoseLandmarker() {
  landmarker?.close();
  landmarker = null;
  loading = null;
}

export async function detectPoseImage(image: DetectableImage) {
  const detector = await getPoseLandmarker();
  if (!detector) return null;
  return detector.detect(image).landmarks?.[0] || null;
}
