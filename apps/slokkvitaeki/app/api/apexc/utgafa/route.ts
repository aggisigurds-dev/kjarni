// Apex Constructions: útgáfan sem er í loftinu. Síðan ber hana saman við sína og sækir sig aftur sé hún orðin gömul.
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ utgafa: process.env.VERCEL_GIT_COMMIT_SHA ?? "" }, { headers: { "Cache-Control": "no-store" } });
}
