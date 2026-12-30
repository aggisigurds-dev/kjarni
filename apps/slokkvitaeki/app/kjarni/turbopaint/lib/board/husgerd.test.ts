import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ALAG_REGLUR,
  bilKemstInn,
  bilMal,
  bilMilli,
  bilTexti,
  eiSamantekt,
  friHaed,
  haedarmal,
  holfMal,
  hornABordi,
  innkeyrslur,
  lesaHusid,
  lesaTolu,
  loftMal,
  merkiHlutar,
  rymstiStadur,
  skorunVidKassa,
  stadurBils,
  stadurInnkeyrslu,
  tala,
  veggMal,
  type HusHlutur,
  type HusReitur,
} from "./husgerd";
import { polygonBox } from "./room-polygon";
import { utbuaVistun, type UttektHaed } from "./uttekt";
import type { BoardObject } from "./types";

/** Skemma, 90 × 38 m, mænir eftir miðju; 10 dílar á metra, efra vinstra horn í (100, 50). */
const PPM = 10;
const HUS: HusReitur = {
  gerd: "hus", vegghaed: 5.7, maenir: 7, thak: 0.3,
  bitar: { vidVegg: 4.7, iMaeni: 6.2, sula: { fra: 10, haed: 5.3 } },
};
let nr = 0;
const grunnur = (name: string) => ({ id: `h${++nr}`, name, rotation: 0, opacity: 1, locked: false, hidden: false });
/** Kassi í metrum frá horni hússins. */
const kassi = (name: string, x: number, y: number, w: number, h: number, husgerd?: HusHlutur) =>
  ({ ...grunnur(name), type: "rect", x: 100 + x * PPM, y: 50 + y * PPM, width: w * PPM, height: h * PPM, fill: "transparent", stroke: "#000", strokeWidth: 2, cornerRadius: 0, husgerd }) as BoardObject;
const lina = (name: string, p: number[], husgerd: HusHlutur) =>
  ({ ...grunnur(name), type: "line", x: 100, y: 50, points: p.map((v) => v * PPM), stroke: "#000", strokeWidth: 4, dash: "solid", husgerd }) as BoardObject;
const hus = () => kassi("Húsið", 0, 0, 90, 38, HUS);
const naer = (a: number, b: number, vik = 0.01) => assert.ok(Math.abs(a - b) <= vik, `${a} ≠ ${b}`);

test("frí hæð: salarhæð mínus þak á milli bita, bitahæðin eftir fjarlægð frá vegg", () => {
  const h = lesaHusid([hus()]).hus!;
  // Allt húsið: lægst við vegg, hæst í mæni
  const allt = friHaed(h, h, PPM);
  naer(allt.milliBita.min, 5.4);
  naer(allt.milliBita.max, 6.7);
  naer(allt.undirBitum!.min, 4.7);
  naer(allt.undirBitum!.max, 6.2);
  // Ræma 0–10 m frá vegg: hámarkið er við súluröðina
  const raema = friHaed(h, { x: 100, y: 50, width: 300, height: 100 }, PPM);
  naer(raema.undirBitum!.max, 5.3);
  // Hin hliðin er spegluð
  const hin = friHaed(h, { x: 100, y: 50 + 280, width: 300, height: 100 }, PPM);
  naer(hin.undirBitum!.min, 4.7);
  naer(hin.undirBitum!.max, 5.3);
});

test("milliloft: hæð undir og ofan á, og hvort 2,50 m náist", () => {
  const nytt: HusHlutur = { gerd: "loft", hlutverk: "milliloft", golf: 2.8, thykkt: 0.3, stada: "nytt" };
  const h = lesaHusid([hus(), kassi("Við vegg", 0, 0, 10, 10, nytt), kassi("Innar", 0, 10, 10, 9, nytt)]);
  const vid = loftMal(h.loft[0], h.hus, PPM), inn = loftMal(h.loft[1], h.hus, PPM);
  naer(vid.m2, 100);
  naer(vid.undir, 2.5);
  assert.equal(vid.undirNaegir, true);
  naer(vid.yfirMinnst!, 1.9);
  assert.equal(vid.yfirNaegir, false);
  naer(inn.yfirMinnst!, 2.5);
  assert.equal(inn.yfirNaegir, true);
});

