import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { finnaHolf, rymiUrHolfum, veggirTilHolfa, type Holf, type HolfVeggur } from "./holf";
import { listRooms, roomAreaPx } from "./rooms";
import type { BoardObject } from "./types";
import type { VeggTegund } from "./teikning-veggir";

// Prófin teikna í metrum og margfalda með 100 (100 díla = 1 m).
const DPM = 100;
const T = 0.2;
const v = (m: number[], tegund?: VeggTegund, t = T): HolfVeggur => ({ p: m.map((n) => n * DPM), t: t * DPM, tegund });
/** Ferhyrningur eftir miðlínum veggjanna; innanmálið er (b − T) × (h − T). */
const kassi = (x: number, y: number, b: number, h: number) => [
  v([x, y, x + b, y]),
  v([x + b, y, x + b, y + h]),
  v([x + b, y + h, x, y + h]),
  v([x, y + h, x, y]),
];
const holf = (veggir: HolfVeggur[], st: { framlengingM?: number; opM?: number } = {}) => finnaHolf(veggir, { dpm: DPM, ...st });
const naerri = (a: number, b: number, hlutfall: number) => assert.ok(Math.abs(a - b) <= b * hlutfall, `${a.toFixed(2)} ≠ ${b}`);

test("eitt herbergi: flöturinn er innanmál, hornin fjögur", () => {
  const [h, ...fleiri] = holf(kassi(0, 0, 4.2, 5.2));
  assert.equal(fleiri.length, 0);
  naerri(h!.m2, 20, 0.02);
  assert.equal(h!.punktar.length, 8);
  // Hornin standa á innri veggflötunum (±1 reitur).
  const xs = h!.punktar.filter((_, i) => i % 2 === 0);
  assert.ok(Math.abs(Math.min(...xs) - 10) <= 6 && Math.abs(Math.max(...xs) - 410) <= 6, JSON.stringify(xs));
});

// Norðurveggurinn rofinn um `bil` metra.
const medGati = (bil: number) => [v([0, 0, 2, 0]), v([2 + bil, 0, 5, 0]), v([5, 0, 5, 4]), v([5, 4, 0, 4]), v([0, 4, 0, 0])];

test("op: dyr án hurðarlínu lokast, breitt op ekki; hurðarlína lokar því", () => {
  assert.equal(holf(medGati(0.7)).length, 1);
  assert.equal(holf(medGati(1.2)).length, 1);
  assert.equal(holf(medGati(1.2), { opM: 0 }).length, 0);
  assert.equal(holf(medGati(0.7), { framlengingM: 0, opM: 0 }).length, 0);
  assert.equal(holf(medGati(2)).length, 0);
  const med = holf([...medGati(2), v([2, 0, 4, 0], "hurd", 0.1)]);
  assert.equal(med.length, 1);
  naerri(med[0]!.m2, 4.8 * 3.8, 0.03);
});

test("tvö herbergi með sameiginlegum vegg, L-laga rými og skápur undir 2 m²", () => {
  const tvo = holf([...kassi(0, 0, 8, 4), v([3, 0, 3, 4])]);
  assert.equal(tvo.length, 2);
  naerri(tvo[0]!.m2, 2.8 * 3.8, 0.03);
  naerri(tvo[1]!.m2, 4.8 * 3.8, 0.03);
  const L = holf([v([0, 0, 6, 0]), v([6, 0, 6, 3]), v([6, 3, 3, 3]), v([3, 3, 3, 6]), v([3, 6, 0, 6]), v([0, 6, 0, 0])]);
  assert.equal(L.length, 1);
  assert.equal(L[0]!.punktar.length, 12);
  naerri(L[0]!.m2, 5.8 * 2.8 + 2.8 * 3, 0.03);
  assert.equal(holf(kassi(0, 0, 1.4, 1.4)).length, 0);
});

test("eyja inni í stóru rými (lyftustokkur) er skorin úr — enginn fermetri tvítalinn", () => {
  const h = holf([...kassi(0, 0, 10, 8), ...kassi(4, 3, 2.2, 2.2)]);
  assert.equal(h.length, 2);
  const [stort, stokkur] = [...h].sort((a, b) => b.m2 - a.m2);
  naerri(stokkur!.m2, 4, 0.04);
  naerri(stort!.m2, 9.8 * 7.8 - 2.4 * 2.4, 0.02);
});

