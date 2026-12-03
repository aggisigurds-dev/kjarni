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

test("V2 defaults to no LoRA so the fast engine is not auto-distilled", () => {
  assert.equal(DEFAULT_WAN_SETTINGS.loraPreset, "none");
  assert.equal(normalizeWanSettings({}).loraPreset, "none");
  assert.equal(normalizeWanSettings({ sampleShift: 99 }).sampleShift, 20);
  assert.equal(normalizeWanSettings({ loraPreset: "instagirl" }).loraScale, 0.8);
  assert.equal(normalizeWanSettings({ loraPreset: "instareal" }).loraPreset, "instareal");
  assert.equal(normalizeWanSettings({ loraPreset: "instareal" }).loraScale, 0.8);
  assert.equal(normalizeWanSettings({ loraPreset: "lightx2v" }).loraPreset, "lightx2v");
});

test("V2 defaults to A14B quality engine so 720p is not crushed to ~1 MB", () => {
  assert.equal(DEFAULT_WAN_SETTINGS.wanEngine, "a14b");
  assert.equal(DEFAULT_WAN_SETTINGS.sampleSteps, 40);
  assert.equal(DEFAULT_WAN_SETTINGS.sampleShift, 5);
  assert.equal(normalizeWanSettings({}).wanEngine, "a14b");
  assert.equal(normalizeWanSettings({ wanEngine: "fast" }).wanEngine, "fast");
  assert.equal(normalizeWanSettings({ wanEngine: "a14b", numFrames: 121 }).numFrames, 100);
  assert.equal(normalizeWanSettings({ wanEngine: "a14b", framesPerSecond: 30 }).framesPerSecond, 24);
  assert.equal(normalizeWanSettings({ wanEngine: "fast", numFrames: 121 }).numFrames, 121);
  assert.equal(normalizeWanSettings({ sampleSteps: 99 }).sampleSteps, 50);
});
