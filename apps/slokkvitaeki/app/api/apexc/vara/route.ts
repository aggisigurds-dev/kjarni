// Apex Constructions: les heiti, mynd og verð úr hlekk á vöru. GET ?url=https://…
// Skilar aðeins { heiti, mynd, verd, verslun }, aldrei innihaldi síðunnar né hvers vegna lesturinn brást.
// Svarar síðunni sjálfri. Hausinn x-apexc-key er borinn undir sömu reglur og töflurnar nota.
import { NextResponse } from "next/server";
import { maOpna } from "../../../kjarni/apex-constructions/lib/gagnalag";
import { leyfdSlod, saekjaSidu } from "../../../kjarni/apex-constructions/lib/vefsokn";
import { lesaVorusidu, verslunSlodar } from "../../../kjarni/apex-constructions/lib/vorulestur";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

const svar = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET(q: Request) {
  if (q.headers.get("sec-fetch-site") !== "same-origin") return svar({ villa: "Ekki leyft" }, 403);
  let u: URL;
  try { u = new URL(new URL(q.url).searchParams.get("url") ?? ""); } catch { return svar({ villa: "Þetta er ekki hlekkur" }, 400); }
  if (!leyfdSlod(u)) return svar({ villa: "Þetta er ekki hlekkur" }, 400);
  if (!(await maOpna(q.headers.get("x-apexc-key")).catch(() => false))) return svar({ villa: "Ekki leyft" }, 403);
  try {
    const s = await saekjaSidu(u.href);
    return svar(lesaVorusidu(s.html, s.slod));
  } catch {
    return svar({ heiti: null, mynd: null, verd: null, verslun: verslunSlodar(u.href) });
  }
}
