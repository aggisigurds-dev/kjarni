/** Real-ESRGAN — nightmareai/real-esrgan á Replicate (opinbert líkan).
 *
 * GitHub: xinntao/Real-ESRGAN. GAN sem skerpir ALLA rammann — húð á búk,
 * fatnað, bakgrunn og texta — ekki GFPGAN-andlitsleit. `face_enhance` er
 * valfrjálst ofanálag og er SJÁLFGEFIÐ SLÖKKT.
 *
 * ~$0.002 / mynd, ~10–20 s. Scale 2 eða 4 (Replicate leyfir upp í 10;
 * við höldum okkur við 2/4 svo útkomán springi ekki).
 */

export const REALESRGAN_SCALES = [2, 4] as const;
export type RealEsrganScale = (typeof REALESRGAN_SCALES)[number];

export type RealEsrganSettings = {
  scale: RealEsrganScale;
  /** GFPGAN ofan á Real-ESRGAN. Slekkur á „öll myndin“-hegðuninni fyrir andlit. */
  faceEnhance: boolean;
};

export const DEFAULT_REALESRGAN_SETTINGS: RealEsrganSettings = {
  scale: 2,
  faceEnhance: false,
};

export const REALESRGAN_SETTINGS_KEY = "kjarni_private_upplyfting_realesrgan_settings";

export function normalizeRealEsrganSettings(
  raw: Partial<RealEsrganSettings> | null | undefined,
): RealEsrganSettings {
  const src = raw ?? {};
  const scale = REALESRGAN_SCALES.includes(src.scale as RealEsrganScale)
    ? (src.scale as RealEsrganScale)
    : DEFAULT_REALESRGAN_SETTINGS.scale;
  return {
    scale,
    faceEnhance: src.faceEnhance === true,
  };
}

export function readStoredRealEsrganSettings(): RealEsrganSettings {
  if (typeof window === "undefined") return DEFAULT_REALESRGAN_SETTINGS;
  try {
    const raw = window.localStorage.getItem(REALESRGAN_SETTINGS_KEY);
    return raw
      ? normalizeRealEsrganSettings(JSON.parse(raw) as Partial<RealEsrganSettings>)
      : DEFAULT_REALESRGAN_SETTINGS;
  } catch {
    return DEFAULT_REALESRGAN_SETTINGS;
  }
}

async function fetchImageBlob(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Gat ekki sótt mynd af Replicate (${res.status})`);
  return res.blob();
}

export async function upscaleWithRealEsrgan(
  settings: RealEsrganSettings,
  imageDataUrl: string,
): Promise<Blob> {
  const res = await fetch("/api/upplyfting/realesrgan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...settings, image: imageDataUrl }),
  });
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try {
      message = (JSON.parse(text) as { error?: string }).error || text;
    } catch {
      /* not JSON */
    }
    throw new Error(message || `Real-ESRGAN mistókst (${res.status})`);
  }
  const data = JSON.parse(text) as { images: string[] };
  if (!data.images?.[0]) throw new Error("Real-ESRGAN skilaði engri mynd");
  return fetchImageBlob(data.images[0]);
}
