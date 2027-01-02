// Tilbúið hús: 8 × 5 m, tvö herbergi opin fram í gang. Mál raunverulegra húsa eiga ekki heima hér.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Husgrunnur, Husstada, Mallina } from "./gerdir";
import { endarMals, leidretta, leidrettaMal, malHussins, malSemRaskast, takaUtMal, umhverfi, type Umhverfi } from "./leidretting";
import { bilMilli, erHus, samaLina, sameina } from "./rumfraedi";
import { VORUR } from "./vorur";

const HUS: Husgrunnur = {
  lofthaed: 2.5, loft: { maenir: 2.5, haed: 3.5, herb: ["a"] }, plata: [0, 0, 8, 5], nordur: 0,
  veggir: [
    { r: [0, 0, 8, 0.2], ytri: "upp", op: [{ t: "gluggi", a: 1, b: 2.5, n: 0.9, e: 2.1 }] },
    { r: [0, 4.8, 8, 5], ytri: "nidur" }, { r: [0, 0.2, 0.2, 4.8], ytri: "vinstri" }, { r: [7.8, 0.2, 8, 4.8], ytri: "haegri" },
    { r: [4, 0.2, 4.1, 3] }, // milli A og B
    { r: [0.2, 3, 4.1, 3.1], op: [{ t: "hurd", a: 3, b: 3.9, n: 0, e: 2.1 }] }, // gangurinn, hurðin 10 cm frá horninu
    { r: [4.1, 3, 7.8, 3.1], op: [{ t: "hurd", a: 5, b: 5.9, n: 0, e: 2.1 }] },
  ],
  herbergi: [
    { id: "a", heiti: "A", m2: 10.6, mal: "3,80 × 2,80", p: [[0.2, 0.2], [4, 0.2], [4, 3], [0.2, 3]] },
    { id: "b", heiti: "B", p: [[4.1, 0.2], [7.8, 0.2], [7.8, 3], [4.1, 3]] },
    { id: "g", heiti: "Gangur", p: [[0.2, 3.1], [4, 3.1], [4, 4.8], [0.2, 4.8]] }, // opinn fram í skot
    { id: "s", heiti: "Skot", p: [[4, 3.1], [7.8, 3.1], [7.8, 4.8], [4, 4.8]] },
  ],
  svalir: [{ r: [8, 1, 9.5, 3], handrid: [[9.5, 1, 9.5, 3]] }],
  mallinur: [[0.2, 1.5, 4, 1.5], [2, 0.2, 2, 3], [4.1, 1.5, 7.8, 1.5], [6, 0.2, 6, 3], [0.2, 4, 4, 4]],
  innbu: { skapur: { t: "pax100", x: 3.7, z: 1, r: 270 }, naesti: { t: "pax100", x: 3.7, z: 2, r: 270 }, fjarri: { t: "pax100", x: 0.5, z: 1, r: 90 } },
};
const u = (s: Husstada = {}): Umhverfi => umhverfi(HUS, s, (t) => VORUR[t]);
const malin = (x: Umhverfi) => malHussins(x.hus, x.veggir), finna = (x: Umhverfi, heiti: string, herb?: string) => malin(x).find((q) => q.heiti === heiti && (!herb || q.herb === herb))!;
const nalaegt = (a: number, b: number, t = "") => assert.ok(Math.abs(a - b) < 1e-6, `${t} ${a} ≠ ${b}`);
const laga = (x: Umhverfi, q: Mallina, m: number, hvad: string, id = "m1") => {
  const e = endarMals(q, x).find((y) => y.hvad === hvad)!, b = leidrettaMal(x, q, m, e, { id, texti: q.heiti, skrad: "1", afHusi: true });
  return { b, til: b && u(sameina(x.stada, b)) };
};

