import type { Point } from './reshape';

const wasmRoot = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';
const modelUrl = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export async function createFaceDetector() {
  const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks(wasmRoot);
  const detector = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: modelUrl },
    runningMode: 'IMAGE',
    numFaces: 5,
  });
  return {
    topology: {
      triangles: FaceLandmarker.FACE_LANDMARKS_TESSELATION,
      oval: FaceLandmarker.FACE_LANDMARKS_FACE_OVAL,
    },
    detect(image: HTMLImageElement): Point[][] {
      const scale = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
      const input = document.createElement('canvas');
      // Margfeldi af 4: MediaPipe hrynur á sumum öðrum breiddum (t.d. 719 px).
      input.width = Math.max(4, Math.round((image.naturalWidth * scale) / 4) * 4);
      input.height = Math.max(4, Math.round((image.naturalHeight * scale) / 4) * 4);
      input.getContext('2d')!.drawImage(image, 0, 0, input.width, input.height);
      return detector.detect(input).faceLandmarks;
    },
    close: () => detector.close(),
  };
}
