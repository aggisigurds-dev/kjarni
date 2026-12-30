import assert from "node:assert/strict";
import { test } from "node:test";
import { adjustSkin } from "../mota/retouch.ts";
import { skinMaskWeight } from "./skinTan.ts";

test("tan darkens confident skin and preserves identical colors outside the skin mask", () => {
  const original = [183, 136, 106, 255];
  const raster = {
    width: 4,
    height: 1,
    data: Uint8ClampedArray.from([...original, ...original, ...original, ...original]),
  };
  const mask = { width: 2, height: 1, data: Float32Array.from([1, 0.25]) };
  adjustSkin(raster, { tan: 0.65 }, skinMaskWeight(mask, raster));

  assert.ok(raster.data[0] < original[0]);
  assert.ok(raster.data[4] > raster.data[0] && raster.data[4] < original[0], "soft edge");
  assert.deepEqual(Array.from(raster.data.slice(8)), [...original, ...original]);
  assert.equal(raster.data[3], 255);
});

test("tan leaves transparent pixels untouched", () => {
  const pixel = [183, 136, 106, 0];
  const raster = { width: 1, height: 1, data: Uint8ClampedArray.from(pixel) };
  const mask = { width: 1, height: 1, data: Float32Array.from([1]) };
  adjustSkin(raster, { tan: 0.65 }, skinMaskWeight(mask, raster));
  assert.deepEqual(Array.from(raster.data), pixel);
});
