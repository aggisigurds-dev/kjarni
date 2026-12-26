import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseStitchFps, formatMediaBytes, recorderBitrate, recorderFps } from "./bitrate.ts";

test("recorderBitrate follows source so a 5s continuation stitch is not 10 MB", () => {
  // Tvær 600 kB × 5 sek klippur (Wan 480p go_fast) soðnar í ~10 sek.
  const bps = recorderBitrate(854, 480, { durationSec: 10, sourceBytes: 2 * 600 * 1024 });
  assert.ok(bps < 3_000_000, `${bps} bps should stay near the 600 kB clips, not 8 Mbps`);
  const tenSecBytes = (bps / 8) * 10;
  assert.ok(tenSecBytes < 4 * 1024 * 1024, `10s stitch ${tenSecBytes} bytes would still balloon`);
});

test("recorderBitrate without source stays in a 480p/720p band, never 8 Mbps floor", () => {
  const sd = recorderBitrate(854, 480);
  const hd = recorderBitrate(1280, 720);
  assert.ok(sd >= 1_200_000 && sd <= 3_000_000, `${sd}`);
  assert.ok(hd >= 3_000_000 && hd <= 6_000_000, `${hd}`);
  assert.ok(recorderBitrate(3840, 2160) <= 6_000_000);
});

test("formatMediaBytes matches the sizes Agnar quotes", () => {
  assert.equal(formatMediaBytes(600 * 1024), "600.0 kB");
  assert.equal(formatMediaBytes(10 * 1024 * 1024), "10.0 MB");
});

test("recorderFps keeps interpolate 30 and Kling 24, defaults to Wan 16", () => {
  assert.equal(recorderFps(), 16);
  assert.equal(recorderFps(24), 24);
  assert.equal(recorderFps(30), 30);
  assert.equal(recorderFps(60), 30);
});

test("chooseStitchFps prefers the fastest clip so Kling is not played at 16 fps", () => {
  assert.equal(chooseStitchFps([]), 24);
  assert.equal(chooseStitchFps([16]), 16);
  assert.equal(chooseStitchFps([16, 24]), 24);
  assert.equal(chooseStitchFps([16, 30]), 30);
});