test("dyraleitin er bein: endi sem veit út í opið rými lengist ekki um 1,4 m þótt veggur sé til hliðar", () => {
  // Stubbur niður í herbergið endar 1 m frá austurveggnum, en stefnir ekki á hann.
  const [h, ...fleiri] = holf([...kassi(0, 0, 6.2, 5.2), v([5.1, 0, 5.1, 2.5])]);
  assert.equal(fleiri.length, 0);
  naerri(h!.m2, 6 * 5 - 0.2 * 2.4, 0.02);
  // Stefni hann á vegginn á móti og opið sé 1,2 m verða herbergin tvö, og opið sjálft skiptist á milli þeirra.
  const tvo = holf([...kassi(0, 0, 6.2, 5.2), v([3.1, 0, 3.1, 3.9])]);
  assert.equal(tvo.length, 2);
  naerri(tvo[0]!.m2 + tvo[1]!.m2, 6 * 5 - 0.2 * 3.8, 0.02);
});

test("framvindan er vaxandi og endar undir 1", () => {
  const f: number[] = [];
  finnaHolf([...kassi(0, 0, 8, 4), v([3, 0, 3, 4])], { dpm: DPM }, (h) => f.push(h));
  assert.ok(f.length >= 4 && f.every((h, i) => h > (f[i - 1] ?? 0) && h <= 1), JSON.stringify(f));
});

test("laus veggstubbur: framlengingin skilur ekki eftir fleyg inn í herbergið", () => {
  // Stubbur frá vesturveggnum sem endar í x = 2 og nær engu: útlínan má ekki teygja sig 0,4 m lengra.
  const [h] = holf([...kassi(0, 0, 6.2, 5.2), v([0, 2.6, 2, 2.6])]);
  const vidStubb = h!.punktar.flatMap((x, i, p) => (i % 2 === 0 && p[i + 1]! > 220 && p[i + 1]! < 300 && x > 20 && x < 590 ? [x] : []));
  assert.ok(vidStubb.length >= 2 && Math.max(...vidStubb) <= 216, JSON.stringify(vidStubb));
  naerri(h!.m2, 6 * 5 - 1.9 * 0.2, 0.02);
});

test("stigalínur eru ekki veggir, og skakkt hús heldur lögun sinni", () => {
  assert.equal(holf([...kassi(0, 0, 4.2, 5.2), v([0, 2, 4.2, 2], "stigi")]).length, 1);
  const [c, s] = [Math.cos(0.5), Math.sin(0.5)];
  const snua = (w: HolfVeggur): HolfVeggur => ({ ...w, p: w.p.map((n, i) => (i % 2 === 0 ? c * n - s * w.p[i + 1]! : s * w.p[i - 1]! + c * n)) });
  const [h] = holf(kassi(0, 0, 6.2, 4.2).map(snua));
  naerri(h!.m2, 24, 0.03);
  assert.ok(h!.punktar.length <= 14, `${h!.punktar.length / 2} horn`);
});

test("enginn kvarði eða engir veggir → ekkert hólf; kolrangur kvarði → skýr villa", () => {
  assert.deepEqual(finnaHolf(kassi(0, 0, 4, 4), { dpm: 0 }), []);
  assert.deepEqual(holf([]), []);
  assert.throws(() => finnaHolf(kassi(0, 0, 40, 40), { dpm: 1 }), /kvarðinn/);
});

test("borðveggir → rými: falinn veggur sleppt, Magntaflan fær sömu fermetra og hólfið", () => {
  const linur = kassi(0, 0, 4.2, 5.2).map((w, i) => ({ id: "v" + i, type: "polyline", x: 1000, y: 500, points: w.p, strokeWidth: w.t, veggur: true, name: "Veggur", hidden: false }));
  const objects = linur as unknown as BoardObject[];
  assert.equal(veggirTilHolfa([...objects, { ...(objects[0] as object), hidden: true } as BoardObject]).length, 4);
  const h = finnaHolf(veggirTilHolfa(objects), { dpm: DPM });
  let n = 0;
  const rymi = rymiUrHolfum(h, { color: "#16a34a", opacity: 0.3, counted: true }, () => "r" + (n += 1));
  assert.equal(rymi.length, 1);
  assert.equal(rymi[0]!.ur, "veggir");
  assert.ok(rymi[0]!.x > 1000 && rymi[0]!.y > 500, "borðhnit, ekki staðhnit veggjanna");
  const skra = listRooms(rymi);
  assert.equal(skra.length, 1);
  naerri(roomAreaPx(rymi, skra[0]!.ids) / DPM ** 2, h[0]!.m2, 0.001);
});

