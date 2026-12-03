/** Sameiginleg Wan 2.2 i2v-sending. Sjálfgefið er fullt A14B — Pruna
 *  i2v-fast þjappar 720p niður í ~1 MB og var notað alls staðar. */

import {
  applyLoraTrigger,
  isAllowedLoraUrl,
  isLoraPresetId,
  resolveLoraInput,
} from "@/app/kjarni/artcraft/skyjahreyfi-v2/lora";
import { isOwnStorageUrl } from "./storageUrl";
import { submitReplicate, type ReplicatePrediction } from "./replicateAsync";

const RESOLUTIONS = ["480p", "720p"] as const;
const ASPECT_RATIOS = ["16:9", "9:16", "1:1"] as const;

export type WanI2vRequest = {
  prompt?: string;
  negativePrompt?: string;
  numFrames?: number;
  framesPerSecond?: number;
  seed?: number;
  resolution?: string;
  aspectRatio?: string;
  disableSafetyChecker?: boolean;
  interpolateOutput?: boolean;
  goFast?: boolean;
  sampleShift?: number;
  sampleSteps?: number;
  wanEngine?: string;
  loraPreset?: string;
  loraScale?: number;
  loraScale2?: number;
  customLoraHigh?: string;
  customLoraLow?: string;
  image?: string;
  lastImage?: string;
};

export type WanI2vJob = {
  owner: "wan-video";
  name: "wan-2.2-i2v-a14b" | "wan-2.2-i2v-fast";
  input: Record<string, unknown>;
};

function clampNumber(n: unknown, fallback: number, min: number, max: number): number {
  const num = typeof n === "number" ? n : fallback;
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function buildWanI2vJob(body: WanI2vRequest): { ok: true; job: WanI2vJob } | { ok: false; status: number; error: string } {
  const rawPrompt = body.prompt?.trim();
  if (!rawPrompt) return { ok: false, status: 400, error: "prompt vantar" };
  if (typeof body.image !== "string" || !isOwnStorageUrl(body.image)) {
    return { ok: false, status: 400, error: "image vantar" };
  }

  const resolution = RESOLUTIONS.includes(body.resolution as (typeof RESOLUTIONS)[number])
    ? body.resolution
    : "720p";
  const engine = body.wanEngine === "fast" ? "fast" : "a14b";
  const prompt = engine === "fast" ? applyLoraTrigger(rawPrompt, body.loraPreset) : rawPrompt;

  if (engine === "a14b") {
    const input: Record<string, unknown> = {
      prompt,
      image: body.image,
      num_frames: clampNumber(body.numFrames, 81, 81, 100),
      frames_per_second: clampNumber(body.framesPerSecond, 16, 5, 24),
      resolution,
      sample_steps: clampNumber(body.sampleSteps, 40, 1, 50),
      sample_shift: clampNumber(body.sampleShift, 5, 1, 20),
      go_fast: false,
    };
    if (typeof body.seed === "number" && body.seed >= 0) input.seed = Math.trunc(body.seed);
    return { ok: true, job: { owner: "wan-video", name: "wan-2.2-i2v-a14b", input } };
  }

  if (body.loraPreset === "custom") {
    const high = typeof body.customLoraHigh === "string" ? body.customLoraHigh.trim() : "";
    const low = typeof body.customLoraLow === "string" ? body.customLoraLow.trim() : "";
    if (high && !isAllowedLoraUrl(high)) {
      return { ok: false, status: 400, error: "HIGH LoRA-slóð er ógild — aðeins HuggingFace .safetensors" };
    }
    if (low && !isAllowedLoraUrl(low)) {
      return { ok: false, status: 400, error: "LOW LoRA-slóð er ógild — aðeins HuggingFace .safetensors" };
    }
    if (!high && !low) {
      return { ok: false, status: 400, error: "Límdu a.m.k. eina LoRA-slóð eða veldu tilbúið par" };
    }
  }

  const input: Record<string, unknown> = {
    prompt,
    image: body.image,
    negative_prompt: body.negativePrompt || "",
    num_frames: clampNumber(body.numFrames, 81, 81, 121),
    frames_per_second: clampNumber(body.framesPerSecond, 16, 5, 30),
    resolution,
    aspect_ratio: ASPECT_RATIOS.includes(body.aspectRatio as (typeof ASPECT_RATIOS)[number])
      ? body.aspectRatio
      : "16:9",
    disable_safety_checker: body.disableSafetyChecker === true,
    interpolate_output: body.interpolateOutput === true,
    go_fast: body.goFast === true,
    sample_shift: clampNumber(body.sampleShift, 12, 1, 20),
  };
  const lora = resolveLoraInput({
    preset: isLoraPresetId(body.loraPreset) ? body.loraPreset : "none",
    customHigh: body.customLoraHigh,
    customLow: body.customLoraLow,
    scale: body.loraScale,
    scale2: body.loraScale2,
  });
  Object.assign(input, lora);
  if (typeof body.lastImage === "string" && isOwnStorageUrl(body.lastImage)) input.last_image = body.lastImage;
  if (typeof body.seed === "number" && body.seed >= 0) input.seed = Math.trunc(body.seed);
  return { ok: true, job: { owner: "wan-video", name: "wan-2.2-i2v-fast", input } };
}

export async function submitWanI2vJob(token: string, job: WanI2vJob): Promise<ReplicatePrediction> {
  return submitReplicate({ token, owner: job.owner, name: job.name, input: job.input });
}
