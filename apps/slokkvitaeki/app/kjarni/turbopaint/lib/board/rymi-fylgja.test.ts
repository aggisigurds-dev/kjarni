import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { finnaHolf, type HolfVeggur } from "./holf";
import type { HolfKeyrsla } from "./holf-keyrsla";
import { maelistikur, shoelaceArea, stikuTexti } from "./room-polygon";
import { listRooms, roomAreaPx } from "./rooms";
import { HAMARK_VEGGIR, rymiFylgiVeggjum } from "./rymi-fylgja";
import { finnaRymi, haettaVidRymi, samthykkjaRymi, useRymiTillaga } from "./rymi-tillaga-stada";
import { useBoardStore } from "./store";
import type { BoardObject, LineObject, RectObject } from "./types";

// 100 dílar = 1 m. Hús 8 × 4 m með millivegg í x = 3: herbergi 2,8 × 3,8 og 4,8 × 3,8 m.
const DPM = 100;
const grunnur = { x: 0, y: 0, rotation: 0, opacity: 1, locked: false, hidden: false };
const veggur = (id: string, a: number, b: number, c: number, d: number): LineObject =>
  ({ ...grunnur, id, type: "polyline", name: "Veggur", veggur: true, layerId: "veggir", points: [a, b, c, d].map((v) => v * DPM), stroke: "#000", strokeWidth: 20, dash: "solid" }) as LineObject;
const HUS = () => [veggur("n", 0, 0, 8, 0), veggur("a", 8, 0, 8, 4), veggur("s", 8, 4, 0, 4), veggur("v", 0, 4, 0, 0), veggur("m", 3, 0, 3, 4)];
const mynd = { ...grunnur, id: "plan", type: "image", name: "Blað", assetId: "x", x: -100, y: -100, width: 1200, height: 800 } as BoardObject;

const strax = (veggir: HolfVeggur[], dpm: number): HolfKeyrsla => ({
  svar: Promise.resolve({ holf: finnaHolf(veggir, { dpm }), hvar: "adalthradur" as const }),
  haetta: () => {},
});
const bida = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const bord = () => useBoardStore.getState();
const rymi = () => bord().objects.filter((o): o is RectObject => o.type === "rect" && Boolean(o.isRoom));
const m2 = () => listRooms(bord().objects).map((r) => Math.round((roomAreaPx(bord().objects, r.ids) / DPM ** 2) * 10) / 10).sort((a, b) => a - b);

let haetta = () => {};
beforeEach(async () => {
  bord().replaceBoard({ name: "p", objects: [mynd, ...HUS()], camera: { x: 0, y: 0, scale: 1 }, pixelsPerMeter: DPM, grid: false, snap: false });
  await finnaRymi("plan");
  samthykkjaRymi();
  const [litid, stort] = rymi().sort((a, b) => a.width - b.width);
  bord().renameRoom(litid!.groupId ?? litid!.id, "Kaffistofa");
  bord().renameRoom(stort!.groupId ?? stort!.id, "Salur");
  haetta = rymiFylgiVeggjum(strax as never, 5);
});
afterEach(() => haetta());

const faera = (id: string, dx: number) => bord().updateObjects([id], (o) => ({ ...o, x: o.x + dx * DPM }));

test("veggur færður: bæði herbergin breytast, nöfn og auðkenni haldast", async () => {
  const adur = rymi().map((r) => [r.id, r.name]).sort();
  assert.deepEqual(m2(), [10.6, 18.2]);
  faera("m", 1);
  await bida();
  assert.deepEqual(m2(), [14.4, 14.4]);
  assert.deepEqual(rymi().map((r) => [r.id, r.name]).sort(), adur);
});

test("afturkalla er EITT skref: veggurinn og rýmin fara saman til baka", async () => {
  const skref = bord().past.length;
  faera("m", 1);
  await bida();
  assert.equal(bord().past.length, skref + 1);
  bord().undo();
  assert.deepEqual(m2(), [10.6, 18.2]);
  await bida();
  assert.deepEqual(m2(), [10.6, 18.2]);
  bord().redo();
  await bida();
  assert.deepEqual(m2(), [14.4, 14.4]);
});

test("örlítil veggfærsla skilar sér líka: 4 cm eru undir 2 % af herberginu", async () => {
  const breiddir = () => rymi().map((r) => Math.round(r.width)).sort((a, b) => a - b);
  assert.deepEqual(breiddir(), [280, 480]);
  faera("m", 0.04);
  await bida();
  assert.deepEqual(breiddir(), [284, 476]);
});

