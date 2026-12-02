import { NextRequest, NextResponse } from "next/server";
import { badReplicate, outputToUrls, submitReplicate } from "@/app/api/_lib/replicateAsync";
import { isOwnStorageUrl } from "../_lib/storageUrl";

// Heilmynd — SeedVR2 (zsxkib/seedvr2) á Replicate.
// https://replicate.com/zsxkib/seedvr2
// Lagar alla myndina eða allt myndbandið (húð, bakgrunn, texta), Apache-2.0.
// Ein skref ~8s á mynd; 7B og video geta tekið lengri tíma → async.

export const maxDuration = 30;

const VARIANTS = ["3b", "7b"] as const;
const FORMATS = ["png", "webp", "jpg"] as const;

function bad(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

function clampInt(n: unknown, fallback: number, min: number, max: number): number {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : fallback;
  return Math.min(max, Math.max(min, v));
}

function clampNum(n: unknown, fallback: number, min: number, max: number): number {
  const v = typeof n === "number" && Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

export async function POST(req: NextRequest) {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return bad(500, "REPLICATE_API_TOKEN vantar í umhverfisbreytur — sjá Vercel Settings → Environment Variables.");
  }

  let body: {
    media?: string;
    variant?: string;
    steps?: number;
    cfg?: number;
    colorFix?: boolean;
    format?: string;
  };
  try {
    body = await req.json();
  } catch {
    return bad(400, "Ógilt JSON");
  }

  if (typeof body.media !== "string" || !isOwnStorageUrl(body.media)) {
    return bad(400, "media vantar");
  }

  const input: Record<string, unknown> = {
    media: body.media,
    model_variant: VARIANTS.includes(body.variant as (typeof VARIANTS)[number]) ? body.variant : "3b",
    sample_steps: clampInt(body.steps, 1, 1, 4),
    cfg_scale: clampNum(body.cfg, 1, 0.5, 15),
    apply_color_fix: body.colorFix !== false,
    output_format: FORMATS.includes(body.format as (typeof FORMATS)[number]) ? body.format : "png",
    output_quality: 90,
    sp_size: 1,
    fps: 24,
  };

  try {
    const prediction = await submitReplicate({
      token,
      owner: "zsxkib",
      name: "seedvr2",
      input,
    });
    if (prediction.status === "succeeded" && prediction.output != null) {
      return NextResponse.json({ urls: outputToUrls(prediction.output) });
    }
    if (prediction.status === "failed" || prediction.status === "canceled") {
      return bad(502, prediction.error || "SeedVR2 mistókst strax");
    }
    return NextResponse.json({ predictionId: prediction.id, status: prediction.status });
  } catch (err) {
    const r = badReplicate(err);
    return bad(r.status, r.error);
  }
}
