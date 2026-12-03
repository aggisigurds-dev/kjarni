import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_WAN_SETTINGS, normalizeWanSettings } from "./wanSettings.ts";

test("Wan defaults to 720p with go_fast off so 5s clips are not crushed to ~600 kB", () => {
  assert.equal(DEFAULT_WAN_SETTINGS.resolution, "720p");
  assert.equal(DEFAULT_WAN_SETTINGS.goFast, false);
  const fromOldStore = normalizeWanSettings({ resolution: "720p", interpolateOutput: false });
  assert.equal(fromOldStore.goFast, false);
  assert.equal(normalizeWanSettings({ goFast: true }).goFast, true);
});

test("V2 defaults to LightX2V LoRA and sample_shift 12", () => {
  assert.equal(DEFAULT_WAN_SETTINGS.loraPreset, "lightx2v");
  assert.equal(DEFAULT_WAN_SETTINGS.sampleShift, 12);
  assert.equal(normalizeWanSettings({}).loraPreset, "lightx2v");
  assert.equal(normalizeWanSettings({ sampleShift: 99 }).sampleShift, 20);
  assert.equal(normalizeWanSettings({ loraPreset: "instagirl" }).loraScale, 0.8);
});
