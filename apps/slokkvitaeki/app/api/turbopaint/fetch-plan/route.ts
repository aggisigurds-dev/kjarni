import { NextRequest, NextResponse } from "next/server";
import { fotowebDownloadOrder, type FotowebAsset } from "../fotoweb-pick";
import { MAPIS_TEIKNINGA_HOSTS } from "../mapis";
import { saekjaEintak } from "../spegill";

// Proxy fyrir TurboPaint: sækir gólfplan af leyfðum ytri slóðum (CORS bannar
// vafranum að gera það sjálfur). Skilur FotoWeb-permalink skjalasafns
// Reykjavíkur (…/<skrá>.tif.info): les asset-JSON og velur cache-JPEG
// (t.d. 6006 px) á undan ORIGINAL TIF svo síminn frjósi ekki við afþjöppun.
// prefer=tif (skörp skönnun, lib/board/skonnun.ts): AÐEINS TIF-frumritið —
// 415 ef teikningin er ekki skönnuð TIF; aldrei JPEG í staðinn.
// Einnig bein PDF af teikningasöfnum Hafnarfjarðar, Garðabæjar og Kópavogs
// (kortasjár map.is — sjá ../mapis.ts).

export const maxDuration = 60;

const ALLOWED_HOSTS = new Set([
  "skjalasafn.reykjavik.is",
  // Samþykktir uppdrættir byggingarfulltrúa Hafnarfjarðar, Garðabæjar og
  // Kópavogs — beinar PDF-slóðir úr kortasjánum (má líka líma í „Af slóð").
  ...MAPIS_TEIKNINGA_HOSTS,
  // Skrár Gagnalands (landsskrá teikninga, t.d. Hveragerði svf 8716): beinar PDF-slóðir á skrar.gagnaland.is.
  "skrar.gagnaland.is",
  // Eldri teikningar Árborgar (svf 8200) — nýrri blöð Árborgar koma af skrar.gagnaland.is eins og Hveragerði.
  "loftmyndir.arborg.is",
  // Eigin geymsla (Supabase Storage, opna fatan turbopaint): sameinuð blöð og upphlaðnar teikningar sem Teikning-glugginn
  // sýnir þegar — án þessa gat TurboPaint ekki opnað hæð með slíkri mynd (Krókháls 9, 09.11.2026).
  "osfdzskyvisifcwyjkuk.supabase.co",
]);
const MAX_BYTES = 80 * 1024 * 1024;
// Aðeins teikningasnið fara áfram á okkar léni
const OK_TYPES = /^(image\/(jpeg|pjpeg|png|webp|tiff|gif|bmp)|application\/pdf)\b/i;

function bad(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

/** `val`: röð kostsins hjá skjalasafninu; 0 = sá sem beðið var um. teikn-mynd geymir aðeins hann (myndin ber pixla merkjanna). */
function passThrough(upstream: Response, filename: string, val = 0) {
  const headers = new Headers();
  let type = upstream.headers.get("content-type") || "application/octet-stream";
  // Background-task TIF kemur sem octet-stream — merkja rétt eftir endingu.
  if (/octet-stream/i.test(type) && /\.tiff?$/i.test(filename)) type = "image/tiff";
  // Sama með upprunalegt PDF — án réttrar tegundar færi það í TIF-lesarann í vafranum.
  if (/octet-stream/i.test(type) && /\.pdf$/i.test(filename)) type = "application/pdf";
  headers.set("content-type", type);
  headers.set("x-content-type-options", "nosniff");
  headers.set("x-plan-val", String(val));
  if (!/pdf/i.test(type)) headers.set("content-security-policy", "sandbox; default-src 'none'");
  const len = upstream.headers.get("content-length");
  if (len) headers.set("content-length", len);
  headers.set("x-plan-filename", encodeURIComponent(filename));
  headers.set("cache-control", "public, max-age=3600");
  return new Response(upstream.body, { status: 200, headers });
}

// Tímaþak þar til HAUSARNIR koma (ekki á lestur skrárinnar: 10 MB skönnun má taka sinn tíma). Án þess beið opnunin í allt að
// mínútu eftir safni sem svarar ekki, t.d. Hafnarfirði sem lokar á erlenda netþjóna.
async function saekja(url: string, init: RequestInit = {}, ms = 20000): Promise<Response> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ac.signal });
  } finally {
    clearTimeout(t);
  }
}
const LOKAR_ERLENDUM = new Set(["teikningar.hafnarfjordur.is"]);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// FotoWeb "rendition request": Download-hnappurinn á safninu notar þetta flæði
// og það er opið nafnlausum þó bein GET á ORIGINAL skili 404 — POST á
// /fotoweb/services/renditions gefur 202 + Location á background-task sem
// skilar fullu skránni (t.d. 9933px TIF) þegar hún er tilbúin.
async function tryRenditionRequest(base: string, renditionHref: string, filename: string, val = 0) {
  const res = await saekja(`${base}/fotoweb/services/renditions`, {
    method: "POST",
    headers: {
      "content-type": "application/vnd.fotoware.rendition-request+json",
      accept: "application/vnd.fotoware.rendition-response+json",
    },
    body: JSON.stringify({ href: renditionHref }),
  });
  if (res.status !== 202 && res.status !== 200) return null;
  let location = res.headers.get("location");
  if (!location) {
    const body = (await res.json().catch(() => null)) as { href?: string } | null;
    location = body?.href ?? null;
  }
  if (!location) return null;
  const taskUrl = location.startsWith("http") ? location : base + location;
  for (let attempt = 0; attempt < 22; attempt++) {
    if (attempt) await sleep(1500);
    const file = await saekja(taskUrl, { redirect: "follow" });
    if (file.status === 200) {
      const type = file.headers.get("content-type") || "";
      if (/text\/html|json/i.test(type)) continue;
      const len = Number(file.headers.get("content-length") || 0);
      if (len > MAX_BYTES) throw new Error("too-large");
      return passThrough(file, filename, val);
    }
    if (file.status >= 400 && file.status !== 404) return null;
  }
  return null;
}

