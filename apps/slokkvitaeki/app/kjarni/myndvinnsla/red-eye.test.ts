import assert from "node:assert/strict";
import { test } from "node:test";
import { eyeSpots, fixRedEyes, redness } from "./red-eye.ts";

function mynd(width: number, height: number, litur: [number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set([...litur, 255], i);
  return data;
}

test("rauðleiki: rautt auga já, húð, augnhvíta og glampi nei", () => {
  assert.equal(redness(220, 40, 50), 1);
  assert.equal(redness(200, 150, 130), 0); // húð
  assert.equal(redness(190, 120, 110), 0); // rjóð húð / augnhvarmur
  assert.equal(redness(240, 240, 240), 0); // glampi
  assert.equal(redness(40, 10, 10), 0); // dökkt sjáaldur
});

test("rauðleiki: brúnt er ekki rautt (dökk húð, sólbrún húð, brún lithimna)", () => {
  assert.equal(redness(141, 85, 36), 0); // dökk húð
  assert.equal(redness(198, 134, 66), 0); // sólbrún húð
  assert.equal(redness(120, 72, 40), 0); // brún lithimna
  assert.equal(redness(110, 55, 40) < 0.3, true); // rauðbrún lithimna: nánast ósnert
});

test("rauðleiki: dauft rautt auga næst að hluta", () => {
  assert.ok(redness(240, 140, 130) > 0.2);
});

test("rautt sjáaldur verður dökkt og hlutlaust, húðin í kring óbreytt", () => {
  const w = 40;
  const data = mynd(w, w, [200, 150, 130]);
  for (let y = 16; y < 24; y++) for (let x = 16; x < 24; x++) data.set([220, 40, 50, 255], (y * w + x) * 4);
  const fyrir = data.slice();
  const breytt = fixRedEyes(data, w, w, [{ x: 20, y: 20, radius: 12 }]);
  assert.equal(breytt, 64);
  const i = (20 * w + 20) * 4;
  assert.ok(data[i] < 60, `rautt eftir: ${data[i]}`);
  assert.ok(Math.abs(data[i] - data[i + 1]) < 20 && Math.abs(data[i] - data[i + 2]) < 20);
  const hud = (5 * w + 20) * 4;
  assert.deepEqual([...data.slice(hud, hud + 4)], [...fyrir.slice(hud, hud + 4)]);
});

test("rautt utan augnhringsins er látið vera (varir, föt)", () => {
  const w = 60;
  const data = mynd(w, w, [220, 40, 50]);
  const fyrir = data.slice();
  fixRedEyes(data, w, w, [{ x: 10, y: 10, radius: 6 }]);
  const utan = (40 * w + 40) * 4;
  assert.deepEqual([...data.slice(utan, utan + 4)], [...fyrir.slice(utan, utan + 4)]);
});

test("mynd án rauðra augna breytist ekki", () => {
  const data = mynd(30, 30, [90, 70, 60]);
  assert.equal(fixRedEyes(data, 30, 30, [{ x: 15, y: 15, radius: 10 }]), 0);
});

test("augnhringir úr andlitsneti: tvö augu á andlit, í dílum", () => {
  const andlit: { x: number; y: number }[] = [];
  andlit[33] = { x: 0.3, y: 0.4 };
  andlit[133] = { x: 0.4, y: 0.4 };
  andlit[362] = { x: 0.6, y: 0.4 };
  andlit[263] = { x: 0.7, y: 0.4 };
  const augu = eyeSpots([andlit], 1000, 500);
  assert.equal(augu.length, 2);
  assert.equal(Math.round(augu[0].x), 350);
  assert.equal(Math.round(augu[0].y), 200);
  assert.equal(Math.round(augu[0].radius), 35);
  assert.equal(eyeSpots([[]], 1000, 500).length, 0);
});

test("augnhringir fylgja lithimnunni þegar netið hefur hana (478 punktar)", () => {
  const andlit = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  andlit[468] = { x: 0.32, y: 0.41 };
  for (const [i, dx, dy] of [[469, 0.02, 0], [470, 0, 0.04], [471, -0.02, 0], [472, 0, -0.04]] as const) {
    andlit[i] = { x: 0.32 + dx, y: 0.41 + dy };
  }
  andlit[473] = { x: 0.68, y: 0.41 };
  for (const i of [474, 475, 476, 477]) andlit[i] = { x: 0.7, y: 0.41 };
  const augu = eyeSpots([andlit], 1000, 500);
  assert.equal(augu.length, 2);
  assert.equal(Math.round(augu[0].x), 320);
  assert.equal(Math.round(augu[0].y), 205);
  // Lithimnan er 20 dílar í radíus (0,02 × 1000 og 0,04 × 500); hringurinn 1,6 sinnum rýmri.
  assert.equal(Math.round(augu[0].radius), 32);
});
