import assert from "node:assert/strict";
import { test } from "node:test";
import type { Birgir, Efni, Lidur, Uppskrift, Verd, Verk } from "./gerdir";
import { beraSamanValkosti, ekkiITolu, erVara, reikna, type Gogn } from "./reikna";
import { fjoldiPakka, gildandiVerd, rada, serverdUtrunnid, valid } from "./verd";

// Tilbúin verð og heiti: raunveruleg verð eiga ekki heima í opinberu repói.
const IDAG = "2026-01-15";
const birgir = (id: string, afslattur = 0): Birgir => ({ id, heiti: id, afslattur });
const verd = (id: string, efni_id: string, birgir_id: string, listaverd: number | null, pakkning: number, a: Partial<Verd> = {}): Verd =>
  ({ id, efni_id, birgir_id, heiti: id, pakkning, pakkning_heiti: "plata", listaverd, vsk: 24, uppruni: "vefverd", dags: IDAG, ...a });
const efni = (id: string, eining: Efni["eining"] = "m2"): Efni => ({ id, heiti: id, eining, flokkur: "Plötur" });
const uppskrift = (id: string, linur: Uppskrift["linur"], a: Partial<Uppskrift> = {}): Uppskrift =>
  ({ id, heiti: id, eining: "m2", linur, klst: null, klst_tillaga: null, stadfest: true, ...a });
const lidur = (id: string, a: Partial<Lidur> = {}): Lidur =>
  ({ id, hluti: "Veggir", heiti: id, eining: "m2", radnr: 1, magn_teikning: null, magn_hand: null, uppskrift_id: null, valkostir: [], fost_upphaed: null, stada: "virkur", ...a });
const VERK: Verk = { id: "v", heiti: "Prufa", stadur: "", lysing: null, bord_id: null, tenglar: [], taxti: 10000, oviss_nidur: 10, oviss_upp: 20, hus: [], hindranir: [], ekki_i_tolu: [], val_birgja: {} };
const gogn = (a: Partial<Gogn> = {}): Gogn => ({
  verk: VERK,
  lidir: [lidur("L1", { magn_teikning: 100, uppskrift_id: "U" })],
  uppskriftir: [uppskrift("U", [{ efni_id: "gifs", magn: 2, rymun: 10 }])],
  efni: [efni("gifs")],
  birgjar: [birgir("A"), birgir("B")],
  verd: [verd("a", "gifs", "A", 5000, 3), verd("b", "gifs", "B", 4000, 2)],
  ...a,
});

test("pakkningar: alltaf upp í heila, en aukastafavilla kaupir ekki aukaplötu", () => {
  assert.equal(fjoldiPakka(7, 3), 3);
  assert.equal(fjoldiPakka(3.24 * 100, 3.24), 100);
  assert.equal(fjoldiPakka(0, 3), 0);
  assert.equal(fjoldiPakka(5, 0), 0);
});

test("sérverð ræður og afsláttur leggst ekki ofan á það", () => {
  const v = verd("a", "gifs", "A", 5000, 3, { serverd: 3000 });
  assert.deepEqual(gildandiVerd(v, birgir("A", 20), IDAG), { verd: 3000, adferd: "serverd" });
  assert.deepEqual(gildandiVerd({ ...v, serverd: null }, birgir("A", 20), IDAG), { verd: 4000, adferd: "afslattur" });
  assert.deepEqual(gildandiVerd({ ...v, serverd: null }, birgir("A"), IDAG), { verd: 5000, adferd: "listaverd" });
});

test("útrunnið sérverð víkur fyrir listaverði með afslætti", () => {
  const v = verd("a", "gifs", "A", 5000, 3, { serverd: 3000, serverd_til: "2026-01-14" });
  assert.equal(serverdUtrunnid(v, IDAG), true);
  assert.deepEqual(gildandiVerd(v, birgir("A", 10), IDAG), { verd: 4500, adferd: "afslattur" });
  assert.equal(gildandiVerd({ ...v, serverd_til: IDAG }, birgir("A", 10), IDAG)?.adferd, "serverd");
});

