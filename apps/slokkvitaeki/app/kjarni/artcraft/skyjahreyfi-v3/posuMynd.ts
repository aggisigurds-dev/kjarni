/** Skýjahreyfi V3: kyrrmynd af SÖMU manneskju í valinni pósu, notuð sem lokarammi búts.
 *
 * Wan 2.2 i2v tekur ekki beinagrind, en hraðlíkanið virðir `last_image`. Pósan fer því
 * í gegnum myndbreytingarlíkan (eitt greitt kall, /api/breyta/pruna) og útkoman verður
 * lokaramminn. Vafrahluti: hreinu föllin eru í posur.ts og beinagrindTeikning.ts. */

import { DEFAULT_POSU_VEL, type PosuVel } from "../breyta/editQuality";
import { uploadForReplicate } from "../uploadToStorage";
import { teikning, type Festa } from "./beinagrindTeikning";
import { fyrirmaeliFyrirPosu, type Posa } from "./posur";

async function myndStaerd(blob: Blob): Promise<{ bitmap: ImageBitmap; breidd: number; haed: number }> {
  const bitmap = await createImageBitmap(blob);
  return { bitmap, breidd: bitmap.width, haed: bitmap.height };
}

function semPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Gat ekki vistað mynd."))), "image/png"),
  );
}

/** Beinagrind pósunnar sem mynd í sömu hlutföllum og upphafsramminn: ljós strik á svörtu,
 * hægri hlið í öðrum lit en vinstri, eins og liðamótakort sem myndlíkön eru þjálfuð á.
 * `festa` (í pixlum rammans) heldur beinagrindinni í sömu stærð og stað og manneskjan er. */
export async function beinagrindarMynd(posa: Posa, breidd: number, haed: number, festa?: Festa | null): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = breidd;
  canvas.height = haed;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Gat ekki teiknað beinagrind.");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, breidd, haed);
  const t = teikning(posa.lidir, breidd, haed, undefined, festa);
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(4, Math.min(breidd, haed) * 0.018);
  const litir = { midja: "#ffffff", v: "#35d07f", h: "#ff8a3d" } as const;
  for (const s of t.strik) {
    ctx.strokeStyle = litir[s.hlid];
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(t.hofud.x, t.hofud.y, t.hofud.r, 0, Math.PI * 2);
  ctx.fill();
  return semPng(canvas);
}

/** Sker og skalar `mynd` í nákvæmlega `breidd` × `haed` (fyllir rammann, miðjað): líkanið
 * skilar um 1 MP í sömu hlutföllum, en lokaramminn á að vera jafn stór og upphafsramminn. */
async function iStaerd(mynd: Blob, breidd: number, haed: number): Promise<Blob> {
  const { bitmap } = await myndStaerd(mynd);
  try {
    if (bitmap.width === breidd && bitmap.height === haed) return mynd;
    const canvas = document.createElement("canvas");
    canvas.width = breidd;
    canvas.height = haed;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Gat ekki skalað pósumyndina.");
    const k = Math.max(breidd / bitmap.width, haed / bitmap.height);
    const w = bitmap.width * k;
    const h = bitmap.height * k;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, (breidd - w) / 2, (haed - h) / 2, w, h);
    return await semPng(canvas);
  } finally {
    bitmap.close();
  }
}

function iPixlum(festa: Festa | null | undefined, breidd: number, haed: number): Festa | null {
  if (!festa) return null;
  return {
    axl: { x: festa.axl.x * breidd, y: festa.axl.y * haed },
    mjodm: { x: festa.mjodm.x * breidd, y: festa.mjodm.y * haed },
    heill: festa.heill,
  };
}

export type PosuMyndOpts = {
  /** Upphafsrammi bútsins: manneskjan eins og hún er þegar búturinn byrjar. */
  upphaf: Blob;
  /** Undirrituð slóð á `upphaf` í eigin geymslu (þegar hlaðið upp fyrir Wan). */
  upphafUrl: string;
  posa: Posa;
  vel?: PosuVel;
  /** Búkur manneskjunnar á upphafsmyndinni sem hlutfall af rammanum (0–1 á hvorum ási). */
  festa?: Festa | null;
  disableSafetyChecker?: boolean;
  signal?: AbortSignal;
};

/** Eitt greitt kall: skilar pósumyndinni í sömu stærð og upphafsramminn. */
export async function buaTilPosumynd(opts: PosuMyndOpts): Promise<Blob> {
  const vel = opts.vel ?? DEFAULT_POSU_VEL;
  const { bitmap, breidd, haed } = await myndStaerd(opts.upphaf);
  bitmap.close();

  let beinagrind: string | undefined;
  if (vel === "qwen") {
    beinagrind = await uploadForReplicate(await beinagrindarMynd(opts.posa, breidd, haed, iPixlum(opts.festa, breidd, haed)), "reference-images");
  }

  const res = await fetch("/api/breyta/pruna", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: opts.signal,
    body: JSON.stringify({
      image: opts.upphafUrl,
      prompt: fyrirmaeliFyrirPosu(opts.posa),
      posa: { vel, beinagrind },
      disableSafetyChecker: opts.disableSafetyChecker === true,
    }),
  });
  const texti = await res.text();
  let svar: { images?: unknown; error?: unknown } = {};
  try {
    svar = JSON.parse(texti) as typeof svar;
  } catch {
    // ekki JSON: villan er textinn sjálfur
  }
  if (!res.ok) {
    throw new Error(`Pósumynd (${opts.posa.nafn}) mistókst: ${typeof svar.error === "string" ? svar.error : texti || res.status}`);
  }
  const slod = Array.isArray(svar.images) && typeof svar.images[0] === "string" ? svar.images[0] : "";
  if (!slod) throw new Error(`Pósumynd (${opts.posa.nafn}): líkanið skilaði engri mynd.`);
  const myndRes = await fetch(slod, { signal: opts.signal });
  if (!myndRes.ok) throw new Error(`Gat ekki sótt pósumyndina af Replicate (${myndRes.status}).`);
  return iStaerd(await myndRes.blob(), breidd, haed);
}
