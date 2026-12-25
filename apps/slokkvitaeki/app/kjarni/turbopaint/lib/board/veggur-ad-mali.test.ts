import assert from "node:assert/strict";
import { test } from "node:test";
import { finnaHolf, veggirTilHolfa } from "./holf";
import { maelistikur, shoelaceArea } from "./room-polygon";
import type { LineObject } from "./types";
import { faeraHlidAdMali, faeraVeggAdMali, malStemmir, ofMikid, veggjaheiti, type StikaIBordi } from "./veggur-ad-mali";

const DPM = 100;
const veggur = (id: string, a: number, b: number, c: number, d: number, tegund?: string): LineObject =>
  ({ id, type: "polyline", x: 40, y: 70, rotation: 0, opacity: 1, locked: false, hidden: false, name: "Veggur", veggur: true, veggTegund: tegund, points: [a, b, c, d].map((v) => v * DPM), stroke: "#000", strokeWidth: 20, dash: "solid" }) as LineObject;
// 8 × 4 m hús með millivegg í x = 3 sem er þrír bútar: veggur, hurð, veggur.
const HUS = () => [
  veggur("n", 0, 0, 8, 0), veggur("a", 8, 0, 8, 4), veggur("s", 8, 4, 0, 4), veggur("v", 0, 4, 0, 0),
  veggur("m1", 3, 0, 3, 1.5), veggur("hurd", 3, 1.5, 3, 2.4, "hurd"), veggur("m2", 3, 2.4, 3, 4),
];
const snua = (v: LineObject, h: number): LineObject => {
  const p = v.points;
  const [c, s] = [Math.cos(h), Math.sin(h)];
  const q = (x: number, y: number) => [c * (x + v.x) - s * (y + v.y) - v.x, s * (x + v.x) + c * (y + v.y) - v.y];
  return { ...v, points: [...q(p[0]!, p[1]!), ...q(p[2]!, p[3]!)] };
};
const holf = (v: LineObject[]) => finnaHolf(veggirTilHolfa(v), { dpm: DPM });
const stika = (punktar: number[], as: 0 | 1): StikaIBordi & { lengd: number } => {
  const q = maelistikur(punktar)[as]!;
  return { a: [q.ax, q.ay], b: [q.bx, q.by], horn: punktar, lengd: q.lengd / DPM };
};
const setja = (v: LineObject[], m: Map<string, LineObject>) => v.map((o) => m.get(o.id) ?? o);
const mal = (v: LineObject[]) => holf(v).map((h) => maelistikur(h.punktar).map((q) => Math.round(q.lengd) / DPM).sort((a, b) => a - b)).sort((a, b) => a[0]! * a[1]! - b[0]! * b[1]!);

for (const [heiti, horn] of [["bein hús", 0], ["skakkt hús", 0.2]] as const) {
  const veggir = HUS().map((v) => snua(v, horn));

  test(`${heiti}: milliveggur (veggur, hurð, veggur) færist allur svo málið stemmi nákvæmlega`, () => {
    assert.deepEqual(mal(veggir), [[2.8, 3.8], [3.8, 4.8]]);
    const litid = holf(veggir).sort((a, b) => a.m2 - b.m2)[0]!;
    const as = Math.abs(maelistikur(litid.punktar)[0]!.lengd - 280) < 1 ? 0 : 1;
    const s = stika(litid.punktar, as);
    // Hvor endinn snýr að milliveggnum? Sá sem færir hann breytir báðum herbergjum.
    const nidurstodur = (["a", "b"] as const).map((e) => faeraVeggAdMali(veggir, s, e, 3.02 * DPM, DPM)!);
    const milli = nidurstodur.find((n) => n.has("m1"))!;
    const uti = nidurstodur.find((n) => n.has("v"))!;
    assert.deepEqual([...milli.keys()].sort(), ["hurd", "m1", "m2"]);
    assert.deepEqual(mal(setja(veggir, milli)), [[3.02, 3.8], [3.8, 4.58]]);
    // Útveggurinn: langveggirnir fylgja með endann svo hornin haldist lokuð, hitt herbergið er óbreytt.
    assert.deepEqual([...uti.keys()].sort(), ["n", "s", "v"]);
    assert.deepEqual(mal(setja(veggir, uti)), [[3.02, 3.8], [3.8, 4.8]]);
  });
}

