import { fitSize } from "./assets";
import { PDF_SAFE_AREA } from "./import-limits";
import { lesari, teiknaIRamma, type TifIfd } from "./skonnun-kjarni";

/** Decode a UTIF IFD into a board-sized RGBA buffer without allocating the
 * full-resolution canvas. A typical Reykjavík A1 TIF is 9933×7081 (70 MP);
 * toRGBA8 of that is ~280 MB and freezes the phone at "Afþjappa TIF". */

export type TiffRaster = {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  warning?: string;
};

export function planTiffRaster(
  srcW: number,
  srcH: number,
  maxPx: number,
  maxArea = PDF_SAFE_AREA
): { width: number; height: number; scale: number; warning?: string } {
  let fit = fitSize(srcW, srcH, maxPx);
  let warning: string | undefined;
  if (fit.width * fit.height > maxArea) {
    const areaScale = Math.sqrt(maxArea / (srcW * srcH));
    fit = {
      width: Math.max(1, Math.round(srcW * areaScale)),
      height: Math.max(1, Math.round(srcH * areaScale)),
      scale: areaScale,
    };
    warning =
      "TIF var of stór fyrir vafrann — teiknaði í lægri upplausn svo símanum lyfti ekki.";
  } else if (fit.scale < 1) {
    warning = `TIF ${srcW}×${srcH} px var minnkað svo innflutningurinn frysi ekki.`;
  }
  return { ...fit, warning };
}

/** TIF minnkað með flatarmeðaltali: hver úttaksdíll er vegið meðaltal ALLRA díla sem hann nær yfir. Áður var næsti díll
 * tekinn (nearest neighbour), svo mjóar línur á A1-skönnun duttu út eða urðu misþykkar (mælt 30.12.2026). */
export function minnkaTif(ifd: TifIfd, maxPx: number, toRGBA8?: () => Uint8Array, maxArea = PDF_SAFE_AREA): TiffRaster {
  const { width: W, height: H } = ifd;
  const plan = planTiffRaster(W, H, maxPx, maxArea);
  const rgba = teiknaIRamma(lesari(ifd, toRGBA8), W, H, { w: plan.width, h: plan.height }, { b: W, h: H }, { kpx: 1, kpy: 1, fx: 0, fy: 0 });
  return { width: plan.width, height: plan.height, rgba, warning: plan.warning };
}
