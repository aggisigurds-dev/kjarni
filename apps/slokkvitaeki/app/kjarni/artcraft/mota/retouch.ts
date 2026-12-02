/** Áferðarburstar fyrir Móta — vinna beint á pixlum (ekki liquify-geometry).
 *
 * Fjórir bursta-hamir:
 *   smooth   — jafnar út húð / sléttar yfir hrukkur með smá blur-i.
 *   lighten  — bætir birtu smám saman (klassískur dodge).
 *   darken   — minnkar birtu (klassískur burn).
 *   heal     — fjarlægir bletti/ör: tekur meðaltal af HRINGNUM UTAN við
 *              burstann og blandar inn í miðjuna. Vinnur best á litlum
 *              hlutum (fæðingarbletti, ör, hárspotti) með samleitri áferð
 *              í kringum.
 *
 * Allar aðgerðir mutera raster-inn beint (í samræmi við liquifyInPlace í
 * adjust.ts); kallandinn verður að pushUndo áður en strik byrjar. */

import type { Raster } from "../studio/adjust";

export type RetouchMode =
  | "smooth"
  | "lighten"
  | "darken"
  | "heal"
  | "clone"
  | "contrast"
  | "sharpen";

/** Soft brush falloff: 1 í miðjunni, 0 á brúninni, cos-shaped en nálgað
 *  með (1 - r/R)^0.75 fyrir eðlilegra heal/smooth. */
function brushWeight(d: number, radius: number): number {
  if (d >= radius) return 0;
  const t = 1 - d / radius;
  return Math.pow(t, 0.75);
}

/** Endurnýtt minni fyrir summed-area töfluna í smoothRegion (eitt dab í einu). */
let satScratch = new Uint32Array(0);

export function smoothRegion(raster: Raster, cx: number, cy: number, radius: number, strength: number): void {
  const w = raster.width;
  const h = raster.height;
  const data = raster.data;
  const r2 = radius * radius;
  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(w - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(h - 1, Math.ceil(cy + radius));
  if (x1 < x0 || y1 < y0) return;
  const kernel = Math.max(1, Math.round(radius / 20)); // skalar með bursta
  // Kassameðaltal (2k+1)² úr pixlum eins og þeir voru FYRIR dabbið, klemmt
  // við myndbrún og við línur y0..y1. Summed-area tafla gefur hverja summu í
  // O(1) — kjarninn vex með burstanum, svo í fullri upplausn var beina
  // lykkjan (2k+1)² á pixla allt of hæg.
  const wx0 = Math.max(0, x0 - kernel);
  const wx1 = Math.min(w - 1, x1 + kernel);
  const ww = wx1 - wx0 + 1;
  const wh = y1 - y0 + 1;
  const stride = (ww + 1) * 3;
  const need = stride * (wh + 1);
  if (satScratch.length < need) satScratch = new Uint32Array(need);
  const sat = satScratch;
  sat.fill(0, 0, stride);
  for (let y = 0; y < wh; y++) {
    const row = (y + 1) * stride;
    const prev = y * stride;
    sat[row] = 0;
    sat[row + 1] = 0;
    sat[row + 2] = 0;
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let si = ((y0 + y) * w + wx0) * 4;
    for (let x = 1; x <= ww; x++, si += 4) {
      sr += data[si];
      sg += data[si + 1];
      sb += data[si + 2];
      const o = row + x * 3;
      const p = prev + x * 3;
      sat[o] = sat[p] + sr;
      sat[o + 1] = sat[p + 1] + sg;
      sat[o + 2] = sat[p + 2] + sb;
    }
  }
  for (let y = y0; y <= y1; y++) {
    const by0 = Math.max(y0, y - kernel) - y0;
    const by1 = Math.min(y1, y + kernel) - y0 + 1;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const weight = brushWeight(Math.sqrt(d2), radius) * strength;
      if (weight <= 0) continue;
      const bx0 = Math.max(wx0, x - kernel) - wx0;
      const bx1 = Math.min(wx1, x + kernel) - wx0 + 1;
      const n = (bx1 - bx0) * (by1 - by0);
      const a = by1 * stride + bx1 * 3;
      const b = by0 * stride + bx1 * 3;
      const c = by1 * stride + bx0 * 3;
      const d = by0 * stride + bx0 * 3;
      const sumR = sat[a] - sat[b] - sat[c] + sat[d];
      const sumG = sat[a + 1] - sat[b + 1] - sat[c + 1] + sat[d + 1];
      const sumB = sat[a + 2] - sat[b + 2] - sat[c + 2] + sat[d + 2];
      const idx = (y * w + x) * 4;
      data[idx] = Math.round(data[idx] * (1 - weight) + (sumR / n) * weight);
      data[idx + 1] = Math.round(data[idx + 1] * (1 - weight) + (sumG / n) * weight);
      data[idx + 2] = Math.round(data[idx + 2] * (1 - weight) + (sumB / n) * weight);
    }
  }
}