test("minnkað mál færir vegginn inn og enginn veggur er skilinn eftir", () => {
  const veggir = HUS();
  const stort = holf(veggir).sort((a, b) => b.m2 - a.m2)[0]!;
  const s = ([0, 1] as const).map((as) => stika(stort.punktar, as)).find((q) => Math.abs(q.lengd - 3.8) < 0.01)!;
  const nytt = faeraVeggAdMali(veggir, s, s.a[1] > s.b[1] ? "a" : "b", 3.7 * DPM, DPM)!;
  // Suðurveggurinn er sameiginlegur: báðir endar milliveggjar og hliðarveggja fylgja.
  assert.deepEqual([...nytt.keys()].sort(), ["a", "m2", "s", "v"]);
  assert.deepEqual(mal(setja(veggir, nytt)), [[2.8, 3.7], [3.7, 4.8]]);
});

test("enginn veggur við endann: ekkert er fært", () => {
  const veggir = HUS();
  const s = stika(holf(veggir)[0]!.punktar, 0);
  assert.equal(faeraVeggAdMali(veggir.filter((v) => !["v", "m1", "m2", "hurd", "a"].includes(v.id)), s, "b", 300, DPM), null);
});

test("rými notandans: hliðin færist og hin hornin standa", () => {
  const horn = [0, 0, 600, 0, 600, 200, 250, 200, 250, 500, 0, 500];
  const s = stika(horn, 0);
  const nytt = faeraHlidAdMali(s, s.a[0] < s.b[0] ? "b" : "a", 620, DPM)!;
  assert.deepEqual(nytt, [0, 0, 620, 0, 620, 200, 250, 200, 250, 500, 0, 500]);
  assert.equal(shoelaceArea(nytt), shoelaceArea(horn) + 20 * 200);
});

test("mikill munur er rangur kvarði, lítill er rangur veggur", () => {
  assert.equal(ofMikid(3.2, 3.35), false);
  assert.equal(ofMikid(3.2, 4.2), true);
  assert.equal(ofMikid(20, 22), false);
  assert.equal(ofMikid(20, 24), true);
});

test("heiti veggjanna eru eins og þeir sjást á skjánum", () => {
  assert.deepEqual(veggjaheiti([0, 0], [100, 4]), { a: "vinstri", b: "hægri" });
  assert.deepEqual(veggjaheiti([0, 90], [2, 0]), { a: "neðri", b: "efri" });
});

test("útkoman er sannreynd: gat, samruni eða röng tala telst ekki rétt", () => {
  const veggir = HUS();
  const stort = holf(veggir).sort((a, b) => b.m2 - a.m2)[0]!;
  const s = ([0, 1] as const).map((as) => stika(stort.punktar, as)).find((q) => Math.abs(q.lengd - 4.8) < 0.01)!;
  const nytt = setja(veggir, faeraVeggAdMali(veggir, s, s.a[0] < s.b[0] ? "a" : "b", 4.95 * DPM, DPM)!);
  assert.equal(malStemmir(holf(nytt), s, 4.95 * DPM, DPM), true);
  assert.equal(malStemmir(holf(veggir), s, 4.95 * DPM, DPM), false, "ekkert færðist");
  assert.equal(malStemmir(holf(nytt.filter((v) => !["m1", "m2", "hurd"].includes(v.id))), s, 4.95 * DPM, DPM), false, "herbergin runnu saman");
  assert.equal(malStemmir([], s, 4.95 * DPM, DPM), false);
});

test("hin hlið herbergisins telst ekki rétt mál þótt hún sé jafnlöng", () => {
  // Stóra herbergið er 4,8 × 3,8 m. Breiddin á að verða 3,8 en ekkert færist: hæðin er 3,8 og má ekki blekkja.
  for (const horn of [0, 0.2]) {
    const veggir = HUS().map((v) => snua(v, horn));
    const stort = holf(veggir).sort((a, b) => b.m2 - a.m2)[0]!;
    const s = ([0, 1] as const).map((as) => stika(stort.punktar, as)).find((q) => Math.abs(q.lengd - 4.8) < 0.01)!;
    assert.equal(malStemmir(holf(veggir), s, 3.8 * DPM, DPM), false, `horn ${horn}`);
  }
});
