import { NextRequest, NextResponse } from "next/server";
import { badReplicate, outputToUrls, submitReplicate } from "@/app/api/_lib/replicateAsync";
import { isAllowedLoraUrl, isLoraPresetId, resolveLoraInput } from "@/app/kjarni/artcraft/skyjahreyfi-v2/lora";
import { isOwnStorageUrl } from "../_lib/storageUrl";

// Skýjahreyfi V2 — Wan 2.2 i2v á Replicate með LoRA og fleiri stillingum.
// Þetta líkan er sagt „~30s per generation" á vefnum en með cold start getur
// það tekið 5+ mínútur — of lengi fyrir eitt sync Vercel-fall. Þess vegna
// notum við async-mynstrið (submit → prediction id → client pollar status):
//   POST /api/skyjahreyfi-v2        → {predictionId} eða {videos: [...]}
//   GET  /api/skyjahreyfi-v2/status?id=... → {status, videos?, error?}

export const maxDuration = 30; // Prefer: wait=5 + schema fetch; þarf ekki meira.

const RESOLUTIONS = ["480p", "720p"];
const ASPECT_RATIOS = ["16:9", "9:16", "1:1"];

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
    numFrames?: number;
    framesPerSecond?: number;
    seed?: number;
    resolution?: string;
    aspectRatio?: string;
    disableSafetyChecker?: boolean;
    interpolateOutput?: boolean;
    goFast?: boolean;
    sampleShift?: number;
    loraPreset?: string;
    loraScale?: number;
    loraScale2?: number;
    customLoraHigh?: string;
    customLoraLow?: string;
    image?: string;
    lastImage?: string;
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

  const input: Record<string, unknown> = {
    prompt,
    image: body.image,
    negative_prompt: body.negativePrompt || "",
    // Schema wan-2.2-i2v-fast: num_frames 81–121, frames_per_second 5–30.
    num_frames: clampNumber(body.numFrames, 81, 81, 121),
    frames_per_second: clampNumber(body.framesPerSecond, 16, 5, 30),
    resolution: RESOLUTIONS.includes(body.resolution || "") ? body.resolution : "720p",
    aspect_ratio: ASPECT_RATIOS.includes(body.aspectRatio || "") ? body.aspectRatio : "16:9",
    disable_safety_checker: body.disableSafetyChecker === true,
    interpolate_output: body.interpolateOutput === true,
    // Replicate-dæmi nota go_fast: true + 480p — það er ~600 kB á 5 sek.
    go_fast: body.goFast === true,
    sample_shift: clampNumber(body.sampleShift, 12, 1, 20),
  };
  if (body.loraPreset === "custom") {
    const high = typeof body.customLoraHigh === "string" ? body.customLoraHigh.trim() : "";
    const low = typeof body.customLoraLow === "string" ? body.customLoraLow.trim() : "";
    if (high && !isAllowedLoraUrl(high)) {
      return bad(400, "HIGH LoRA-slóð er ógild — aðeins HuggingFace .safetensors");
    }
    if (low && !isAllowedLoraUrl(low)) {
      return bad(400, "LOW LoRA-slóð er ógild — aðeins HuggingFace .safetensors");
    }
    if (!high && !low) {
      return bad(400, "Límdu a.m.k. eina LoRA-slóð eða veldu tilbúið par");
    }
  }
  const lora = resolveLoraInput({
    preset: isLoraPresetId(body.loraPreset) ? body.loraPreset : "lightx2v",
    customHigh: body.customLoraHigh,
    customLow: body.customLoraLow,
    scale: body.loraScale,
    scale2: body.loraScale2,
  });
  Object.assign(input, lora);
  // Valfrjáls lokarammi: myndbandið endar á þessari mynd (fer þá eitthvert
  // nýtt í stað þess að snúa aftur að upphafinu).
  if (typeof body.lastImage === "string" && isOwnStorageUrl(body.lastImage)) input.last_image = body.lastImage;
  if (typeof body.seed === "number" && body.seed >= 0) input.seed = Math.trunc(body.seed);

  try {
    const prediction = await submitReplicate({
      token,
      owner: "wan-video",
      name: "wan-2.2-i2v-fast",
      input,
    });
    // Ef warm model klárar innan Prefer: wait=5, erum við strax búin.
    if (prediction.status === "succeeded" && prediction.output != null) {
      return NextResponse.json({ videos: outputToUrls(prediction.output) });
    }
    if (prediction.status === "failed" || prediction.status === "canceled") {
      return bad(502, prediction.error || "Wan 2.2 mistókst strax");
    }
    // Annars segjum við client-inu að pollea status route-ið.
    return NextResponse.json({ predictionId: prediction.id, status: prediction.status });
  } catch (err) {
    const r = badReplicate(err);
    return bad(r.status, r.error);
  }
}
