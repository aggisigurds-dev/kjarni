// Tilbúið hús: 8 × 5 m, tvö herbergi opin fram í gang. Mál raunverulegra húsa eiga ekki heima hér.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Eigidmal, Hlutur, Husgrunnur, Husstada, Mallina } from "./gerdir";
import { endarMals, faerslur, gengurUpp, leidretta, leidrettaMal, linaNu, malHussins, malSemRaskast, medFestu, takaUtMal, umhverfi, type Umhverfi } from "./leidretting";
import { andhverfa, bilMilli, erHus, samaLina, sameina, stendurEnn } from "./rumfraedi";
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
/** Lengd málsins eins og húsið stendur. */
const nu = (x: Umhverfi, id = "m1") => { const l = linaNu(x, x.stada.mal![id]); return bilMilli(l.a, l.b); };
const laga = (x: Umhverfi, q: Mallina, m: number, hvad: string, id = "m1") => {
  const e = endarMals(q, x).find((y) => y.hvad === hvad)!, b = leidrettaMal(x, q, m, e, { id, texti: q.heiti, skrad: "1", afHusi: true });
  return { b, til: b && u(sameina(x.stada, b)) };
};

test("óbreytt hús stendur nákvæmlega eins, og færsla á vegg sem er ekki til gerir ekkert", () => {
  const rusl = (faerdi: unknown) => ({ m1: { a: [0, 0, 1], b: [1, 0, 1], m: 1, skrad: "1", faerdi } }) as unknown as Husstada["mal"];
  const stodur: Husstada[] = [
    {}, { val: { "vegg.x4_0.2": "0.5", "syna.mal": "ja" } }, // veggur færist aðeins með máli
    { mal: rusl({ "vegg.x9_9": 0.5, "op.x1_1.a": 0.2 }) }, { mal: rusl({ "vegg.x4_0.2": "bull" }) }, { mal: rusl({ "vegg.x4_0.2": 1e9 }) }, { mal: rusl("bull") },
    { mal: { x: {}, y: null, z: "bull" } as unknown as Husstada["mal"] },
  ];
  for (const s of stodur) {
    const h = leidretta(HUS, faerslur(s));
    assert.deepEqual(h.veggir.map((v) => v.r), HUS.veggir.map((v) => v.r));
    for (const k of ["plata", "herbergi", "svalir", "loft", "lofthaed"] as const) assert.deepEqual(h[k], HUS[k], k);
  }
});
/** Veggur á aðeins færslu sem mál sem stendur á. */
const eigandi = (s: Husstada) => { const a = Object.values(s.mal ?? {}).flatMap((q) => Object.keys(q.faerdi ?? {})); for (const k of Object.keys(faerslur(s))) assert.ok(a.includes(k), k); };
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
    const til = u(sameina({}, b)), m = { ...linaNu(til, til.stada.mal!.m1), m: til.stada.mal!.m1.m };
    nalaegt(nu(til), q.m + d, q.heiti);
    assert.ok(malin(til).some((y) => samaLina(y, m) && Math.abs(y.m - m.m) < 1e-6), `${q.heiti} ${e.hvad} ${d}`);
    const aftur = u(sameina(til.stada, takaUtMal(til, "m1")!));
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
  const h = (val: Record<string, string>) => { const x = leidretta(HUS, faerslur({ val })); return [x.lofthaed, x.loft!.haed]; };
  assert.deepEqual(h({ "haed.veggur": "2.6", "haed.maenir": "3.7" }), [2.6, 3.7]);
  assert.deepEqual(h({ "haed.veggur": "3.6" }), [3.6, 3.65]);
  assert.deepEqual(h({ "haed.veggur": "0.2", "haed.maenir": "99" }), [2.5, 3.5]);
});

