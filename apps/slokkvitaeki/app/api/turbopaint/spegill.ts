import { createHash } from "node:crypto";
import { FOTOWEB_VECTOR_PDF_MAX } from "./fotoweb-pick";

// Teikningarnar eru geymdar hjá okkur á Supabase (Agnar 24.12.2026) — safnið er aðeins spurt um blað sem er ekki komið þangað.
// Lyklarnir eru þeir sömu og í slokkvitaeki: netlify/functions/_teikn-spegill.cjs (spegilLykill, myndLykill). Kjarni les
// aðeins; teikn-pdf / teikn-mynd í appinu og tools/teikningar-a-supabase.cjs geyma.

const GEYMSLA = "https://osfdzskyvisifcwyjkuk.supabase.co/storage/v1/object/public/turbopaint/";

export function spegilLykill(slod: string): string {
  const u = new URL(slod);
  let leid = u.pathname;
  try {
    leid = decodeURIComponent(leid);
  } catch {
    /* ógild %-runa: slóðin eins og hún er */
  }
  const nafn = leid.split("/").pop() || "skjal";
  const m = /(\.[A-Za-z0-9]{2,5})$/.exec(nafn);
  const ending = m ? m[1].toLowerCase() : "";
  const stofn =
    (m ? nafn.slice(0, -m[1].length) : nafn)
      .replace(/[æÆ]/g, "ae")
      .replace(/[ðÐ]/g, "d")
      .replace(/[þÞ]/g, "th")
      .replace(/[öÖ]/g, "o")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9._-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 80) || "skjal";
  const taeting = createHash("sha1")
    .update(u.hostname + u.pathname)
    .digest("hex")
    .slice(0, 10);
  return `teikn-spegill/${u.hostname}/${stofn}-${taeting}${ending}`;
}

export function myndLykill(slod: string): string {
  const l = spegilLykill(slod);
  const i = l.lastIndexOf("/");
  return `${l.slice(0, i)}/mynd/${l.slice(i + 1).replace(/\.info$/, "")}.jpg`;
}

/** Hvaða eintak á að svara beiðninni? `prefer` eins og fetch-plan les það. */
export function eintakFyrir(slod: string, prefer: string | null): { lykill: string; nafn: string } | null {
  const u = new URL(slod);
  if (u.hostname.endsWith(".supabase.co")) return null;
  let nafn = u.pathname.split("/").pop() || "teikning";
  try {
    nafn = decodeURIComponent(nafn);
  } catch {
    /* sama */
  }
  if (!/\.info$/i.test(nafn)) return { lykill: spegilLykill(slod), nafn };
  const hreint = nafn.replace(/\.info$/i, "");
  // Sama röð og fotowebDownloadOrder: PDF kemur sem frumrit nema beðið sé um mynd, skönnun sem JPEG nema beðið sé um TIF.
  const frumrit = prefer === "tif" || prefer === "original" || (/\.pdf$/i.test(hreint) && prefer !== "image");
  if (prefer === "tif" && !/\.tiff?$/i.test(hreint)) return null;
  return frumrit ? { lykill: spegilLykill(slod), nafn: hreint } : { lykill: myndLykill(slod), nafn: hreint.replace(/\.[a-z]+$/i, "") + ".jpg" };
}

export async function saekjaEintak(slod: string, prefer: string | null, ms = 5000): Promise<{ svar: Response; nafn: string } | null> {
  const e = eintakFyrir(slod, prefer);
  if (!e) return null;
  // Skannað PDF skjalasafnsins er ein risamynd: JPEG-ið fer á borðið nema beðið sé um frumritið (fotowebDownloadOrder).
  const skannadPdf = (r: Response) => !prefer && /\.pdf\.info$/i.test(new URL(slod).pathname) && Number(r.headers.get("content-length") || 0) > FOTOWEB_VECTOR_PDF_MAX;
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    const svar = await fetch(GEYMSLA + e.lykill, { signal: ac.signal });
    if (svar.status === 200 && svar.body && !skannadPdf(svar)) return { svar, nafn: e.nafn };
    await svar.body?.cancel();
    if (svar.status === 200) return await saekjaEintak(slod, "image", ms);
  } catch {
    /* geymslan svarar ekki: safnið er varaleiðin */
  } finally {
    clearTimeout(t);
  }
  return null;
}