test("ódýrast miðað við magnið sem þarf, ekki einingarverðið eitt", () => {
  const b = new Map([["A", birgir("A")], ["B", birgir("B")]]);
  // Stór pakki er ódýrari á m² en dýrari þegar aðeins vantar 1 m²
  const l = [verd("stor", "gifs", "A", 9000, 10), verd("litill", "gifs", "B", 1500, 1)];
  assert.equal(rada(l, b, 1, IDAG)[0].v.id, "litill");
  assert.equal(rada(l, b, 10, IDAG)[0].v.id, "stor");
});

test("verðlaus vara fer aftast og er aldrei valin", () => {
  const b = new Map([["A", birgir("A")]]);
  const r = rada([verd("x", "gifs", "A", null, 3), verd("y", "gifs", "A", 100, 3)], b, 9, IDAG);
  assert.equal(r[1].v.id, "x");
  assert.equal(valid(r, "x")?.v.id, "y");
  assert.equal(valid(rada([verd("x", "gifs", "A", null, 3)], b, 9, IDAG), undefined), null);
});

test("magn × uppskrift × rýrnun → heilar plötur → kostnaður", () => {
  const r = reikna(gogn(), IDAG);
  // 100 m² × 2 × 1,1 = 220 m². A: 74 plötur × 5.000 = 370.000. B: 110 × 4.000 = 440.000.
  assert.equal(Math.round(r.efni[0].magn), 220);
  assert.equal(r.efni[0].valid?.v.id, "a");
  assert.equal(r.efni[0].valid?.pakkar, 74);
  assert.equal(r.alls, 370000);
  assert.equal(r.vsk, 370000 * 0.24);
  assert.equal(r.laegra, 333000);
  assert.equal(r.haerra, 444000);
});

test("afsláttur birgja getur breytt hver er ódýrastur", () => {
  const r = reikna(gogn({ birgjar: [birgir("A"), birgir("B", 30)] }), IDAG);
  assert.equal(r.efni[0].valid?.v.id, "b");
  assert.equal(Math.round(r.alls), 308000);
});

test("fastvalinn birgir helst þótt annar sé ódýrari", () => {
  const r = reikna(gogn({ verk: { ...VERK, val_birgja: { gifs: "b" } } }), IDAG);
  assert.equal(r.efni[0].valid?.v.id, "b");
  assert.equal(r.efni[0].fastvalid, true);
});

test("tala sem slegin er inn ræður yfir teikningunni", () => {
  const r = reikna(gogn({ lidir: [lidur("L1", { magn_teikning: 100, magn_hand: 30, uppskrift_id: "U" })] }), IDAG);
  assert.equal(Math.round(r.efni[0].magn), 66);
});

test("summa liðanna er jöfn heildinni þótt rúnnað sé einu sinni", () => {
  const r = reikna(gogn({ lidir: [lidur("L1", { magn_teikning: 7, uppskrift_id: "U" }), lidur("L2", { magn_teikning: 4, uppskrift_id: "U", hluti: "Loft" })] }), IDAG);
  assert.ok(Math.abs(r.lidir.reduce((s, l) => s + (l.alls ?? 0), 0) - r.alls) < 1e-6);
  assert.ok(Math.abs(r.hlutar.reduce((s, h) => s + h.alls, 0) - r.alls) < 1e-6);
  assert.equal(r.efni.length, 1);
});

test("lið sem bíður eða er slökktur vantar í heildina og sá sem bíður er talinn upp", () => {
  const r = reikna(gogn({ lidir: [lidur("L1", { magn_teikning: 100, uppskrift_id: "U", stada: "bidur" }), lidur("L2", { magn_teikning: 100, uppskrift_id: "U", stada: "slokktur" })] }), IDAG);
  assert.equal(r.alls, 0);
  assert.deepEqual(r.vantar, [{ lidur: "L1", hvad: "bíður hönnuðar" }]);
});

