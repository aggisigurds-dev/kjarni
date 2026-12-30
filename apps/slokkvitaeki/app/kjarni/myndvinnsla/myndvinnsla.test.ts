import assert from "node:assert/strict";
import { test } from "node:test";
import { bodyDisplacementField, deriveBodyFrame, normalizeTune } from "../artcraft/likami/bodyWarp.ts";
import type { GuideControl } from "./body-guides.ts";
import { averageSkinColor, emptyMask, maskFromClasses, paintMask } from "./regions.ts";
import { applyBrush, emptyWarp, WARP_GRID } from "./reshape.ts";
import { registerHooks } from "node:module";

// body-guides flytur inn án endingar (eins og Next vill); Node þarf ".ts" til að finna skrána.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (problem) {
      if (specifier.startsWith(".") && !/\.[a-z]+$/.test(specifier)) return next(`${specifier}.ts`, context);
      throw problem;
    }
  },
});
const { guidesFor, manualFrame, moveHandle } = await import("./body-guides.ts");

const stride = WARP_GRID + 1;
const node = (x: number, y: number) => (Math.round(y * WARP_GRID) * stride + Math.round(x * WARP_GRID)) * 2;
const center = { x: 0.5, y: 0.5 };

test("Stækka og Minnka virka á kyrrum bendli", () => {
  for (const [brush, sign] of [["expand", -1], ["pinch", 1]] as const) {
    const warp = emptyWarp();
    applyBrush(warp, center, center, 0.2, 0.4, brush, 1, 0.5);
    // Sviðið varpar úttaki í upprunamynd: Stækka sækir nær miðju (neikvætt hægra megin).
    const right = warp[node(0.6, 0.5)];
    assert.ok(Math.sign(right) === sign, `${brush}: ${right}`);
    assert.ok(Math.abs(right) > 0.01, `${brush} of veikt: ${right}`);
    assert.equal(warp[node(0.9, 0.5)], 0);
  }
});

test("Stækka brýtur netið aldrei saman þótt haldið sé lengi", () => {
  const warp = emptyWarp();
  for (let i = 0; i < 600; i++) applyBrush(warp, center, center, 0.2, 1, "expand", 1, 0.05);
  const row = Math.round(0.5 * WARP_GRID);
  let previous = -Infinity;
  for (let x = 0; x <= WARP_GRID; x++) {
    const source = x / WARP_GRID + warp[(row * stride + x) * 2];
    assert.ok(source >= previous, `brot við x=${x}`);
    previous = source;
  }
});

test("Laga til baka dregur sviðið að núlli", () => {
  const warp = emptyWarp();
  applyBrush(warp, center, center, 0.2, 0.4, "pinch", 1, 0.5);
  const before = Math.abs(warp[node(0.6, 0.5)]);
  applyBrush(warp, center, center, 0.2, 1, "restore", 1, 0.2);
  assert.ok(Math.abs(warp[node(0.6, 0.5)]) < before * 0.6);
});

test("Ýta fylgir færslu", () => {
  const warp = emptyWarp();
  applyBrush(warp, center, { x: 0.55, y: 0.5 }, 0.2, 0.5, "push", 1);
  assert.ok(warp[node(0.5, 0.5)] < -0.01);
});

const controls: GuideControl[] = ["slim", "sculpt", "waist", "hips", "bust", "shoulders", "arms", "thighs", "legs", "head"];
const tune = normalizeTune({ waist: -1, hips: 1, bust: 1, shoulders: -1, slim: -1, legs: 1, head: 1, arms: -1, thighs: -1 });

test("handvirkur rammi hefur punkta fyrir alla sleða", () => {
  const frame = manualFrame(0.75);
  assert.ok(frame);
  for (const control of controls) assert.ok(guidesFor(control, frame, 0.75).handles.length > 0, control);
});

test("punktur lendir þar sem hann er settur", () => {
  const frame = manualFrame(0.75)!;
  const moved = moveHandle(frame, "waist:c", { x: 0.62, y: 0.44 }, 0.75);
  const handle = guidesFor("waist", moved, 0.75).handles.find((entry) => entry.id === "waist:c")!;
  assert.ok(Math.abs(handle.x - 0.62) < 1e-6 && Math.abs(handle.y - 0.44) < 1e-6);
  const wide = moveHandle(moved, "waist:r", { x: 0.8, y: 0.1 }, 0.75);
  assert.ok(Math.abs(wide.bands.waist.half - 0.18) < 1e-6);
  assert.equal(wide.bands.waist.y, moved.bands.waist.y);
  // Olnbogi er endi tveggja búta — báðir fylgja.
  const joints = guidesFor("arms", frame, 0.75).handles;
  const bent = moveHandle(frame, joints[1].id, { x: 0.9, y: 0.35 }, 0.75);
  assert.equal(bent.arms!.filter((segment) => [segment.a, segment.b].some((end) => end.x === 0.9 && end.y === 0.35)).length, 2);
});

