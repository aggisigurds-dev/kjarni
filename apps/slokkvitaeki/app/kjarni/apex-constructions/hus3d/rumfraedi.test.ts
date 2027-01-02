// Tilbúið hús: 6 × 4 m, einn innveggur með hurð. Mál raunverulegra húsa eiga ekki heima hér.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Husgrunnur, Husstada, Veggur3d } from "./gerdir";
import { andhverfa, bilMilli, bilTilHlida, dreginLina, erHus, faeraBil, flatarmal, gripa, kantar, leggjaAd, lesaMal, malpunktur, midja, radad, retta, samaLina, sameina, snyrta, stadarkassi, valNu, veggbutar, veggirNu, golflistar, sillan } from "./rumfraedi";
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
const VEGGIR = veggirNu(HUS, "idag", { skil: "med" }), SKAPUR = { b: 1, d: 0.6 };
const bil = (x: number, z: number, r: number, s = SKAPUR, v = VEGGIR) => bilTilHlida({ t: "fataskapur", x, z, r }, s, v).map((q) => q && `${Math.round(q.m * 100)} ${q.ad}`);
test("laust bil til hliðanna, séð framan á hlutinn", () => {
  assert.deepEqual(bil(1.2, 3, 0), ["50 vegg", "120 vegg"]);
  assert.deepEqual(bil(1.2, 3, 180), ["120 vegg", "50 vegg"]); // snýr öfugt: vinstri og hægri víxlast
  assert.deepEqual(bil(1.2, 3, 0, SKAPUR, []), [null, null]);
});
test("bil að hurð og horni á veggnum sem hluturinn stendur við", () => {
  const ofn = { b: 0.8, d: 0.1 };
  // Innveggurinn er í x 2,9 til 3,0 með hurð frá z 1,0 til 1,9. Ofninn stendur austan við hann og snýr í austur.
  assert.deepEqual(bil(3.05, 2.8, 90, ofn), ["60 vegg", "50 hurð"]);
  // Veggur sem endar úti á gólfi: bilið er að horninu.
  const stubbur = [{ r: [1, 1, 1.1, 3] as [number, number, number, number] }];
  assert.deepEqual(bil(1.15, 2, 90, ofn, stubbur), ["60 horni", "60 horni"]);
  // Tveir samliggjandi bútar eru einn veggur.
  assert.deepEqual(bil(1.15, 2, 90, ofn, [{ r: [1, 1, 1.1, 2] }, { r: [1, 2, 1.1, 3] }]), ["60 horni", "60 horni"]);
});
test("slegið bil færir hlutinn eftir veggnum, á rétta hlið", () => {
  const ofn = { b: 0.8, d: 0.1 }, h = { t: "ofn", x: 3.05, z: 2.8, r: 90 };
  const til = faeraBil(h, ofn, VEGGIR, 1, 0.45);
  nalaegt(til.x, 3.05);
  nalaegt(til.z, 2.75);
  assert.equal(Math.round(bilTilHlida(til, ofn, VEGGIR)[1]!.m * 100), 45);
  nalaegt(faeraBil({ t: "ofn", x: 1.2, z: 3, r: 180 }, SKAPUR, VEGGIR, 0, 1).x, 1.4);
});
test("mælipunktur grípur í brún og málið réttist eftir veggnum", () => {
  const k = kantar(VEGGIR, [[3, 2.4, 3.1, 3.2]]);
  assert.deepEqual(gripa([3.03, 0.5, 1.86], k, 0.1), [3, 0.5, 1.9]); // hurðarkantur
  assert.deepEqual(gripa([3.1, 0.5, 2.43], k, 0.1), [3.1, 0.5, 2.4]); // horn á ofni
  assert.deepEqual(gripa([5, 0.5, 2], k, 0.1), [5, 0.5, 2]);
  const a: [number, number, number] = [3.1, 0.5, 2.4];
  nalaegt(bilMilli(a, retta(a, [3, 1.1, 1.9])), 0.5); // framhlið ofns að hurð í veggnum: aðeins eftir veggnum
  assert.deepEqual(retta(a, [3.2, 1.6, 2.5]), [3.1, 1.6, 2.4]); // upp: hæð
  nalaegt(bilMilli([0, 0.5, 0], retta([0, 0.5, 0], [3, 0.5, 4])), 5); // á ská helst á ská
});
test("slegin mál: sentimetrar, og metrar þegar komma er í lágri tölu", () => {
  for (const [t, m] of [["84", 0.84], ["84,5", 0.845], ["1,25", 1.25], ["1.25", 1.25], ["2,4 m", 2.4], ["8,7", 0.087], ["9,5", 0.095], ["3m", 3], ["300", 3], [" 45 cm ", 0.45], ["455 mm", 0.455]] as const) assert.equal(lesaMal(t), m, t);
  for (const t of ["", "abc", "-5", "0", "9999", "1,2,3"]) assert.equal(lesaMal(t), null, t);
});
test("vegglengd sem er slegin inn: fasti endinn stendur, og ógild lengd víkur", () => {
  const h: Husgrunnur = { ...HUS, veggir: [{ r: [2, 1, 2.1, 3], lengd: { val: "l", fast: "b" } }, { r: [0, 0, 2, 0.1], lengd: { val: "l", fast: "a" } }, { r: [2, 0, 2.1, 1], farinnUndir: { val: "l", m: 1.5 } }], valkostir: [{ id: "l", heiti: "Lengd", kostir: [], lengd: { min: 0.5, max: 5, sjalf: 2 } }] };
  assert.ok(erHus(h));
  assert.deepEqual(valNu(h, {}), { l: "2" });
  assert.deepEqual(valNu(h, { val: { l: "2.75" } }), { l: "2.75" });
  for (const g of ["langur", "9", "", "-1"]) assert.deepEqual(valNu(h, { val: { l: g } }), { l: "2" });
  const [x, y, z] = veggirNu(h, "idag", { l: "1" });
  assert.deepEqual([x.r, y.r, z.farinn], [[2, 2, 2.1, 3], [0, 0, 1, 0.1], true]);
  assert.equal(veggirNu(h, "idag", { l: "2" })[2].farinn, false);
  assert.deepEqual(h.veggir[0].r, [2, 1, 2.1, 3]); // grunnurinn er óbreyttur
});
test("vistaður hlutur er í millimetrum og snúningurinn innan hrings", () => {
  assert.deepEqual(snyrta({ t: "lina", x: 1.23456, z: 2, r: -90, b: 1.20004 }), { t: "lina", x: 1.235, z: 2, r: 270, b: 1.2 });
  assert.deepEqual(snyrta({ t: "pax100", x: 1, z: 2, r: 360 }), { t: "pax100", x: 1, z: 2, r: 0 });
  assert.deepEqual(radad(HUS, { innbu: { g1: { burt: true }, h1: snyrta({ t: "ofn", x: 1, z: 2, r: 0, b: 1.2, d: 0.11, h: 0.5 }) } }, thekkt), { h1: { t: "ofn", x: 1, z: 2, r: 0, b: 1.2, d: 0.11, h: 0.5 } });
});
test("vöruskráin: stærðir eru raunhæfar og flokkur á öllu", () => {
  for (const [t, v] of Object.entries(VORUR)) {
    assert.ok(v.b > 0.2 && v.b <= 4 && v.d >= 0.1 && v.d <= 2.6 && v.h > 0.2 && v.h <= 2.6, t);
    assert.ok(v.heiti && v.flokkur, t);
  }
});
test("sama línan þekkist í báðar áttir, en ekki nálæg lína", () => {
  const p = { a: [0, 0.03, 0] as [number, number, number], b: [2, 0.03, 0] as [number, number, number] };
  assert.ok(samaLina(p, { a: [2, 1, 0.01], b: [0, 1, 0] }));
  assert.ok(!samaLina(p, { a: [0, 0.03, 0.1], b: [2, 0.03, 0.1] }));
  assert.ok(!samaLina(p, { a: [0, 0.03, 0], b: [2.5, 0.03, 0] }));
});

