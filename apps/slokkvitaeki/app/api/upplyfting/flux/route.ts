import { NextRequest, NextResponse } from "next/server";
import { badReplicate, outputToUrls, submitReplicate } from "@/app/api/_lib/replicateAsync";
import { isOwnStorageUrl } from "../../_lib/storageUrl";

// Flux.1-dev upscaler — smoretalk/flux-upscaler.
// https://replicate.com/smoretalk/flux-upscaler
// denoise_scale sjálfgefið 0.20. ~$0,34, A100, 1–5 mín.

export const maxDuration = 30;

const SCALES = [2, 4] as const;

function bad(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

function clampDenoise(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? n : 0.2;
  return Math.min(0.4, Math.max(0.15, v));
}

function clampSteps(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : 10;
  return Math.min(30, Math.max(4, v));
}

export async function POST(req: NextRequest) {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return bad(500, "REPLICATE_API_TOKEN vantar í umhverfisbreytur — sjá Vercel Settings → Environment Variables.");
  }

  let body: { image?: string; scale?: number; denoise?: number; steps?: number; prompt?: string };
  try {
    body = await req.json();
  } catch {
    return bad(400, "Ógilt JSON");
  }

  if (typeof body.image !== "string" || !isOwnStorageUrl(body.image)) {
    return bad(400, "image vantar");
  }

  const input: Record<string, unknown> = {
    image: body.image,
    prompt:
      typeof body.prompt === "string" && body.prompt.trim()
        ? body.prompt.trim()
        : "photograph, natural skin texture, pores, sharp clothing and background, highly detailed",
    upscale_factor: SCALES.includes(body.scale as (typeof SCALES)[number]) ? body.scale : 2,
    denoise_scale: clampDenoise(body.denoise),
    steps: clampSteps(body.steps),
    guidance_scale: 2,
  };

  try {
    const prediction = await submitReplicate({
      token,
      owner: "smoretalk",
      name: "flux-upscaler",
      input,
    });
    if (prediction.status === "succeeded" && prediction.output != null) {
      return NextResponse.json({ images: outputToUrls(prediction.output) });
    }
    if (prediction.status === "failed" || prediction.status === "canceled") {
      return bad(502, prediction.error || "Flux-upscaler mistókst strax");
    }
    return NextResponse.json({ predictionId: prediction.id, status: prediction.status });
  } catch (err) {
    const r = badReplicate(err);
    return bad(r.status, r.error);
  }
}
