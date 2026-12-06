/** Flux.1-dev upscaler — smoretalk/flux-upscaler á Replicate.
 *
 * Stage-2 í ComfyUI-leiðinni: tiled/diffusion upscale á lágum denoise
 * (sjálfgefið 0.20). Dýrara (~$0,34, 1–5 mín) en bætir húðáferð.
 */

export const FLUXUP_SCALES = [2, 4] as const;
export type FluxUpScale = (typeof FLUXUP_SCALES)[number];

export type FluxUpSettings = {
  scale: FluxUpScale;
  denoise: number;
  steps: number;
};

export const DEFAULT_FLUXUP_SETTINGS: FluxUpSettings = {
  scale: 2,
  denoise: 0.2,
  steps: 10,
};

export const FLUXUP_SETTINGS_KEY = "kjarni_private_upplyfting_fluxup_settings";

export const FLUXUP_PROMPT =
  "photograph, natural skin texture, pores, sharp clothing and background, highly detailed";

function clampDenoise(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? n : DEFAULT_FLUXUP_SETTINGS.denoise;
  return Math.min(0.4, Math.max(0.15, Math.round(v * 100) / 100));
}

function clampSteps(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : DEFAULT_FLUXUP_SETTINGS.steps;
  return Math.min(30, Math.max(4, v));
}

export function normalizeFluxUpSettings(raw: Partial<FluxUpSettings> | null | undefined): FluxUpSettings {
  const src = raw ?? {};
  return {
    scale: FLUXUP_SCALES.includes(src.scale as FluxUpScale) ? (src.scale as FluxUpScale) : DEFAULT_FLUXUP_SETTINGS.scale,
    denoise: clampDenoise(src.denoise),
    steps: clampSteps(src.steps),
  };
}

export function readStoredFluxUpSettings(): FluxUpSettings {
  if (typeof window === "undefined") return DEFAULT_FLUXUP_SETTINGS;
  try {
    const raw = window.localStorage.getItem(FLUXUP_SETTINGS_KEY);
    return raw ? normalizeFluxUpSettings(JSON.parse(raw) as Partial<FluxUpSettings>) : DEFAULT_FLUXUP_SETTINGS;
  } catch {
    return DEFAULT_FLUXUP_SETTINGS;
  }
}
