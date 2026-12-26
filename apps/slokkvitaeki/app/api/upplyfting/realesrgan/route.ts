import { NextRequest, NextResponse } from "next/server";
import { badReplicate, outputToUrls, runReplicate } from "@/app/api/_lib/replicate";
import { isOwnStorageUrl } from "../../_lib/storageUrl";

// Real-ESRGAN — nightmareai/real-esrgan (opinbert Replicate-líkan).
// https://replicate.com/nightmareai/real-esrgan
// GitHub: xinntao/Real-ESRGAN. Skerpir ALLA rammann. face_enhance er GFPGAN
// ofanálag og fer AÐEINS í gang ef kallað er með faceEnhance: true.

export const maxDuration = 60;

const SCALES = [2, 4] as const;

function bad(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

export async function POST(req: NextRequest) {
  const functionStart = Date.now();
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return bad(500, "REPLICATE_API_TOKEN vantar í umhverfisbreytur — sjá Vercel Settings → Environment Variables.");
  }

  let body: { image?: string; scale?: number; faceEnhance?: boolean };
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
    scale: SCALES.includes(body.scale as (typeof SCALES)[number]) ? body.scale : 2,
    face_enhance: body.faceEnhance === true,
  };

  try {
    const output = await runReplicate({
      token,
      owner: "nightmareai",
      name: "real-esrgan",
      input,
      functionStart,
      budgetMs: 55_000,
    });
    return NextResponse.json({ images: outputToUrls(output) });
  } catch (err) {
    const r = badReplicate(err);
    return bad(r.status, r.error);
  }
}
