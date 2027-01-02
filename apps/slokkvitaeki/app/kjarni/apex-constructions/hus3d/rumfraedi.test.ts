// Tilbúið hús: 6 × 4 m, einn innveggur með hurð. Mál raunverulegra húsa eiga ekki heima hér.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Husgrunnur, Husstada } from "./gerdir";
import { andhverfa, bilTilHlida, erHus, flatarmal, leggjaAd, midja, radad, sameina, snyrta, stadarkassi, valNu, veggbutar, veggirNu } from "./rumfraedi";
import { VORUR } from "./vorur";

const HUS: Husgrunnur = {
  lofthaed: 2.5, plata: [0, 0, 6, 4], nordur: 0,
  veggir: [
    { r: [0, 0, 6, 0.2], ytri: "upp", op: [{ t: "gluggi", a: 1, b: 2, n: 0.9, e: 2.1 }] },
    { r: [0, 3.8, 6, 4], ytri: "nidur" }, { r: [0, 0.2, 0.2, 3.8], ytri: "vinstri" }, { r: [5.8, 0.2, 6, 3.8], ytri: "haegri" },
    { r: [2.9, 0.2, 3, 3.8], op: [{ t: "hurd", a: 1, b: 1.9, n: 0, e: 2.1 }], ef: { skil: "med" } },
    { r: [0.2, 2, 2.9, 2.1], utgafa: "teikning", farinn: true },
  ],
  herbergi: [{ id: "a", heiti: "A", p: [[0.2, 0.2], [2.9, 0.2], [2.9, 3.8], [0.2, 3.8]] }],
  innbu: { g1: { t: "pax100", x: 1, z: 0.5, r: 0 }, g2: { t: "ekki-til", x: 1, z: 1, r: 0 } },
  valkostir: [{ id: "skil", heiti: "Skilveggur", kostir: [{ gildi: "med", heiti: "Með" }, { gildi: "an", heiti: "Án" }] }],
};
const thekkt = (t: string) => t in VORUR;
const nalaegt = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test("breyting snertir aðeins sína lykla og null tekur lykil út", () => {
  const s: Husstada = { oskir: { o1: { texti: "a", herb: "a", skrad: "1" } }, innbu: { g1: { burt: true } } };
  const ny = sameina(s, { innbu: { h1: { t: "pax100", x: 1, z: 1, r: 0 }, g1: null } });
  assert.deepEqual(ny, { oskir: s.oskir, innbu: { h1: { t: "pax100", x: 1, z: 1, r: 0 } } });
  assert.deepEqual(sameina(ny, { innbu: { h1: null } }), { oskir: s.oskir });
  assert.deepEqual(s.innbu, { g1: { burt: true } });
});
test("afturköllun skilar fyrri stöðu en heldur því sem annað tæki skráði á meðan", () => {
  const s: Husstada = { val: { skil: "med" } }, b = { val: { skil: "an" }, innbu: { h1: { t: "pax100", x: 1, z: 1, r: 0 } } };
  const til = andhverfa(s, b);
  assert.deepEqual(sameina(sameina(s, b), til), s);
  const fraHinu = { oskir: { o9: { texti: "frá hinu tækinu", herb: "a", skrad: "2" } } };
  assert.deepEqual(sameina(sameina(sameina(s, b), fraHinu), til), { ...s, ...fraHinu });
});
test("gallað hús er ekki teiknað", () => {
  assert.ok(erHus(HUS));
  for (const h of [null, undefined, {}, [], "hus", { ...HUS, plata: [0, 0, 6] }, { ...HUS, lofthaed: "2.5" }, { ...HUS, veggir: [{ r: [0, 0, null, 1] }] }, { ...HUS, valkostir: [{ id: "x", heiti: "X", kostir: [] }] }, { ...HUS, valkostir: {} }]) assert.equal(erHus(h), false, JSON.stringify(h));
});
test("flatarmál og miðja herbergis", () => {
  nalaegt(flatarmal(HUS.herbergi[0].p), 2.7 * 3.6);
  assert.deepEqual(midja(HUS.herbergi[0]).map((x) => Math.round(x * 100) / 100), [1.55, 2]);
});
test("fyrsti kosturinn gildir þar til annar er valinn, og ógilt val víkur", () => {
  assert.deepEqual(valNu(HUS, {}), { skil: "med" });
  assert.deepEqual(valNu(HUS, { val: { skil: "an" } }), { skil: "an" });
  assert.deepEqual(valNu(HUS, { val: { skil: "bull" } }), { skil: "med" });
});
test("veggir fylgja útgáfu og vali", () => {
  assert.equal(veggirNu(HUS, "idag", { skil: "med" }).length, 5);
  assert.equal(veggirNu(HUS, "idag", { skil: "an" }).length, 4);
  assert.equal(veggirNu(HUS, "teikning", { skil: "med" }).length, 6);
});
test("hurð er gat við gólf en gluggi ekki, og veggur sem er farinn telur ekki", () => {
  const b = veggbutar(veggirNu(HUS, "teikning", { skil: "med" }));
  assert.equal(b.length, 6); // fjórir útveggir heilir, innveggurinn í tveimur bútum
  assert.ok(b.some((w) => w[0] === 2.9 && w[1] === 1.9 && w[3] === 3.8));
});
test("uppröðun: breyting, fjarlæging, nýr hlutur og óþekktur hlutur", () => {
  const s: Husstada = { innbu: { g1: { burt: true }, h1: { t: "lina", x: 1, z: 2, r: 90, b: 2.4 }, h2: { t: "lina", x: Number.NaN, z: 2, r: 0, b: 99 } } };
  assert.deepEqual(radad(HUS, {}, thekkt), { g1: { t: "pax100", x: 1, z: 0.5, r: 0 } });
  assert.deepEqual(radad(HUS, s, thekkt), { h1: { t: "lina", x: 1, z: 2, r: 90, b: 2.4 }, h2: { t: "lina", x: 0, z: 2, r: 0, b: 8 } });
});
test("hlutur leggst að vegg og snýr rétt á gólfinu", () => {
  const v = { b: 1, d: 0.6 }, w = veggbutar(veggirNu(HUS, "idag", { skil: "med" }));
  const h = leggjaAd({ t: "pax100", x: 0.78, z: 0.55, r: 0 }, v, w);
  nalaegt(h.x, 0.7);
  nalaegt(h.z, 0.5);
  const k = stadarkassi({ ...h, r: 90 }, v);
  nalaegt(k[2] - k[0], 0.6);
  nalaegt(k[3] - k[1], 1);
  const fjarri = { t: "pax100", x: 1.6, z: 2, r: 0 };
  assert.deepEqual(leggjaAd(fjarri, v, w), fjarri);
});
test("laust bil til hliðanna, og ekkert svar þar sem vegg vantar", () => {
  const v = { b: 1, d: 0.6 };
  const b = bilTilHlida({ t: "pax100", x: 1.2, z: 3, r: 0 }, v, veggbutar(veggirNu(HUS, "idag", { skil: "med" })))!;
  nalaegt(b[0], 0.5);
  nalaegt(b[1], 1.2);
  assert.equal(bilTilHlida({ t: "pax100", x: 1.2, z: 3, r: 0 }, v, []), null);
});
test("vistaður hlutur er í millimetrum og snúningurinn innan hrings", () => {
  assert.deepEqual(snyrta({ t: "lina", x: 1.23456, z: 2, r: -90, b: 1.20004 }), { t: "lina", x: 1.235, z: 2, r: 270, b: 1.2 });
  assert.deepEqual(snyrta({ t: "pax100", x: 1, z: 2, r: 360 }), { t: "pax100", x: 1, z: 2, r: 0 });
});
test("vöruskráin: stærðir eru raunhæfar og flokkur á öllu", () => {
  for (const [t, v] of Object.entries(VORUR)) {
    assert.ok(v.b > 0.2 && v.b <= 4 && v.d >= 0.1 && v.d <= 2.1 && v.h > 0.2 && v.h <= 2.6, t);
    assert.ok(v.heiti && v.flokkur, t);
  }
});