test("efni án verðs er aldrei núll í hljóði: það er talið upp", () => {
  const r = reikna(gogn({ verd: [] }), IDAG);
  assert.equal(r.alls, 0);
  assert.equal(r.lidir[0].alls, null);
  assert.deepEqual(r.vantar, [{ lidur: "L1", hvad: "vantar verð á gifs" }]);
});

test("vinna telst aðeins þegar stundirnar eru staðfestar", () => {
  const ostadfest = reikna(gogn({ uppskriftir: [uppskrift("U", [], { klst_tillaga: 0.5 })] }), IDAG);
  assert.equal(ostadfest.vinna, 0);
  assert.deepEqual(ostadfest.vantar, [{ lidur: "L1", hvad: "vantar staðfestar vinnustundir" }]);
  const stadfest = reikna(gogn({ uppskriftir: [uppskrift("U", [], { klst: 0.5 })] }), IDAG);
  assert.equal(stadfest.klst, 50);
  assert.equal(stadfest.vinna, 500000);
  assert.equal(stadfest.medVsk, 620000);
});

test("föst upphæð kemur í stað uppskriftar", () => {
  const r = reikna(gogn({ lidir: [lidur("L1", { magn_teikning: 100, uppskrift_id: "U", fost_upphaed: 750000 })] }), IDAG);
  assert.equal(r.alls, 750000);
  assert.equal(r.efni.length, 0);
});

test("valkostir: sami liður reiknaður með hverri uppskrift", () => {
  const g = gogn({
    lidir: [lidur("G", { magn_teikning: 40, uppskrift_id: "U", valkostir: ["U", "F"] })],
    uppskriftir: [uppskrift("U", [{ efni_id: "gifs", magn: 1, rymun: 0 }]), uppskrift("F", [{ efni_id: "flis", magn: 1, rymun: 0 }])],
    efni: [efni("gifs"), efni("flis")],
    verd: [verd("a", "gifs", "A", 5000, 4), verd("f", "flis", "B", 9000, 1)],
  });
  const r = beraSamanValkosti(g, "G", IDAG);
  assert.deepEqual(r.map((x) => x.ut.alls), [50000, 360000]);
});

test("ekki í tölunni: liður án verðs, taxti sem vantar og liður sem bíður eru allir nefndir", () => {
  const lidir = [
    lidur("L1", { magn_teikning: 100, uppskrift_id: "U" }),
    lidur("Raflagnir", { eining: "heild", magn_hand: 1 }),
    lidur("Burður", { stada: "bidur", ath: "bíður hönnuðar" }),
    lidur("Slökkt", { stada: "slokktur" }),
    lidur("Tilboð", { fost_upphaed: 5000 }),
  ];
  const g = gogn({ lidir, verk: { ...VERK, taxti: null }, uppskriftir: [uppskrift("U", [{ efni_id: "gifs", magn: 2, rymun: 10 }], { klst: 0.5 })] });
  const l = ekkiITolu(reikna(g, IDAG));
  assert.deepEqual(l.map((x) => (x.gerd === "lidur" ? `${x.lidur.id}: ${x.hvad}` : x.gerd === "taxti" ? `taxti ${x.klst}` : x.efni.id)), ["taxti 50", "Raflagnir: vantar verð", "Burður: bíður hönnuðar"]);
  assert.deepEqual(ekkiITolu(reikna({ ...g, verk: VERK, lidir: [lidir[0], lidir[4]] }, IDAG)), [], "heil tala: ekkert eftir");
  assert.equal(ekkiITolu(reikna({ ...g, verk: VERK, lidir: [lidir[0]], verd: [] }, IDAG))[0].gerd, "efni");
});

/* ── Vara beint á listann: liður með efni_id og enga uppskrift ── */
const vara = (id: string, efni_id: string, magn_hand: number | null, a: Partial<Lidur> = {}): Lidur => lidur(id, { eining: "stk", hluti: "Stakar vörur", efni_id, magn_hand, ...a });
const PERA: Partial<Gogn> = { efni: [efni("pera", "stk")], verd: [verd("p", "pera", "A", 800, 1)] };