function adjustBrightness(
  raster: Raster,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  direction: 1 | -1,
): void {
  const w = raster.width;
  const h = raster.height;
  const r2 = radius * radius;
  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(w - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(h - 1, Math.ceil(cy + radius));
  // Hámark ±40 per dab; margir dabsar magnast upp því brush-sweep leggur
  // margfalt yfir, en ekki svo mikið að eitt tap verði of hart.
  const maxDelta = 40;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const weight = brushWeight(Math.sqrt(d2), radius) * strength;
      if (weight <= 0) continue;
      const delta = direction * weight * maxDelta;
      const idx = (y * w + x) * 4;
      raster.data[idx] = Math.max(0, Math.min(255, raster.data[idx] + delta));
      raster.data[idx + 1] = Math.max(0, Math.min(255, raster.data[idx + 1] + delta));
      raster.data[idx + 2] = Math.max(0, Math.min(255, raster.data[idx + 2] + delta));
    }
  }
}

export function lightenRegion(raster: Raster, cx: number, cy: number, radius: number, strength: number): void {
  adjustBrightness(raster, cx, cy, radius, strength, 1);
}

export function darkenRegion(raster: Raster, cx: number, cy: number, radius: number, strength: number): void {
  adjustBrightness(raster, cx, cy, radius, strength, -1);
}

export function healRegion(raster: Raster, cx: number, cy: number, radius: number, strength: number): void {
  // Tökum meðaltal úr þunnum hring utan við burstann (frá radius til
  // outerRadius) og blöndum inn í svæðið innan radius með falloff.
  const w = raster.width;
  const h = raster.height;
  const outerRadius = radius * 1.5;
  const r2 = radius * radius;
  const outer2 = outerRadius * outerRadius;
  const x0 = Math.max(0, Math.floor(cx - outerRadius));
  const x1 = Math.min(w - 1, Math.ceil(cx + outerRadius));
  const y0 = Math.max(0, Math.floor(cy - outerRadius));
  const y1 = Math.min(h - 1, Math.ceil(cy + outerRadius));
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let n = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > outer2 || d2 < r2) continue;
      const i = (y * w + x) * 4;
      sumR += raster.data[i];
      sumG += raster.data[i + 1];
      sumB += raster.data[i + 2];
      n++;
    }
  }
  if (n === 0) return;
  const avgR = sumR / n;
  const avgG = sumG / n;
  const avgB = sumB / n;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const weight = brushWeight(Math.sqrt(d2), radius) * strength;
      if (weight <= 0) continue;
      const idx = (y * w + x) * 4;
      raster.data[idx] = Math.round(raster.data[idx] * (1 - weight) + avgR * weight);
      raster.data[idx + 1] = Math.round(raster.data[idx + 1] * (1 - weight) + avgG * weight);
      raster.data[idx + 2] = Math.round(raster.data[idx + 2] * (1 - weight) + avgB * weight);
    }
  }
}

/** Clone Stamp — Photoshop-stíl. Afritar pixla úr source-stöðu yfir á
 *  burstastöðu með falloff + strength. Kallandinn verður að muna
 *  (sourceX, sourceY) ÁÐUR en strik byrjar, og uppfæra þannig að offset
 *  (dstX - firstDstX, dstY - firstDstY) sé bætt við original source.
 *  Við munum ekki afrita utan myndsvæðisins. */
