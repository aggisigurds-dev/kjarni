/** Vafra-hluti Líkamsmótunar: finnur líkamann með MediaPipe Pose Landmarker
 * og vistar niðurstöðuna í fullri upplausn. Greiningin keyrir alfarið í
 * vafranum (WASM + líkan sótt af CDN einu sinni, síðan úr skyndiminni) —
 * engin mynd er send neitt og engin Replicate-tenging þarf. Stærðfræðin
 * sjálf er í bodyWarp.ts. */

import { segmentImageForeground } from "../bakgrunnur/cut";
import { adjustSkin } from "../mota/retouch";
import { skinMaskWeight } from "./skinTan";
import { EXPORT_JPEG_QUALITY } from "../nativePixels";
import { deriveBodyFrame, tuneIsIdentity, warpBody, type BodyFrame, type BodyTune, type Pixels, type SilhouetteMask } from "./bodyWarp";

// Föst útgáfa, a.m.k. 3 daga gömul þegar hún var valin (sama regla og
// minimumReleaseAge í pnpm-workspace.yaml). Sótt af CDN eins og three.js í
// studio/meshView.ts, svo enginn lockfile breytist.
const MEDIAPIPE_VERSION = "1.2.0";
const MEDIAPIPE_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}`;
const POSE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task";

/** Hlutmengi af @mediapipe/tasks-vision API-inu sem notað er hér (staðfest
 *  gegn vision.d.ts í 1.2.0). */
type MpLandmark = { x: number; y: number; z: number; visibility: number };
type MpMask = { width: number; height: number; getAsFloat32Array(): Float32Array };
type MpResult = { landmarks: MpLandmark[][]; segmentationMasks?: MpMask[]; close(): void };
type MpPose = { detect(image: HTMLCanvasElement): MpResult };
type MpSegmenter = {
  segment(image: HTMLCanvasElement, onResult: (result: { confidenceMasks?: MpMask[] }) => void): void;
};
type MpVision = {
  FilesetResolver: { forVisionTasks(basePath: string): Promise<unknown> };
  ImageSegmenter: { createFromOptions(fileset: unknown, options: Record<string, unknown>): Promise<MpSegmenter> };
  PoseLandmarker: { createFromOptions(fileset: unknown, options: Record<string, unknown>): Promise<MpPose> };
};

let posePromise: Promise<MpPose> | null = null;
let skinSegmenterPromise: Promise<MpSegmenter> | null = null;

async function loadVision() {
  const vision = (await import(/* webpackIgnore: true */ `${MEDIAPIPE_BASE}/vision_bundle.mjs`)) as MpVision;
  const fileset = await vision.FilesetResolver.forVisionTasks(`${MEDIAPIPE_BASE}/wasm`);
  return { vision, fileset };
}

function loadPose(): Promise<MpPose> {
  if (!posePromise) {
    posePromise = (async () => {
      const { vision, fileset } = await loadVision();
      const create = (delegate: "GPU" | "CPU") =>
        vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate },
          runningMode: "IMAGE",
          numPoses: 1,
          outputSegmentationMasks: true,
        });
      try {
        return await create("GPU");
      } catch {
        // Sumir vafrar/tæki hafa ekki WebGL2 — CPU er hægara en virkar alls staðar.
        return await create("CPU");
      }
    })();
    posePromise.catch(() => {
      posePromise = null;
    });
  }
  return posePromise;
}

/** Finnur líkamann á myndinni í `canvas`. null = enginn heill búkur fannst. */
export async function detectBody(canvas: HTMLCanvasElement): Promise<BodyFrame | null> {
  const pose = await loadPose();
  const result = pose.detect(canvas);
  try {
    const landmarks = result.landmarks[0];
    if (!landmarks) return null;
    const mpMask = result.segmentationMasks?.[0];
    // Afrit — gríman tilheyrir MediaPipe og losnar við result.close().
    const mask = mpMask
      ? { data: new Float32Array(mpMask.getAsFloat32Array()), width: mpMask.width, height: mpMask.height }
      : null;
    return deriveBodyFrame(landmarks, mask);
  } finally {
    result.close();
  }
}

const SKIN_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite";

export async function detectSkin(canvas: HTMLCanvasElement): Promise<SilhouetteMask | null> {
  if (!skinSegmenterPromise) {
    skinSegmenterPromise = loadVision().then(({ vision, fileset }) =>
      vision.ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: SKIN_MODEL_URL, delegate: "CPU" },
        runningMode: "IMAGE",
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      }),
    );
    skinSegmenterPromise.catch(() => { skinSegmenterPromise = null; });
  }

  const segmenter = await skinSegmenterPromise;
  let mask: SilhouetteMask | null = null;
  segmenter.segment(canvas, ({ confidenceMasks }) => {
    // Channels 2 and 3 are exposed body skin and face skin, respectively.
    const body = confidenceMasks?.[2];
    const face = confidenceMasks?.[3];
    if (!body || !face) throw new Error("Húðgreining skilaði ekki niðurstöðu.");
    const bodyData = body.getAsFloat32Array();
    const faceData = face.getAsFloat32Array();
    const data = new Float32Array(bodyData.length);
    let hasSkin = false;
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.min(1, bodyData[i] + faceData[i]);
      if (data[i] >= 0.72) hasSkin = true;
    }
    if (hasSkin) mask = { data, width: body.width, height: body.height };
  });
  return mask;
}

type SkinEdit = { mask: SilhouetteMask; strength: number };

export function renderBodyEdit(src: Pixels, frame: BodyFrame | null, tune: BodyTune, skin?: SkinEdit): Pixels {
  let pixels = src;
  if (skin && skin.strength > 0) {
    pixels = { ...src, data: new Uint8ClampedArray(src.data) };
    adjustSkin(pixels, { tan: skin.strength * 0.65 }, skinMaskWeight(skin.mask, pixels));
  }
  // Apply color before reshaping so the mask remains aligned with the source.
  return frame && !tuneIsIdentity(tune) ? warpBody(pixels, frame, tune) : pixels;
}

/** Les mynd í pixla, minnkaða svo lengri hliðin sé í mesta lagi `maxDim`
 *  (0 = upprunaleg stærð). createImageBitmap virðir EXIF-snúning, svo forsýn
 *  og full upplausn snúa eins. */
export async function readPixels(file: Blob, maxDim = 0): Promise<Pixels> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = maxDim > 0 ? Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height)) : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Gat ekki teiknað á striga");
    ctx.drawImage(bitmap, 0, 0, width, height);
    const data = ctx.getImageData(0, 0, width, height);
    return { data: data.data, width, height };
  } finally {
    bitmap.close();
  }
}

/** Keyrir sömu líkamsmótun og forsýnin sýnir, á upprunalegu skránni í fullri
 *  upplausn (ekkert niðurskölunarþak). */
export async function renderFullResolution(
  file: Blob,
  frame: BodyFrame | null,
  tune: BodyTune,
  { png, skin, cutout }: { png: boolean; skin?: SkinEdit; cutout: boolean },
): Promise<{ blob: Blob; width: number; height: number }> {
  const src = await readPixels(file);
  const out = renderBodyEdit(src, frame, tune, skin);
  const canvas = new OffscreenCanvas(out.width, out.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Gat ekki teiknað útkomu á striga");
  const image = ctx.createImageData(out.width, out.height);
  image.data.set(out.data);
  ctx.putImageData(image, 0, 0);
  if (cutout) {
    const source = await canvas.convertToBlob({ type: "image/png" });
    const mask = await createImageBitmap(await segmentImageForeground(source));
    try {
      // Combine the mask with existing transparency instead of replacing alpha.
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(mask, 0, 0, out.width, out.height);
    } finally {
      mask.close();
    }
  }
  const blob = await canvas.convertToBlob({ type: png || cutout ? "image/png" : "image/jpeg", quality: EXPORT_JPEG_QUALITY });
  return { blob, width: out.width, height: out.height };
}
