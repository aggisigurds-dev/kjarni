/** Sameiginleg poll-leið fyrir löng Replicate-upscale köll (UltraSharp, Flux, SUPIR). */

import { parseReplicateLogs, type ParsedProgress } from "../replicateProgress";

export type AsyncUpscaleProgress = ParsedProgress & { status: string; elapsedSeconds: number };

export type AsyncUpscaleOpts = {
  onStatus?: (progress: AsyncUpscaleProgress) => void;
  onPredictionId?: (id: string) => void;
  signal?: AbortSignal;
};

async function parseJsonResponse(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try {
      message = (JSON.parse(text) as { error?: string }).error || text;
    } catch {
      /* not JSON */
    }
    throw new Error(message || `Upplyfting mistókst (${res.status})`);
  }
  return JSON.parse(text) as Record<string, unknown>;
}

export async function fetchImageBlob(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Gat ekki sótt mynd af Replicate (${res.status})`);
  return res.blob();
}

export async function pollAsyncUpscale(
  predictionId: string,
  onStatus: (progress: AsyncUpscaleProgress) => void,
  startTime: number,
  label: string,
  signal?: AbortSignal,
): Promise<string[]> {
  const deadline = Date.now() + 60 * 60 * 1000;
  while (Date.now() < deadline) {
    if (signal?.aborted) throw new Error("Hætt við");
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 4000);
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
    let data: Record<string, unknown>;
    try {
      const res = await fetch(`/api/upplyfting/status?id=${encodeURIComponent(predictionId)}`, { signal });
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
      const images = Array.isArray(data.images) ? (data.images as string[]) : [];
      if (!images[0]) throw new Error(`${label} skilaði engri mynd`);
      return images;
    }
    if (status === "failed" || status === "canceled") {
      throw new Error((typeof data.error === "string" && data.error) || `${label} mistókst`);
    }
  }
  throw new Error(`LOCAL_TIMEOUT: ${label} svaraði ekki í 1 klst — líklegast tapaðist predictionið. Prófaðu nýtt.`);
}

export async function submitAndPollUpscale(
  endpoint: string,
  body: Record<string, unknown>,
  label: string,
  opts?: AsyncUpscaleOpts,
): Promise<Blob> {
  const onStatus = opts?.onStatus ?? (() => {});
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: opts?.signal,
  });
  const data = await parseJsonResponse(res);
  if (Array.isArray(data.images) && typeof data.images[0] === "string") {
    return fetchImageBlob(data.images[0] as string);
  }
  if (typeof data.predictionId !== "string") {
    throw new Error(`${label} skilaði hvorki mynd né prediction id`);
  }
  opts?.onPredictionId?.(data.predictionId);
  onStatus({ status: typeof data.status === "string" ? data.status : "starting", elapsedSeconds: 0 });
  const images = await pollAsyncUpscale(data.predictionId, onStatus, Date.now(), label, opts?.signal);
  return fetchImageBlob(images[0]);
}

export async function resumeAsyncUpscale(
  predictionId: string,
  startedAt: number,
  label: string,
  opts?: { onStatus?: (progress: AsyncUpscaleProgress) => void; signal?: AbortSignal },
): Promise<Blob> {
  const onStatus = opts?.onStatus ?? (() => {});
  const images = await pollAsyncUpscale(predictionId, onStatus, startedAt, label, opts?.signal);
  return fetchImageBlob(images[0]);
}
