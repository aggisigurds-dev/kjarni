/**
 * Lining one part up against another — the move bar's "Align to".
 *
 * Works on world-space boxes, so it needs no multi-select and no geometry: the
 * target's longest side is taken as its centre-line (a pipe's length).
 *   coaxial — onto that centre-line; the shared axis is left alone so the part
 *             can still be slid along it.
 *   inside  — coaxial and centred along it too: a pipe in a pipe.
 *   end     — coaxial and butted against the target's nearer end.
 */

export type AlignHow = 'coaxial' | 'inside' | 'end';

export interface AlignBox {
  min: readonly number[];
  max: readonly number[];
}

const centre = (box: AlignBox, i: number) => (box.min[i] + box.max[i]) / 2;

/** The axis (0 x, 1 y, 2 z) a box is longest along. */
export function longestAxis(box: AlignBox): 0 | 1 | 2 {
  const span = [0, 1, 2].map((i) => box.max[i] - box.min[i]);
  return span[0] >= span[1] && span[0] >= span[2] ? 0 : span[1] >= span[2] ? 1 : 2;
}

/** How far to move `box` (mm, x y z) to line it up against `target`. */
export function alignDelta(box: AlignBox, target: AlignBox, how: AlignHow): { x: number; y: number; z: number } {
  const axis = longestAxis(target);
  const d = [0, 1, 2].map((i) => (i === axis ? 0 : centre(target, i) - centre(box, i)));
  if (how === 'inside') d[axis] = centre(target, axis) - centre(box, axis);
  if (how === 'end') {
    d[axis] =
      centre(box, axis) < centre(target, axis)
        ? target.min[axis] - box.max[axis]
        : target.max[axis] - box.min[axis];
  }
  return { x: d[0], y: d[1], z: d[2] };
}

export interface TubeSpec {
  /** Outside diameter, mm. */
  outer: number;
  /** Inside diameter, mm — 0 for a solid rod. */
  bore: number;
}

export interface FitNote {
  text: string;
  /** false = the thinner one does not go into the bore — shown as a warning. */
  fits: boolean;
}

/**
 * One line on whether the thinner of two tubes fits the bore of the thicker,
 * or null when neither has a bore to go into.
 */
export function fitNote(a: TubeSpec, b: TubeSpec): FitNote | null {
  const [small, big] = a.outer <= b.outer ? [a, b] : [b, a];
  if (big.bore <= 0) return null;
  const mm = (n: number) => `${Math.round(n * 10) / 10}`;
  return small.outer <= big.bore
    ? { text: `⌀${mm(small.outer)} fits the ⌀${mm(big.bore)} bore · ${mm((big.bore - small.outer) / 2)} mm gap each side`, fits: true }
    : { text: `⌀${mm(small.outer)} does not fit the ⌀${mm(big.bore)} bore`, fits: false };
}
