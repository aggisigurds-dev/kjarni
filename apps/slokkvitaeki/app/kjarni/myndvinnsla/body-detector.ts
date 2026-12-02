import { deriveBodyFrame, type BodyFrame } from '../artcraft/likami/bodyWarp';

const wasmRoot = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';
const modelUrl =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';

export async function createBodyDetector() {
  const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks(wasmRoot);
  const detector = await PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: modelUrl },
    runningMode: 'IMAGE',
    numPoses: 1,
    outputSegmentationMasks: true,
  });
  return {
    detect(image: HTMLImageElement): BodyFrame | null {
      const scale = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
      const input = document.createElement('canvas');
      input.width = Math.max(1, Math.round(image.naturalWidth * scale));
      input.height = Math.max(1, Math.round(image.naturalHeight * scale));
      input.getContext('2d')!.drawImage(image, 0, 0, input.width, input.height);
      const result = detector.detect(input);
      try {
        const landmarks = result.landmarks[0];
        if (!landmarks) return null;
        const mask = result.segmentationMasks?.[0];
        const silhouette = mask
          ? { data: new Float32Array(mask.getAsFloat32Array()), width: mask.width, height: mask.height }
          : null;
        return deriveBodyFrame(landmarks, silhouette);
      } finally {
        result.close?.();
      }
    },
    close: () => detector.close(),
  };
}
