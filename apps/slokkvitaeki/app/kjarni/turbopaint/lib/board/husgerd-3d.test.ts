import assert from "node:assert/strict";
import { test } from "node:test";
import { bitar3D, midjaHuss, strendingur, thak3D, utveggir3D, veggir3D } from "./husgerd-3d";
import type { HusObj, VeggObj } from "./husgerd";

const PPM = 10;
const hus = (w = 90, h = 38): HusObj =>
  ({ id: "hus", type: "rect", x: 100, y: 50, width: w * PPM, height: h * PPM, name: "Húsið",
    husgerd: { gerd: "hus", vegghaed: 5.7, maenir: 7, thak: 0.3, bitabil: 6.9, bitar: { vidVegg: 4.7, iMaeni: 6.2, sula: { fra: 10, haed: 5.3 } } } }) as HusObj;
const veggur = (p: number[], auka = {}): VeggObj =>
  ({ id: "v", type: "line", x: 100, y: 50, points: p.map((v) => v * PPM), name: "V", husgerd: { gerd: "veggur", nu: 60, verdur: 90, ...auka } }) as unknown as VeggObj;
const ys = (p: Float32Array) => Array.from(p).filter((_, i) => i % 3 === 1);
const allt = (p: Float32Array) => Array.from(p).every(Number.isFinite);
const naer = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≠ ${b}`);

/** Rúmmál lokaðs forms úr þríhyrningum — jákvætt aðeins ef allar hliðar snúa eins og engin vantar. */
function rummal(p: Float32Array): number {
  let v = 0;
  for (let i = 0; i < p.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(i, i + 9);
    v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return v;
}

test("strendingur er lokað form með réttu rúmmáli", () => {
  const p = strendingur({ x: 0, z: 0 }, { x: 10, z: 0 }, 0.5, [{ t: 0, nedri: 1, efri: 3 }, { t: 1, nedri: 1, efri: 5 }]);
  naer(Math.abs(rummal(p)), 10 * 0.5 * 3);
  const skakkt = strendingur({ x: 2, z: 3 }, { x: 8, z: 11 }, 0.5, [{ t: 0, nedri: 0, efri: 2 }, { t: 0.5, nedri: 0, efri: 4 }, { t: 1, nedri: 0, efri: 2 }]);
  naer(Math.abs(rummal(skakkt)), 10 * 0.5 * 3);
});

test("veggur þvert á mæni nær upp í þakið, veggur undir gólfi stoppar þar", () => {
  const h = hus(), m = midjaHuss(h);
  const [a] = veggir3D([veggur([40, 0, 40, 38])], h, PPM, m);
  naer(Math.max(...ys(a.punktar)), 6.7);
  const [b] = veggir3D([veggur([40, 0, 40, 38], { upp: 2.8 })], h, PPM, m);
  naer(Math.max(...ys(b.punktar)), 2.8);
  const [c] = veggir3D([veggur([40, 0, 40, 38], { fra: 3.1 })], h, PPM, m);
  naer(Math.min(...ys(c.punktar)), 3.1);
  assert.ok([a, b, c].every((v) => allt(v.punktar)));
});

test("húsið: gaflar upp í mæni, þakið í salarhæð, bitar og súlur undir því — líka þegar húsið stendur á hinn veginn", () => {
  for (const h of [hus(), hus(38, 90)]) {
    const u = utveggir3D(h, PPM, midjaHuss(h));
    assert.equal(u.length, 4);
    assert.deepEqual(u.map((p) => Math.max(...ys(p)).toFixed(1)).sort(), ["5.4", "5.4", "6.7", "6.7"]);
    const t = thak3D(h, PPM);
    naer(Math.max(...ys(t.fletir)), 7);
    naer(Math.min(...ys(t.fletir)), 5.7);
    const b = bitar3D(h, PPM);
    assert.equal(b.bitar.length, 24);
    assert.equal(b.sulur.length, 24);
    naer(Math.min(...b.bitar.flatMap(ys)), 4.7);
    naer(Math.max(...b.bitar.flatMap(ys)), 6.7);
    assert.ok([...u, t.fletir, t.linur, ...b.bitar].every(allt));
  }
});