test("sama hvert punktar eru dregnir: sviðið helst endanlegt og svæðin í röð", () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let frame = manualFrame(0.75)!;
  for (let i = 0; i < 400; i++) {
    const control = controls[Math.floor(random() * controls.length)];
    const handles = guidesFor(control, frame, 0.75).handles;
    const handle = handles[Math.floor(random() * handles.length)];
    frame = moveHandle(frame, handle.id, { x: random() * 1.4 - 0.2, y: random() * 1.4 - 0.2 }, 0.75);
    const { shoulders, bust, waist, hips } = frame.bands;
    assert.ok(shoulders.y < bust.y && bust.y < waist.y && waist.y < hips.y, `röð eftir ${handle.id}`);
    for (let k = 1; k < frame.center.length; k++) assert.ok(frame.center[k].y > frame.center[k - 1].y);
  }
  const field = bodyDisplacementField(frame, tune, 0.75);
  assert.ok(field.every(Number.isFinite));
});

test("gríma: húðlitur og handvirk leiðrétting", () => {
  const size = 16;
  const plane = (value: (x: number) => number) => ({ data: Float32Array.from({ length: size * size }, (_, i) => value(i % size)), width: size, height: size });
  const mask = maskFromClasses(plane((x) => (x < 8 ? 0 : 1)), plane((x) => (x < 8 ? 1 : 0)), plane(() => 0));
  assert.equal(mask.data[0], 255);
  assert.equal(mask.data[1], 255);
  assert.equal(mask.data[(size - 1) * 4], 0);
  const pixels = { data: new Uint8ClampedArray(size * size * 4), width: size, height: size };
  for (let i = 0; i < size * size; i++) pixels.data.set(i % size < 8 ? [200, 150, 120, 255] : [20, 200, 220, 255], i * 4);
  const color = averageSkinColor(mask, pixels)!;
  assert.ok(Math.abs(color[0] - 200 / 255) < 1e-6 && Math.abs(color[2] - 120 / 255) < 1e-6);

  const blank = emptyMask(1);
  assert.equal(paintMask(blank, center, center, 0.1, 1, "skin", true), true);
  const middle = (Math.floor(blank.height / 2) * blank.width + Math.floor(blank.width / 2)) * 4;
  assert.equal(blank.data[middle + 2], 255);
  paintMask(blank, center, center, 0.1, 1, "skin", false);
  assert.equal(blank.data[middle + 2], 0);
  assert.equal(blank.data[middle + 3], 0);
  assert.equal(blank.person, false);
  paintMask(blank, center, center, 0.1, 1, "person", true);
  assert.equal(blank.data[middle], 255);
  assert.equal(blank.person, true);
  assert.ok(deriveBodyFrame([]) === null);
});

test("aðdráttur: punkturinn undir bendlinum helst kyrr og 1× er alltaf í miðju", async () => {
  const { zoomAt, clampView, fitInside, HOME, MAX_ZOOM } = await import("./zoom.ts");
  const near = zoomAt(HOME, 2, 100, -50, 800, 600);
  assert.equal(near.z, 2);
  // Punkturinn (100, -50) frá miðju var á efnishniti (100, -50); eftir stækkun er hann enn undir bendlinum.
  assert.equal(near.x + 100 * 2, 100);
  assert.equal(near.y + -50 * 2, -50);
  const back = zoomAt(near, 0.25, 300, 200, 800, 600);
  assert.deepEqual(back, { z: 1, x: 0, y: 0 });
  assert.equal(zoomAt(HOME, 100, 0, 0, 800, 600).z, MAX_ZOOM);
  assert.deepEqual(clampView({ z: 2, x: 9999, y: -9999 }, 800, 600), { z: 2, x: 400, y: -300 });
  assert.deepEqual(fitInside(0.5, 800, 600), { width: 300, height: 600 });
  assert.deepEqual(fitInside(2, 800, 600), { width: 800, height: 400 });
});
