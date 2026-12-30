import { NextRequest, NextResponse } from "next/server";
import { badReplicate, outputToUrls, submitReplicate } from "@/app/api/_lib/replicateAsync";
import { isOwnStorageUrl } from "../../_lib/storageUrl";

// InvSR — zsyoaoa/invsr (diffusion inversion, föst 4× stækkun, T4).
// https://replicate.com/zsyoaoa/invsr
// Inntak: in_path, num_steps (1–5), chopping_size (128/256/512), seed.

export const maxDuration = 30;

function bad(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

const CHOPS = [128, 256, 512] as const;

function clampSteps(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : 1;
  return Math.min(5, Math.max(1, v));
}

export async function POST(req: NextRequest) {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return bad(500, "REPLICATE_API_TOKEN vantar í umhverfisbreytur — sjá Vercel Settings → Environment Variables.");
  }

  let body: { image?: string; steps?: number; chop?: number };
  try {
    body = await req.json();
  } catch {
    return bad(400, "Ógilt JSON");
  }

  if (typeof body.image !== "string" || !isOwnStorageUrl(body.image)) {
    return bad(400, "image vantar");
  }

  const input: Record<string, unknown> = {
    in_path: body.image,
    num_steps: clampSteps(body.steps),
    chopping_size: CHOPS.includes(body.chop as (typeof CHOPS)[number]) ? body.chop : 128,
  };

  try {
    const prediction = await submitReplicate({ token, owner: "zsyoaoa", name: "invsr", input });
    if (prediction.status === "succeeded" && prediction.output != null) {
      return NextResponse.json({ images: outputToUrls(prediction.output) });
    }
    if (prediction.status === "failed" || prediction.status === "canceled") {
      return bad(502, prediction.error || "InvSR mistókst strax");
    }
    return NextResponse.json({ predictionId: prediction.id, status: prediction.status });
  } catch (err) {
    const r = badReplicate(err);
    return bad(r.status, r.error);
  }
}
