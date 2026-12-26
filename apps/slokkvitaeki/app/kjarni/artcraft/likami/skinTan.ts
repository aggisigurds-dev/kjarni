import type { Pixels, SilhouetteMask } from "./bodyWarp";

/** Softly blend only confident exposed skin. Positive scores at uncertain
 * borders stay below the threshold, including when upscaled for export. */
export function skinMaskWeight(mask: SilhouetteMask, target: Pixels): (offset: number) => number {
  const { data, width, height } = mask;
  const scaleX = width / target.width;
  const scaleY = height / target.height;
  return (offset) => {
    const index = offset / 4;
    const x = Math.max(0, Math.min(width - 1, (index % target.width + 0.5) * scaleX - 0.5));
    const y = Math.max(0, Math.min(height - 1, (Math.floor(index / target.width) + 0.5) * scaleY - 0.5));
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = Math.min(x0 + 1, width - 1);
    const y1 = Math.min(y0 + 1, height - 1);
    const top = data[y0 * width + x0] * (1 - (x - x0)) + data[y0 * width + x1] * (x - x0);
    const bottom = data[y1 * width + x0] * (1 - (x - x0)) + data[y1 * width + x1] * (x - x0);
    const confidence = top * (1 - (y - y0)) + bottom * (y - y0);
    const weight = Math.max(0, Math.min(1, (confidence - 0.65) / 0.25));
    return weight * weight * (3 - 2 * weight);
  };
}
