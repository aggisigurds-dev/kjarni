import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_EDIT_ENGINE,
  DEFAULT_KEEP_FOREGROUND,
  buildKontextEditInput,
  buildKontextPoseInput,
  buildPImageEditInput,
  buildQwenPoseInput,
  DEFAULT_POSU_VEL,
  isEditEngine,
  isPosuVel,
  wrapEditPrompt,
  wrapPosePrompt,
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

test("pósubreyting biður ekki um óbreytta stellingu eða uppstillingu", () => {
  const p = wrapPosePrompt("Change only the pose of the person: the person is now lying flat on the back.");
  assert.ok(p.startsWith("Change only the pose of the person: the person is now lying flat on the back. Keep"));
  // Viðbæturnar úr wrapEditPrompt vinna á móti pósubreytingu.
  assert.ok(!/original composition/i.test(p));
  assert.ok(!/their pose/i.test(p));
  assert.ok(!/camera angle/i.test(p));
  assert.match(p, /identical face/);
  assert.match(p, /same background/);
  assert.ok(!p.includes(".."));
  assert.ok(!/skeleton/.test(p));
  assert.match(wrapPosePrompt("sit down", true), /second image is a stick-figure skeleton/);
  assert.equal(wrapPosePrompt("   "), "");
});

test("Kontext-pósuinntak: PNG, hlutfall frumritsins og engin forgrunnsvörn", () => {
  const input = buildKontextPoseInput({ image: "https://x/a.png", prompt: "the person is now sitting" });
  assert.equal(input.input_image, "https://x/a.png");
  assert.equal(input.aspect_ratio, "match_input_image");
  assert.equal(input.output_format, "png");
  assert.equal(input.go_fast, false);
  assert.equal(input.disable_safety_checker, false);
  assert.ok(!/Do not change the person/.test(String(input.prompt)));
  assert.equal("seed" in input, false);
  assert.equal(buildKontextPoseInput({ image: "a", prompt: "b", seed: 7.9, disableSafetyChecker: true }).seed, 7);
});

test("Qwen-pósuinntak: manneskjan fyrst, beinagrindin svo", () => {
  const input = buildQwenPoseInput({ image: "https://x/a.png", beinagrind: "https://x/b.png", prompt: "sit" });
  assert.deepEqual(input.image, ["https://x/a.png", "https://x/b.png"]);
  assert.match(String(input.prompt), /skeleton/);
  assert.equal(input.aspect_ratio, "match_input_image");
  assert.equal(input.output_format, "png");
  assert.equal(input.disable_safety_checker, false);
});

test("pósuvél: Kontext sjálfgefin, aðeins þekktar vélar gildar", () => {
  assert.equal(DEFAULT_POSU_VEL, "kontext");
  assert.equal(isPosuVel("qwen"), true);
  assert.equal(isPosuVel("quality"), false);
});
