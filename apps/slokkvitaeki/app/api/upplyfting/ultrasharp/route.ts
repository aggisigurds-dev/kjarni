import { NextRequest, NextResponse } from "next/server";
import { badReplicate, outputToUrls, submitReplicate } from "@/app/api/_lib/replicateAsync";
import { isOwnStorageUrl } from "../../_lib/storageUrl";

// 4x-UltraSharp + tiled SD — fewjative/ultimate-sd-upscale.
// https://replicate.com/fewjative/ultimate-sd-upscale
// Denoise sjálfgefið 0.20 (ComfyUI-leiðin). face_enhance er EKKI notað.

export const maxDuration = 30;

const SCALES = [2, 4] as const;

function bad(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

function clampDenoise(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? n : 0.2;
  return Math.min(0.4, Math.max(0.15, v));
}

export async function POST(req: NextRequest) {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return bad(500, "REPLICATE_API_TOKEN vantar í umhverfisbreytur — sjá Vercel Settings → Environment Variables.");
  }

  let body: { image?: string; scale?: number; denoise?: number; prompt?: string; negativePrompt?: string };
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
    positive_prompt:
      typeof body.prompt === "string" && body.prompt.trim()
        ? body.prompt.trim()
        : "photograph, natural skin texture, pores, sharp fabric and background, highly detailed, photorealistic",
    negative_prompt:
      typeof body.negativePrompt === "string" && body.negativePrompt.trim()
        ? body.negativePrompt.trim()
        : "blurry, cartoon, painting, illustration, deformed, extra fingers, over-smooth, watermark, jpeg artifacts",
    upscaler: "4x-UltraSharp",
    upscale_by: SCALES.includes(body.scale as (typeof SCALES)[number]) ? body.scale : 2,
    use_controlnet_tile: true,
    controlnet_strength: 1,
    denoise: clampDenoise(body.denoise),
    steps: 20,
    cfg: 8,
    sampler_name: "euler",
    scheduler: "normal",
    mode_type: "Linear",
    tile_width: 512,
    tile_height: 512,
    mask_blur: 8,
    tile_padding: 32,
    force_uniform_tiles: true,
    seam_fix_mode: "None",
  };

  try {
    const prediction = await submitReplicate({
      token,
      owner: "fewjative",
      name: "ultimate-sd-upscale",
      input,
    });
    if (prediction.status === "succeeded" && prediction.output != null) {
      return NextResponse.json({ images: outputToUrls(prediction.output) });
    }
    if (prediction.status === "failed" || prediction.status === "canceled") {
      return bad(502, prediction.error || "UltraSharp mistókst strax");
    }
    return NextResponse.json({ predictionId: prediction.id, status: prediction.status });
  } catch (err) {
    const r = badReplicate(err);
    return bad(r.status, r.error);
  }
}
