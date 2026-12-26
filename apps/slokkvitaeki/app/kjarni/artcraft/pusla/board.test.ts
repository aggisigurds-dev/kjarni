import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BOARD_PRESETS,
  EXPORT_JPEG_QUALITY,
  MAX_BOARD,
  clampBoard,
  coverScale,
  fitScale,
  layerDrawSize,
  layerFilter,
  nextLayerName,
  placeLayer,
} from "./board.ts";
import { EXPORT_JPEG_QUALITY as NATIVE_JPEG, MAX_NATIVE_SIDE } from "../nativePixels.ts";

test("dæmigerð myndavélar-mynd er ekki skorin niður", () => {
  assert.deepEqual(clampBoard(6000, 4000), { width: 6000, height: 4000 });
  assert.deepEqual(clampBoard(8064, 6048), { width: 8064, height: 6048 });
  assert.deepEqual(clampBoard(12000, 6000), { width: 12000, height: 6000 });
});

test("borð stærra en þakið er skorið niður án þess að breyta hlutföllum", () => {
  const out = clampBoard(32768, 16384);
  assert.equal(out.width, MAX_BOARD);
  assert.equal(out.height, 8192);
});

test("bakgrunnur þekur borðið, hlutur passar inn án þess að klippast", () => {
  const board = { width: 1920, height: 1080 };
  const bg = placeLayer("bakgrunnur", 1000, 1000, board);
  assert.ok(bg.scale >= 1.92);
  const drawn = layerDrawSize({ nativeW: 1000, nativeH: 1000, scale: bg.scale });
  assert.ok(drawn.w >= board.width - 1);
  assert.ok(drawn.h >= board.height - 1);

  const part = placeLayer("persona", 4000, 3000, board);
  const size = layerDrawSize({ nativeW: 4000, nativeH: 3000, scale: part.scale });
  assert.ok(size.w <= board.width);
  assert.ok(size.h <= board.height);
  assert.equal(part.x, 960);
  assert.equal(part.y, 540);
});

test("stærð 1 þýðir upprunalegir punktar — engin smækkun", () => {
  const size = layerDrawSize({ nativeW: 5472, nativeH: 3648, scale: 1 });
  assert.equal(size.w, 5472);
  assert.equal(size.h, 3648);
  assert.ok(coverScale(1920, 1080, { width: 1920, height: 1080 }) === 1);
  assert.ok(fitScale(1920, 1080, { width: 1920, height: 1080 }, 1) === 1);
});

test("birta 0 er óbreytt, jákvæð birta lýsir", () => {
  assert.equal(layerFilter(0, 0), "brightness(1) contrast(1)");
  assert.equal(layerFilter(50, -20), "brightness(1.5) contrast(0.8)");
});

test("nöfn laga eru íslensk og telja", () => {
  assert.equal(nextLayerName("bakgrunnur", []), "Bakgrunnur");
  assert.equal(nextLayerName("persona", [{ kind: "persona" }]), "Persóna 2");
  assert.equal(nextLayerName("hlutur", [{ kind: "hlutur" }, { kind: "hlutur" }]), "Hluti 3");
});

test("forstillt borð og JPEG-gæði eru há", () => {
  assert.ok(BOARD_PRESETS.some((p) => p.width === 3840 && p.height === 2160));
  assert.ok(BOARD_PRESETS.some((p) => p.width === 7680 && p.height === 4320));
  assert.equal(EXPORT_JPEG_QUALITY, 1);
  assert.equal(MAX_BOARD, MAX_NATIVE_SIDE);
  assert.equal(EXPORT_JPEG_QUALITY, NATIVE_JPEG);
});
