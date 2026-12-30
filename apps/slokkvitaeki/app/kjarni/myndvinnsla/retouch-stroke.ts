/** Hrein strokureikning lagfæringarburstanna (prófuð í node). */

export type Pixel = { x: number; y: number };

/** Punktar með jöfnu millibili á línunni frá `from` til `to`. `carry` er vegalengdin
 *  frá síðasta punkti í lok fyrri línu, svo bilið helst jafnt yfir margar hreyfingar. */
export function dabPoints(from: Pixel, to: Pixel, spacing: number, carry: number): { points: Pixel[]; carry: number } {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const points: Pixel[] = [];
  let at = spacing - carry;
  while (at <= length && length > 0) {
    points.push({ x: from.x + ((to.x - from.x) * at) / length, y: from.y + ((to.y - from.y) * at) / length });
    at += spacing;
  }
  return { points, carry: length - (at - spacing) };
}
