import { NextRequest, NextResponse } from "next/server";
import { badReplicate, outputToUrls, submitReplicate } from "@/app/api/_lib/replicateAsync";
import { isOwnStorageUrl } from "../../_lib/storageUrl";

// Crystal Upscaler — philz1337x/crystal-upscaler (opinbert).
// https://replicate.com/philz1337x/crystal-upscaler
// Inntak: image, scale_factor, creativity (0–10), output_format. Verð eftir stærð útkomu.

export const maxDuration = 30;

function bad(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

const SCALES = [2, 4] as const;

function clampCreativity(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? n : 0;
  return Math.min(10, Math.max(0, v));
}

export async function POST(req: NextRequest) {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return bad(500, "REPLICATE_API_TOKEN vantar í umhverfisbreytur — sjá Vercel Settings → Environment Variables.");
  }

  let body: { image?: string; scale?: number; creativity?: number };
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
    scale_factor: SCALES.includes(body.scale as (typeof SCALES)[number]) ? body.scale : 2,
    creativity: clampCreativity(body.creativity),
    output_format: "png",
  };

  try {
    const prediction = await submitReplicate({ token, owner: "philz1337x", name: "crystal-upscaler", input });
    if (prediction.status === "succeeded" && prediction.output != null) {
      return NextResponse.json({ images: outputToUrls(prediction.output) });
    }
    if (prediction.status === "failed" || prediction.status === "canceled") {
      return bad(502, prediction.error || "Crystal Upscaler mistókst strax");
    }
    return NextResponse.json({ predictionId: prediction.id, status: prediction.status });
  } catch (err) {
    const r = badReplicate(err);
    return bad(r.status, r.error);
  }
}
