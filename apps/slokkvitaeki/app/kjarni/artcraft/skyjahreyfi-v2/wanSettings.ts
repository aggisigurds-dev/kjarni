export const LORA_PRESET_IDS = ["none", "lightx2v", "instagirl", "custom"] as const;
export type LoraPresetId = (typeof LORA_PRESET_IDS)[number];

function isLoraPresetId(value: unknown): value is LoraPresetId {
  return typeof value === "string" && (LORA_PRESET_IDS as readonly string[]).includes(value);
}

function clampLoraScale(n: unknown, fallback = 1): number {
  const num = typeof n === "number" ? n : fallback;
  if (!Number.isFinite(num)) return fallback;
  return Math.min(2, Math.max(0, num));
}

function defaultLoraScale(preset: LoraPresetId): number {
  return preset === "instagirl" ? 0.8 : 1;
}

export const WAN_RESOLUTIONS = ["720p", "480p"] as const;
export type WanResolution = (typeof WAN_RESOLUTIONS)[number];

export const WAN_ASPECT_RATIOS = ["16:9", "9:16", "1:1"] as const;
export type WanAspectRatio = (typeof WAN_ASPECT_RATIOS)[number];

export type WanSettings = {
  prompt: string;
  negativePrompt: string;
  numFrames: number;
  framesPerSecond: number;
  seed: number;
  resolution: WanResolution;
  aspectRatio: WanAspectRatio;
  disableSafetyChecker: boolean;
  /** Replicate brúar myndbandið upp í 30 rammar/sek (ffmpeg) — mýkri hreyfing. */
  interpolateOutput: boolean;
  /** Pruna `go_fast`. Sjálfgefið slökkt — kveikt þjappar 480p-klippur niður í ~600 kB. */
  goFast: boolean;
  /** wan-2.2-i2v-fast sample_shift, 1–20. Hærra = meiri hreyfing/afbrigði. */
  sampleShift: number;
  loraPreset: LoraPresetId;
  loraScale: number;
  loraScale2: number;
  customLoraHigh: string;
  customLoraLow: string;
};

/** Hámark wan-video/wan-2.2-i2v-fast (schema: num_frames 81–121, frames_per_second 5–30). */
export const WAN_MAX_FRAMES = 121;

export const DEFAULT_WAN_PROMPT =
  "cinematic motion, subtle camera push-in, natural lighting, smooth movement, high quality";

export const DEFAULT_WAN_SETTINGS: WanSettings = {
  prompt: DEFAULT_WAN_PROMPT,
  negativePrompt: "static, no motion, blurry, distorted, text overlay, watermark",
  numFrames: 81,
  framesPerSecond: 16,
  seed: -1,
  resolution: "720p",
  aspectRatio: "16:9",
  disableSafetyChecker: false,
  interpolateOutput: false,
  goFast: false,
  sampleShift: 12,
  loraPreset: "lightx2v",
  loraScale: 1,
  loraScale2: 1,
  customLoraHigh: "",
  customLoraLow: "",
};

export function clampFrames(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_WAN_SETTINGS.numFrames;
  return Math.min(WAN_MAX_FRAMES, Math.max(81, Math.round((n - 1) / 4) * 4 + 1));
}

export function clampFps(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_WAN_SETTINGS.framesPerSecond;
  return Math.min(30, Math.max(5, Math.round(n)));
}

export function clampSeed(n: number): number {
  if (!Number.isFinite(n)) return -1;
  return Math.trunc(n);
}

export function clampSampleShift(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_WAN_SETTINGS.sampleShift;
  return Math.min(20, Math.max(1, Math.round(n)));
}

export function normalizeWanSettings(raw: Partial<WanSettings> | null | undefined): WanSettings {
  const src = raw || {};
  const preset = isLoraPresetId(src.loraPreset) ? src.loraPreset : DEFAULT_WAN_SETTINGS.loraPreset;
  const scaleFallback = defaultLoraScale(preset);
  return {
    prompt: typeof src.prompt === "string" ? src.prompt : DEFAULT_WAN_SETTINGS.prompt,
    negativePrompt:
      typeof src.negativePrompt === "string" ? src.negativePrompt : DEFAULT_WAN_SETTINGS.negativePrompt,
    numFrames: clampFrames(src.numFrames ?? DEFAULT_WAN_SETTINGS.numFrames),
    framesPerSecond: clampFps(src.framesPerSecond ?? DEFAULT_WAN_SETTINGS.framesPerSecond),
    seed: clampSeed(src.seed ?? DEFAULT_WAN_SETTINGS.seed),
    resolution: WAN_RESOLUTIONS.includes(src.resolution as WanResolution)
      ? (src.resolution as WanResolution)
      : DEFAULT_WAN_SETTINGS.resolution,
    aspectRatio: WAN_ASPECT_RATIOS.includes(src.aspectRatio as WanAspectRatio)
      ? (src.aspectRatio as WanAspectRatio)
      : DEFAULT_WAN_SETTINGS.aspectRatio,
    disableSafetyChecker:
      typeof src.disableSafetyChecker === "boolean"
        ? src.disableSafetyChecker
        : DEFAULT_WAN_SETTINGS.disableSafetyChecker,
    interpolateOutput: src.interpolateOutput === true,
    goFast: src.goFast === true,
    sampleShift: clampSampleShift(src.sampleShift ?? DEFAULT_WAN_SETTINGS.sampleShift),
    loraPreset: preset,
    loraScale: clampLoraScale(src.loraScale, scaleFallback),
    loraScale2: clampLoraScale(src.loraScale2, scaleFallback),
    customLoraHigh: typeof src.customLoraHigh === "string" ? src.customLoraHigh : "",
    customLoraLow: typeof src.customLoraLow === "string" ? src.customLoraLow : "",
  };
}

export const WAN_SETTINGS_KEY = "kjarni_private_skyjahreyfi_v2_wan_settings";

export function readStoredWanSettings(): WanSettings {
  if (typeof window === "undefined") return DEFAULT_WAN_SETTINGS;
  try {
    const raw = window.localStorage.getItem(WAN_SETTINGS_KEY);
    return raw ? normalizeWanSettings(JSON.parse(raw) as Partial<WanSettings>) : DEFAULT_WAN_SETTINGS;
  } catch {
    return DEFAULT_WAN_SETTINGS;
  }
}
