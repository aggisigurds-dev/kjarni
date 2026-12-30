import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_DIFFBIR_SETTINGS, normalizeDiffbirSettings } from "./model.ts";

test("normalizeDiffbirSettings defaults to whole-image general_scenes", () => {
  const out = normalizeDiffbirSettings(undefined);
  assert.deepEqual(out, DEFAULT_DIFFBIR_SETTINGS);
  assert.equal(out.scope, "general_scenes");
});

test("normalizeDiffbirSettings keeps whole-image scope and clamps steps", () => {
  const out = normalizeDiffbirSettings({
    scope: "faces",
    scale: 4,
    steps: 3,
    tiled: true,
    colorFix: "adain",
  });
  assert.equal(out.scope, "faces");
  assert.equal(out.scale, 4);
  assert.equal(out.steps, 10);
  assert.equal(out.tiled, true);
  assert.equal(out.colorFix, "adain");
  assert.equal(out.keepFace, false);
});

test("normalizeDiffbirSettings keeps keepFace off when set", () => {
  assert.equal(normalizeDiffbirSettings({ keepFace: false }).keepFace, false);
});

test("invalid scale and scope fall back so body skin is not skipped", () => {
  const out = normalizeDiffbirSettings({ scope: "hands" as never, scale: 8 as never });
  assert.equal(out.scope, "general_scenes");
  assert.equal(out.scale, 2);
});
