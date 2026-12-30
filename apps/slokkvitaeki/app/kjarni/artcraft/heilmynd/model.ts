/** Heilmynd — SeedVR2 (zsxkib/seedvr2) á Replicate.
 *  Lagar alla myndina eða allt myndbandið: húð, fatnað, bakgrunn og texta,
 *  ekki bara andlitið. ByteDance Apache-2.0. Sjálfgefið 7B / 2 skref. */

export const HEILMYND_VARIANTS = ["3b", "7b"] as const;
export type HeilmyndVariant = (typeof HEILMYND_VARIANTS)[number];

export const HEILMYND_FORMATS = ["png", "webp", "jpg"] as const;
export type HeilmyndFormat = (typeof HEILMYND_FORMATS)[number];

export const HEILMYND_VARIANT_LABELS: Record<HeilmyndVariant, string> = {
  "3b": "3B — hraðara, nægir flestum myndum",
  "7b": "7B — meiri húðáferð, dýrara",
};

export type HeilmyndSettings = {
  variant: HeilmyndVariant;
  steps: number;
  cfg: number;
  colorFix: boolean;
  keepFace: boolean;
  format: HeilmyndFormat;
};

export const DEFAULT_HEILMYND_SETTINGS: HeilmyndSettings = {
  variant: "7b",
  steps: 2,
  cfg: 1,
  colorFix: true,
  keepFace: false,
  format: "png",
};

export const HEILMYND_SETTINGS_KEY = "kjarni_private_heilmynd_settings";

/** Útkoma-tegund fylgir blobsinu (eða vistaðri tegund), aldrei núverandi inntaki.
 *  Annars verður gömul mynd sýnd sem óspilanlegt myndband þegar notandi velur
 *  næsta inntak sem myndband. */
export function heilmyndResultIsVideo(
  blob: { type: string } | null | undefined,
  savedMediaType?: "image" | "video" | "audio" | null,
): boolean {
  if (blob?.type.startsWith("video/")) return true;
  if (blob?.type.startsWith("image/")) return false;
  return savedMediaType === "video";
}

function clampInt(n: unknown, fallback: number, min: number, max: number): number {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : fallback;
  return Math.min(max, Math.max(min, v));
}

function clampNum(n: unknown, fallback: number, min: number, max: number): number {
  const v = typeof n === "number" && Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, Math.round(v * 100) / 100));
}

export function normalizeHeilmyndSettings(
  raw: Partial<HeilmyndSettings> | null | undefined,
): HeilmyndSettings {
  const src = raw ?? {};
  return {
    variant: HEILMYND_VARIANTS.includes(src.variant as HeilmyndVariant)
      ? (src.variant as HeilmyndVariant)
      : DEFAULT_HEILMYND_SETTINGS.variant,
    steps: clampInt(src.steps, DEFAULT_HEILMYND_SETTINGS.steps, 1, 4),
    cfg: clampNum(src.cfg, DEFAULT_HEILMYND_SETTINGS.cfg, 0.5, 8),
    colorFix: typeof src.colorFix === "boolean" ? src.colorFix : DEFAULT_HEILMYND_SETTINGS.colorFix,
    keepFace: typeof src.keepFace === "boolean" ? src.keepFace : DEFAULT_HEILMYND_SETTINGS.keepFace,
    format: HEILMYND_FORMATS.includes(src.format as HeilmyndFormat)
      ? (src.format as HeilmyndFormat)
      : DEFAULT_HEILMYND_SETTINGS.format,
  };
}

export function readStoredHeilmyndSettings(): HeilmyndSettings {
  if (typeof window === "undefined") return DEFAULT_HEILMYND_SETTINGS;
  try {
    const raw = window.localStorage.getItem(HEILMYND_SETTINGS_KEY);
    return raw ? normalizeHeilmyndSettings(JSON.parse(raw) as Partial<HeilmyndSettings>) : DEFAULT_HEILMYND_SETTINGS;
  } catch {
    return DEFAULT_HEILMYND_SETTINGS;
  }
}

async function fetchBlob(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Gat ekki sótt útkomu af Replicate (${res.status})`);
  return res.blob();
}

type SubmitResponse = { urls: string[] } | { predictionId: string; status: string } | { error: string };
type StatusResponse =
  | { status: "succeeded"; urls: string[] }
  | { status: "failed" | "canceled"; error?: string }
  | { status: string }
  | { error: string };

async function waitForPrediction(predictionId: string, onStatus: (text: string) => void): Promise<string> {
  const deadline = Date.now() + 2 * 60 * 60 * 1000;
  for (;;) {
    if (Date.now() > deadline) throw new Error("Tímamörk — SeedVR2 skilaði ekki innan 2 klst.");
    await new Promise((r) => setTimeout(r, 4000));
    const res = await fetch(`/api/heilmynd/status?id=${encodeURIComponent(predictionId)}`);
    const data = (await res.json()) as StatusResponse;
    if (!res.ok || ("error" in data && data.error && !("status" in data))) {
      throw new Error(("error" in data && data.error) || `Villa (${res.status})`);
    }
    if ("status" in data) {
      if (data.status === "succeeded" && "urls" in data && data.urls[0]) return data.urls[0];
      if (data.status === "failed" || data.status === "canceled") {
        throw new Error(("error" in data && data.error) || `Keyrsla ${data.status}`);
      }
      onStatus(`SeedVR2 vinnur… ${data.status}`);
    }
  }
}

export async function restoreWithSeedVr(
  settings: HeilmyndSettings,
  mediaUrl: string,
  onStatus: (text: string) => void,
): Promise<Blob> {
  onStatus("Sendi á Replicate…");
  const res = await fetch("/api/heilmynd", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      media: mediaUrl,
      variant: settings.variant,
      steps: settings.steps,
      cfg: settings.cfg,
      colorFix: settings.colorFix,
      format: settings.format,
    }),
  });
  const text = await res.text();
  let data: SubmitResponse;
  try {
    data = JSON.parse(text) as SubmitResponse;
  } catch {
    throw new Error(text || `Heilmynd mistókst (${res.status})`);
  }
  if (!res.ok || "error" in data) {
    throw new Error(("error" in data && data.error) || `Heilmynd mistókst (${res.status})`);
  }
  const url =
    "urls" in data && data.urls[0]
      ? data.urls[0]
      : "predictionId" in data
        ? await waitForPrediction(data.predictionId, onStatus)
        : "";
  if (!url) throw new Error("SeedVR2 skilaði engri mynd.");
  onStatus("Sæki útkomu…");
  return fetchBlob(url);
}
