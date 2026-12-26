import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_ULTRASHARP_SETTINGS, normalizeUltraSharpSettings } from "./ultrasharp.ts";
import { DEFAULT_FLUXUP_SETTINGS, normalizeFluxUpSettings } from "./fluxup.ts";
import { DEFAULT_SUPIR_SETTINGS, normalizeSupirSettings } from "./supir.ts";

test("UltraSharp defaults to ComfyUI two-stage: 2×, denoise 0.20", () => {
  assert.equal(DEFAULT_ULTRASHARP_SETTINGS.scale, 2);
  assert.equal(DEFAULT_ULTRASHARP_SETTINGS.denoise, 0.2);
  assert.deepEqual(normalizeUltraSharpSettings(undefined), DEFAULT_ULTRASHARP_SETTINGS);
  assert.equal(normalizeUltraSharpSettings({ denoise: 0.9 }).denoise, 0.4);
  assert.equal(normalizeUltraSharpSettings({ denoise: 0.05 }).denoise, 0.15);
  assert.equal(normalizeUltraSharpSettings({ scale: 8 as never }).scale, 2);
});

test("Flux upscaler defaults to low denoise 0.20 and 2×", () => {
  assert.equal(DEFAULT_FLUXUP_SETTINGS.denoise, 0.2);
  assert.equal(DEFAULT_FLUXUP_SETTINGS.scale, 2);
  assert.equal(normalizeFluxUpSettings({ steps: 99 }).steps, 30);
  assert.equal(normalizeFluxUpSettings({ denoise: 1 }).denoise, 0.4);
});

test("SUPIR defaults to restore-in-place (1×) with 30 EDM steps", () => {
  assert.equal(DEFAULT_SUPIR_SETTINGS.scale, 1);
  assert.equal(DEFAULT_SUPIR_SETTINGS.steps, 30);
  assert.equal(normalizeSupirSettings({ steps: 5 }).steps, 20);
  assert.equal(normalizeSupirSettings({ scale: 4 as never }).scale, 1);
});
