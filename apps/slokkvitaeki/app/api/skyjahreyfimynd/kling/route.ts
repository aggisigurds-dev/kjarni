import { NextRequest, NextResponse } from "next/server";
import { badReplicate, outputToUrls, submitReplicate } from "@/app/api/_lib/replicateAsync";
import { isOwnStorageUrl } from "../../_lib/storageUrl";

// Skýjahreyfimynd → Kling 2.1 — kwaivgi/kling-v2.1 á Replicate.
// Premium i2v fyrir cinematic gæði. Kostar ~$0.28/myndband, tekur 1–3 mín.
// Async-mynstur eins og Wan: submit → predictionId → client pollar.
//
// Sama leið þjónar þriðju vélinni, Kling 4.0 (`gerd`: "v4-flash" eða "v4").
// Hún tekur hvorki negative_prompt né cfg_scale og hlutfallið fylgir
// upphafsmyndinni. Verð: Flash $0.094/sek; 4.0 $0.157/sek (720p), $0.235/sek (1080p).
//
// ATH: Kling exposar EKKI disable_safety_checker í schema — Kuaishou-filter
// keyrir server-side og er ekki slökkvanlegur frá okkar hlið.

export const maxDuration = 30;

const ASPECT_RATIOS = ["16:9", "9:16", "1:1"];
const DURATIONS = [5, 10];
// Kling 4.0: 3–20 sek (Flash) eða 3–30 sek (4.0), það sem líkönin leyfa.
const V4_MIN_SEK = 3;

function bad(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

function clampNumber(n: unknown, fallback: number, min: number, max: number): number {
  const num = typeof n === "number" ? n : fallback;
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export async function POST(req: NextRequest) {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return bad(500, "REPLICATE_API_TOKEN vantar í umhverfisbreytur — sjá Vercel Settings → Environment Variables.");
  }

  let body: {
    prompt?: string;
    negativePrompt?: string;
    duration?: number;
    aspectRatio?: string;
    cfgScale?: number;
    image?: string;
    gerd?: string;
    upplausn?: string;
  };
  try {
    body = await req.json();
  } catch {
    return bad(400, "Ógilt JSON");
  }

  const prompt = body.prompt?.trim();
  if (!prompt) return bad(400, "prompt vantar");
  if (typeof body.image !== "string" || !isOwnStorageUrl(body.image)) {
    return bad(400, "image vantar");
  }

  const gerd = body.gerd === "v4" || body.gerd === "v4-flash" ? body.gerd : "v2";
  const full = gerd === "v4";
  const flash = gerd === "v4-flash";
  let input: Record<string, unknown>;
  if (gerd === "v2") {
    const duration = DURATIONS.includes(body.duration ?? 5) ? body.duration : 5;
    input = {
      prompt,
      start_image: body.image,
      negative_prompt: body.negativePrompt || "",
      duration,
      aspect_ratio: ASPECT_RATIOS.includes(body.aspectRatio || "") ? body.aspectRatio : "16:9",
      cfg_scale: clampNumber(body.cfgScale, 0.5, 0, 1),
    };
  } else {
    input = {
      prompt,
      start_image: body.image,
      duration: Math.round(clampNumber(body.duration, 5, V4_MIN_SEK, full ? 30 : 20)),
    };
    // Flash skilar alltaf 720p og á engan resolution-reit.
    if (full) input.resolution = body.upplausn === "1080p" ? "1080p" : "720p";
  }

  try {
    const prediction = await submitReplicate({
      token,
      owner: "kwaivgi",
      name: full ? "kling-v4.0" : flash ? "kling-v4-flash" : "kling-v2.1",
      input,
    });
    if (prediction.status === "succeeded" && prediction.output != null) {
      return NextResponse.json({ videos: outputToUrls(prediction.output) });
    }
    if (prediction.status === "failed" || prediction.status === "canceled") {
      return bad(502, prediction.error || "Kling mistókst strax");
    }
    return NextResponse.json({ predictionId: prediction.id, status: prediction.status });
  } catch (err) {
    const r = badReplicate(err);
    return bad(r.status, r.error);
  }
}
