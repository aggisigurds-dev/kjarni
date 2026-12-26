import { NextRequest, NextResponse } from "next/server";
import { badReplicate, outputToUrls } from "@/app/api/_lib/replicateAsync";
import { buildWanI2vJob, submitWanI2vJob, type WanI2vRequest } from "@/app/api/_lib/wanI2v";

// Skýjahreyfimynd — mynd → myndband. Sjálfgefið er fullt Wan 2.2 A14B
// (ekki Pruna i2v-fast sem þjappar 720p niður í ~1 MB).

export const maxDuration = 30;

function bad(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

export async function POST(req: NextRequest) {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return bad(500, "REPLICATE_API_TOKEN vantar í umhverfisbreytur — sjá Vercel Settings → Environment Variables.");
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return bad(400, "Ógilt JSON");
  }

  const built = buildWanI2vJob(body as WanI2vRequest);
  if (!built.ok) return bad(built.status, built.error);

  try {
    const prediction = await submitWanI2vJob(token, built.job);
    if (prediction.status === "succeeded" && prediction.output != null) {
      return NextResponse.json({ videos: outputToUrls(prediction.output) });
    }
    if (prediction.status === "failed" || prediction.status === "canceled") {
      return bad(502, prediction.error || "Wan 2.2 mistókst strax");
    }
    return NextResponse.json({ predictionId: prediction.id, status: prediction.status });
  } catch (err) {
    const r = badReplicate(err);
    return bad(r.status, r.error);
  }
}
