import assert from "node:assert/strict";
import { test } from "node:test";
import { eiginHlutirBords } from "./eigin-hlutir";
import { erOvistadIUttekt } from "./uttekt-vistad";
import type { BoardObject, ImageObject, SymbolObject } from "./types";
import { grunnStaerdHaedar } from "./merkjasafn";
import { breyttFra, merkiLykill, samstillaTakn, skrifaVeggiIHaed, taknFyrirMerki, utbuaVistun, veggirIBord, veggjaFingrafar, veljaUttektHaed, type UttektHaed, type UttektTaeki } from "./uttekt";

/* TurboPaint opið í einum flipa, Teikning-glugginn í appinu notaður á meðan (24.12.2026). Borðið má aldrei færa til baka það
 * sem appið gerði síðan borðið var opnað, og appið má ekki tapa því sem var gert á borðinu. */

const KL = "2026-12-24T12:00:00.000Z";
const FRUM = { b: 2000, h: 1000 };
const TAEKI: UttektTaeki[] = [
  { id: 1, serial: "A1", type: "Léttvatn", status: "active" },
  { id: 2, serial: "A2", type: "ABC Duft", status: "active" },
  { id: 3, serial: "A3", type: "Léttvatn", status: "active" },
];
const haedir = (): UttektHaed[] => [
  { id: "h1", nafn: "1. hæð", image_url: "u1", frum: FRUM, markers: [{ unitId: 1, x: 100, y: 100, audkenni: "S1", stadur: "Anddyri" }, { unitId: 2, x: 500.5, y: 500, audkenni: "S2", takn: "co2" }] },
  { id: "h2", nafn: "2. hæð", image_url: "u2", frum: FRUM, markers: [] },
];
function opna(hs: UttektHaed[], id = "h1"): BoardObject[] {
  const h = hs.find((x) => x.id === id)!;
  const mynd = { id: "m", type: "image", x: 40, y: 20, width: 1000, height: 500, rotation: 0, opacity: 1, locked: false, hidden: false, name: "blað", assetId: "a" } as unknown as ImageObject;
  const T = grunnStaerdHaedar(h);
  const takn = (h.markers || []).map((m) => taknFyrirMerki(m, TAEKI, mynd, FRUM, T, T, null, id));
  mynd.uttekt = { companyId: 9, haedId: id, frumB: FRUM.b, frumH: FRUM.h, skurdur: null, merki: takn.map((s) => merkiLykill(s.uttektUnitId)) } as ImageObject["uttekt"];
  return [mynd, ...takn];
}
const vista = (bord: BoardObject[], hs: UttektHaed[]) => utbuaVistun(bord, hs, KL, undefined, 56, { taeki: TAEKI });
const merki = (hs: UttektHaed[], id: string) => Object.fromEntries((hs.find((h) => h.id === id)!.markers || []).map((m) => [String(m.unitId), [m.x, m.y]]));
const faera = (bord: BoardObject[], unit: number, dx: number) => bord.map((o) => (o.type === "symbol" && o.uttektUnitId === unit ? { ...o, x: o.x + dx } : o));

test("opnað og vistað án breytinga: hæðirnar koma til baka nákvæmlega eins, enginn „leiðrétt“-stimpill á hæð án veggja", () => {
  const hs = haedir();
  assert.deepEqual(vista(opna(hs), structuredClone(hs)).haedir, hs);
});

test("appið færði tæki á meðan TurboPaint var opið: staður appsins stendur", () => {
  const hs = haedir(), bord = opna(hs);
  hs[0].markers![0] = { ...hs[0].markers![0], x: 900, y: 800 };
  const u = vista(faera(bord, 2, 50), hs);
  assert.deepEqual(merki(u.haedir, "h1"), { 1: [900, 800], 2: [601, 500] });
  // táknið á borðinu fer á nýja staðinn, og næsta vistun færir ekkert til baka
  const eftir = samstillaTakn(bord, u.haedir);
  const nytt = bord.map((o) => ({ ...o, ...(eftir.find((e) => e.id === o.id)?.patch ?? {}) }) as BoardObject);
  assert.deepEqual(merki(vista(nytt, structuredClone(u.haedir)).haedir, "h1"), merki(u.haedir, "h1"));
});

test("appið tók tæki af teikningunni eða flutti það á aðra hæð: borðið setur það ekki aftur á", () => {
  const hs = haedir(), bord = opna(hs);
  const [a, b] = hs[0].markers!;
  hs[0].markers = [];
  hs[1].markers = [{ ...b, x: 10, y: 10 }];
  const u = vista(bord, hs);
  assert.deepEqual(merki(u.haedir, "h1"), {});
  assert.deepEqual(merki(u.haedir, "h2"), { 2: [10, 10] });
  assert.equal(u.farinTakn.length, 2);
  // en tæki sem var FÆRT hér stendur þótt appið hafi tekið það af
  const hs2 = haedir();
  hs2[0].markers = hs2[0].markers!.filter((m) => m.unitId !== a.unitId);
  assert.deepEqual(merki(vista(faera(bord, 1, 100), hs2).haedir, "h1")["1"], [300, 100]);
});

