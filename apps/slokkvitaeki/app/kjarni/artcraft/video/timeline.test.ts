import assert from "node:assert/strict";
import { test } from "node:test";
import {
  continueAt,
  defaultContinueTime,
  formatSeconds,
  globalTime,
  locate,
  segmentLength,
  snapToFrame,
  totalLength,
} from "./timeline.ts";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≉ ${b}`);

test("segment length respects in/out points and the file length", () => {
  assert.equal(segmentLength({ duration: 5, inT: 0, outT: 5 }), 5);
  near(segmentLength({ duration: 5, inT: 0.0625, outT: 4 }), 3.9375);
  assert.equal(segmentLength({ duration: 5, inT: 0, outT: 9 }), 5, "out beyond the file is clamped");
  assert.equal(segmentLength({ duration: 5, inT: 4, outT: 3 }), 0, "inverted is empty");
});

test("locate and globalTime are inverse across clip boundaries", () => {
  const segs = [
    { duration: 5, inT: 0, outT: 4 },
    { duration: 5, inT: 0.5, outT: 5 },
  ];
  assert.equal(totalLength(segs), 8.5);
  assert.deepEqual(locate(segs, 1), { index: 0, local: 1 });
  assert.deepEqual(locate(segs, 4), { index: 1, local: 0.5 }, "boundary belongs to the next clip");
  assert.deepEqual(locate(segs, 6), { index: 1, local: 2.5 });
  assert.deepEqual(locate(segs, 99), { index: 1, local: 5 }, "past the end clamps to the end");
  for (const t of [0, 0.7, 3.99, 4, 5.25, 8.5]) {
    const { index, local } = locate(segs, t);
    near(globalTime(segs, index, local), t);
  }
});

test("continuing from a frame trims there, drops what follows, and skips the duplicated seam frame", () => {
  const segs = [
    { duration: 5, inT: 0, outT: 5, id: "a" },
    { duration: 5, inT: 0.0625, outT: 5, id: "b" },
  ];
  // Halda áfram 1 s fyrir enda fyrstu klippunnar: b dettur út.
  const out = continueAt(segs, 4, { duration: 5, inT: 0, outT: 5, id: "c" }, 16);
  assert.deepEqual(
    out.map((s) => s.id),
    ["a", "c"],
  );
  assert.equal(out[0].outT, 4);
  near(out[1].inT, 1 / 16);
  near(totalLength(out), 4 + 5 - 1 / 16);
  assert.deepEqual(continueAt([], 3, { duration: 5, inT: 0, outT: 5 }), [{ duration: 5, inT: 0, outT: 5 }]);
});

test("default continue point is a second before the end; frames snap to the frame grid", () => {
  assert.equal(defaultContinueTime(5.0625), 4.0625);
  assert.equal(defaultContinueTime(0.5), 0);
  assert.equal(defaultContinueTime(Number.NaN), 0);
  near(snapToFrame(4.03, 16), 4);
  near(snapToFrame(4.04, 16), 4.0625);
  assert.equal(formatSeconds(6.25), "6,3");
  assert.equal(formatSeconds(-1), "0,0");
});

test("video presets: lengths stay inside what the models accept", async () => {
  const { LENGTHS, expectedSeconds, lengthsFor, nearestAspect, outputFps } = await import("./presets.ts");
  for (const l of LENGTHS) {
    if (l.model === "wan") {
      assert.ok((l.numFrames ?? 0) >= 81 && (l.numFrames ?? 0) <= 100, `${l.id} frames within A14B 81–100`);
      assert.ok((l.fps ?? 0) >= 5 && (l.fps ?? 0) <= 24, `${l.id} fps within A14B 5–24`);
      assert.equal(l.interpolate, undefined, `${l.id} interpolates only on the fast engine`);
    } else {
      assert.ok(l.duration === 5 || l.duration === 10, `${l.id} Kling 5 or 10 s`);
    }
  }
  assert.equal(new Set(LENGTHS.map((l) => l.id)).size, LENGTHS.length);
  assert.ok(Math.abs(expectedSeconds(lengthsFor("wan")[1]) - 7.5) < 0.01);
  assert.equal(expectedSeconds(lengthsFor("wan")[2]), 10);
  assert.equal(outputFps(lengthsFor("wan")[2]), 10);
  assert.equal(outputFps(lengthsFor("kling")[0]), 24);
  assert.equal(nearestAspect(1080, 1920), "9:16");
  assert.equal(nearestAspect(1920, 1080), "16:9");
  assert.equal(nearestAspect(1000, 1100), "1:1");
});

test("reframing: cover crops to the ratio, contain keeps the whole picture", async () => {
  const { reframePlan } = await import("./presets.ts");
  // Skammsnið 1000×1500 → 16:9 klippt: full breidd, 562,5 há, aðeins ofan við miðju.
  const c = reframePlan(1000, 1500, 16 / 9, "cover", 4000);
  assert.ok(Math.abs(c.src.w - 1000) < 1e-9 && Math.abs(c.src.h - 562.5) < 1e-9);
  assert.ok(Math.abs(c.src.y - (1500 - 562.5) * 0.4) < 1e-9);
  assert.ok(Math.abs(c.width / c.height - 16 / 9) < 0.01);
  // Sama í contain: 2667×1500 rammi, öll myndin í miðjunni.
  const f = reframePlan(1000, 1500, 16 / 9, "contain", 4000);
  assert.equal(f.height, 1500);
  assert.equal(f.width, 2667);
  assert.ok(Math.abs(f.dst.w - 1000) < 1e-9 && Math.abs(f.dst.x - (2667 - 1000) / 2) < 1e-9);
  // Upprunalegt hlutfall: óbreytt, en minnkað að maxSide.
  const o = reframePlan(3000, 2000, null, "cover", 1920);
  assert.deepEqual([o.width, o.height], [1920, 1280]);
  // Aldrei stækkað.
  const small = reframePlan(400, 300, 1, "cover", 1920);
  assert.deepEqual([small.width, small.height], [300, 300]);
});

test("video prompt slots: always five, editable, broken storage falls back", async () => {
  const { defaultVideoPromptSlots, normalizeVideoPromptSlots, VIDEO_PROMPT_SLOTS } = await import("./presets.ts");
  assert.equal(VIDEO_PROMPT_SLOTS, 5);
  const d = defaultVideoPromptSlots();
  assert.equal(d.length, 5);
  assert.ok(d.every((s) => s.label && s.prompt));
  assert.deepEqual(normalizeVideoPromptSlots(null), d);
  assert.deepEqual(normalizeVideoPromptSlots("rugl"), d);
  const edited = normalizeVideoPromptSlots([{ label: " Hoppar ", prompt: "the person jumps" }, { label: "", prompt: "" }, 7]);
  assert.equal(edited.length, 5);
  assert.deepEqual(edited[0], { label: "Hoppar", prompt: "the person jumps" });
  assert.equal(edited[1].label, d[1].label, "empty label falls back");
  assert.equal(edited[1].prompt, "", "an emptied prompt stays empty");
  assert.deepEqual(edited[2], d[2]);
  assert.equal(normalizeVideoPromptSlots([{ label: "x".repeat(50), prompt: "p" }])[0].label.length, 24);
});

test("blank-frame check: black, flat or transparent frames are rejected, real frames pass", async () => {
  const { isBlankFrame } = await import("./frameCheck.ts");
  const make = (f: (i: number) => [number, number, number, number]) => {
    const d = new Uint8ClampedArray(32 * 32 * 4);
    for (let i = 0; i < 32 * 32; i++) d.set(f(i), i * 4);
    return d;
  };
  assert.equal(isBlankFrame(make(() => [0, 0, 0, 255])), true, "black");
  assert.equal(isBlankFrame(make(() => [128, 128, 128, 255])), true, "flat grey");
  assert.equal(isBlankFrame(make(() => [0, 0, 0, 0])), true, "transparent");
  assert.equal(isBlankFrame(make((i) => [i % 2 ? 1 : 0, 0, 0, 255])), true, "black with 1-level noise");
  // Raunverulegur rammi: andlit/form á bakgrunni.
  assert.equal(isBlankFrame(make((i) => { const x = i % 32, y = Math.floor(i / 32); const r = (x - 16) ** 2 + (y - 12) ** 2 < 60; return r ? [210, 160, 130, 255] : [60, 70, 80, 255]; })), false);
  // Dökk en ekki svört sena hefur samt dreifni.
  assert.equal(isBlankFrame(make((i) => [10 + (i % 7) * 3, 12, 15, 255])), false);
  assert.equal(isBlankFrame(new Uint8ClampedArray(0)), true);
});