test("veggur þvert á mæni: flatarmálið fylgir þakinu", () => {
  const upp = lina("Þvert", [40, 0, 40, 38], { gerd: "veggur", nu: 60, verdur: 90 });
  const undir = lina("Undir gólfi", [40, 0, 40, 10], { gerd: "veggur", nu: 60, verdur: 90, upp: 2.8 });
  const ofan = lina("Ofan á gólfi", [40, 0, 40, 38], { gerd: "veggur", nu: 60, verdur: 90, fra: 3.1 });
  const h = lesaHusid([hus(), upp, undir, ofan]);
  const m = h.veggir.map((v) => veggMal(v, h.hus, PPM));
  naer(m[0].lengd, 38);
  naer(m[0].m2, 38 * ((5.4 + 6.7) / 2), 0.05);
  naer(m[1].m2, 28, 0.05);
  naer(m[2].m2, 38 * ((5.4 + 6.7) / 2 - 3.1), 0.05);
});

test("samantekt: það sem breytist fyrst, hurðir teljast með sínum vegg, venjulegir veggir ekki með", () => {
  const h = lesaHusid([
    hus(),
    lina("Óbreyttur", [60, 0, 60, 19], { gerd: "veggur", nu: 90, verdur: 90 }),
    lina("Hækkar", [0, 10, 40, 10], { gerd: "veggur", nu: 60, verdur: 90 }),
    lina("Skilrúm", [0, 20, 40, 20], { gerd: "veggur", nu: 0, verdur: 0 }),
    lina("Hurð", [5, 10, 6, 10], { gerd: "op", haed: 2.1 }),
    lina("Vöruhurð", [20, 0, 24, 0], { gerd: "op", haed: 4.3 }),
  ]);
  const s = eiSamantekt(h, PPM);
  assert.deepEqual(s.map((g) => [g.nu, g.verdur, Math.round(g.lengd), g.op]), [[60, 90, 40, 1], [90, 90, 19, 0]]);
});

test("brunahólf: milliloft telst með, það sem fer telst ekki, og næsta hæð er skil en ekki flötur", () => {
  // L-laga hólf: 40 × 10 m meðfram vegg og 20 × 19 m innar
  const horn = [0, 0, 60, 0, 60, 19, 40, 19, 40, 10, 0, 10].map((v, i) => (i % 2 ? 50 : 100) + v * PPM);
  const holf = { ...kassi("Verkstæðið", 0, 0, 1, 1, { gerd: "holf", alag: "medal" }), ...polygonBox(horn) } as BoardObject;
  const loft = (stada: "til" | "nytt" | "burt") => ({ gerd: "loft", hlutverk: "milliloft", golf: 2.8, thykkt: 0.3, stada }) as HusHlutur;
  const h = lesaHusid([
    hus(), holf,
    kassi("Nýtt", 40, 10, 20, 9, loft("nytt")),
    kassi("Fer", 0, 0, 10, 5, loft("burt")),
    kassi("Hálft utan", -5, 0, 10, 5, loft("til")),
    kassi("2. hæð", 50, 15, 10, 23, { gerd: "loft", hlutverk: "haed", golf: 3.1, thykkt: 0.26, stada: "til" }),
  ]);
  const m = holfMal(h, PPM)!;
  naer(m.golf, 780);
  naer(m.loft, 180 + 25);
  naer(m.haedYfir, 40);
  assert.equal(m.hamark, ALAG_REGLUR.medal.hamark);
  naer(m.eftir, 1000 - 985);
  assert.equal(m.loftErHaed, false);
});

test("skörun marghyrnings við kassa: íhvolft form", () => {
  const u = [0, 0, 30, 0, 30, 20, 20, 20, 20, 10, 10, 10, 10, 20, 0, 20]; // U á hvolfi
  assert.equal(skorunVidKassa(u, { x: 0, y: 10, width: 30, height: 10 }), 200);
  assert.equal(skorunVidKassa(u, { x: 40, y: 0, width: 5, height: 5 }), 0);
});

test("„Vista í úttekt“ snertir ekki hluti hamsins", () => {
  const mynd = {
    ...grunnur("Teikning"), type: "image", x: 100, y: 50, width: 1000, height: 500, assetId: "a1",
    uttekt: { companyId: 1, haedId: "h1", frumB: 5000, frumH: 2500, skurdur: null, merki: [], stimpilStaerd: 52, stimpilStaerdVid: 52, taknEining: 1 },
  } as unknown as BoardObject;
  const haedir = (): UttektHaed[] => [{ id: "h1", nafn: "1. hæð", frum: { b: 5000, h: 2500 }, markers: [] }];
  const an = utbuaVistun([mynd], haedir(), "2026-12-25 10:00");
  const med = utbuaVistun(
    [mynd, hus(), lina("Brunaveggur", [0, 10, 40, 10], { gerd: "veggur", nu: 60, verdur: 90 }), kassi("Milliloft", 0, 0, 10, 10, { gerd: "loft", hlutverk: "milliloft", golf: 3, thykkt: 0.3, stada: "nytt" }),
      lina("Innkeyrsluhurð", [10, 38, 14, 38], { gerd: "op", haed: 3.5, stada: "nytt" }), kassi("Jeppi", 11, 31, 2, 5, { gerd: "bill", tegund: "jeppi", stefna: 270 })],
    haedir(),
    "2026-12-25 10:00"
  );
  assert.deepEqual(med.haedir, an.haedir);
});