test("auðkenni og valið tákn fylgja tæki milli hæða; staðarlýsing gömlu hæðarinnar ekki", () => {
  const hs = haedir();
  const bord = opna(hs, "h2");
  const m = bord[0] as ImageObject;
  const T = grunnStaerdHaedar(hs[1]);
  bord.push({ ...taknFyrirMerki({ unitId: 2, x: 700, y: 300 }, TAEKI, m, FRUM, T, T), id: "ny" } as SymbolObject);
  const u = vista(bord, hs);
  assert.deepEqual(u.haedir[1].markers, [{ audkenni: "S2", takn: "co2", unitId: 2, x: 700, y: 300 }]);
  assert.deepEqual(Object.keys(merki(u.haedir, "h1")), ["1"]);
});

test("Nýtt-merki sem verður að skráðu tæki heldur auðkenni og stað úr búnaðargreiningunni", () => {
  const hs = haedir();
  hs[0].markers = [{ unitId: "n:duft:g1", nytt: true, tegund: "Duft", stada: "bid", x: 60, y: 60, audkenni: "S7", stadur: "Nálægt: rými 101" }];
  const u = vista(opna(hs), hs);
  assert.deepEqual(u.haedir[0].markers, [{ audkenni: "S7", stadur: "Nálægt: rými 101", unitId: 2, x: 60, y: 60 }]);
});

test("faldir veggir (lagið slökkt) eyðast ekki við vistun", () => {
  const hs = haedir(), bord = opna(hs);
  bord.push({ id: "v", type: "polyline", x: 0, y: 0, points: [100, 100, 300, 100], stroke: "#000", strokeWidth: 4, dash: "solid", rotation: 0, opacity: 1, locked: false, hidden: true, name: "Veggur", parentId: "m", veggur: true } as unknown as BoardObject);
  const u = vista(bord, hs);
  assert.equal((u.haedir[0].veggjaLinur as unknown[]).length, 1);
  assert.equal((u.haedir[0].leidrett as { af: string }).af, "turbopaint");
});

test("blað sem er ekki á neinni hæð tengist engri hæð; frumrit hæðar með eintak í geymslunni finnst", () => {
  const hs: UttektHaed[] = [
    { id: "a", nafn: "1. hæð", image_url: "/.netlify/functions/teikn-mynd?url=https%3A%2F%2Fsafn.is%2Fa.tif.info", markers: [] },
    { id: "b", nafn: "2. hæð", image_url: "https://geymsla.is/b.jpg", source_image_url: "/.netlify/functions/teikn-mynd?url=https%3A%2F%2Fsafn.is%2Fb.tif.info", markers: [] } as UttektHaed,
  ];
  assert.equal(veljaUttektHaed(hs, null, "https://safn.is/a.tif.info")?.id, "a");
  assert.equal(veljaUttektHaed(hs, null, "https://safn.is/b.tif.info")?.id, "b");
  assert.equal(veljaUttektHaed(hs, null, "https://safn.is/annad.tif.info"), null);
  assert.equal(veljaUttektHaed(hs, "horfin", null), null);
});

test("mælingar og eigin minnispunktar fylgja hæðinni við endurbyggingu borðsins; sjálfvirkir ekki", () => {
  const gamla = { id: "g", type: "image", x: 0, y: 0, width: 1000, height: 500 } as unknown as ImageObject;
  const nyja = { id: "n", type: "image", x: 100, y: 50, width: 2000, height: 1000 } as unknown as ImageObject;
  const objs = [
    gamla,
    { id: "1", type: "measure", x: 10, y: 20, points: [0, 0, 30, 0], strokeWidth: 2, parentId: "g" },
    { id: "2", type: "sticky", x: 5, y: 5, width: 100, height: 50, fontSize: 10, text: "Hringja í húsvörð" },
    { id: "3", type: "sticky", x: 5, y: 5, width: 100, height: 50, text: "Staðsetning slökkvitækja, brunaslangna og skilta fylgir 165.BR1" },
    { id: "4", type: "sticky", name: "165.BR1 staðsetning", x: 0, y: 0, text: "Búnaður af teikningu" },
  ] as unknown as BoardObject[];
  const ut = eiginHlutirBords(objs, gamla, nyja) as unknown as Record<string, unknown>[];
  assert.deepEqual(ut.map((o) => o.id), ["1", "2"]);
  assert.deepEqual([ut[0].x, ut[0].y, ut[0].points, ut[0].parentId], [120, 90, [0, 0, 60, 0], "n"]);
  assert.deepEqual([ut[1].width, ut[1].fontSize], [200, 20]);
  assert.deepEqual(eiginHlutirBords(objs, gamla, { ...nyja, height: 1400 }), [], "annað blað: ekkert flutt");
});