test("veggur í mörgum bútum færist allur í einu: rýmin fylgja þótt bútarnir séu fleiri en í nýrri greiningu", async () => {
  const n = HAMARK_VEGGIR + 4;
  const butar = Array.from({ length: n }, (_, i) => veggur(`b${i}`, 3, (4 * i) / n, 3, (4 * (i + 1)) / n));
  bord().replaceBoard({ name: "p", objects: [mynd, ...HUS().filter((v) => v.id !== "m"), ...butar], camera: { x: 0, y: 0, scale: 1 }, pixelsPerMeter: DPM, grid: false, snap: false });
  await finnaRymi("plan");
  samthykkjaRymi();
  await bida();
  assert.deepEqual(m2(), [10.6, 18.2]);
  bord().updateObjects(butar.map((v) => v.id), (o) => ({ ...o, x: o.x + DPM }));
  await bida();
  assert.deepEqual(m2(), [14.4, 14.4]);
});

test("rými sem notandinn færir eða stækkar í höndunum stekkur ekki til baka", async () => {
  const litid = rymi().sort((a, b) => a.width - b.width)[0]!;
  bord().patchObject(litid.id, { width: litid.width + 40 } as Partial<BoardObject>);
  await bida();
  assert.equal(rymi().find((r) => r.id === litid.id)!.width, litid.width + 40);
  // … en fylgir veggnum þegar hann er næst færður
  faera("m", 0.1);
  await bida();
  assert.equal(Math.round(rymi().find((r) => r.id === litid.id)!.width), 290);
});

test("tvær breytingar í röð og aðeins sú seinni afturkölluð: rýmin passa samt við veggina", async () => {
  // Sögumynd seinni breytingarinnar er tekin áður en rýmin hafa fylgt þeirri fyrri.
  faera("m", 1);
  bord().patchObject("plan", { name: "Annað nafn" } as Partial<BoardObject>);
  await bida();
  assert.deepEqual(m2(), [14.4, 14.4]);
  bord().undo();
  await bida();
  assert.deepEqual(m2(), [14.4, 14.4], "fyrri veggfærslan stendur enn og rýmin eiga að fylgja henni");
  bord().undo();
  await bida();
  assert.deepEqual(m2(), [10.6, 18.2]);
});

test("milliveggur tekinn burt: herbergin verða eitt með nafni þess stærra", async () => {
  bord().deleteIds(["m"]);
  await bida();
  assert.deepEqual(rymi().map((r) => r.name), ["Salur"]);
  assert.deepEqual(m2(), [29.6]);
});

test("nýr veggur klýfur herbergi: stærri hlutinn heldur nafninu", async () => {
  bord().addObjects([veggur("ny", 5, 0, 5, 4)], false);
  await bida();
  assert.deepEqual(rymi().map((r) => r.name).sort(), ["Kaffistofa", "Rými", "Salur"]);
  const salur = rymi().find((r) => r.name === "Salur")!;
  const nytt = rymi().find((r) => r.name === "Rými")!;
  assert.ok(salur.width > nytt.width);
  assert.equal(nytt.stroke, salur.stroke);
});

test("útveggur opnast: rýmið stendur óbreytt en hverfur ekki", async () => {
  bord().deleteIds(["a"]);
  await bida();
  assert.deepEqual(rymi().map((r) => r.name).sort(), ["Kaffistofa", "Salur"]);
  assert.deepEqual(m2(), [10.6, 18.2]);
});

test("rými notandans er aldrei snert", async () => {
  const salur = rymi().find((r) => r.name === "Salur")!;
  bord().patchObject(salur.id, { ur: undefined, width: 300 } as Partial<BoardObject>);
  const adur = JSON.stringify(rymi().find((r) => r.id === salur.id));
  faera("m", 0.5);
  await bida();
  assert.equal(JSON.stringify(rymi().find((r) => r.id === salur.id)), adur);
});

test("annað borð opnað eða veggir greindir upp á nýtt: rýmin eru ekki reiknuð", async () => {
  const obj = bord().objects.map((o) => (o.id === "m" ? { ...o, x: o.x + 100 } : o));
  bord().replaceBoard({ name: "b", objects: obj, camera: { x: 0, y: 0, scale: 1 }, pixelsPerMeter: DPM, grid: false, snap: false });
  await bida();
  assert.deepEqual(m2(), [10.6, 18.2]);
  const margir = Array.from({ length: HAMARK_VEGGIR + 1 }, (_, i) => veggur(`x${i}`, 4 + i * 0.3, 0, 4 + i * 0.3, 4));
  bord().addObjects(margir, false);
  await bida();
  assert.deepEqual(m2(), [10.6, 18.2]);
});