test("tölur á íslensku og merki á borði", () => {
  assert.equal(tala(1234.5, 1), "1.234,5");
  assert.equal(tala(-36.4, 0), "−36");
  assert.equal(tala(-0.2, 0), "0");
  assert.equal(bilTexti({ min: 4.7, max: 6.2 }), "4,7–6,2 m");
  assert.equal(bilTexti({ min: 2.5, max: 2.52 }), "2,5 m");
  assert.equal(lesaTolu(" 5,7 "), 5.7);
  assert.equal(lesaTolu(""), null);
  assert.equal(lesaTolu("abc"), null);
  const h = lesaHusid([hus()]).hus;
  assert.equal(merkiHlutar(lina("V", [0, 10, 40, 10], { gerd: "veggur", nu: 60, verdur: 90 }), h, PPM), "EI 60 → 90");
  assert.equal(merkiHlutar(lina("D", [20, 0, 24, 0], { gerd: "op", haed: 4.35 }), h, PPM), "4,0 × 4,35 m");
  assert.equal(merkiHlutar(kassi("Laus", 0, 0, 1, 1), h, PPM), "");
});

test("nafn rýmis og hæðarmál standa inni í því, fjarri hurðum", () => {
  // T-laga: ræma meðfram vegg og hluti inn að mæni við annan endann
  const horn = [0, 0, 60, 0, 60, 19, 40, 19, 40, 10, 0, 10].map((v, i) => (i % 2 ? 50 : 100) + v * PPM);
  const s = rymstiStadur(horn);
  assert.ok(s.x > 100 + 42 * PPM && s.x < 100 + 58 * PPM && s.y > 50 + 5 * PPM && s.y < 50 + 14 * PPM, JSON.stringify(s));
  const holf = { ...kassi("Verkstæðið", 0, 0, 1, 1, { gerd: "holf", alag: "medal" }), ...polygonBox(horn) } as BoardObject;
  const m = haedarmal(lesaHusid([hus(), holf, lina("Hurð", [44, 0, 56, 0], { gerd: "op", haed: 4 })]), PPM);
  assert.deepEqual(m.map((q) => q.haed.toFixed(2)), ["4.70", "5.30", "6.20"]);
  const x = (m[0].x - 100) / PPM;
  assert.ok((x > 40 && x < 44) || (x > 56 && x < 60), `hæðarmálin standa í hurðinni: ${x}`);
  // Undir næstu hæð gildir þakhæðin ekki: ekkert mál má standa þar
  const yfir = kassi("2. hæð", 0, 25, 90, 13, { gerd: "loft", hlutverk: "haed", golf: 3.1, thykkt: 0.26, stada: "til" });
  assert.ok(haedarmal(lesaHusid([hus(), yfir]), PPM).every((q) => q.y < 50 + 25 * PPM));
  // Ekkert hólf: allt húsið, mænirinn aðeins einu sinni
  assert.equal(haedarmal(lesaHusid([hus()]), PPM).length, 5);
});

/** Rými við suðurvegg skemmunnar: 60 m langt og 12 m djúpt, burðarsúlur á 7,5 m bili. */
const medInnkeyrslu = (...auka: BoardObject[]) => {
  const r = kassi("Húsið", 0, 0, 90, 38, { ...HUS, bitabil: 7.5 } as HusReitur);
  return [r, kassi("Rými", 0, 26, 60, 12, { gerd: "holf", alag: "medal" }), ...auka];
};
const hurd = (x: number, br = 4, haed = 3.5, stada?: "til" | "nytt" | "burt") => lina("Hurð", [x, 38, x + br, 38], { gerd: "op", haed, ...(stada ? { stada } : {}) });

test("ný innkeyrsluhurð fer mitt í næsta bil milli súlna þar sem engin hurð er, og aldrei út fyrir rýmið", () => {
  const til = [hurd(1.75), hurd(17)];
  const stadir: number[] = [];
  const hlutir = medInnkeyrslu(...til);
  for (let i = 0; i < 6; i++) {
    const p = stadurInnkeyrslu(lesaHusid(hlutir), PPM)!;
    naer(p[1], 50 + 380);
    naer(Math.abs(p[2] - p[0]) / PPM, 4);
    stadir.push((Math.min(p[0], p[2]) - 100) / PPM);
    hlutir.push(hurd(stadir.at(-1)!, 4, 3.5, "nytt"));
  }
  // Átta bil á 60 m; hurðir í bili 1 og 3 eru fyrir
  assert.deepEqual(stadir.map((x) => Math.round(x * 100) / 100), [9.25, 24.25, 31.75, 39.25, 46.75, 54.25]);
  // Langveggurinn er fullur: næsta hurð fer á gaflinn, og svo er hvergi pláss
  const gafl = stadurInnkeyrslu(lesaHusid(hlutir), PPM)!;
  naer(gafl[0], 100);
  naer(gafl[2], 100);
  naer((gafl[1] + gafl[3]) / 2, 50 + 320);
  hlutir.push(lina("Hurð", [0, 30, 0, 34], { gerd: "op", haed: 3.5 }));
  assert.equal(stadurInnkeyrslu(lesaHusid(hlutir), PPM), null);
});