export function cloneRegion(
  raster: Raster,
  dstX: number,
  dstY: number,
  srcX: number,
  srcY: number,
  radius: number,
  strength: number,
  sourceRaster?: Raster,
): void {
  const w = raster.width;
  const h = raster.height;
  const r2 = radius * radius;
  const x0 = Math.max(0, Math.floor(dstX - radius));
  const x1 = Math.min(w - 1, Math.ceil(dstX + radius));
  const y0 = Math.max(0, Math.floor(dstY - radius));
  const y1 = Math.min(h - 1, Math.ceil(dstY + radius));
  // Þegar src er annar raster (reference-mynd) — notum hann beint, ekkert
  // afrit þarf. Þegar src er sama raster og dst, verðum við að afrita fyrst
  // því annars læsi clone-ið frá nýlega-skrifuðum pixlum í skarast svæði.
  // Afritið nær aðeins yfir upptakagluggann (ekki alla myndina) svo strik í
  // fullri upplausn haldist hratt.
  const useExternal = !!sourceRaster;
  const srcW = useExternal ? sourceRaster!.width : w;
  const srcH = useExternal ? sourceRaster!.height : h;
  let srcData: Uint8ClampedArray;
  let winX = 0;
  let winY = 0;
  let winW = srcW;
  if (useExternal) {
    srcData = sourceRaster!.data;
  } else {
    winX = Math.max(0, Math.floor(srcX - radius) - 1);
    winY = Math.max(0, Math.floor(srcY - radius) - 1);
    const winX1 = Math.min(w - 1, Math.ceil(srcX + radius) + 1);
    const winY1 = Math.min(h - 1, Math.ceil(srcY + radius) + 1);
    if (winX1 < winX || winY1 < winY) return;
    winW = winX1 - winX + 1;
    const winH = winY1 - winY + 1;
    srcData = new Uint8ClampedArray(winW * winH * 4);
    for (let y = 0; y < winH; y++) {
      const from = ((winY + y) * w + winX) * 4;
      srcData.set(raster.data.subarray(from, from + winW * 4), y * winW * 4);
    }
  }
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - dstX;
      const dy = y - dstY;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const sx = Math.round(srcX + dx);
      const sy = Math.round(srcY + dy);
      if (sx < 0 || sx >= srcW || sy < 0 || sy >= srcH) continue;
      const weight = brushWeight(Math.sqrt(d2), radius) * strength;
      if (weight <= 0) continue;
      const srcIdx = ((sy - winY) * winW + (sx - winX)) * 4;
      const dstIdx = (y * w + x) * 4;
      raster.data[dstIdx] = Math.round(raster.data[dstIdx] * (1 - weight) + srcData[srcIdx] * weight);
      raster.data[dstIdx + 1] = Math.round(raster.data[dstIdx + 1] * (1 - weight) + srcData[srcIdx + 1] * weight);
      raster.data[dstIdx + 2] = Math.round(raster.data[dstIdx + 2] * (1 - weight) + srcData[srcIdx + 2] * weight);
    }
  }
}

/** Endurheimta — blandar upprunalegu myndinni aftur inn undir burstanum
 *  (jafnstórar myndir). Tekur til baka of mikla mótun eða lagfæringu á
 *  einum stað án þess að afturkalla allt. */
export function restoreRegion(
  raster: Raster,
  original: Raster,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
): void {
  if (original.width !== raster.width || original.height !== raster.height) return;
  const w = raster.width;
  const r2 = radius * radius;
  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(w - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(raster.height - 1, Math.ceil(cy + radius));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const weight = brushWeight(Math.sqrt(d2), radius) * strength;
      if (weight <= 0) continue;
      const idx = (y * w + x) * 4;
      for (let c = 0; c < 4; c++) {
        raster.data[idx + c] = Math.round(raster.data[idx + c] * (1 - weight) + original.data[idx + c] * weight);
      }
    }
  }
}

/** Contrast — s-curve lift innan burstans. Pullar skugga niður og
 *  highlights upp í kringum 128 miðju með falloff.
 *  factor er áhrifastyrkur: 0 = engin breyting, 1 = sterkt. */
export function contrastRegion(
  raster: Raster,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
): void {
  const w = raster.width;
  const r2 = radius * radius;
  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(w - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(raster.height - 1, Math.ceil(cy + radius));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const weight = brushWeight(Math.sqrt(d2), radius) * strength;
      if (weight <= 0) continue;
      const idx = (y * w + x) * 4;
      // S-curve lift: factor controls stiffness around 128.
      const factor = 1 + weight * 0.6; // max ~1.6x contrast per full-strength dab
      for (let c = 0; c < 3; c++) {
        const v = raster.data[idx + c];
        const lifted = (v - 128) * factor + 128;
        raster.data[idx + c] = Math.max(0, Math.min(255, Math.round(lifted)));
      }
    }
  }
}

