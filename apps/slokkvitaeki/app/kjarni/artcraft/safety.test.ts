import assert from "node:assert/strict";
import { test } from "node:test";
import { SAFETY_LABEL, toolSafety } from "./safety.ts";

test("enhance tools that restore skin have no cloud NSFW filter", () => {
  assert.equal(toolSafety("heilmynd"), "unrestricted");
  assert.equal(toolSafety("diffbir"), "unrestricted");
  assert.equal(toolSafety("upplyfting"), "unrestricted");
  assert.equal(SAFETY_LABEL.unrestricted, "Unrestricted");
});

test("Wan tools expose a safety-checker toggle; Kling-only path is filtered in UI copy", () => {
  assert.equal(toolSafety("skyjahreyfi-v2"), "toggle");
  assert.equal(toolSafety("skyjahreyfi-v3"), "toggle");
  assert.equal(toolSafety("skyjahreyfimynd"), "toggle");
  assert.equal(toolSafety("myndband-framhald"), "toggle");
});

test("unknown tools are unmarked", () => {
  assert.equal(toolSafety("not-a-tool"), undefined);
});