test("dregin lína: endinn nemur við vegginn sem hún stefnir á, horn og hurðarkantur ráða séu þau nær", () => {
  const v = [{ r: [0, 0, 0.2, 4] }, { r: [3, 0, 3.1, 4] }, { r: [0.2, 0, 3, 0.1], op: [{ t: "hurd", a: 1, b: 1.9, n: 0, e: 2.1 }] }] as Veggur3d[], skapur: [number, number, number, number][] = [[2.4, 2, 3, 3]];
  const lina = (a: [number, number], b: [number, number], hl = skapur) => dreginLina([a[0], 0.03, a[1]], [b[0], 0.03, b[1]], v, hl, 0.25).map((q) => [q[0], q[2]]);
  assert.deepEqual(lina([0.28, 1.5], [2.9, 1.62]), [[0.2, 1.5], [3, 1.5]]); // á milli veggja, réttuð
  assert.deepEqual(lina([0.1, 1.5], [3.02, 1.5]), [[0.2, 1.5], [3, 1.5]]); // endarnir inni í veggjunum
  assert.deepEqual(lina([0.3, 2.5], [2.3, 2.5]), [[0.2, 2.5], [2.4, 2.5]]); // að skápnum
  assert.deepEqual(lina([0.3, 2.5], [2.3, 2.5], []), [[0.2, 2.5], [2.3, 2.5]]); // húsgögnin falin: ekkert til að nema við
  assert.deepEqual(lina([0.25, 0.15], [0.95, 0.2]), [[0.2, 0.1], [1, 0.1]]); // úr horni að hurðarkanti
  assert.deepEqual(lina([1.5, 1], [1.55, 1.9]), [[1.5, 1], [1.5, 1.9]]); // úti á gólfi: bein lína og ekkert grip
  assert.deepEqual(lina([0.3, 2.5], [2.6, 2.5]), [[0.2, 2.5], [2.4, 2.5]]); // endinn rétt inni í skápnum
  assert.deepEqual(lina([0.3, 2.5], [2.9, 2.5]), [[0.2, 2.5], [3, 2.5]]); // þvert yfir hann að veggnum
  assert.deepEqual(lina([0.28, 1.5], [2.9, 1.5], [[0.205, 1, 1.2, 2]]), [[0.2, 1.5], [3, 1.5]]); // rúm 5 mm frá veggnum: veggurinn er mældur
  assert.deepEqual(lina([0.28, 1.9], [2.9, 1.9], [[0.205, 1, 1.2, 2]]), [[0.2, 2], [3, 2]]); // líka við hornið á því
  assert.deepEqual(lina([2.9, 1.5], [0.02, 1.5]), [[3, 1.5], [0.2, 1.5]]); // langt inn í útvegginn: hliðin sem snýr inn
  assert.deepEqual(lina([1.4, 1.6], [1.4, 0.05]), [[1.4, 1.6], [1.4, 0.05]]); // út um dyrnar: enginn veggur þar
  assert.deepEqual(malpunktur([0.28, 0.03, 1.5], v, [], 0.25), [0.2, 0.03, 1.5]);
  const [a, b] = dreginLina([0.2, 0, 2], [0.2, 2.1, 2.03], v, [], 0.25); // upp eftir vegg
  assert.deepEqual([a, b], [[0.2, 0, 2], [0.2, 2.1, 2]]);
});

