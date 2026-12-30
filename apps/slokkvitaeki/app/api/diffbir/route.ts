import { NextRequest, NextResponse } from "next/server";
import { badReplicate, outputToUrls, submitReplicate } from "@/app/api/_lib/replicateAsync";
import { isOwnStorageUrl } from "../_lib/storageUrl";

// DiffBIR — zsxkib/diffbir á Replicate.
// https://replicate.com/zsxkib/diffbir
// Blind myndviðgerð. Sjálfgefið general_scenes svo húð á búk er með.
// ~84s → async.

export const maxDuration = 30;

const SCOPES = ["general_scenes", "faces"] as const;
const SCALES = [1, 2, 4] as const;
const COLOR = ["wavelet", "adain", "none"] as const;

function bad(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

function clampInt(n: unknown, fallback: number, min: number, max: number): number {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : fallback;
  return Math.min(max, Math.max(min, v));
}

export async function POST(req: NextRequest) {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return bad(500, "REPLICATE_API_TOKEN vantar í umhverfisbreytur — sjá Vercel Settings → Environment Variables.");
  }

  let body: {
    image?: string;
    scope?: string;
    scale?: number;
    steps?: number;
    tiled?: boolean;
    colorFix?: string;
  };
  try {
    body = await req.json();
  } catch {
    return bad(400, "Ógilt JSON");
  }

  if (typeof body.image !== "string" || !isOwnStorageUrl(body.image)) {
    return bad(400, "image vantar");
  }

  const scope = SCOPES.includes(body.scope as (typeof SCOPES)[number]) ? body.scope : "general_scenes";
  const scale = SCALES.includes(body.scale as (typeof SCALES)[number]) ? body.scale : 2;
  const colorFix = COLOR.includes(body.colorFix as (typeof COLOR)[number]) ? body.colorFix : "wavelet";

  const input: Record<string, unknown> = {
    input: body.image,
    upscaling_model_type: scope,
    restoration_model_type: scope,
    reload_restoration_model: false,
    steps: clampInt(body.steps, 20, 10, 50),
    super_resolution_factor: scale,
    repeat_times: 1,
    disable_preprocess_model: false,
    tiled: body.tiled === true,
    tile_size: 512,
    tile_stride: 256,
    use_guidance: false,
    color_fix_type: colorFix,
  };

  try {
    const prediction = await submitReplicate({
      token,
      owner: "zsxkib",
      name: "diffbir",
      input,
    });
    if (prediction.status === "succeeded" && prediction.output != null) {
      return NextResponse.json({ urls: outputToUrls(prediction.output) });
    }
    if (prediction.status === "failed" || prediction.status === "canceled") {
      return bad(502, prediction.error || "DiffBIR mistókst strax");
    }
    return NextResponse.json({ predictionId: prediction.id, status: prediction.status });
  } catch (err) {
    const r = badReplicate(err);
    return bad(r.status, r.error);
  }
}
