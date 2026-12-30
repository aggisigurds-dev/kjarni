import { deriveBodyFrame, type BodyFrame, type Landmark, type SilhouetteMask } from '../artcraft/likami/bodyWarp';

export type BodyDetection = {
  frame: BodyFrame | null;
  silhouette: SilhouetteMask | null;
  /** Hrá liðamót (BlazePose, 33 punktar; x af breidd, y af hæð) eða null ef engin manneskja fannst.
   *  `frame` er null fyrir liggjandi fólk og hliðarmyndir; liðamótin eru það ekki. */
  landmarks: Landmark[] | null;
};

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
    detect(image: HTMLImageElement): BodyDetection {
      const scale = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
      const input = document.createElement('canvas');
      // Margfeldi af 4: MediaPipe hrynur á sumum öðrum breiddum (t.d. 719 px).
      input.width = Math.max(4, Math.round((image.naturalWidth * scale) / 4) * 4);
      input.height = Math.max(4, Math.round((image.naturalHeight * scale) / 4) * 4);
      input.getContext('2d')!.drawImage(image, 0, 0, input.width, input.height);
      const result = detector.detect(input);
      try {
        const landmarks = result.landmarks[0];
        if (!landmarks) return { frame: null, silhouette: null, landmarks: null };
        const mask = result.segmentationMasks?.[0];
        const silhouette = mask
          ? { data: new Float32Array(mask.getAsFloat32Array()), width: mask.width, height: mask.height }
          : null;
        return {
          frame: deriveBodyFrame(landmarks, silhouette),
          silhouette,
          // Afrit: fylkið tilheyrir MediaPipe og losnar við result.close().
          landmarks: landmarks.map((l) => ({ x: l.x, y: l.y, visibility: l.visibility })),
        };
      } finally {
        result.close?.();
      }
    },
    close: () => detector.close(),
  };
}
