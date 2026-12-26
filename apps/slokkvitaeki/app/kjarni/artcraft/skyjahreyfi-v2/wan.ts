/** Skýjahreyfi V2 — mynd → myndband með Wan 2.2 i2v á Replicate, með LoRA
 * og sample_shift sem upprunalega Skýjahreyfimynd sendir ekki.
 *
 * Replicate collection „Open source video is back" vísar á wan-video/wan-2.2
 * fjölskylduna; wan-video/wan-2.2-i2v-fast er sú ódýrasta sem passar við
 * notkunarsviðið okkar (~$0.05 per myndband, ~30s í generation).
 *
 * Hljóð er EKKI tekið inn — ef þig vantar lipsync eða söng, þarftu annað
 * líkan (wan-2.2-s2v) og það er ekki á boðstólum hér. */

export {
  clampFps,
  clampFrames,
  clampSampleSteps,
  clampSeed,
  DEFAULT_WAN_PROMPT,
  DEFAULT_WAN_SETTINGS,
  normalizeWanSettings,
  readStoredWanSettings,
  WAN_A14B_MAX_FRAMES,
  WAN_ASPECT_RATIOS,
  WAN_ENGINES,
  WAN_MAX_FRAMES,
  WAN_RESOLUTIONS,
  WAN_SETTINGS_KEY,
  type LoraPresetId,
  type WanAspectRatio,
  type WanEngine,
  type WanResolution,
  type WanSettings,
} from "./wanSettings";
import type { WanSettings } from "./wanSettings";

async function fetchVideoBlob(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Gat ekki sótt myndband af Replicate (${res.status})`);
  return res.blob();
}

async function parseJsonResponse(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try {
      message = (JSON.parse(text) as { error?: string }).error || text;
    } catch {
      // not JSON
    }
    throw new Error(message || `Wan 2.2 mistókst (${res.status})`);
  }
  return JSON.parse(text) as Record<string, unknown>;
}

/** Poll status-route-ið þangað til succeeded/failed. Vegna cold-start getur
 *  Wan tekið 5+ mínútur í fyrsta kalli; við bíðum í allt að 15 mínútur
 *  áður en við gefumst upp.
 *
 *  Browser suspendar bakgrunnstab sem drepur setTimeout — en Replicate-
 *  keyrslan lifir áfram á þeirra GPU, og þegar tab verður sýnilegt aftur
 *  tökum við strax upp þráðinn með visibilitychange event. */
import { parseReplicateLogs, type ParsedProgress } from "../replicateProgress";

export type WanProgress = ParsedProgress & { status: string; elapsedSeconds: number };

async function pollWanStatus(
  predictionId: string,
  onStatus: (progress: WanProgress) => void,
  startTime: number,
  signal?: AbortSignal,
): Promise<string[]> {
  // Deadline er mældur frá NÚNA — ekki frá submittedAt. Annars hefur resume
  // eftir refresh bara stuttan tíma eftir og lendir strax í LOCAL_TIMEOUT loop.
  const deadline = Date.now() + 2 * 60 * 60 * 1000;
  while (Date.now() < deadline) {
    if (signal?.aborted) throw new Error("Hætt við");
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 5000);
      function onVisible() {
        if (document.visibilityState === "visible") {
          clearTimeout(timer);
          document.removeEventListener("visibilitychange", onVisible);
          resolve();
        }
      }
      document.addEventListener("visibilitychange", onVisible);
    });
    if (signal?.aborted) throw new Error("Hætt við");
    // Network-villur eru TRANSIENT — reyna aftur í næsta cycle.
    let data: Record<string, unknown>;
    try {
      const res = await fetch(`/api/skyjahreyfi-v2/status?id=${encodeURIComponent(predictionId)}`, { signal });
      data = await parseJsonResponse(res);
    } catch (err) {
      const elapsed = Math.round((Date.now() - startTime) / 1000);
      onStatus({ status: "transient-error", elapsedSeconds: elapsed, logTail: err instanceof Error ? err.message : "" });
      continue;
    }
    const status = typeof data.status === "string" ? data.status : "processing";
    const elapsed = Math.round((Date.now() - startTime) / 1000);
    const parsed = parseReplicateLogs(typeof data.logs === "string" ? data.logs : undefined);
    onStatus({ status, elapsedSeconds: elapsed, ...parsed });
    if (status === "succeeded") {
      const videos = Array.isArray(data.videos) ? (data.videos as string[]) : [];
      if (!videos[0]) throw new Error("Wan 2.2 skilaði engu myndbandi");
      return videos;
    }
    if (status === "failed" || status === "canceled") {
      throw new Error((typeof data.error === "string" && data.error) || "Wan 2.2 mistókst");
    }
  }
  throw new Error("LOCAL_TIMEOUT: Wan 2.2 svaraði ekki í 2 klst — líklegast tapaðist predictionið á Replicate. Prófaðu nýtt myndband.");
}

export type GenerateWanOpts = {
  onStatus?: (progress: WanProgress) => void;
  onPredictionId?: (id: string) => void;
  signal?: AbortSignal;
  lastImage?: string;
};

export async function generateWanVideo(
  settings: WanSettings,
  imageDataUrl: string,
  opts?: GenerateWanOpts,
): Promise<Blob> {
  if (!settings.prompt.trim()) throw new Error("Skrifaðu lýsingu á hreyfingu fyrst.");
  const onStatus = opts?.onStatus ?? (() => {});
  const res = await fetch("/api/skyjahreyfi-v2", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...settings, image: imageDataUrl, lastImage: opts?.lastImage }),
    signal: opts?.signal,
  });
  const data = await parseJsonResponse(res);
  if (Array.isArray(data.videos) && typeof data.videos[0] === "string") {
    return fetchVideoBlob(data.videos[0] as string);
  }
  if (typeof data.predictionId !== "string") {
    throw new Error("Wan 2.2 skilaði hvorki myndbandi né prediction id");
  }
  opts?.onPredictionId?.(data.predictionId);
  onStatus({ status: typeof data.status === "string" ? data.status : "starting", elapsedSeconds: 0 });
  const videos = await pollWanStatus(data.predictionId, onStatus, Date.now(), opts?.signal);
  return fetchVideoBlob(videos[0]);
}

/** Resuma pollun á prediction sem var þegar sent inn (t.d. eftir tab-switch
 *  eða page-reload). startedAt skal vera upphaflegi tíminn úr IndexedDB svo
 *  elapsed-mælir hald áfram. */
export async function resumeWanVideo(
  predictionId: string,
  startedAt: number,
  opts?: { onStatus?: (progress: WanProgress) => void; signal?: AbortSignal },
): Promise<Blob> {
  const onStatus = opts?.onStatus ?? (() => {});
  const videos = await pollWanStatus(predictionId, onStatus, startedAt, opts?.signal);
  return fetchVideoBlob(videos[0]);
}