/** Sharpen — unsharp mask innan burstans. Reiknar local blur og bætir
 *  við muninn margfaldað með amount. Virkar sem clarity/focus. */
export function sharpenRegion(
  raster: Raster,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
): void {
  const w = raster.width;
  const h = raster.height;
  const r2 = radius * radius;
  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(w - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(h - 1, Math.ceil(cy + radius));
  // Afrit af svæðinu áður en við ritum — annars les blur frá nýju gildunum.
  const src = raster.data.slice(y0 * w * 4, (y1 + 1) * w * 4);
  const srcOffset = y0 * w * 4;
  const amount = 1.2; // max multiplier per full-strength dab
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const weight = brushWeight(Math.sqrt(d2), radius) * strength;
      if (weight <= 0) continue;
      // 3x3 blur av source
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let n = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const nx = x + kx;
          const ny = y + ky;
          if (nx < 0 || nx >= w || ny < y0 || ny > y1) continue;
          const i = (ny * w + nx) * 4 - srcOffset;
          sumR += src[i];
          sumG += src[i + 1];
          sumB += src[i + 2];
          n++;
        }
      }
      if (n === 0) continue;
      const blurR = sumR / n;
      const blurG = sumG / n;
      const blurB = sumB / n;
      const idx = (y * w + x) * 4;
      const i0 = idx - srcOffset;
      for (let c = 0; c < 3; c++) {
        const orig = src[i0 + c];
        const blur = c === 0 ? blurR : c === 1 ? blurG : blurB;
        const sharpened = orig + (orig - blur) * amount * weight;
        raster.data[idx + c] = Math.max(0, Math.min(255, Math.round(sharpened)));
      }
    }
  }
}

export function applyRetouch(
  raster: Raster,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  mode: RetouchMode,
  clone?: { srcX: number; srcY: number; srcRaster?: Raster },
): void {
  switch (mode) {
    case "smooth":
      smoothRegion(raster, cx, cy, radius, strength);
      break;
    case "lighten":
      lightenRegion(raster, cx, cy, radius, strength);
      break;
    case "darken":
      darkenRegion(raster, cx, cy, radius, strength);
      break;
    case "heal":
      healRegion(raster, cx, cy, radius, strength);
      break;
    case "clone":
      if (clone) cloneRegion(raster, cx, cy, clone.srcX, clone.srcY, radius, strength, clone.srcRaster);
      break;
    case "contrast":
      contrastRegion(raster, cx, cy, radius, strength);
      break;
    case "sharpen":
      sharpenRegion(raster, cx, cy, radius, strength);
      break;
  }
}

// Whole-image aðgerðir — nota sömu stærðfræði og brush-ar en á allri myndinni
// í einni pösun. Kallandinn verður að pushUndo áður.

export function adjustBrightnessGlobal(raster: Raster, delta: number): void {
  // delta -100..+100
  const amount = Math.max(-100, Math.min(100, delta));
  const data = raster.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = Math.max(0, Math.min(255, data[i] + amount));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + amount));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + amount));
  }
}

export function adjustContrastGlobal(raster: Raster, factor: number): void {
  // factor -1..+1 (0 = no change, +1 = ~2x contrast, -1 = flat)
  const f = Math.max(-1, Math.min(1, factor));
  const mult = 1 + f;
  const data = raster.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = Math.max(0, Math.min(255, (data[i] - 128) * mult + 128));
    data[i + 1] = Math.max(0, Math.min(255, (data[i + 1] - 128) * mult + 128));
    data[i + 2] = Math.max(0, Math.min(255, (data[i + 2] - 128) * mult + 128));
  }
}

// --- Skin tone ----------------------------------------------------------
// Húð er greind í YCbCr (ekki HSL-hue ~20°) svo ólífa, brún og föl húð
// teljist með. Sólbrúnka er melanín (þéttni sem gleypir blátt meira) — ekki
// hue-snúningur sem gerir húðina gula eða rauða. Jöfnun togar birtu og
// litni að miðgildi húðarinnar, ekki að meðal-hue.

function ycbcr(r: number, g: number, b: number): { y: number; cb: number; cr: number } {
  return {
    y: 0.299 * r + 0.587 * g + 0.114 * b,
    cb: 128 - 0.168736 * r - 0.331264 * g + 0.5 * b,
    cr: 128 + 0.5 * r - 0.418688 * g - 0.081312 * b,
  };
}

