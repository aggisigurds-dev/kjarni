import { NextRequest, NextResponse } from "next/server";
import { badReplicate, outputToUrls, submitReplicate } from "@/app/api/_lib/replicateAsync";
import { isOwnStorageUrl } from "../../_lib/storageUrl";

// SUPIR-v0Q — cjwbw/supir-v0q (án LLaVA, L40S).
// https://replicate.com/cjwbw/supir-v0q
// Photo-realistic restoration á allri myndinni.

export const maxDuration = 30;

const SCALES = [1, 2] as const;

function bad(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

function clampSteps(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : 30;
  return Math.min(50, Math.max(20, v));
}

export async function POST(req: NextRequest) {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return bad(500, "REPLICATE_API_TOKEN vantar í umhverfisbreytur — sjá Vercel Settings → Environment Variables.");
  }

  let body: { image?: string; scale?: number; steps?: number };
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
    upscale: SCALES.includes(body.scale as (typeof SCALES)[number]) ? body.scale : 1,
    edm_steps: clampSteps(body.steps),
    s_cfg: 7.5,
    min_size: 1024,
    s_stage1: -1,
    s_stage2: 1,
    color_fix_type: "Wavelet",
    a_prompt:
      "Cinematic, High Contrast, highly detailed, taken using a Canon EOS R camera, hyper detailed photo - realistic maximum detail, 32k, Color Grading, ultra HD, extreme meticulous detailing, skin pore detailing, hyper sharpness, perfect without deformations.",
    n_prompt:
      "painting, oil painting, illustration, drawing, art, sketch, cartoon, CG Style, 3D render, unreal engine, blurring, dirty, messy, worst quality, low quality, frames, watermark, signature, jpeg artifacts, deformed, lowres, over-smooth",
  };

  try {
    const prediction = await submitReplicate({
      token,
      owner: "cjwbw",
      name: "supir-v0q",
      input,
    });
    if (prediction.status === "succeeded" && prediction.output != null) {
      return NextResponse.json({ images: outputToUrls(prediction.output) });
    }
    if (prediction.status === "failed" || prediction.status === "canceled") {
      return bad(502, prediction.error || "SUPIR mistókst strax");
    }
    return NextResponse.json({ predictionId: prediction.id, status: prediction.status });
  } catch (err) {
    const r = badReplicate(err);
    return bad(r.status, r.error);
  }
}
