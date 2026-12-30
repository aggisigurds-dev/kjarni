/** Skýjahreyfimynd → Kling 4.0: köllin. Stillingar og verð eru í ./kling4Stillingar.ts.
 *
 * Sama leið og Kling 2.1 (/api/skyjahreyfimynd/kling) með `gerd` í bolnum, og
 * sama stöðuleið, svo biðin og „halda áfram eftir endurhleðslu“ eru sameiginleg.
 */

import { resumeKling, type GenerateKlingOpts } from "./kling";
import { kling4Prompt, normalizeKling4Settings, type Kling4Settings } from "./kling4Stillingar";

export * from "./kling4Stillingar";

export function readStoredKling4Settings(): Kling4Settings {
  const fallback = normalizeKling4Settings(null);
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem("kjarni_private_skyjahreyfimynd_kling4_settings");
    return raw ? normalizeKling4Settings(JSON.parse(raw) as Partial<Kling4Settings>) : fallback;
  } catch {
    return fallback;
  }
}

export async function generateKling4Video(
  settings: Kling4Settings,
  imageUrl: string,
  opts?: GenerateKlingOpts,
): Promise<Blob> {
  const prompt = kling4Prompt(settings);
  if (!prompt) throw new Error("Skrifaðu lýsingu á hreyfingu fyrst.");
  const res = await fetch("/api/skyjahreyfimynd/kling", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      gerd: settings.gerd === "full" ? "v4" : "v4-flash",
      prompt,
      duration: settings.duration,
      upplausn: settings.upplausn,
      image: imageUrl,
    }),
    signal: opts?.signal,
  });
  const text = await res.text();
  let data: { error?: string; videos?: unknown; predictionId?: unknown; status?: unknown } = {};
  try {
    data = JSON.parse(text) as typeof data;
  } catch {
    // ekki JSON
  }
  if (!res.ok) throw new Error(data.error || text || `Kling 4.0 mistókst (${res.status})`);
  if (Array.isArray(data.videos) && typeof data.videos[0] === "string") {
    const video = await fetch(data.videos[0]);
    if (!video.ok) throw new Error(`Gat ekki sótt myndband af Replicate (${video.status})`);
    return video.blob();
  }
  if (typeof data.predictionId !== "string") throw new Error("Kling 4.0 skilaði hvorki myndbandi né prediction id");
  opts?.onPredictionId?.(data.predictionId);
  opts?.onStatus?.({ status: typeof data.status === "string" ? data.status : "starting", elapsedSeconds: 0 });
  return resumeKling(data.predictionId, Date.now(), { onStatus: opts?.onStatus, signal: opts?.signal });
}
