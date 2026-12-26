/** DiffBIR — zsxkib/diffbir á Replicate.
 *  Blind myndviðgerð á ALLRI myndinni (Apache-2.0). Sjálfgefið er
 *  general_scenes svo húð á búk og bakgrunnur fá sömu meðferð og andlitið. */

export const DIFFBIR_SCOPES = ["general_scenes", "faces"] as const;
export type DiffbirScope = (typeof DIFFBIR_SCOPES)[number];

export const DIFFBIR_SCALES = [1, 2, 4] as const;
export type DiffbirScale = (typeof DIFFBIR_SCALES)[number];

export const DIFFBIR_COLOR = ["wavelet", "adain", "none"] as const;
export type DiffbirColor = (typeof DIFFBIR_COLOR)[number];

export const DIFFBIR_SCOPE_LABELS: Record<DiffbirScope, string> = {
  general_scenes: "Öll myndin — húð, fatnaður, bakgrunnur",
  faces: "Aðeins andlit (eins og Remini-klónar)",
};

export type DiffbirSettings = {
  scope: DiffbirScope;
  scale: DiffbirScale;
  steps: number;
  tiled: boolean;
  colorFix: DiffbirColor;
  keepFace: boolean;
};

export const DEFAULT_DIFFBIR_SETTINGS: DiffbirSettings = {
  scope: "general_scenes",
  scale: 2,
  steps: 20,
  tiled: false,
  colorFix: "wavelet",
  keepFace: false,
};

export const DIFFBIR_SETTINGS_KEY = "kjarni_private_diffbir_settings";

function clampInt(n: unknown, fallback: number, min: number, max: number): number {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : fallback;
  return Math.min(max, Math.max(min, v));
}

export function normalizeDiffbirSettings(
  raw: Partial<DiffbirSettings> | null | undefined,
): DiffbirSettings {
  const src = raw ?? {};
  const scale = DIFFBIR_SCALES.includes(src.scale as DiffbirScale)
    ? (src.scale as DiffbirScale)
    : DEFAULT_DIFFBIR_SETTINGS.scale;
  return {
    scope: DIFFBIR_SCOPES.includes(src.scope as DiffbirScope)
      ? (src.scope as DiffbirScope)
      : DEFAULT_DIFFBIR_SETTINGS.scope,
    scale,
    steps: clampInt(src.steps, DEFAULT_DIFFBIR_SETTINGS.steps, 10, 50),
    tiled: typeof src.tiled === "boolean" ? src.tiled : DEFAULT_DIFFBIR_SETTINGS.tiled,
    colorFix: DIFFBIR_COLOR.includes(src.colorFix as DiffbirColor)
      ? (src.colorFix as DiffbirColor)
      : DEFAULT_DIFFBIR_SETTINGS.colorFix,
    keepFace: typeof src.keepFace === "boolean" ? src.keepFace : DEFAULT_DIFFBIR_SETTINGS.keepFace,
  };
}

export function readStoredDiffbirSettings(): DiffbirSettings {
  if (typeof window === "undefined") return DEFAULT_DIFFBIR_SETTINGS;
  try {
    const raw = window.localStorage.getItem(DIFFBIR_SETTINGS_KEY);
    return raw ? normalizeDiffbirSettings(JSON.parse(raw) as Partial<DiffbirSettings>) : DEFAULT_DIFFBIR_SETTINGS;
  } catch {
    return DEFAULT_DIFFBIR_SETTINGS;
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
  const deadline = Date.now() + 12 * 60 * 1000;
  for (;;) {
    if (Date.now() > deadline) throw new Error("Tímamörk — DiffBIR skilaði ekki innan 12 mínútna.");
    await new Promise((r) => setTimeout(r, 5000));
    const res = await fetch(`/api/diffbir/status?id=${encodeURIComponent(predictionId)}`);
    const data = (await res.json()) as StatusResponse;
    if (!res.ok || ("error" in data && data.error && !("status" in data))) {
      throw new Error(("error" in data && data.error) || `Villa (${res.status})`);
    }
    if ("status" in data) {
      if (data.status === "succeeded" && "urls" in data && data.urls[0]) return data.urls[0];
      if (data.status === "failed" || data.status === "canceled") {
        throw new Error(("error" in data && data.error) || `Keyrsla ${data.status}`);
      }
      onStatus(`DiffBIR vinnur… ${data.status}`);
    }
  }
}

export async function restoreWithDiffbir(
  settings: DiffbirSettings,
  imageUrl: string,
  onStatus: (text: string) => void,
): Promise<Blob> {
  onStatus("Sendi á Replicate…");
  const res = await fetch("/api/diffbir", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      image: imageUrl,
      scope: settings.scope,
      scale: settings.scale,
      steps: settings.steps,
      tiled: settings.tiled,
      colorFix: settings.colorFix,
    }),
  });
  const text = await res.text();
  let data: SubmitResponse;
  try {
    data = JSON.parse(text) as SubmitResponse;
  } catch {
    throw new Error(text || `DiffBIR mistókst (${res.status})`);
  }
  if (!res.ok || "error" in data) {
    throw new Error(("error" in data && data.error) || `DiffBIR mistókst (${res.status})`);
  }
  const url =
    "urls" in data && data.urls[0]
      ? data.urls[0]
      : "predictionId" in data
        ? await waitForPrediction(data.predictionId, onStatus)
        : "";
  if (!url) throw new Error("DiffBIR skilaði engri mynd.");
  onStatus("Sæki útkomu…");
  return fetchBlob(url);
}
