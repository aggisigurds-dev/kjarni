export const WAN_RESOLUTIONS = ["720p", "480p"] as const;
export type WanResolution = (typeof WAN_RESOLUTIONS)[number];

export const WAN_ASPECT_RATIOS = ["16:9", "9:16", "1:1"] as const;
export type WanAspectRatio = (typeof WAN_ASPECT_RATIOS)[number];

/** a14b = fullt Wan 2.2 A14B (gæði). fast = Pruna i2v-fast (~1 MB skrár). */
export const WAN_ENGINES = ["a14b", "fast"] as const;
export type WanEngine = (typeof WAN_ENGINES)[number];

export type WanSettings = {
  prompt: string;
  negativePrompt: string;
  numFrames: number;
  framesPerSecond: number;
  seed: number;
  resolution: WanResolution;
  aspectRatio: WanAspectRatio;
  disableSafetyChecker: boolean;
  interpolateOutput: boolean;
  goFast: boolean;
  sampleShift: number;
  sampleSteps: number;
  wanEngine: WanEngine;
};

export const WAN_MAX_FRAMES = 121;
export const WAN_A14B_MAX_FRAMES = 100;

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
  sampleShift: 5,
  sampleSteps: 40,
  wanEngine: "a14b",
};

export function isWanEngine(value: unknown): value is WanEngine {
  return value === "a14b" || value === "fast";
}

export function clampFrames(n: number, engine: WanEngine = DEFAULT_WAN_SETTINGS.wanEngine): number {
  if (!Number.isFinite(n)) return DEFAULT_WAN_SETTINGS.numFrames;
  const max = engine === "a14b" ? WAN_A14B_MAX_FRAMES : WAN_MAX_FRAMES;
  const rounded = engine === "fast" ? Math.round((n - 1) / 4) * 4 + 1 : Math.round(n);
  return Math.min(max, Math.max(81, rounded));
}

export function clampFps(n: number, engine: WanEngine = DEFAULT_WAN_SETTINGS.wanEngine): number {
  if (!Number.isFinite(n)) return DEFAULT_WAN_SETTINGS.framesPerSecond;
  const max = engine === "a14b" ? 24 : 30;
  return Math.min(max, Math.max(5, Math.round(n)));
}

export function clampSampleSteps(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_WAN_SETTINGS.sampleSteps;
  return Math.min(50, Math.max(1, Math.round(n)));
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
  const wanEngine = isWanEngine(src.wanEngine) ? src.wanEngine : DEFAULT_WAN_SETTINGS.wanEngine;
  return {
    prompt: typeof src.prompt === "string" ? src.prompt : DEFAULT_WAN_SETTINGS.prompt,
    negativePrompt:
      typeof src.negativePrompt === "string" ? src.negativePrompt : DEFAULT_WAN_SETTINGS.negativePrompt,
    numFrames: clampFrames(src.numFrames ?? DEFAULT_WAN_SETTINGS.numFrames, wanEngine),
    framesPerSecond: clampFps(src.framesPerSecond ?? DEFAULT_WAN_SETTINGS.framesPerSecond, wanEngine),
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
    sampleSteps: clampSampleSteps(src.sampleSteps ?? DEFAULT_WAN_SETTINGS.sampleSteps),
    wanEngine,
  };
}

export const WAN_SETTINGS_KEY = "kjarni_private_skyjahreyfimynd_wan_settings";

export function readStoredWanSettings(): WanSettings {
  if (typeof window === "undefined") return DEFAULT_WAN_SETTINGS;
  try {
    const raw = window.localStorage.getItem(WAN_SETTINGS_KEY);
    return raw ? normalizeWanSettings(JSON.parse(raw) as Partial<WanSettings>) : DEFAULT_WAN_SETTINGS;
  } catch {
    return DEFAULT_WAN_SETTINGS;
  }
}