async function tryFetchFile(url: string, ms?: number) {
  const res = await saekja(url, { redirect: "follow" }, ms);
  if (!res.ok) return null;
  const type = res.headers.get("content-type") || "";
  if (!OK_TYPES.test(type)) return null;
  const len = Number(res.headers.get("content-length") || 0);
  if (len > MAX_BYTES) throw new Error("too-large");
  return res;
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("url");
  if (!raw) return bad(400, "url-breytu vantar");
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return bad(400, "Ógild slóð");
  }
  if (target.protocol !== "https:") return bad(400, "Aðeins https-slóðir");
  if (!ALLOWED_HOSTS.has(target.hostname)) {
    return bad(
      403,
      `Hýsillinn ${target.hostname} er ekki á leyfilistanum (${[...ALLOWED_HOSTS].join(", ")})`
    );
  }

  try {
    // Eintakið okkar á Supabase fyrst; safnið aðeins ef blaðið hefur aldrei verið sótt.
    const okkar = await saekjaEintak(target.href, req.nextUrl.searchParams.get("prefer"));
    if (okkar && (OK_TYPES.test(okkar.svar.headers.get("content-type") || "") || /octet-stream/i.test(okkar.svar.headers.get("content-type") || ""))) return passThrough(okkar.svar, okkar.nafn);

    // FotoWeb-permalink (…/<skrá>.info) → asset-JSON → besta rendition.
    if (target.pathname.endsWith(".info")) {
      const meta = await saekja(target.href, {
        headers: { accept: "application/vnd.fotoware.asset+json" },
        redirect: "follow",
      });
      if (!meta.ok) return bad(502, `Skjalasafnið svaraði ${meta.status} fyrir permalinkinn`);
      const asset = (await meta.json()) as FotowebAsset;
      const base = `${target.protocol}//${target.host}`;

      // JPEG (≈6000 px) á undan ORIGINAL TIF (≈10000 px / 70 MP).
      // Fullt TIF afþjappað í vafranum frysti innflutninginn á síma.
      const prefer = req.nextUrl.searchParams.get("prefer");
      const preferImage = prefer === "image";
      const preferOriginal = prefer === "original";   // „Há gæði": upprunalega skönnunin / TIF á undan cache-JPEG
      const preferTif = prefer === "tif";             // skörp skönnun: TIF-frumritið eitt, aldrei JPEG í staðinn
      const rod = fotowebDownloadOrder(asset, target.pathname, { preferImage, preferOriginal, preferTif });
      if (preferTif && !rod.length) return bad(415, "Teikningin er ekki skönnuð TIF");
      for (const [val, cand] of rod.entries()) {
        const href = cand.href.startsWith("http") ? cand.href : base + cand.href;
        if (cand.kind === "original") {
          try {
            const full = await tryRenditionRequest(base, cand.href, cand.name, val);
            if (full) return full;
          } catch (err) {
            if (err instanceof Error && err.message === "too-large") throw err;
          }
        }
        const res = await tryFetchFile(href);
        if (res) return passThrough(res, cand.name, val);
      }
      return bad(502, "Fann enga sækjanlega útgáfu af skránni á permalinkinum");
    }

    // Bein skráaslóð á leyfðum hýsli.
    const res = await tryFetchFile(target.href, LOKAR_ERLENDUM.has(target.hostname) ? 4000 : undefined);
    if (!res) return bad(502, "Slóðin skilaði ekki mynd eða PDF");
    return passThrough(res, target.pathname.split("/").pop() || "teikning");
  } catch (err) {
    if (err instanceof Error && err.message === "too-large") {
      return bad(413, "Skráin er stærri en 80 MB");
    }
    return bad(502, "Gat ekki sótt af slóðinni");
  }
}