test("gluggasillan snýr inn í herbergið hvernig sem útveggurinn liggur", () => {
  const o = { t: "gluggi", a: 2, b: 3, n: 0.6, e: 2.2, silla: 0.2 } as const, nalaegt = (r: number[] | null, v: number[]) => v.forEach((x, i) => assert.ok(Math.abs(r![i] - x) < 1e-9, `${r} / ${v}`));
  nalaegt(sillan({ r: [0, 0, 9, 0.2], ytri: "upp" }, o), [1.95, 0.1, 3.05, 0.4]);
  nalaegt(sillan({ r: [0, 8, 9, 8.2], ytri: "nidur" }, o), [1.95, 7.8, 3.05, 8.1]);
  nalaegt(sillan({ r: [0, 0, 0.2, 8], ytri: "vinstri" }, o), [0.1, 1.95, 0.4, 3.05]);
  nalaegt(sillan({ r: [8.8, 0, 9, 8], ytri: "haegri" }, o), [8.6, 1.95, 8.9, 3.05]);
  assert.equal(sillan({ r: [0, 0, 9, 0.2], ytri: "upp" }, { ...o, silla: undefined }), null);
  assert.equal(sillan({ r: [0, 0, 9, 0.2] }, o), null); // innveggur á enga sillu
});

