import { NextRequest, NextResponse } from "next/server";
import { badReplicate, outputToUrls, runReplicate } from "@/app/api/_lib/replicate";
import { isOwnStorageUrl } from "../../_lib/storageUrl";

// Recraft Crisp Upscale — recraft-ai/recraft-crisp-upscale (opinbert).
// https://replicate.com/recraft-ai/recraft-crisp-upscale
// ~$0,006 / mynd. Ekkert stillanlegt, skerpir alla rammann.

export const maxDuration = 60;

function bad(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

export async function POST(req: NextRequest) {
  const functionStart = Date.now();
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return bad(500, "REPLICATE_API_TOKEN vantar í umhverfisbreytur — sjá Vercel Settings → Environment Variables.");
  }

  let body: { image?: string };
  try {
    body = await req.json();
  } catch {
    return bad(400, "Ógilt JSON");
  }

  if (typeof body.image !== "string" || !isOwnStorageUrl(body.image)) {
    return bad(400, "image vantar");
  }

  try {
    const output = await runReplicate({
      token,
      owner: "recraft-ai",
      name: "recraft-crisp-upscale",
      input: { image: body.image },
      functionStart,
      budgetMs: 55_000,
    });
    return NextResponse.json({ images: outputToUrls(output) });
  } catch (err) {
    const r = badReplicate(err);
    return bad(r.status, r.error);
  }
}
