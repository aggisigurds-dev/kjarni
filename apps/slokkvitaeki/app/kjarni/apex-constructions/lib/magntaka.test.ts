import assert from "node:assert/strict";
import { test } from "node:test";
import type { BoardObject } from "../../turbopaint/lib/board/types";
import { lesaHusid } from "../../turbopaint/lib/board/husgerd";
import { smidaSenu } from "../../turbopaint/lib/board/raunmynd-sena";
import { munurTeikningar, nyttATeikningu, type LidurRod } from "./gagnalag";
import { magntaka } from "./magntaka";

// Tilbúið hús, 20 × 10 m með flötu þaki í 5,3 m (frí hæð 5 m). Ekkert raunverulegt hús á heima í þessari skrá.
const PPM = 10;
const kassi = (id: string, x: number, y: number, w: number, h: number, husgerd: unknown) =>
  ({ id, type: "rect", name: id, x: x * PPM, y: y * PPM, width: w * PPM, height: h * PPM, rotation: 0, husgerd }) as unknown as BoardObject;
const lina = (id: string, x: number, y: number, dx: number, dy: number, husgerd: unknown) =>
  ({ id, type: "line", name: id, x: x * PPM, y: y * PPM, points: [0, 0, dx * PPM, dy * PPM], rotation: 0, husgerd }) as unknown as BoardObject;
const hus = [
  kassi("hus", 0, 0, 20, 10, { gerd: "hus", vegghaed: 5.3, maenir: 5.3, thak: 0.3, bitar: null }),
  kassi("holf", 0, 0, 14, 10, { gerd: "holf", alag: "medal" }),
  lina("nyr", 14, 0, 0, 10, { gerd: "veggur", nu: 0, verdur: 90 }),
  lina("eldri", 0, 0, 8, 0, { gerd: "veggur", nu: 60, verdur: 90 }),
  lina("lagur", 8, 0, 4, 0, { gerd: "veggur", nu: 60, verdur: 90, upp: 2.5 }),
  lina("obreyttur", 0, 0, 0, 5, { gerd: "veggur", nu: 60, verdur: 60 }),
  kassi("loft", 10, 0, 4, 5, { gerd: "loft", hlutverk: "milliloft", golf: 2.8, thykkt: 0.3, stada: "nytt" }),
  kassi("gamalt", 6, 0, 4, 3, { gerd: "loft", hlutverk: "milliloft", golf: 2.8, thykkt: 0.3, stada: "til" }),
  kassi("afgr", 7.8, 4, 6, 5.9, { gerd: "herbergi", hlutverk: "afgreidsla", stefna: 90 }),
  lina("hurd1", 1, 10, 4, 0, { gerd: "op", haed: 3.5, stada: "nytt" }),
  lina("inng", 10, 10, 1.8, 0, { gerd: "op", haed: 2.2, stada: "nytt" }),
  lina("ganga", 0, 7, 0, 1, { gerd: "op", haed: 2.1, stada: "nytt" }),
  lina("gomul", 6, 10, 1, 0, { gerd: "op", haed: 2.1 }),
];
const gildi = (l: string) => magntaka(hus, PPM).find((m) => m.lykill === l)?.magn ?? 0;
const nalaegt = (a: number, b: number, d = 0.01) => assert.ok(Math.abs(a - b) <= d, `${a} ≠ ${b}`);

test("brunaveggir: nýir, eldri og óbreyttir eru aðskildir", () => {
  nalaegt(gildi("brunaveggir.nyir.m2"), 10 * 5);
  nalaegt(gildi("brunaveggir.nyir.m"), 10);
  nalaegt(gildi("brunaveggir.eldri.m2"), 8 * 5 + 4 * 2.5);
  nalaegt(gildi("brunaveggir.eldri.hlidar"), 100);
  nalaegt(gildi("brunaveggir.mork.m"), 10 + 8 + 4 + 5);
});

