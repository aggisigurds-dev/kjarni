import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_REALESRGAN_SETTINGS,
  normalizeRealEsrganSettings,
} from "./realesrgan.ts";

test("Real-ESRGAN defaults to whole-image: 2×, GFPGAN off", () => {
  assert.equal(DEFAULT_REALESRGAN_SETTINGS.scale, 2);
  assert.equal(DEFAULT_REALESRGAN_SETTINGS.faceEnhance, false);
  assert.deepEqual(normalizeRealEsrganSettings(undefined), DEFAULT_REALESRGAN_SETTINGS);
  assert.deepEqual(normalizeRealEsrganSettings({}), DEFAULT_REALESRGAN_SETTINGS);
});

test("normalizeRealEsrganSettings only allows 2× or 4× and never infers face enhance", () => {
  assert.equal(normalizeRealEsrganSettings({ scale: 4 }).scale, 4);
  assert.equal(normalizeRealEsrganSettings({ scale: 8 as never }).scale, 2);
  assert.equal(normalizeRealEsrganSettings({ faceEnhance: true }).faceEnhance, true);
  assert.equal(normalizeRealEsrganSettings({ faceEnhance: false }).faceEnhance, false);
  assert.equal(normalizeRealEsrganSettings({ faceEnhance: "yes" as never }).faceEnhance, false);
});