test("„← Slökkvitæki“ spyr aðeins þegar eitthvað breyttist eftir opnun eða síðustu vistun í úttekt", () => {
  const a: unknown[] = [], b: unknown[] = [], c: unknown[] = [], engin = { bord: null, objects: null };
  assert.equal(erOvistadIUttekt(a, engin, "x", a, null), false, "óhreyft");
  assert.equal(erOvistadIUttekt(b, engin, "x", a, null), true, "breytt");
  assert.equal(erOvistadIUttekt(b, { bord: "x", objects: b }, "x", a, null), false, "vistað með stikutakkanum");
  assert.equal(erOvistadIUttekt(c, { bord: "x", objects: b }, "x", a, null), true, "breytt eftir vistun");
  assert.equal(erOvistadIUttekt(c, { bord: "annad", objects: b }, "x", null, c), false, "vistun annars borðs gildir ekki hér");
});

test("óbreyttir eldveggir fá ekki nýjan „leiðrétt“-stimpil", () => {
  const h: UttektHaed = { id: "h", frum: FRUM, markers: [], veggjaLinur: [{ p: [0, 0, 100, 0], t: 7, eld: 60, tegund: "veggur" }, { p: [0, 0, 0, 80], t: 7, tegund: "gler" }], leidrett: { af: "turbopaint", kl: "gamalt" } };
  const eins = [{ p: [0, 1, 100, 0], t: 7, tegund: "veggur" as const, eld: 60 }, { p: [0, 0, 0, 80], t: 7, tegund: "gler" as const }];
  assert.equal(skrifaVeggiIHaed([h], "h", eins as never, KL)[0], h);
  assert.equal((skrifaVeggiIHaed([h], "h", eins.slice(1) as never, KL)[0].leidrett as { kl: string }).kl, KL);
});

const LINA = (y: number) => ({ p: [100, y, 900, y], t: 12, tegund: "veggur" as const });
function medVeggjum(hs: UttektHaed[], vid: boolean): BoardObject[] {
  const bord = opna(hs), mynd = bord[0] as ImageObject;
  const veggir = veggirIBord(hs[0].veggjaLinur as never, mynd, FRUM).map((v, i) => ({ ...v, id: `v${i}` })) as BoardObject[];
  const allt = [mynd, ...veggir, ...bord.slice(1)];
  if (vid) mynd.uttekt = { ...mynd.uttekt!, veggirVid: veggjaFingrafar(allt, mynd) };
  return allt;
}
test("veggir lagaðir annars staðar á meðan borðið stóð opið: borð sem færir aðeins tæki skrifar ekki gömlu veggina", () => {
  const hs = haedir();
  hs[0].veggjaLinur = [LINA(200)] as never;
  const bord = medVeggjum(hs, true);
  hs[0].veggjaLinur = [LINA(200), LINA(600)] as never;
  const u = vista(faera(bord, 2, 50), hs);
  assert.equal((u.haedir[0].veggjaLinur as unknown[]).length, 2, "nýju veggirnir standa");
  assert.equal(u.veggirAnnars, 1, "og notandinn fær að vita það");
  // eldra borð án viðmiðs hegðar sér eins og áður, og veggur sem er lagaður HÉR er skrifaður
  const gamalt = haedir();
  gamalt[0].veggjaLinur = [LINA(200)] as never;
  assert.equal((vista(medVeggjum(gamalt, false), hs).haedir[0].veggjaLinur as unknown[]).length, 1);
  const lagad = bord.map((o) => (o.id === "v0" ? ({ ...o, y: (o as { y: number }).y + 40 }) as BoardObject : o));
  const w = vista(lagad, hs);
  assert.equal((w.haedir[0].veggjaLinur as unknown[]).length, 1);
  assert.equal(w.veggirAnnars, 0);
});

test("tákn sem er fært á meðan vistunin er á leiðinni stendur, og borðið telst óvistað", () => {
  const hs = haedir(), sent = opna(hs), u = vista(sent, hs);
  const nu = faera(sent, 1, 80), hreyfd = breyttFra(sent, nu);
  assert.equal(hreyfd.size, 1);
  const p = samstillaTakn(nu, u.haedir, hreyfd);
  assert.ok(p.every((x) => x.patch.x === undefined), "ekkert fer til baka");
  assert.ok(samstillaTakn(nu, u.haedir).some((x) => x.patch.x !== undefined), "án varnarinnar hefði það gert það");
  assert.equal(breyttFra(sent, [...sent]).size, 0);
  assert.equal(breyttFra(sent, sent.slice(1)).size, 1, "eyðing telst líka");
});