const hvar = (s: Husstada) => u(s).hus.veggir[4].r[0]; // veggurinn milli A og B
test("tvö tæki á sama vegg: hvort mál á sinn hluta, og veggurinn er beinn þegar bæði eru farin", () => {
  const x = u(), eitt = laga(x, finna(x, "A, lengd"), 3.9, "veggur", "m1").b!, annad = laga(x, finna(x, "B, lengd"), 3.5, "veggur", "m2").b!;
  const baedi = sameina(sameina({}, eitt), annad); // seinna tækið vissi ekki af því fyrra
  nalaegt(hvar(baedi), 4.3);
  eigandi(baedi);
  const eftir = sameina(baedi, takaUtMal(u(baedi), "m1")!);
  nalaegt(hvar(eftir), 4.2);
  const tomt = sameina(eftir, takaUtMal(u(eftir), "m2")!);
  nalaegt(hvar(tomt), 4);
  assert.equal(tomt.mal, undefined);
});
test("afturköllun eftir að annað tæki tók málið út skilur vegginn ekki eftir skakkan", () => {
  const x = u(), b = laga(x, finna(x, "A, lengd"), 3.9, "veggur").b!, s1 = sameina({}, b), leid = laga(u(s1), finna(u(s1), "A, lengd"), 3.95, "veggur").b!, til = andhverfa(s1, leid);
  const s2 = sameina(s1, leid), s3 = sameina(s2, takaUtMal(u(s2), "m1")!);
  nalaegt(hvar(s3), 4);
  const s4 = sameina(s3, til); // afturköllunin setur málið aftur inn, og færsluna með því
  nalaegt(hvar(s4), 4.1);
  eigandi(s4);
  nalaegt(hvar(sameina(s4, takaUtMal(u(s4), "m1")!)), 4);
});
test("mál sem er opið á meðan það breytist er leiðrétt þar sem það stendur núna", () => {
  const x = u(), q = finna(x, "A, lengd"), e = endarMals(q, x).find((y) => y.hvad === "veggur")!, s1 = sameina({}, laga(x, q, 3.9, "veggur").b!);
  const s2 = sameina(s1, leidrettaMal(u(s1), q, 3.9, e, { id: "m1", skrad: "1", afHusi: true })!); // sama svar sent aftur, með gömlu línunni
  nalaegt(hvar(s2), 4.1);
  assert.deepEqual(s2.mal!.m1.faerdi, s1.mal!.m1.faerdi);
  nalaegt(hvar(sameina(s2, leidrettaMal(u(s2), q, 3.8, e, { id: "m1", skrad: "1", afHusi: true })!)), 4);
});
test("ónýt færsla í málunum stöðvar hvorki vistun né úttekt", () => {
  const rusl = { mal: { x: {}, y: null, z: { a: [0, 0, 0], b: "bull", m: 1 }, w: { a: [1, 0, 1], b: [2, 0, 1], m: 1, skrad: "1", faerdi: { "haed.veggur": 3, "vegg.x4_0.2": "0,5" }, fest: { a: 5, b: ["constructor", "hlutur.constructor.1"] } } }, innbu: { skapur: { t: "pax100", x: 3.7, z: 1, r: 270, flutt: { w: "bull", m1: [1e9, 0, 0] } }, a: "bull", b: 5, c: { t: "constructor", x: 1, z: 1, r: 0 }, d: { t: 5 } } } as unknown as Husstada;
  const x = u(rusl), { b } = laga(x, finna(x, "A, lengd"), 3.9, "veggur");
  nalaegt(hvar(sameina(rusl, b!)), 4.1);
  for (const id of ["x", "y", "z", "w", "ekki til"]) assert.deepEqual(u(sameina(rusl, takaUtMal(x, id)!)).hus, u().hus);
  assert.deepEqual(malSemRaskast(x, b!, "m1"), []);
});
test("hlutur sem notandinn færir frá veggnum stendur kyrr þegar málið er tekið út, hinn fer til baka", () => {
  const x = u(), s1 = sameina({}, laga(x, finna(x, "A, lengd"), 3.9, "veggur").b!), s2 = sameina(s1, { innbu: { skapur: { t: "pax100", x: 2, z: 1, r: 270 } } });
  const til = u(sameina(s2, takaUtMal(u(s2), "m1")!));
  nalaegt(til.innbu.skapur.x, 2);
  nalaegt(til.innbu.naesti.x, 3.7);
  // Hlutur sem var settur upp við vegginn á eftir fylgir honum til baka í stað þess að sitja inni í honum.
  const s3 = sameina(s1, { innbu: { nyr: { t: "pax100", x: 3.8, z: 2.7, r: 270 } } });
  nalaegt(u(sameina(s3, takaUtMal(u(s3), "m1")!)).innbu.nyr.x, 3.7);
  // Veggurinn kom að hlut hinum megin án þess að ýta honum: hann stendur kyrr þegar veggurinn fer til baka.
  const s4: Husstada = { innbu: { handan: { t: "pax100", x: 4.5, z: 2, r: 90 } } }, s5 = sameina(s4, laga(u(s4), finna(u(s4), "A, lengd"), 3.9, "veggur").b!);
  nalaegt(u(sameina(s5, takaUtMal(u(s5), "m1")!)).innbu.handan.x, 4.5);
});
test("málið er ekki tekið út ef húsið gengi þá ekki upp", () => {
  const x = u(), s1 = sameina({}, laga(x, finna(x, "B, lengd"), 3.9, "veggur").b!), q = finna(u(s1), "Frá horni að hurð", "b"); // hurðin stendur svo nær horninu en veggurinn var
  const e = endarMals(q, u(s1)).find((y) => y.hvad === "op")!, b = leidrettaMal(u(s1), q, 0.05, e, { id: "m2", skrad: "2", afHusi: true });
  assert.ok(b);
  const s2 = sameina(s1, b);
  assert.equal(takaUtMal(u(s2), "m1"), null);
  assert.deepEqual(u(sameina(s2, takaUtMal(u(s2), "m2")!)).hus, u(s1).hus);
});
test("mál frá hlut að veggnum sem hann stendur við: hluturinn stendur þegar veggurinn færist", () => {
  const s: Husstada = { innbu: { bord: { t: "pax100", x: 0.53, z: 2, r: 90 } } }, x = u(s), k = x.innbu.bord.x; // 3 cm frá útveggnum
  const q = { a: [0.2, 0.5, 2] as [number, number, number], b: [0.24, 0.5, 2] as [number, number, number] }, endar = endarMals(q, x), e = endar.find((y) => y.hvad === "utveggur");
  assert.ok(e, JSON.stringify(endar));
  const til = u(sameina(s, leidrettaMal(x, q, 0.1, e, { id: "m1", skrad: "1" })!));
  nalaegt(nu(til), 0.1);
  nalaegt(til.innbu.bord.x, k);
});
test("gluggi sem stendur þétt við hurð: breiddin á honum færir hans eigin kant", () => {
  const hus: Husgrunnur = { ...HUS, veggir: HUS.veggir.map((v, n) => (n ? v : { ...v, op: [{ t: "gluggi", a: 1, b: 2, n: 0.9, e: 2.1 }, { t: "hurd", a: 2.005, b: 2.9, n: 0, e: 2.1 }] })) }, x = umhverfi(hus, {}, (t) => VORUR[t]);
  for (const [heiti, op, kantur] of [["Gluggi", "gluggi", "op.x0_1.a"], ["Hurð", "hurd", "op.x0_2.005.b"]]) {
    const e = endarMals(malin(x).find((q) => q.heiti === heiti && q.a[2] < 1)!, x);
    assert.deepEqual([e.length, e.every((y) => y.hvad === "kantur" && y.op === op), e.some((y) => y.lyklar[0] === kantur)], [2, true, true], heiti);
  }
});
/** Húsið með einum hlut til viðbótar. */
const med = (h: Record<string, Hlutur>, hus = HUS) => (s: Husstada = {}) => umhverfi({ ...hus, innbu: { ...hus.innbu, ...h } }, s, (t) => VORUR[t]);
test("mál sem nær í gluggakant eða vegg fylgir ekki skáp sem endar á sama stað", () => {
  const um = med({ bekkur: { t: "pax100", x: 3.25, z: 0.5, r: 0, b: 1.5 } }), x = um(), q = finna(x, "Frá glugga að horni", "a");
  for (const afHusi of [true, false]) {
    const s1 = sameina({}, leidrettaMal(x, q, 1.5, null, { id: "m1", skrad: "1", afHusi })!), y = um(s1);
    nalaegt(y.innbu.bekkur.x - 0.75, 2.5); // skápurinn byrjar þar sem glugginn endar
    const { b } = laga(y, finna(y, "B, lengd"), 3.6, "veggur", "m2"), til = um(sameina(s1, b!));
    nalaegt(til.innbu.bekkur.x, 3.35); // skápurinn fylgir veggnum
    nalaegt(nu(til), 1.6); // glugginn stendur, svo bilið lengist
    assert.deepEqual(malSemRaskast(y, b!, "m2").map((r) => [r.m, r.nu]), [[1.5, 1.6]]);
  }
});
test("hlutur sem er færður með máli dregur ekki með sér mál á milli veggja", () => {
  const x = u(), s1 = sameina({}, leidrettaMal(x, finna(x, "A, lengd"), 3.8, null, { id: "m1", skrad: "1", afHusi: true })!);
  const q = { a: [0.2, 0.5, 1] as [number, number, number], b: [3.4, 0.5, 1] as [number, number, number] }, e = endarMals(q, u(s1)).find((y) => y.hvad === "hlutur")!, b = leidrettaMal(u(s1), q, 3, e, { id: "m2", skrad: "2" })!;
  assert.deepEqual(malSemRaskast(u(s1), b, "m2"), []);
  nalaegt(nu(u(sameina(s1, b))), 3.8);
  nalaegt(nu(u(sameina(s1, b)), "m2"), 3);
});
test("mál meðfram vegg að úthorni fylgir horninu", () => {
  // Kompa inni í ganginum: hliðin á henni að utan er mál sem endar á horni sem stendur laust.
  const hus: Husgrunnur = { ...HUS, innbu: {}, veggir: [...HUS.veggir, { r: [1, 3.9, 2.1, 4] }, { r: [2, 4, 2.1, 4.8] }, { r: [1, 4, 1.1, 4.8] }], herbergi: [...HUS.herbergi.slice(0, 2), { id: "g", heiti: "Gangur", p: [[0.2, 3.1], [7.8, 3.1], [7.8, 4.8], [2.1, 4.8], [2.1, 3.9], [1, 3.9], [1, 4.8], [0.2, 4.8]] }, { id: "k", heiti: "Kompa", p: [[1.1, 4], [2, 4], [2, 4.8], [1.1, 4.8]] }] };
  const um = med({}, hus), x = um(), hlid = malin(x).find((q) => q.herb === "g" && Math.abs(q.a[0] - 2.2) < 0.01 && Math.abs(q.m - 0.9) < 0.01)!, innan = malin(x).find((q) => q.herb === "k" && q.heiti === "Veggur" && Math.abs(q.m - 0.8) < 0.01) ?? malin(x).find((q) => q.herb === "k" && Math.abs(q.m - 0.8) < 0.01)!;
  assert.ok(hlid && innan);
  const s1 = sameina({}, leidrettaMal(x, hlid, 0.9, null, { id: "m1", skrad: "1", afHusi: true })!), y = um(s1), e = endarMals(innan, y).find((z) => z.hvad === "veggur")!, b = leidrettaMal(y, innan, 0.9, e, { id: "m2", skrad: "2", afHusi: true })!;
  nalaegt(nu(um(sameina(s1, b))), 1);
  assert.deepEqual(malSemRaskast(y, b, "m2").map((r) => [r.m, r.nu]), [[0.9, 1]]);
});
test("tala sem færir ekkert er ekki tekin gild, hvorki í einu skrefi né tveimur", () => {
  const x = u(), e = endarMals(finna(x, "B, lengd"), x).find((y) => y.hvad === "utveggur")!;
  assert.equal(leidrettaMal(x, finna(x, "B, lengd"), 24, e, { id: "m1", skrad: "1", afHusi: true }), null);
  const s1 = sameina({}, laga(x, finna(x, "B, lengd"), 7, "utveggur").b!);
  nalaegt(nu(u(s1)), 7);
  assert.equal(leidrettaMal(u(s1), finna(x, "B, lengd"), 10, e, { id: "m1", skrad: "1", afHusi: true }), null);
});
test("tvö tæki á sama vegg: málin segja hvað húsið sýnir, ekki það sem var slegið inn", () => {
  const x = u(), s = sameina(sameina({}, laga(x, finna(x, "A, lengd"), 3.9, "veggur", "m1").b!), laga(x, finna(x, "B, lengd"), 3.5, "veggur", "m2").b!), y = u(s);
  nalaegt(nu(y, "m1"), 4.1);
  nalaegt(nu(y, "m2"), 3.4);
});
test("húsgagn sem er fært skrifar ekki málið sem flutti það, og afturköllun aðeins það sem stendur óbreytt", () => {
  const x = u(), b = laga(x, finna(x, "A, lengd"), 3.9, "veggur").b!, s1 = sameina({}, b);
  assert.deepEqual(Object.keys(b.mal!), ["m1"]);
  assert.deepEqual(s1.innbu!.skapur, { t: "pax100", x: 3.8, z: 1, r: 270, flutt: { m1: [0.1, 0, 0] } });
  const ofugt = (v: unknown): unknown => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).reverse().map(([k, w]) => [k, ofugt(w)])) : v);
  assert.ok(stendurEnn(JSON.parse(JSON.stringify(ofugt(s1))), b)); // grunnurinn skilar lyklunum í sinni röð
  const s2 = sameina(s1, laga(u(s1), finna(x, "A, lengd"), 3.95, "veggur").b!); // annað tæki leiðrétti sama mál
  assert.equal(stendurEnn(s2, b), false);
  assert.equal(stendurEnn(sameina(s1, { mal: { m1: null } }), b), false);
  assert.ok(gengurUpp(u(s1), andhverfa({}, b)));
});
test("dregið mál við lausan enda á vegg sem má lengja fylgir honum", () => {
  const hus: Husgrunnur = { ...HUS, valkostir: [{ id: "stubbur", heiti: "Stubbur", kostir: [], lengd: { min: 0.5, max: 2, sjalf: 1 } }], veggir: [...HUS.veggir, { r: [5, 3.1, 5.1, 4.1], lengd: { val: "stubbur", fast: "a" } }] }, um = med({}, hus), x = um();
  const q = { a: [5.2, 0.03, 3.1] as [number, number, number], b: [5.2, 0.03, 4.1] as [number, number, number] }, s = sameina({}, leidrettaMal(x, q, 1, null, { id: "m1", skrad: "1" })!);
  nalaegt(nu(um(s)), 1);
  nalaegt(nu(um(sameina(s, { val: { stubbur: "1.5" } }))), 1.5);
});
test("mál úr eldri útgáfu, án `fest` eða með rusli í henni, fylgir veggnum eins og önnur", () => {
  const gamalt = { a: [0.2, 0.03, 1.5], b: [4, 0.03, 1.5], m: 3.8, texti: "A langs", skrad: "1" } as unknown as Eigidmal;
  for (const fest of [undefined, { a: [1, 2], b: [{}, []] }]) {
    const s = medFestu(HUS, { mal: { g1: { ...gamalt, ...(fest ? { fest } : {}) } as Eigidmal } }, (t) => VORUR[t]), x = u(s), b = laga(x, finna(x, "B, lengd"), 3.5, "veggur", "m2").b!;
    assert.deepEqual(malSemRaskast(x, b, "m2").map((r) => [r.m, r.nu]), [[3.8, 4]]);
    nalaegt(nu(u(sameina(s, b)), "g1"), 4);
    assert.ok(endarMals(s.mal!.g1, x).length);
  }
  const heil = { mal: { g1: { ...gamalt, fest: { a: ["vegg.x.1", null], b: [null, null] } } as Eigidmal } };
  assert.equal(medFestu(HUS, heil, (t) => VORUR[t]), heil); // ekkert vantar: sama staðan
});
