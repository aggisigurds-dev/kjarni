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
