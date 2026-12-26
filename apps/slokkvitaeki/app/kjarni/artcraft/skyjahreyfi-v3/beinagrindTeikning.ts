/** Skýjahreyfi V3: teikning beinagrindar úr liðamótum pósu.
 *
 * Sama rúmfræðin þjónar smámyndinni í galleríinu (SVG, sjá Beinagrind.tsx) og
 * beinagrindarmyndinni sem Qwen-vélin fær með (canvas, sjá posuMynd.ts).
 * Hrein föll, prófuð í node; flytur aðeins inn tegundir. */

import type { Lidamot } from "./posuMatcher";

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

/** Leggur beinagrindina inn í ramma `breidd` × `haed` með spássíu, án þess að aflaga hana:
 * sami kvarði á báðum ásum, miðjuð. Hægri hliðin er teiknuð fyrst svo sú vinstri liggi ofan á. */
export function teikning(lidir: Lidamot, breidd: number, haed: number, spassia = 0.12): Teikning {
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
  const kvardi = Math.min((breidd * innri) / Math.max(x1 - x0, 1e-6), (haed * innri) / Math.max(y1 - y0, 1e-6));
  const dx = (breidd - (x1 - x0) * kvardi) / 2 - x0 * kvardi;
  const dy = (haed - (y1 - y0) * kvardi) / 2 - y0 * kvardi;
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
