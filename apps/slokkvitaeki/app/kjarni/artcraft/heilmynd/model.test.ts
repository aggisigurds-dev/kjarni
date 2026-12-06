import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_HEILMYND_SETTINGS, heilmyndResultIsVideo, normalizeHeilmyndSettings } from "./model.ts";

test("normalizeHeilmyndSettings fills defaults", () => {
  assert.deepEqual(normalizeHeilmyndSettings(undefined), DEFAULT_HEILMYND_SETTINGS);
  assert.deepEqual(normalizeHeilmyndSettings({}), DEFAULT_HEILMYND_SETTINGS);
});

test("normalizeHeilmyndSettings clamps steps and cfg and keeps color fix", () => {
  const out = normalizeHeilmyndSettings({
    variant: "7b",
    steps: 99,
    cfg: 0.1,
    colorFix: false,
    format: "jpg",
  });
  assert.equal(out.variant, "7b");
  assert.equal(out.steps, 4);
  assert.equal(out.cfg, 0.5);
  assert.equal(out.colorFix, false);
  assert.equal(out.format, "jpg");
  assert.equal(out.keepFace, false);
});

test("normalizeHeilmyndSettings keeps keepFace off when set", () => {
  assert.equal(normalizeHeilmyndSettings({ keepFace: false }).keepFace, false);
});

test("unknown variant and format fall back", () => {
  const out = normalizeHeilmyndSettings({ variant: "12b" as never, format: "tiff" as never });
  assert.equal(out.variant, DEFAULT_HEILMYND_SETTINGS.variant);
  assert.equal(out.format, "png");
});

test("heilmyndResultIsVideo follows the result blob, not the next source kind", () => {
  const image = { type: "image/png" };
  const video = { type: "video/mp4" };
  assert.equal(heilmyndResultIsVideo(image), false);
  assert.equal(heilmyndResultIsVideo(image, "video"), false);
  assert.equal(heilmyndResultIsVideo(video), true);
  assert.equal(heilmyndResultIsVideo(video, "image"), true);
  assert.equal(heilmyndResultIsVideo({ type: "" }, "video"), true);
  assert.equal(heilmyndResultIsVideo({ type: "" }, "image"), false);
  assert.equal(heilmyndResultIsVideo(null, "video"), true);
});