// Leiðréttir veggir Agnars af fjórum raunteikningum. Mörkin eru MÆLDAR niðurstöður (25.12.2026) með svigrúmi.
// Þær segja til um breytingar á vélinni, ekki hittni: samanburðurinn við talin herbergi er í docs/turbopaint-rymi-v3.md.
const lesa = (id: string) => {
  const d = JSON.parse(readFileSync(join(__dirname, "fixtures", "veggjamaeling", `${id}.json`), "utf8")) as { dpm: number; dpmMaelt?: number; linur: HolfVeggur[] };
  // dpmMaelt: kvarðinn mældur á máli sem stendur á teikningunni, þar sem `dpm` (ágiskun um A1 í 1:100) reyndist rangur.
  const dpm = d.dpmMaelt ?? d.dpm;
  return { dpm, holf: finnaHolf(d.linur, { dpm }) };
};
const innan = (p: number[], x: number, y: number) => {
  let inni = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1]! > y !== p[j + 1]! > y && x < ((p[j]! - p[i]!) * (y - p[i + 1]!)) / (p[j + 1]! - p[i + 1]!) + p[i]!) inni = !inni;
  }
  return inni;
};

for (const [id, lagm, hám, m2Lagm, m2Hám] of [
  ["R1", 25, 31, 2050, 2400],
  ["R2", 44, 52, 620, 740],
  ["R3", 17, 20, 3300, 3650],
  ["R4", 6, 9, 90, 120],
] as const) {
  test(`${id}: hólfin af raunteikningu`, (t) => {
    const { holf: h } = lesa(id);
    const alls = h.reduce((s: number, x: Holf) => s + x.m2, 0);
    t.diagnostic(`${id}: ${h.length} hólf, ${alls.toFixed(0)} m², stærst ${Math.max(...h.map((x) => x.m2)).toFixed(0)} m²`);
    assert.ok(h.length >= lagm && h.length <= hám, `${h.length} hólf`);
    assert.ok(alls >= m2Lagm && alls <= m2Hám, `${alls} m²`);
    assert.ok(h.every((x) => x.m2 >= 1.8 && x.punktar.length >= 6 && x.punktar.every(Number.isFinite)));
    // Engin tvö hólf skarast (punktanet á 37 cm fresti; einföldunin má muna fáeinum sentímetrum á jöðrum).
    const { dpm } = lesa(id);
    const xs = h.flatMap((x) => x.punktar.filter((_, i) => i % 2 === 0));
    const ys = h.flatMap((x) => x.punktar.filter((_, i) => i % 2 === 1));
    let inni = 0;
    let tvisvar = 0;
    for (let y = Math.min(...ys); y < Math.max(...ys); y += 0.37 * dpm) {
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.37 * dpm) {
        const n = h.filter((o) => innan(o.punktar, x, y)).length;
        if (n) inni += 1;
        if (n > 1) tvisvar += 1;
      }
    }
    assert.ok(tvisvar <= inni * 0.002, `${tvisvar} af ${inni} punktum í tveimur hólfum`);
  });
}

test("málin eru nákvæm milli veggflata, óháð því hvar netið lendir og líka í skökku húsi", () => {
  for (const horn of [0, 0.15]) {
    for (let i = 0; i < 12; i += 1) {
      const [b, h] = [3 + ((i * 0.137) % 0.5), 4 + ((i * 0.031) % 0.09)];
      const [c, s] = [Math.cos(horn), Math.sin(horn)];
      const sn = (x: number, y: number) => [(c * x - s * y + 10 + i * 0.013) * 100, (s * x + c * y + 5) * 100];
      const veggir = [[0, 0, b, 0], [b, 0, b, h], [b, h, 0, h], [0, h, 0, 0]].map((p) => ({ p: [...sn(p[0]!, p[1]!), ...sn(p[2]!, p[3]!)], t: 20 }));
      const [herbergi] = finnaHolf(veggir, { dpm: 100 });
      assert.ok(Math.abs(herbergi!.m2 - (b - 0.2) * (h - 0.2)) < 0.005, `${horn} ${i}: ${herbergi!.m2} / ${(b - 0.2) * (h - 0.2)}`);
    }
  }
});