test("óbreytt hús stendur nákvæmlega eins, og færsla á vegg sem er ekki til gerir ekkert", () => {
  for (const val of [{}, { "vegg.x9_9": "0.5", "op.x1_1.a": "0.2", "syna.mal": "ja", "vegg.x4_0.2": "bull" }] as Record<string, string>[]) {
    const h = leidretta(HUS, val);
    assert.deepEqual(h.veggir.map((v) => v.r), HUS.veggir.map((v) => v.r));
    for (const k of ["plata", "herbergi", "svalir", "loft", "lofthaed"] as const) assert.deepEqual(h[k], HUS[k], k);
  }
});
test("mál hússins: stærð herbergja og hver bútur á vegg, og hvert op einu sinni", () => {
  const l = malin(u()), cm = (t: Mallina["tegund"], herb: string) => l.filter((q) => q.tegund === t && q.herb === herb).map((q) => Math.round(q.m * 100));
  assert.deepEqual(cm("lengd", "a"), [280, 380]);
  // Gangurinn er opinn fram í skotið: málið nær að vegg sem stendur, annars er ekki hægt að mæla það.
  assert.deepEqual(l.filter((q) => q.herb === "g" && q.tegund === "lengd").map((q) => [q.heiti, Math.round(q.m * 100)]), [["Gangur og skot", 760]]);
  assert.deepEqual(l.filter((q) => q.herb === "a" && q.tegund !== "lengd").map((q) => [q.heiti, Math.round(q.m * 100)]), [["Frá horni að glugga", 80], ["Gluggi", 150], ["Frá glugga að horni", 150], ["Frá horni að hurð", 280], ["Hurð", 90], ["Frá hurð að horni", 10]]);
  assert.equal(l.filter((q) => q.heiti === "Hurð").length, 2);
  for (const q of l) nalaegt(bilMilli(q.a, q.b), q.m, q.heiti); // strikið er jafn langt og talan segir
});
test("hvert einasta mál verður nákvæmlega eins og slegið var inn, og allt gengur til baka", () => {
  const x = u();
  let n = 0;
  for (const q of malin(x)) for (const e of endarMals(q, { ...x, innbu: {} })) for (const d of [0.04, -0.04]) {
    const b = leidrettaMal(x, q, q.m + d, e, { id: "m1", skrad: "1", afHusi: true });
    if (!b) continue;
    const til = u(sameina({}, b)), m = til.stada.mal!.m1;
    nalaegt(bilMilli(m.a, m.b), q.m + d, q.heiti);
    assert.ok(malin(til).some((y) => samaLina(y, m) && Math.abs(y.m - m.m) < 1e-6), `${q.heiti} ${e.hvad} ${d}`);
    const aftur = u(sameina(til.stada, takaUtMal(til, "m1")));
    assert.deepEqual(aftur.hus, x.hus);
    assert.deepEqual(aftur.innbu, x.innbu);
    n++;
  }
  assert.ok(n > 60, String(n));
});
test("veggur sem færist: herbergin beggja vegna, skáparnir í röðinni og hurðin í horninu fylgja", () => {
  const x = u(), { til } = laga(x, finna(x, "A, lengd"), 3.9, "veggur"), a = til!.hus.herbergi[0], b = til!.hus.herbergi[1];
  nalaegt(a.p[1][0], 4.1);
  nalaegt(b.p[0][0], 4.2);
  assert.equal(a.m2, null); // talan á teikningunni á ekki lengur við
  assert.equal(a.mal, "3,90 × 2,80");
  assert.deepEqual([til!.innbu.skapur.x, til!.innbu.naesti.x, til!.innbu.fjarri.x], [3.8, 3.8, 0.5]);
  const hurd = til!.hus.veggir[5].op![0];
  nalaegt(hurd.a, 3.1);
  nalaegt(hurd.b, 4);
  nalaegt(til!.hus.veggir[6].op![0].a, 5); // hurðin fjær stendur
  assert.ok(erHus(til!.hus));
});
test("útveggur: fyrst þynnist hann, svo færist húshliðin út með svölunum", () => {
  const x = u(), q = finna(x, "B, lengd"), litid = laga(x, q, 3.75, "utveggur").til!.hus, mikid = laga(x, q, 4, "utveggur").til!.hus;
  assert.deepEqual(litid.plata, HUS.plata);
  nalaegt(litid.veggir[3].r[0], 7.85);
  nalaegt(mikid.veggir[3].r[0], 8.1);
  nalaegt(mikid.veggir[3].r[2], 8.2); // 10 cm eru eftir af veggnum
  for (const v of [mikid.plata[2], mikid.veggir[0].r[2], mikid.veggir[1].r[2], mikid.svalir![0].r[0]]) nalaegt(v, 8.2);
  nalaegt(mikid.svalir![0].handrid[0][0], 9.7);
  nalaegt(mikid.plata[0], 0);
});
test("það sem gengur ekki upp er ekki vistað", () => {
  const x = u();
  assert.equal(laga(x, finna(x, "Hurð", "b") ?? finna(x, "Hurð", "a"), 3.9, "kantur").b, null); // hurðin næði yfir í næsta vegg
  assert.equal(laga(x, finna(x, "A, lengd"), 8, "veggur").b, null); // B hyrfi
});
test("mál sem notandinn staðfesti og raskast er nefnt, hitt ekki", () => {
  const x = u(), fyrra = laga(x, finna(x, "A, lengd"), 3.9, "veggur").til!, q = finna(fyrra, "B, lengd");
  assert.deepEqual(malSemRaskast(fyrra, laga(fyrra, q, 3.7, "veggur", "m2").b!, "m2").map((m) => m.texti), ["A, lengd"]);
  assert.deepEqual(malSemRaskast(fyrra, laga(fyrra, q, 3.7, "utveggur", "m2").b!, "m2"), []);
});
test("eigið mál frá hlut að vegg færir hlutinn, og mál á lofti eða á ská færir ekkert", () => {
  const x = u(), q = { a: [0.8, 0.5, 1] as [number, number, number], b: [4, 0.5, 1] as [number, number, number] }, endar = endarMals(q, x); // framhlið skápsins að veggnum
  assert.deepEqual(endar.map((e) => e.hvad), ["hlutur", "veggur"]);
  nalaegt(u(sameina({}, leidrettaMal(x, q, 3.1, endar[0], { id: "m", skrad: "1" })!)).innbu.fjarri.x, 0.6);
  assert.deepEqual(endarMals({ a: [1, 0, 1], b: [1, 2, 1] }, x), []);
  assert.deepEqual(endarMals({ a: [1, 0, 1], b: [2, 0, 2] }, x), []);
  const adeins = leidrettaMal(x, q, 3.1, null, { id: "m", skrad: "1" })!;
  assert.deepEqual(Object.keys(adeins), ["mal"]);
  assert.equal(adeins.mal!.m!.m, 3.1);
});
test("lofthæð: mældar tölur gilda, mænirinn er aldrei undir vegghæðinni og bull breytir engu", () => {
  const h = (val: Record<string, string>) => { const x = leidretta(HUS, val); return [x.lofthaed, x.loft!.haed]; };
  assert.deepEqual(h({ "haed.veggur": "2.6", "haed.maenir": "3.7" }), [2.6, 3.7]);
  assert.deepEqual(h({ "haed.veggur": "3.6" }), [3.6, 3.65]);
  assert.deepEqual(h({ "haed.veggur": "0.2", "haed.maenir": "99" }), [2.5, 3.5]);
});