test("klæðning neðan á þak fylgir aðeins veggjum sem ná upp í þak", () => {
  nalaegt(gildi("thak.nyir.m2"), 10 * 2.4);
  nalaegt(gildi("thak.eldri.m2"), 8 * 2.4);
});

test("aðeins nýtt milliloft er smíðað", () => {
  nalaegt(gildi("milliloft.nytt.m2"), 20);
  assert.equal(gildi("milliloft.burt.m2"), 0);
});

test("op: innkeyrsluhurð og gönguhurð taldar, gömul hurð og inngangur í glerfronti ekki", () => {
  assert.equal(gildi("hurdir.innkeyrslu"), 1);
  assert.equal(gildi("hurdir.gongu"), 1);
  assert.equal(gildi("op.ny"), 3);
});

test("afgreiðslan: gólf, loft, veggir og gler", () => {
  nalaegt(gildi("afgreidsla.golf.m2"), 6 * 5.9);
  nalaegt(gildi("afgreidsla.loft.m2"), 6 * 5.9);
  nalaegt(gildi("afgreidsla.gler_front.m2"), 5.1 * 3);
  const hlid = 5.9 - 0.1, inn = (hlid - 0.1) * 1.3;
  nalaegt(gildi("afgreidsla.gler_inn.m2"), inn);
  // Hægri hliðin er 0,2 m frá nýja brunaveggnum, svo þar er enginn skilveggur smíðaður
  nalaegt(gildi("afgreidsla.veggir.m2"), (6 + hlid) * 2.7 - inn - 0.92 * 2.1);
});

test("glerið er sama stærð og á raunmyndinni", () => {
  const s = smidaSenu(lesaHusid(hus), PPM)!;
  const inn = s.kassar.filter((k) => k.efni === "gler" && Math.abs(k.h - 1.3) < 1e-6);
  assert.equal(inn.length, 1);
  nalaegt(gildi("afgreidsla.gler_inn.m2"), Math.max(inn[0].b, inn[0].d) * inn[0].h);
});

test("borð án húsgerðar skilar engu", () => assert.deepEqual(magntaka([], PPM), []));

test("nýtt á teikningunni kemur fram þótt verkið eigi engan lið fyrir það", () => {
  const m = [{ lykill: "milliloft.nytt.m2", heiti: "Milliloft", eining: "m2" as const, magn: 100, skyring: "" }, { lykill: "brunaveggir.nyir.m", heiti: "Veggir", eining: "m" as const, magn: 0, skyring: "" }, { lykill: "hlutir.lyfta", heiti: "Lyfta", eining: "stk" as const, magn: 2, skyring: "" }];
  const ny = nyttATeikningu("v", m);
  assert.deepEqual(ny.map((l) => [l.hluti, l.heiti, l.magn_teikning, l.stada]), [["Milliloft", "Gólf og klæðning", 100, "virkur"], ["Milliloft", "Burður: bitar og súlur", 100, "bidur"], ["Milliloft", "Stigi og handrið", null, "bidur"], ["Vélar og búnaður", "Lyfta", 2, "slokktur"]]);
  const fer = nyttATeikningu("v", [{ lykill: "milliloft.burt.m2", heiti: "", eining: "m2", magn: 40, skyring: "" }, { lykill: "brunaveggir.op", heiti: "", eining: "stk", magn: 2, skyring: "" }]);
  assert.deepEqual(fer.map((l) => [l.heiti, l.magn_teikning, l.stada]), [["Hurðir í brunaveggjum", 2, "bidur"], ["Rífa milliloft sem fer", 40, "virkur"]]);
  const til = ny.map((l, i) => ({ ...l, id: String(i) })) as LidurRod[];
  assert.deepEqual(nyttATeikningu("v", m, new Set(til.flatMap((l) => (l.lykill ? [l.lykill] : [])))), [], "ekkert nýtt þegar liðirnir eru til");
  assert.deepEqual(munurTeikningar(til, m), []);
});
