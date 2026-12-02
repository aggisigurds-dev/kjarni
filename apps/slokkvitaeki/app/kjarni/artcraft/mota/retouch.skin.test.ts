import assert from "node:assert/strict";
import { test } from "node:test";
import type { Raster } from "../studio/adjust.ts";
import { adjustSkin, equalizeSkinTone, skinLikelihood } from "./retouch.ts";

function solid(width: number, height: number, rgb: [number, number, number]): Raster {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = rgb[0];
    data[i + 1] = rgb[1];
    data[i + 2] = rgb[2];
    data[i + 3] = 255;
  }
  return { data, width, height };
}

function hue(r: number, g: number, b: number): number {
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const d = max - min;
  if (d === 0) return 0;
  let h = 0;
  if (max === rr) h = ((gg - bb) / d + (gg < bb ? 6 : 0)) * 60;
  else if (max === gg) h = ((bb - rr) / d + 2) * 60;
  else h = ((rr - gg) / d + 4) * 60;
  return h;
}

const PALE: [number, number, number] = [243, 201, 173];
const OLIVE: [number, number, number] = [184, 136, 92];
const DEEP: [number, number, number] = [74, 46, 32];
const BLUE: [number, number, number] = [40, 80, 180];
const RED_PATCH: [number, number, number] = [220, 130, 120];

test("skinLikelihood accepts pale, olive and deep skin, rejects blue", () => {
  assert.ok(skinLikelihood(...PALE) > 0.4, "pale");
  assert.ok(skinLikelihood(...OLIVE) > 0.4, "olive");
  assert.ok(skinLikelihood(...DEEP) > 0.2, "deep");
  assert.equal(skinLikelihood(...BLUE), 0);
});

test("melanin tan darkens without swinging hue into yellow or red", () => {
  const img = solid(4, 4, PALE);
  adjustSkin(img, { tan: 0.8 });
  const r = img.data[0];
  const g = img.data[1];
  const b = img.data[2];
  assert.ok(r < PALE[0] && g < PALE[1] && b < PALE[2], "all channels darken");
  assert.ok(b / r < PALE[2] / PALE[0], "blue drops more than red (warm, not gray)");
  const after = hue(r, g, b);
  assert.ok(after >= 16 && after <= 38, `hue ${after} is brown, not yellow (~50) or red (~0–10)`);
  const gr = g / r;
  const br = b / r;
  assert.ok(gr >= 0.58 && gr <= 0.84, `G/R ${gr} is brown, not yellow (~1) or red (~0.5)`);
  assert.ok(br >= 0.32 && br <= 0.58, `B/R ${br} stays on the brown axis`);
});

test("skin light does not snap chroma onto the brown axis", () => {
  const img = solid(2, 2, PALE);
  const gr0 = PALE[1] / PALE[0];
  const br0 = PALE[2] / PALE[0];
  adjustSkin(img, { light: 0.25 });
  const gr = img.data[1] / Math.max(1, img.data[0]);
  const br = img.data[2] / Math.max(1, img.data[0]);
  assert.ok(Math.abs(gr - gr0) < 0.04, `G/R ${gr} stayed near ${gr0}`);
  assert.ok(Math.abs(br - br0) < 0.04, `B/R ${br} stayed near ${br0}`);
});

test("warmth slider does not turn pale skin yellow", () => {
  const img = solid(2, 2, PALE);
  adjustSkin(img, { warmth: 1 });
  const after = hue(img.data[0], img.data[1], img.data[2]);
  assert.ok(after < 45, `warm hue ${after} is not yellow`);
  assert.ok(img.data[0] >= img.data[1], "red stays ≥ green");
});

test("equalize even tan pulls a dark patch toward the rest without going yellow", () => {
  const img = solid(8, 1, PALE);
  for (let x = 0; x < 3; x++) {
    img.data[x * 4] = RED_PATCH[0];
    img.data[x * 4 + 1] = RED_PATCH[1];
    img.data[x * 4 + 2] = RED_PATCH[2];
  }
  equalizeSkinTone(img, 1);
  const h0 = hue(img.data[0], img.data[1], img.data[2]);
  const h1 = hue(img.data[16], img.data[17], img.data[18]);
  assert.ok(h0 < 45 && h1 < 45, `hues ${h0} ${h1} stayed out of yellow`);
  const y = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
  const spread = Math.abs(y(img.data[0], img.data[1], img.data[2]) - y(img.data[16], img.data[17], img.data[18]));
  const origSpread = Math.abs(y(...RED_PATCH) - y(...PALE));
  assert.ok(spread < origSpread * 0.7, `lightness spread ${spread} vs ${origSpread}`);
});
