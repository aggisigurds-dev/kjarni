import type { Point } from './reshape';

/** Hringur utan um eitt auga, í mynddílum. */
export type EyeSpot = { x: number; y: number; radius: number };

/** Augnkrókar í MediaPipe-andlitsnetinu: [innri/ytri krókur] fyrir hvort auga. */
const EYE_CORNERS: ReadonlyArray<readonly [number, number]> = [[33, 133], [362, 263]];
/** Lithimnur í 478 punkta netinu: [miðja, fjórir punktar á brúninni]. */
const IRISES: ReadonlyArray<readonly [number, readonly number[]]> = [[468, [469, 470, 471, 472]], [473, [474, 475, 476, 477]]];

/** Augun í greindum andlitum sem hringir í mynddílum. Hringurinn fylgir lithimnunni (þar
 * sem rauði bjarminn er), með skekkjumörkum. Hafi netið ekki
 * lithimnupunkta er miðjan milli augnkrókanna notuð. */
export function eyeSpots(faces: Point[][], width: number, height: number): EyeSpot[] {
  const spots: EyeSpot[] = [];
  const far = (p: Point, q: Point) => Math.hypot((q.x - p.x) * width, (q.y - p.y) * height);
  for (const face of faces) {
    if (face.length >= 478) {
      for (const [mid, ring] of IRISES) {
        const center = face[mid];
        const radius = ring.reduce((sum, i) => sum + far(center, face[i]), 0) / ring.length;
        if (radius < 1.5) continue;
        // Rýmra en lithimnan: rauði bjarminn nær oft út að brún hennar og netið skeikar um
        // nokkra díla. Húð innan hringsins sleppur á litnum (sjá redness).
        spots.push({ x: center.x * width, y: center.y * height, radius: radius * 1.6 });
      }
      continue;
    }
    for (const [a, b] of EYE_CORNERS) {
      const p = face[a];
      const q = face[b];
      if (!p || !q) continue;
      const span = far(p, q);
      if (span < 4) continue;
      spots.push({ x: ((p.x + q.x) / 2) * width, y: ((p.y + q.y) / 2) * height, radius: span * 0.35 });
    }
  }
  return spots;
}

const unit = (value: number) => Math.min(1, Math.max(0, value));

/** Hve rauður díllinn er: 0 = ekki rautt auga, 1 = greinilega rautt. Þrennt þarf til:
 * rautt langt yfir hinum rásunum, liturinn hreinn rauður (grænt ≈ blátt) og díllinn bjartur.
 * Brúnt (húð, brún lithimna) er líka „rautt mest“ en þar er grænt langt yfir bláu, og
 * því er sleppt. Dimm, rauðbrún augu eru frekar látin ósnert en að brún augu gráni. */
export function redness(r: number, g: number, b: number): number {
  const top = Math.max(g, b);
  const low = Math.min(g, b);
  if (r < 90 || r <= top) return 0;
  const strong = unit((r / Math.max(1, top) - 1.6) / 0.3);
  // 0 = hreint rautt, plús = í átt að appelsínugulu og brúnu, mínus = í átt að bleiku.
  const hue = (g - b) / (r - low);
  const pure = unit((0.3 - hue) / 0.15) * unit((hue + 0.5) / 0.2);
  const bright = unit((r - 90) / 50);
  return strong * pure * bright;
}

/** Tekur rauða litinn úr augunum í RGBA-gögnum (breytir `data`). Skilar fjölda breyttra díla.
 * Rauða rásin er dregin niður að meðaltali grænnar og blárrar, svo sjáaldrið verður dökkt
 * en glampinn (hvítur, allar rásir háar) helst. */
export function fixRedEyes(data: Uint8ClampedArray, width: number, height: number, spots: readonly EyeSpot[]): number {
  let changed = 0;
  for (const spot of spots) {
    const x0 = Math.max(0, Math.floor(spot.x - spot.radius));
    const x1 = Math.min(width - 1, Math.ceil(spot.x + spot.radius));
    const y0 = Math.max(0, Math.floor(spot.y - spot.radius));
    const y1 = Math.min(height - 1, Math.ceil(spot.y + spot.radius));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const distance = Math.hypot(x - spot.x, y - spot.y) / spot.radius;
        if (distance >= 1) continue;
        const i = (y * width + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // Mjúk brún á hringnum svo engin skörp skil sjáist.
        const amount = redness(r, g, b) * Math.min(1, (1 - distance) / 0.2);
        if (amount <= 0.02) continue;
        const neutral = (g + b) / 2;
        data[i] = Math.round(r + (neutral - r) * amount);
        // Örlítið dekkra: sjáaldur á að vera dökkt, ekki grátt.
        data[i + 1] = Math.round(g * (1 - 0.15 * amount));
        data[i + 2] = Math.round(b * (1 - 0.15 * amount));
        changed++;
      }
    }
  }
  return changed;
}
