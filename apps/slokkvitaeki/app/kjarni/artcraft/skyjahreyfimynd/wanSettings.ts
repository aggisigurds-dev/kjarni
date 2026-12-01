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
};

/** Hámark wan-video/wan-2.2-i2v-fast (schema: num_frames 81–121, frames_per_second 5–30). */
export const WAN_MAX_FRAMES = 121;

export const DEFAULT_WAN_PROMPT =
  "cinematic motion, subtle camera push-in, natural lighting, smooth movement, high quality";

export const DEFAULT_WAN_SETTINGS: WanSettings = {
  prompt: DEFAULT_WAN_PROMPT,
  negativePrompt: "static, no motion, blurry, distorted, text overlay, watermark",
  numFrames: 81, // ~5 sek á 16fps — lágmark samkvæmt Replicate schema
  framesPerSecond: 16,
  seed: -1,
  // Default 720p. 480p + go_fast skilar ~600 kB á 5 sek (móða).
  resolution: "720p",
  aspectRatio: "16:9",
  disableSafetyChecker: false,
  interpolateOutput: false,
  goFast: false,
};

export function clampFrames(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_WAN_SETTINGS.numFrames;
  // wan-video/wan-2.2-i2v-fast: num_frames 81–121 samkvæmt schema (staðfest
  // 05.11.2026 — 129 var leyft hér áður en Replicate hafnar því). 4N+1 mynstur.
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

export function normalizeWanSettings(raw: Partial<WanSettings> | null | undefined): WanSettings {
  const src = raw || {};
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