function rgbFromYcbcr(y: number, cb: number, cr: number): [number, number, number] {
  return [
    Math.max(0, Math.min(255, y + 1.402 * (cr - 128))),
    Math.max(0, Math.min(255, y - 0.344136 * (cb - 128) - 0.714136 * (cr - 128))),
    Math.max(0, Math.min(255, y + 1.772 * (cb - 128))),
  ];
}

/** 0..1 — hátt á húð (föl, beige, ólífa, brún, dökk), lágt á fötum/bakgrunni. */
export function skinLikelihood(r: number, g: number, b: number): number {
  if (g > r + 10 || b > r + 6) return 0;
  const { y, cb, cr } = ycbcr(r, g, b);
  if (y < 28 || y > 248) return 0;
  const dcb = (cb - 103) / 32;
  const dcr = (cr - 154) / 28;
  const ellipse = 1 - (dcb * dcb + dcr * dcr);
  if (ellipse <= 0) return 0;
  const yScore = 1 - Math.abs(y - 145) / 220;
  return Math.max(0, Math.min(1, ellipse * Math.max(0.3, yScore)));
}

export type SkinAdjust = {
  /** -1 kaldara (bleikara) … +1 hlýrra (brúnara). Ekki gult/rautt. */
  warmth?: number;
  /** -1 dekkra … +1 bjartara, aðeins Y. */
  light?: number;
  /** 0..1 melanín-sólbrúnka. */
  tan?: number;
};

/** Brún sólbrúnka: dekkir Y og togar Cb/Cr að melanín-brúnum (ekki gult
 *  sprey né rautt). G/R er svo klemmt á brúna ásinn. */
const BROWN_CB = 110;
const BROWN_CR = 146;

function melaninRgb(r: number, g: number, b: number, t: number): [number, number, number] {
  const ycc = ycbcr(r, g, b);
  const y2 = ycc.y * (1 - 0.36 * t);
  const cb = ycc.cb + (BROWN_CB - ycc.cb) * t * 0.72;
  const cr = ycc.cr + (BROWN_CR - ycc.cr) * t * 0.72;
  return clampBrownRgb(...rgbFromYcbcr(y2, cb, cr), t);
}

function clampBrownRgb(r: number, g: number, b: number, amount: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, amount));
  if (r < 8 || t <= 0) return [r, g, b];
  const mix = (from: number, to: number) => from + (to - from) * t;
  const gr = g / r;
  if (gr < 0.58) g = mix(g, r * 0.62);
  else if (gr > 0.86) g = mix(g, r * 0.78);
  const br = b / r;
  if (br < 0.3) b = mix(b, r * 0.4);
  else if (br > 0.58) b = mix(b, r * 0.5);
  return [
    Math.max(0, Math.min(255, r)),
    Math.max(0, Math.min(255, g)),
    Math.max(0, Math.min(255, b)),
  ];
}

export function adjustSkin(
  raster: Raster,
  adj: SkinAdjust,
  maskWeight?: (rgbaOffset: number) => number,
): void {
  const warmth = Math.max(-1, Math.min(1, adj.warmth ?? 0));
  const light = Math.max(-1, Math.min(1, adj.light ?? 0));
  const tan = Math.max(0, Math.min(1, adj.tan ?? 0));
  if (!warmth && !light && !tan) return;
  const data = raster.data;
  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];
    const w = maskWeight ? maskWeight(i) * (data[i + 3] / 255) : skinLikelihood(r, g, b);
    if (w <= 0.02) continue;
    if (tan) {
      const t = tan * w;
      [r, g, b] = melaninRgb(r, g, b, t);
    }
    if (warmth || light) {
      const ycc = ycbcr(r, g, b);
      ycc.y += light * 28 * w;
      // Hlýja → brún (minna blátt), ekki +Cr sem gerir rautt.
      ycc.cr += warmth * 3 * w;
      ycc.cb -= warmth * 9 * w;
      [r, g, b] = rgbFromYcbcr(ycc.y, ycc.cb, ycc.cr);
      if (warmth) [r, g, b] = clampBrownRgb(r, g, b, Math.abs(warmth) * w);
    }
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

/** Eldri undirskrift — warmth úr hueDeg (neikvætt = hlýrra). */
export function shiftSkinTone(
  raster: Raster,
  hueDeg: number,
  _satDelta: number,
  lightDelta: number,
): void {
  adjustSkin(raster, { warmth: -hueDeg / 12, light: lightDelta / 0.08 });
}