test("enginn kvarði: ekkert reiknað", async () => {
  bord().setPixelsPerMeter(null);
  const adur = JSON.stringify(rymi());
  faera("m", 1);
  await bida();
  assert.equal(JSON.stringify(rymi()), adur);
});

// ── Mælistikurnar ──

test("stikur í ferhyrndu herbergi: breidd og lengd, og margfeldið er flatarmálið", () => {
  const p = [0, 0, 480, 0, 480, 380, 0, 380];
  const s = maelistikur(p);
  assert.deepEqual(s.map((q) => stikuTexti(q.lengd, DPM)), ["4,80 m", "3,80 m"]);
  assert.ok(Math.abs(s[0]!.lengd * s[1]!.lengd - shoelaceArea(p)) < 1e-6);
  // Báðar til hliðar við miðjuna þar sem fermetrarnir standa
  assert.ok(s[0]!.ay < 380 * 0.25 && s[1]!.ax < 480 * 0.25);
});

test("stikur í skökku húsi fylgja veggjunum", () => {
  const [c, sn] = [Math.cos(0.3), Math.sin(0.3)];
  const p = [0, 0, 480, 0, 480, 380, 0, 380];
  const snuid = p.map((v, i) => (i % 2 === 0 ? c * v - sn * p[i + 1]! : sn * p[i - 1]! + c * v));
  assert.deepEqual(maelistikur(snuid).map((q) => stikuTexti(q.lengd, DPM)).sort(), ["3,80 m", "4,80 m"]);
});

test("L-laga herbergi: stikan liggur öll inni í rýminu og er lengsta strikið", () => {
  const p = [0, 0, 600, 0, 600, 200, 250, 200, 250, 500, 0, 500];
  const s = maelistikur(p);
  assert.deepEqual(s.map((q) => stikuTexti(q.lengd, DPM)), ["6,00 m", "5,00 m"]);
  assert.ok(s[0]!.ay < 200 && s[1]!.ax < 250);
});

test("stikurnar víkja fyrir merkingunni og hvor annarri; rúmist þær ekki kemur engin", () => {
  const tala = { b: 40, h: 14 };
  const reitur = (q: { tx: number; ty: number }, lodrett: boolean) =>
    lodrett ? [q.tx - tala.h / 2, q.ty - tala.b / 2, q.tx + tala.h / 2, q.ty + tala.b / 2] : [q.tx - tala.b / 2, q.ty - tala.h / 2, q.tx + tala.b / 2, q.ty + tala.h / 2];
  const skarast = (a: number[], b: number[]) => a[0]! < b[2]! && b[0]! < a[2]! && a[1]! < b[3]! && b[1]! < a[3]!;
  for (const p of [
    [0, 0, 300, 0, 300, 170, 0, 170],
    [0, 0, 155, 0, 150, 90, 5, 90],
    [130, 0, 320, 0, 320, 300, 0, 300, 0, 95, 130, 95],
  ]) {
    const [xs, ys] = [p.filter((_, i) => i % 2 === 0), p.filter((_, i) => i % 2 === 1)];
    const [mx, my] = [Math.max(...xs) / 2, Math.max(...ys) / 2];
    const merki = { x: mx - 30, y: my - 9, b: 60, h: 18 };
    const m = [merki.x, merki.y, merki.x + merki.b, merki.y + merki.h];
    const [s0, s1] = maelistikur(p, { merki, tala });
    assert.ok(s0 && s1, JSON.stringify(p));
    const [a, b] = [reitur(s0, false), reitur(s1, true)];
    assert.ok(!skarast(a, m) && !skarast(b, m) && !skarast(a, b));
    // Strikin fara ekki heldur yfir merkinguna eða tölu hinnar
    assert.ok(!skarast([Math.min(s0.ax, s0.bx), s0.ay, Math.max(s0.ax, s0.bx), s0.by], m));
    assert.ok(!skarast([s1.ax, Math.min(s1.ay, s1.by), s1.bx, Math.max(s1.ay, s1.by)], a));
  }
  assert.deepEqual(maelistikur([0, 0, 70, 0, 70, 30, 0, 30], { merki: { x: 5, y: 3, b: 60, h: 24 }, tala }), []);
});

test("engin stika án flatarmáls eða kvarða", () => {
  assert.deepEqual(maelistikur([0, 0, 10, 0, 20, 0]), []);
  assert.equal(stikuTexti(300, 0), "");
});

test("veggur færður meðan tillaga er opin: rýmin fylgja þegar henni er lokað", async () => {
  useRymiTillaga.setState({ stig: "tillaga" });
  faera("m", 1);
  await bida();
  assert.deepEqual(m2(), [10.6, 18.2]);
  haettaVidRymi();
  await bida();
  assert.deepEqual(m2(), [14.4, 14.4]);
});