test("vara beint á listann: fjöldi × verð, engin vinna og ekkert sem vantar", () => {
  const r = reikna(gogn({ ...PERA, lidir: [vara("P", "pera", 6)] }), IDAG);
  assert.deepEqual([r.efni.length, r.efni[0].magn, r.efni[0].valid?.pakkar, r.alls, r.klst, r.vantar.length], [1, 6, 6, 4800, 0, 0]);
  assert.deepEqual([r.lidir[0].uppskrift, r.lidir[0].alls, r.lidir[0].efni.length], [null, 4800, 1]);
  assert.deepEqual(ekkiITolu(r), []);
});

test("vara beint á listann er keypt í heilum pakkningum", () => {
  const r = reikna(gogn({ ...PERA, verd: [verd("p", "pera", "A", 2000, 4)], lidir: [vara("P", "pera", 6)] }), IDAG);
  assert.deepEqual([r.efni[0].valid?.pakkar, r.alls], [2, 4000]);
});

test("vara beint á listann og sama efni úr uppskrift: ein röð, rúnnað einu sinni", () => {
  const r = reikna(gogn({ lidir: [lidur("L1", { magn_teikning: 10, uppskrift_id: "U" }), vara("V", "gifs", 3, { eining: "m2" })] }), IDAG);
  // 10 m² × 2 × 1,1 = 22 m² og 3 m² til: 25 m² → 9 plötur × 5.000 = 45.000
  assert.equal(r.efni.length, 1);
  assert.equal(Math.round(r.efni[0].magn * 100) / 100, 25);
  assert.deepEqual(r.efni[0].notkun.map((x) => x.lidur.id), ["L1", "V"]);
  assert.equal(r.alls, 45000);
  assert.ok(Math.abs(r.lidir.reduce((s, l) => s + (l.alls ?? 0), 0) - r.alls) < 1e-6);
});

test("vara beint á listann án verðs, án fjölda eða án efnis er nefnd, aldrei núll í hljóði", () => {
  const anVerds = reikna(gogn({ ...PERA, verd: [], lidir: [vara("P", "pera", 2)] }), IDAG);
  assert.deepEqual(anVerds.vantar, [{ lidur: "P", hvad: "vantar verð á pera" }]);
  assert.deepEqual(ekkiITolu(anVerds).map((x) => x.gerd), ["efni"]);
  assert.deepEqual(reikna(gogn({ ...PERA, lidir: [vara("P", "pera", null)] }), IDAG).vantar, [{ lidur: "P", hvad: "vantar magn" }]);
  const anEfnis = reikna(gogn({ ...PERA, lidir: [vara("P", "horfid", 2)] }), IDAG);
  assert.equal(anEfnis.lidir[0].alls, null);
  assert.deepEqual(anEfnis.vantar, [{ lidur: "P", hvad: "vantar verð" }]);
});

test("vara beint á listann: slökkt, bíður eða með fast verð kaupir ekkert efni", () => {
  const r = reikna(gogn({ ...PERA, lidir: [vara("S", "pera", 2, { stada: "slokktur" }), vara("B", "pera", 2, { stada: "bidur" }), vara("F", "pera", 2, { fost_upphaed: 5000 })] }), IDAG);
  assert.deepEqual([r.efni.length, r.alls], [0, 5000]);
});

test("sé bæði uppskrift og efni_id á liðnum ræður uppskriftin", () => {
  const l = vara("P", "pera", 10, { eining: "m2", uppskrift_id: "U" });
  const r = reikna(gogn({ efni: [efni("gifs"), efni("pera", "stk")], lidir: [l] }), IDAG);
  assert.deepEqual(r.efni.map((x) => x.efni.id), ["gifs"]);
  assert.equal(erVara(l), false);
});

test("tóm útfærsla er nefnd þar til efni eða stundir koma í hana", () => {
  const r = reikna(gogn({ uppskriftir: [uppskrift("U", [])], lidir: [lidur("L1", { magn_teikning: 10, uppskrift_id: "U" })] }), IDAG);
  assert.equal(r.lidir[0].alls, null);
  assert.deepEqual(ekkiITolu(r).map((x) => x.gerd === "lidur" && x.hvad), ["vantar verð"]);
});
