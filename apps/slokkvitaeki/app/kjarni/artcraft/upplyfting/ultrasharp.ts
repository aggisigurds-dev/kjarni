/** 4x-UltraSharp + tiled SD img2img — fewjative/ultimate-sd-upscale á Replicate.
 *
 * Þetta ER ComfyUI-leiðin: fyrst ESRGAN-upscale (4x-UltraSharp), svo flísað
 * img2img á lágum denoise (sjálfgefið 0.20) með ControlNet Tile. ~$0,03.
 */

export const ULTRASHARP_SCALES = [2, 4] as const;
export type UltraSharpScale = (typeof ULTRASHARP_SCALES)[number];

export type UltraSharpSettings = {
  scale: UltraSharpScale;
  denoise: number;
};

export const DEFAULT_ULTRASHARP_SETTINGS: UltraSharpSettings = {
  scale: 2,
  denoise: 0.2,
};

export const ULTRASHARP_SETTINGS_KEY = "kjarni_private_upplyfting_ultrasharp_settings";

export const ULTRASHARP_PROMPT =
  "photograph, natural skin texture, pores, sharp fabric and background, highly detailed, photorealistic";
export const ULTRASHARP_NEGATIVE =
  "blurry, cartoon, painting, illustration, deformed, extra fingers, over-smooth, watermark, jpeg artifacts";

function clampDenoise(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? n : DEFAULT_ULTRASHARP_SETTINGS.denoise;
  return Math.min(0.4, Math.max(0.15, Math.round(v * 100) / 100));
}

export function normalizeUltraSharpSettings(
  raw: Partial<UltraSharpSettings> | null | undefined,
): UltraSharpSettings {
  const src = raw ?? {};
  return {
    scale: ULTRASHARP_SCALES.includes(src.scale as UltraSharpScale)
      ? (src.scale as UltraSharpScale)
      : DEFAULT_ULTRASHARP_SETTINGS.scale,
    denoise: clampDenoise(src.denoise),
  };
}

export function readStoredUltraSharpSettings(): UltraSharpSettings {
  if (typeof window === "undefined") return DEFAULT_ULTRASHARP_SETTINGS;
  try {
    const raw = window.localStorage.getItem(ULTRASHARP_SETTINGS_KEY);
    return raw
      ? normalizeUltraSharpSettings(JSON.parse(raw) as Partial<UltraSharpSettings>)
      : DEFAULT_ULTRASHARP_SETTINGS;
  } catch {
    return DEFAULT_ULTRASHARP_SETTINGS;
  }
}
