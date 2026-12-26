import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_EDIT_ENGINE,
  DEFAULT_KEEP_FOREGROUND,
  buildKontextEditInput,
  buildPImageEditInput,
  isEditEngine,
  wrapEditPrompt,
} from "./editQuality.ts";

test("Hraðbreyta defaults to Kontext quality, not Pruna turbo", () => {
  assert.equal(DEFAULT_EDIT_ENGINE, "quality");
  assert.equal(DEFAULT_KEEP_FOREGROUND, true);
  assert.equal(isEditEngine("fast"), true);
  assert.equal(isEditEngine("turbo"), false);
});

test("Pruna input never enables turbo and matches the source aspect", () => {
  const input = buildPImageEditInput({
    image: "https://example.test/a.jpg",
    prompt: "put her in a studio",
    keepForeground: true,
  });
  assert.equal(input.turbo, false);
  assert.equal(input.aspect_ratio, "match_input_image");
  assert.deepEqual(input.images, ["https://example.test/a.jpg"]);
  assert.match(String(input.prompt), /Edit only the background/);
});

test("Kontext quality input is PNG with go_fast off", () => {
  const input = buildKontextEditInput({
    image: "https://example.test/a.jpg",
    prompt: "put her in a studio",
    seed: 7,
    keepForeground: true,
  });
  assert.equal(input.input_image, "https://example.test/a.jpg");
  assert.equal(input.output_format, "png");
  assert.equal(input.go_fast, false);
  assert.equal(input.aspect_ratio, "match_input_image");
  assert.equal(input.seed, 7);
  assert.match(String(input.prompt), /Do not change the person/);
});

test("wrapEditPrompt asks to keep identity when foreground is not locked", () => {
  assert.match(wrapEditPrompt("red dress", false), /subject's identity/);
  assert.equal(wrapEditPrompt("  ", true), "");
});
