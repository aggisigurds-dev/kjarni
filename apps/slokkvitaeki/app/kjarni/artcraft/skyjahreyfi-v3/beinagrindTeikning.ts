/** Skýjahreyfi V3: teikning beinagrindar úr liðamótum pósu.
 *
 * Sama rúmfræðin þjónar smámyndinni í galleríinu (SVG, sjá Beinagrind.tsx) og
 * beinagrindarmyndinni sem Qwen-vélin fær með (canvas, sjá posuMynd.ts).
 * Hrein föll, prófuð í node; flytur aðeins inn tegundir. */

import type { GreindLidamot, Lidamot } from "./posuMatcher";

export type Strik = { x1: number; y1: number; x2: number; y2: number; hlid: "midja" | "v" | "h" };
export type Teikning = { strik: Strik[]; hofud: { x: number; y: number; r: number } };

// Röð liðamóta: hofud 0, vAxl 1, hAxl 2, vOln 3, hOln 4, vUln 5, hUln 6,
// vMjodm 7, hMjodm 8, vHne 9, hHne 10, vOkkli 11, hOkkli 12.
const UTLIMIR: ReadonlyArray<readonly [number, number, "v" | "h"]> = [
  [2, 4, "h"],
  [4, 6, "h"],
  [8, 10, "h"],
  [10, 12, "h"],
  [1, 3, "v"],
  [3, 5, "v"],
  [7, 9, "v"],
  [9, 11, "v"],
];

/** Hvar búkur manneskjunnar er á upphafsmyndinni, í hnitum rammans sem teiknað er í.
 * Með því heldur beinagrindin sömu stærð og stað og manneskjan: mynd sem er skorin við læri
 * fær beinagrind sem er líka skorin við læri, í stað þess að allur líkaminn sé þjappaður inn. */
export type Festa = {
  axl: { x: number; y: number };
  mjodm: { x: number; y: number };
  /** Sást allur líkaminn (ökkli) á upphafsmyndinni? Þá má pósan ekki lenda utan rammans. */
  heill: boolean;
};

/** Festa úr greindum liðamótum (sömu röð og LIDIR), sköluð með `kx`/`ky` yfir í rammann.
 * null ef axlir eða mjaðmir sjást ekki: þá er engin leið að vita stærðina. */
export function festaUrLidamotum(lidir: GreindLidamot, kx = 1, ky = 1): Festa | null {
  const [vAxl, hAxl, vMjodm, hMjodm] = [lidir[1], lidir[2], lidir[7], lidir[8]];
  if (!vAxl || !hAxl || !vMjodm || !hMjodm) return null;
  const axl = { x: ((vAxl[0] + hAxl[0]) / 2) * kx, y: ((vAxl[1] + hAxl[1]) / 2) * ky };
  const mjodm = { x: ((vMjodm[0] + hMjodm[0]) / 2) * kx, y: ((vMjodm[1] + hMjodm[1]) / 2) * ky };
  if (Math.hypot(axl.x - mjodm.x, axl.y - mjodm.y) < 1e-6) return null;
  return { axl, mjodm, heill: Boolean(lidir[11] || lidir[12]) };
}

/** Leggur beinagrindina inn í ramma `breidd` × `haed` með spássíu, án þess að aflaga hana:
 * sami kvarði á báðum ásum, miðjuð. Hægri hliðin er teiknuð fyrst svo sú vinstri liggi ofan á.
 * Með `festa` er búkurinn í staðinn jafn langur og á sama stað og á upphafsmyndinni, og það
 * sem lendir utan rammans er einfaldlega ekki í mynd. Sæist allur líkaminn á upphafsmyndinni
 * og pósan kæmist ekki fyrir þannig, er hún lögð inn í rammann eins og án festu. */
export function teikning(lidir: Lidamot, breidd: number, haed: number, spassia = 0.12, festa?: Festa | null): Teikning {
  let x0 = Number.POSITIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (const [x, y] of lidir) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const axlir = Math.hypot(lidir[1][0] - lidir[2][0], lidir[1][1] - lidir[2][1]);
  const bukur = Math.hypot(
    (lidir[1][0] + lidir[2][0] - lidir[7][0] - lidir[8][0]) / 2,
    (lidir[1][1] + lidir[2][1] - lidir[7][1] - lidir[8][1]) / 2,
  );
  // Höfuðið er hringur um höfuðpunktinn; radíusinn fylgir búknum svo hann haldist í hliðarmynd.
  const r0 = Math.max(axlir * 0.42, bukur * 0.17);
  x0 = Math.min(x0, lidir[0][0] - r0);
  x1 = Math.max(x1, lidir[0][0] + r0);
  y0 = Math.min(y0, lidir[0][1] - r0);
  y1 = Math.max(y1, lidir[0][1] + r0);

  const innri = 1 - 2 * spassia;
  let kvardi = Math.min((breidd * innri) / Math.max(x1 - x0, 1e-6), (haed * innri) / Math.max(y1 - y0, 1e-6));
  let dx = (breidd - (x1 - x0) * kvardi) / 2 - x0 * kvardi;
  let dy = (haed - (y1 - y0) * kvardi) / 2 - y0 * kvardi;
  if (festa && bukur > 1e-6) {
    const k = Math.hypot(festa.axl.x - festa.mjodm.x, festa.axl.y - festa.mjodm.y) / bukur;
    // Miðja búksins í pósunni lendir á miðju búksins á upphafsmyndinni.
    const mx = (lidir[1][0] + lidir[2][0] + lidir[7][0] + lidir[8][0]) / 4;
    const my = (lidir[1][1] + lidir[2][1] + lidir[7][1] + lidir[8][1]) / 4;
    const fx = (festa.axl.x + festa.mjodm.x) / 2 - mx * k;
    const fy = (festa.axl.y + festa.mjodm.y) / 2 - my * k;
    const innan = x0 * k + fx >= 0 && x1 * k + fx <= breidd && y0 * k + fy >= 0 && y1 * k + fy <= haed;
    if (innan || !festa.heill) {
      kvardi = k;
      dx = fx;
      dy = fy;
    }
  }
  const p = (i: number) => ({ x: lidir[i][0] * kvardi + dx, y: lidir[i][1] * kvardi + dy });
  const mid = (a: number, b: number) => ({ x: (p(a).x + p(b).x) / 2, y: (p(a).y + p(b).y) / 2 });

  const axl = mid(1, 2);
  const mjodm = mid(7, 8);
  const hofud = p(0);
  const strik: Strik[] = [];
  const baeta = (a: { x: number; y: number }, b: { x: number; y: number }, hlid: Strik["hlid"]) =>
    strik.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, hlid });
  for (const [a, b, hlid] of UTLIMIR.filter((u) => u[2] === "h")) baeta(p(a), p(b), hlid);
  baeta(p(1), p(2), "midja");
  baeta(p(7), p(8), "midja");
  baeta(axl, mjodm, "midja");
  baeta(axl, hofud, "midja");
  for (const [a, b, hlid] of UTLIMIR.filter((u) => u[2] === "v")) baeta(p(a), p(b), hlid);
  return { strik, hofud: { ...hofud, r: r0 * kvardi } };
}
