import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveUpscaleMode } from "./mode.ts";

test("ArtLinks ?mode= wins over the stored Upplyfting engine", () => {
  assert.equal(resolveUpscaleMode("?mode=ultrasharp", "realesrgan"), "ultrasharp");
  assert.equal(resolveUpscaleMode("mode=flux", "topaz"), "flux");
  assert.equal(resolveUpscaleMode("?mode=supir", null), "supir");
  assert.equal(resolveUpscaleMode("?mode=recraft", "clarity"), "recraft");
  assert.equal(resolveUpscaleMode("?mode=invsr", null), "invsr");
  assert.equal(resolveUpscaleMode("?mode=crystal", "supir"), "crystal");
});

test("unknown or missing ?mode= falls back to storage, then Real-ESRGAN", () => {
  assert.equal(resolveUpscaleMode("", "topaz"), "topaz");
  assert.equal(resolveUpscaleMode("?mode=nope", "clarity"), "clarity");
  assert.equal(resolveUpscaleMode("", null), "realesrgan");
  assert.equal(resolveUpscaleMode("?foo=bar", "garbage"), "realesrgan");
});