test("gólflistar fylgja veggjum inni í herbergjum, sleppa hurðaropum og herbergjum án lista", () => {
  const veggir = [{ r: [0, 0, 6.2, 0.2], ytri: "upp" }, { r: [0, 3.2, 6.2, 3.4], ytri: "nidur" }, { r: [0, 0.2, 0.2, 3.2], ytri: "vinstri" }, { r: [6, 0.2, 6.2, 3.2], ytri: "haegri" }, { r: [3, 0.2, 3.1, 3.2], op: [{ t: "hurd", a: 1, b: 2, n: 0, e: 2.1 }] }] as Veggur3d[];
  const a = { id: "a", heiti: "A", p: [[0.2, 0.2], [3, 0.2], [3, 3.2], [0.2, 3.2]] as [number, number][] }, b = { id: "b", heiti: "B", p: [[3.1, 0.2], [6, 0.2], [6, 3.2], [3.1, 3.2]] as [number, number][] };
  const metrar = (r: number[][]) => r.reduce((s, q) => s + Math.max(q[2] - q[0], q[3] - q[1]) - 0.024, 0), nalaegt = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-6, `${x} / ${y}`);
  nalaegt(metrar(golflistar(veggir, [a, b])), 2 * (2.8 + 3) - 1 + 2 * (2.9 + 3) - 1);
  nalaegt(metrar(golflistar(veggir, [a, { ...b, listalaust: true }])), 2 * (2.8 + 3) - 1);
  assert.ok(golflistar(veggir, [a, b]).every(([x0, z0, x1, z1]) => x0 > 0.18 && z0 > 0.18 && x1 < 6.02 && z1 < 3.22), "enginn listi utan á húsinu");
  assert.ok(golflistar([...veggir, { r: [1.5, 2, 1.6, 3.2] }] as Veggur3d[], [a]).some((q) => q[3] < 2.001 && q[1] > 1.98), "endinn á vegg sem stendur út í herbergið fær líka lista");
  const opid = [veggir[0], veggir[1], veggir[2], veggir[3]]; // milliveggurinn tekinn: ein lína eftir öllum langveggnum
  assert.equal(golflistar(opid, [a, b]).length, 4);
  nalaegt(metrar(golflistar(opid, [a, b])), 2 * 5.8 + 2 * 3);
});
test("dregin lína sem fer rétt yfir vegg nemur við nær hliðina, en nær út á úthorn og mælir þykktina", () => {
  // Tvö herbergi og 10 cm veggur á milli þeirra, með hurð í öðrum endanum. Kompa stendur laus í hægra herberginu.
  const v = [{ r: [0, 0, 8, 0.2] }, { r: [0, 0.2, 0.2, 5] }, { r: [4, 0.2, 4.1, 5], op: [{ t: "hurd", a: 4, b: 4.9, n: 0, e: 2.1 }] }, { r: [6, 2, 7, 2.1] }, { r: [6.9, 2.1, 7, 3] }] as Veggur3d[];
  const lina = (a: [number, number], b: [number, number]) => dreginLina([a[0], 0.03, a[1]], [b[0], 0.03, b[1]], v, [], 0.25).map((q) => [q[0], q[2]]);
  for (const x of [3.97, 4.05, 4.12, 4.15, 4.3]) assert.deepEqual(lina([0.25, 1.5], [x, 1.5]), [[0.2, 1.5], [4, 1.5]], String(x));
  for (const x of [4.13, 4.05, 3.95, 3.8]) assert.deepEqual(lina([x, 1.5], [7.5, 1.5]), [[4.1, 1.5], [7.5, 1.5]], String(x)); // byrjað hinum megin
  assert.deepEqual(lina([0.25, 1.5], [5.5, 1.5]), [[0.2, 1.5], [5.5, 1.5]]); // langt yfir í næsta herbergi: það er ætlunin
  assert.deepEqual(lina([0.22, 0.22], [4.15, 0.25]), [[0.2, 0.2], [4, 0.2]]); // eftir veggnum, úr horni í horn
  assert.deepEqual(lina([6.02, 1.98], [7.03, 1.97]), [[6, 2], [7, 2]]); // utan á kompunni: út á hornið
  assert.deepEqual(lina([2, 4.5], [5, 4.5]), [[2, 4.5], [5, 4.5]]); // út um dyrnar
  const [[p], [q]] = lina([3.98, 1.5], [4.12, 1.5]);
  assert.ok(Math.abs(Math.abs(p - q) - 0.1) < 1e-9); // þykktin á veggnum
});
test("gallaðar stöður úr grunninum fella ekki húsið", () => {
  for (const x of ["bull", 5, null, [], {}, true]) for (const s of [{ innbu: x }, { innbu: { a: x } }, { innbu: { a: { t: x } } }, { mal: x }, { mal: { a: x } }, { val: x }] as unknown as Husstada[]) {
    assert.deepEqual(radad(HUS, s, (t) => Object.hasOwn(VORUR, t)), radad(HUS, {}, thekkt));
    assert.ok(valNu(HUS, s));
  }
});
