import type { Point } from './reshape';

/** Hringur utan um eitt auga, í mynddílum. */
export type EyeSpot = { x: number; y: number; radius: number };

/** Augnkrókar í MediaPipe-andlitsnetinu: [innri/ytri krókur] fyrir hvort auga. */
const EYE_CORNERS: ReadonlyArray<readonly [number, number]> = [[33, 133], [362, 263]];

/** Augun í greindum andlitum sem hringir í mynddílum. Hringurinn nær yfir allt augað, svo
 * rauður bjarmi utan sjáaldursins næst líka; húð í kring sleppur vegna rauðleikamarksins. */
export function eyeSpots(faces: Point[][], width: number, height: number): EyeSpot[] {
  const spots: EyeSpot[] = [];
  for (const face of faces) {
    for (const [a, b] of EYE_CORNERS) {
      const p = face[a];
      const q = face[b];
      if (!p || !q) continue;
      const span = Math.hypot((q.x - p.x) * width, (q.y - p.y) * height);
      if (span < 4) continue;
      spots.push({ x: ((p.x + q.x) / 2) * width, y: ((p.y + q.y) / 2) * height, radius: span * 0.55 });
    }
  }
  return spots;
}

/** Hve rauður díllinn er: 0 = ekki rautt auga, 1 = greinilega rautt. Rauð augu eru
 * mettað rautt (rauða rásin nærri tvöföld á við hinar eða meira); húð og augnhvarmar ná því ekki. */
export function redness(r: number, g: number, b: number): number {
  if (r < 70) return 0;
  const ratio = r / Math.max(1, (g + b) / 2);
  return Math.min(1, Math.max(0, (ratio - 1.8) / 0.5));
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