test("innkeyrslur: aðeins útveggur og 2,2 m eða breiðari, og pallur yfir hurðinni lækkar hana", () => {
  const pallur = kassi("Pallur", 15, 34, 7, 4, { gerd: "loft", hlutverk: "milliloft", golf: 2.2, thykkt: 0.2, stada: "til" });
  const h = lesaHusid(medInnkeyrslu(hurd(1.75), hurd(17), hurd(30, 1), lina("Inni", [40, 26, 44, 26], { gerd: "op", haed: 3 }), hurd(50, 4, 3.5, "nytt"), pallur));
  const e = innkeyrslur(h, PPM);
  assert.equal(e.length, 3);
  assert.equal(innkeyrslur(h, PPM, false).length, 2);
  naer(e[0].friHaed, 3.5);
  naer(e[1].friHaed, 2);
  assert.equal(e[1].undir?.name, "Pallur");
  assert.equal(bilKemstInn("folksbill", e[1]), true);
  assert.equal(bilKemstInn("jeppi", e[1]), false);
  assert.equal(bilKemstInn("sendibill", e[0]), true);
  // Fari pallurinn er hurðin í fullri hæð
  const an = lesaHusid(medInnkeyrslu(hurd(17), { ...pallur, husgerd: { ...pallur.husgerd!, stada: "burt" } } as BoardObject));
  naer(innkeyrslur(an, PPM)[0].friHaed, 3.5);
});

test("bílar raðast inn af hurðum í réttri stærð, svo í næstu röð, og hætta þegar plássið er búið", () => {
  const hlutir = medInnkeyrslu(hurd(1.75), hurd(9.25));
  const y: number[] = [];
  for (let i = 0; i < 6; i++) {
    const p = stadurBils(lesaHusid(hlutir), PPM, "jeppi");
    if (!p) break;
    naer(p.width / PPM, 2);
    naer(p.height / PPM, 5);
    assert.equal(p.stefna, 270); // inn af suðurvegg: framendinn snýr upp á blaðinu
    y.push((430 - p.y - p.height) / PPM);
    hlutir.push(kassi("Jeppi", (p.x - 100) / PPM, (p.y - 50) / PPM, 2, 5, { gerd: "bill", tegund: "jeppi", stefna: p.stefna }));
  }
  // 12 m djúpt rými: 1,2 + 5 + 1 + 5 = 12,2 m, svo seinni röðin kemst ekki
  assert.deepEqual(y.map((v) => Math.round(v * 10) / 10), [1.2, 1.2]);
  const h = lesaHusid(hlutir);
  const m = h.bilar.map((b) => bilMal(b, h, PPM));
  assert.ok(m.every((b) => b.inni && b.haedNaegir && b.hurdir === 2));
  naer(m[0].naesti!, 5.5);
});

test("bíll sem stendur út úr rýminu, of nálægt eða undir of lágum palli er talinn upp", () => {
  const b = (x: number, y: number) => kassi("Jeppi", x, y, 2, 5, { gerd: "bill", tegund: "jeppi", stefna: 270 });
  const pallur = kassi("Pallur", 30, 26, 8, 12, { gerd: "loft", hlutverk: "milliloft", golf: 2.3, thykkt: 0.2, stada: "nytt" });
  const h = lesaHusid(medInnkeyrslu(hurd(1.75), pallur, b(2, 30), b(4.5, 30), b(10, 24), b(32, 30)));
  const m = h.bilar.map((x) => bilMal(x, h, PPM));
  naer(m[0].naesti!, 0.5);
  assert.deepEqual(m.map((x) => x.inni), [true, true, false, true]);
  assert.deepEqual(m.map((x) => x.haedNaegir), [true, true, true, false]);
  // Skakkur bíll mælist eftir hornunum sínum, ekki kassanum
  const skakkur = { ...b(50, 30), rotation: 45 } as BoardObject;
  assert.equal(bilMilli(hornABordi(b(50, 30) as never), hornABordi(skakkur as never)), 0);
});