function medianFromHist(hist: Uint32Array, total: number): number {
  let acc = 0;
  const half = total / 2;
  for (let i = 0; i < hist.length; i++) {
    acc += hist[i];
    if (acc >= half) return i;
  }
  return 128;
}

/** Jafnar sólbrúnku og roða: togar birtu húðarinnar að miðgildi og dregur
 *  litni (Cr/Cb) saman — án hue-snúnings sem gerir allt gult. */
export function equalizeSkinTone(raster: Raster, strength: number): void {
  const data = raster.data;
  const amt = Math.max(0, Math.min(1, strength));
  if (amt <= 0) return;
  const yHist = new Uint32Array(256);
  const cbHist = new Uint32Array(256);
  const crHist = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    const w = skinLikelihood(data[i], data[i + 1], data[i + 2]);
    if (w < 0.2) continue;
    const ycc = ycbcr(data[i], data[i + 1], data[i + 2]);
    yHist[Math.max(0, Math.min(255, Math.round(ycc.y)))]++;
    cbHist[Math.max(0, Math.min(255, Math.round(ycc.cb)))]++;
    crHist[Math.max(0, Math.min(255, Math.round(ycc.cr)))]++;
    n++;
  }
  if (n < 2) return;
  const medY = medianFromHist(yHist, n);
  const medCb = medianFromHist(cbHist, n);
  const medCr = medianFromHist(crHist, n);
  for (let i = 0; i < data.length; i += 4) {
    const w = skinLikelihood(data[i], data[i + 1], data[i + 2]);
    if (w < 0.1) continue;
    const ycc = ycbcr(data[i], data[i + 1], data[i + 2]);
    const t = amt * w;
    ycc.y += (medY - ycc.y) * t * 0.85;
    ycc.cb += (medCb - ycc.cb) * t * 0.45;
    ycc.cr += (medCr - ycc.cr) * t * 0.45;
    const [r, g, b] = rgbFromYcbcr(ycc.y, ycc.cb, ycc.cr);
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

/** Stretch raster lóðrétt um factor — >1 teygjir upp (allur hærri), <1
 *  þjappar (lágvaxinn). Sýnishorn með bilinear í kringum lóðrétta miðju. */
export function stretchHeight(raster: Raster, factor: number): void {
  const f = Math.max(0.6, Math.min(1.6, factor));
  if (Math.abs(f - 1) < 0.001) return;
  const w = raster.width;
  const h = raster.height;
  const cy = (h - 1) / 2;
  const src = new Uint8ClampedArray(raster.data);
  for (let y = 0; y < h; y++) {
    const sy = cy + (y - cy) / f;
    const y0 = Math.max(0, Math.min(h - 1, Math.floor(sy)));
    const y1 = Math.max(0, Math.min(h - 1, Math.ceil(sy)));
    const fy = sy - y0;
    for (let x = 0; x < w; x++) {
      const i0 = (y0 * w + x) * 4;
      const i1 = (y1 * w + x) * 4;
      const idx = (y * w + x) * 4;
      for (let c = 0; c < 4; c++) {
        raster.data[idx + c] = src[i0 + c] * (1 - fy) + src[i1 + c] * fy;
      }
    }
  }
}

export function sharpenGlobal(raster: Raster, amount: number): void {
  // amount 0..3 (0 = no change)
  const amt = Math.max(0, Math.min(3, amount));
  if (amt <= 0) return;
  const w = raster.width;
  const h = raster.height;
  const src = new Uint8ClampedArray(raster.data);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4;
      // 3x3 blur
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const i = ((y + ky) * w + (x + kx)) * 4;
          sumR += src[i];
          sumG += src[i + 1];
          sumB += src[i + 2];
        }
      }
      const blurR = sumR / 9;
      const blurG = sumG / 9;
      const blurB = sumB / 9;
      raster.data[idx] = Math.max(0, Math.min(255, src[idx] + (src[idx] - blurR) * amt));
      raster.data[idx + 1] = Math.max(0, Math.min(255, src[idx + 1] + (src[idx + 1] - blurG) * amt));
      raster.data[idx + 2] = Math.max(0, Math.min(255, src[idx + 2] + (src[idx + 2] - blurB) * amt));
    }
  }
}
