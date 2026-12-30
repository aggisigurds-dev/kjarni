/** Aðdráttur á sviðinu. `x` og `y` eru hliðrun myndarinnar frá miðju sviðsins í skjápixlum;
 *  `z` er stækkunin (1 = myndin passar í sviðið). */
export type View = { z: number; x: number; y: number };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 8;
export const HOME: View = { z: 1, x: 0, y: 0 };

/** Heldur stækkun innan marka og myndinni innan sviðsins: við 1× er hún alltaf í miðju. */
export function clampView(view: View, width: number, height: number): View {
  const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.z));
  const reachX = (z - 1) * width / 2;
  const reachY = (z - 1) * height / 2;
  return {
    z,
    x: Math.min(reachX, Math.max(-reachX, view.x)),
    y: Math.min(reachY, Math.max(-reachY, view.y)),
  };
}

/** Stækkar um `factor` þannig að punkturinn (px, py), mældur frá miðju sviðsins, haldist kyrr. */
export function zoomAt(view: View, factor: number, px: number, py: number, width: number, height: number): View {
  const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.z * factor));
  const ratio = z / view.z;
  return clampView({ z, x: px - (px - view.x) * ratio, y: py - (py - view.y) * ratio }, width, height);
}

/** Stærsta stærð sem heldur hlutföllum myndar innan sviðsins. */
export function fitInside(aspect: number, width: number, height: number) {
  if (width <= 0 || height <= 0 || !(aspect > 0)) return { width: 0, height: 0 };
  return width / height > aspect
    ? { width: Math.round(height * aspect), height: Math.round(height) }
    : { width: Math.round(width), height: Math.round(width / aspect) };
}
