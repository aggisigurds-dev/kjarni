import assert from "node:assert/strict";
import { test } from "node:test";
import { PDF_SAFE_AREA } from "./import-limits";
import { minnkaTif, planTiffRaster } from "./tiff-raster";

test("9933×7081 TIF is planned down to the 40 MP budget", () => {
  const plan = planTiffRaster(9933, 7081, 7200);
  assert.ok(plan.width * plan.height <= PDF_SAFE_AREA);
  assert.ok(plan.width < 9933);
  assert.ok(plan.warning);
});

const grar = (W: number, H: number, data: Uint8Array) => ({ width: W, height: H, data, t262: [1], t258: [8] });

test("minnkun: mjó lína hverfur hvergi og er jafnþykk alla leið", () => {
  // 1 díls lóðréttar línur á 10 díla fresti, minnkað í 3/4: næsti-díll sleppti sumum og hélt öðrum óskertum
  const W = 200, H = 40, data = new Uint8Array(W * H).fill(255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 10) data[y * W + x] = 0;
  const ut = minnkaTif(grar(W, H, data), 150);
  assert.deepEqual([ut.width, ut.height], [150, 30]);
  for (let i = 0; i < 20; i++) {
    let blek = 0;
    for (let x = Math.floor(i * 7.5); x < Math.floor(i * 7.5) + 2; x++) blek += 255 - ut.rgba[(5 * 150 + x) * 4];
    assert.ok(blek > 150 && blek < 240, `lína ${i}: blek ${blek}`);
  }
});

test("full stærð: hver díll óbreyttur; litaspjald og hvítt-er-núll lesin rétt", () => {
  const d = new Uint8Array([0, 128, 255, 7]);
  assert.deepEqual([...minnkaTif(grar(2, 2, d), 7200).rgba].filter((_, i) => i % 4 === 0), [0, 128, 255, 7]);
  assert.equal(minnkaTif({ ...grar(2, 2, d), t262: [0] }, 7200).rgba[0], 255);
  const spjald = new Array(768).fill(0);
  spjald[7] = 200 << 8; // vísir 7 = rautt
  assert.deepEqual([...minnkaTif({ ...grar(2, 2, d), t262: [3], t320: spjald }, 7200).rgba.slice(12)], [200, 0, 0, 255]);
});

test("ordinary small TIF keeps native size", () => {
  const plan = planTiffRaster(800, 600, 7200);
  assert.equal(plan.width, 800);
  assert.equal(plan.height, 600);
  assert.equal(plan.warning, undefined);
});
