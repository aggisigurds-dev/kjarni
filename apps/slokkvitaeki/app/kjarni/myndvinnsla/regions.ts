import type { Color, Point, RegionMask } from './reshape';

/** Hrein gríma-stærðfræði fyrir Myndvinnslu (ekkert DOM — prófanleg í node).
 *  Rásir: R = manneskja, G = húð úr greiningu, B = húð máluð inn handvirkt,
 *  A = 0 þar sem húð hefur verið máluð burt. */

type Floats = { data: Float32Array; width: number; height: number };

export function emptyMask(aspect: number): RegionMask {
  const width = Math.max(8, Math.round(aspect >= 1 ? 256 : 256 * aspect));
  const height = Math.max(8, Math.round(aspect >= 1 ? 256 / aspect : 256));
  const data = new Uint8Array(width * height * 4);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  return { data, width, height, skin: false, person: false };
}

/** Persónugríman úr líkamsgreiningunni — notuð ef húðgreiningin hleðst ekki. */
export function maskFromSilhouette(silhouette: Floats): RegionMask {
  const { width, height } = silhouette;
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = Math.round(Math.min(1, Math.max(0, silhouette.data[i])) * 255);
    data[i * 4 + 3] = 255;
  }
  return { data, width, height, skin: false, person: true };
}

/** Sex flokkar selfie_multiclass: 0 bakgrunnur, 1 hár, 2 húð á líkama, 3 húð í andliti, 4 föt, 5 annað. */
export function maskFromClasses(background: Floats, bodySkin: Floats, faceSkin: Floats): RegionMask {
  const { width, height } = background;
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = Math.round(Math.min(1, Math.max(0, 1 - background.data[i])) * 255);
    data[i * 4 + 1] = Math.round(Math.min(1, Math.max(0, bodySkin.data[i] + faceSkin.data[i])) * 255);
    data[i * 4 + 3] = 255;
  }
  return { data, width, height, skin: true, person: true };
}

/** Meðalhúðlitur þar sem greiningin er viss — sjálfvirkt húðviðmið.
 *  `pixels` er RGBA af sömu mynd í hvaða stærð sem er. */
export function averageSkinColor(mask: RegionMask, pixels: { data: Uint8ClampedArray; width: number; height: number }): Color | null {
  if (!mask.skin) return null;
  const sum = [0, 0, 0];
  let count = 0;
  for (let y = 0; y < mask.height; y++) {
    const py = Math.min(pixels.height - 1, Math.floor((y + 0.5) / mask.height * pixels.height));
    for (let x = 0; x < mask.width; x++) {
      if (mask.data[(y * mask.width + x) * 4 + 1] < 215) continue;
      const px = Math.min(pixels.width - 1, Math.floor((x + 0.5) / mask.width * pixels.width));
      const o = (py * pixels.width + px) * 4;
      const light = (pixels.data[o] + pixels.data[o + 1] + pixels.data[o + 2]) / 3;
      // Glampar og djúpir skuggar skekkja viðmiðið.
      if (light < 45 || light > 235) continue;
      sum[0] += pixels.data[o];
      sum[1] += pixels.data[o + 1];
      sum[2] += pixels.data[o + 2];
      count++;
    }
  }
  if (count < Math.max(12, mask.width * mask.height * 0.002)) return null;
  return [sum[0] / (count * 255), sum[1] / (count * 255), sum[2] / (count * 255)];
}

export type MaskLayer = 'skin' | 'person';

/** Málar valið inn eða burt með mjúkum hring. `radius` er hlutfall af hæð. Skilar true ef eitthvað breyttist. */
export function paintMask(mask: RegionMask, from: Point, to: Point, radius: number, aspect: number, layer: MaskLayer, add: boolean): boolean {
  const { width, height, data } = mask;
  const distance = Math.hypot((to.x - from.x) * aspect, to.y - from.y);
  const steps = Math.max(1, Math.ceil(distance / (radius * 0.3)));
  let changed = false;
  for (let step = 1; step <= steps; step++) {
    const cx = from.x + (to.x - from.x) * step / steps;
    const cy = from.y + (to.y - from.y) * step / steps;
    const left = Math.max(0, Math.floor((cx - radius / aspect) * width));
    const right = Math.min(width - 1, Math.ceil((cx + radius / aspect) * width));
    const top = Math.max(0, Math.floor((cy - radius) * height));
    const bottom = Math.min(height - 1, Math.ceil((cy + radius) * height));
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const d = Math.hypot(((x + 0.5) / width - cx) * aspect, (y + 0.5) / height - cy) / radius;
        if (d >= 1) continue;
        const cover = Math.round(255 * Math.min(1, (1 - d) * 3));
        const i = (y * width + x) * 4;
        if (layer === 'person') {
          const next = add ? Math.max(data[i], cover) : Math.min(data[i], 255 - cover);
          changed ||= next !== data[i];
          data[i] = next;
        } else {
          const paint = add ? Math.max(data[i + 2], cover) : Math.min(data[i + 2], 255 - cover);
          const keep = add ? Math.max(data[i + 3], cover) : Math.min(data[i + 3], 255 - cover);
          changed ||= paint !== data[i + 2] || keep !== data[i + 3];
          data[i + 2] = paint;
          data[i + 3] = keep;
        }
      }
    }
  }
  if (changed && layer === 'person') mask.person = true;
  return changed;
}
