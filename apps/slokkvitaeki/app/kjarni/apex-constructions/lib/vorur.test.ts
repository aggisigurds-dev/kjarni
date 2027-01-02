import assert from "node:assert/strict";
import { test } from "node:test";
import type { Birgir, Efni, Lidur, Uppskrift, Verd } from "./gerdir";
import { type EfnisThorf } from "./reikna";
import { anVsk, efniNotad, einfaldurLidur, finnaBirgi, fyrirmynd, medVsk, myndEfnis, samaHeiti, samaVerd, slodUrTexta, stakurLidur, tveirDalkar } from "./vorur";

// Tilbúin gögn.
const birgir = (id: string, heiti: string, vefur: string | null = null): Birgir => ({ id, heiti, vefur, afslattur: 0 });
const efni = (mynd: string | null = null): Efni => ({ id: "e", heiti: "Pera", eining: "stk", flokkur: "Ljós", mynd });
const verd = (id: string, mynd: string | null): Verd => ({ id, efni_id: "e", birgir_id: "A", heiti: id, pakkning: 1, pakkning_heiti: "stk", listaverd: 100, serverd: null, serverd_til: null, vsk: 24, uppruni: "handvirkt", url: null, dags: null, mynd });
const lidur = (a: Partial<Lidur> = {}): Lidur => ({ id: "l", hluti: "H", heiti: "L", eining: "stk", radnr: 1, lykill: null, magn_teikning: null, magn_hand: 2, uppskrift_id: null, valkostir: [], fost_upphaed: null, fost_heimild: null, stada: "virkur", ath: null, ...a });
const uppskrift = (linur: Uppskrift["linur"]): Uppskrift => ({ id: "U", heiti: "U", eining: "stk", linur, klst: null, klst_tillaga: null, klst_heimild: null, heimild: null, stadfest: true });

test("verslunin: heitið ræður, annars lén hlekksins, annars ný", () => {
  const B = [birgir("A", "Prufubúð", "https://www.prufubud.is"), birgir("B", "Dæmavörur", "https://daemavorur.is/"), birgir("C", "Annað")];
  const f = (v: string, s: string | null = null) => finnaBirgi(B, v, s)?.id ?? null;
  assert.equal(f(" prufubúð "), "A");
  assert.equal(f("", "https://verslun.daemavorur.is/x"), "B");
  assert.equal(f("Prufubúð Kópavogi", "https://prufubud.is/x"), "A");
  assert.equal(f("Dæmavörur", "https://prufubud.is/x"), "B", "innslegið heiti ræður yfir léninu");
  assert.equal(f("Önnur búð", "https://prufubud.is/x"), null, "allt annað heiti: ný verslun, ekki sú sem á lénið");
  assert.equal(f("", "https://nybud.is/x"), null);
  assert.equal(f(""), null);
});

test("myndin: valin af notanda, þá valda verðið, þá fyrsta verð með mynd", () => {
  const V = [verd("1", null), verd("2", "https://a.is/2.jpg"), verd("3", "https://a.is/3.jpg")];
  assert.equal(myndEfnis(efni("verk/min.jpg"), V, "3"), "verk/min.jpg");
  assert.equal(myndEfnis(efni(), V, "3"), "https://a.is/3.jpg");
  assert.equal(myndEfnis(efni(), V, "1"), "https://a.is/2.jpg");
  assert.equal(myndEfnis(efni(), []), null);
});

test("fjöldanum má breyta á röðinni aðeins þegar hann er fjöldi eins liðar", () => {
  const e = (...l: Lidur[]): EfnisThorf => ({ efni: efni(), netto: 0, magn: 0, tilbod: [], valid: null, fastvalid: false, alls: null, vsk: null, notkun: l.map((x) => ({ lidur: x, magn: 1 })) });
  const stok = lidur({ efni_id: "e" }), ein = lidur({ uppskrift_id: "U" });
  assert.equal(einfaldurLidur(e(stok), [])?.id, "l");
  assert.equal(einfaldurLidur(e(ein), [uppskrift([{ efni_id: "e", magn: 1, rymun: 10 }])])?.id, "l");
  assert.equal(einfaldurLidur(e(ein), [uppskrift([{ efni_id: "e", magn: 2, rymun: 0 }])]), null);
  assert.equal(einfaldurLidur(e(ein), [uppskrift([{ efni_id: "e", magn: 1, rymun: 0 }, { efni_id: "x", magn: 1, rymun: 0 }])]), null);
  assert.equal(einfaldurLidur(e(stok, lidur({ id: "m", efni_id: "e" })), []), null);
});

test("sama vara aftur á listann: fer í liðinn sem er til sé hann með í tölunni", () => {
  assert.equal(stakurLidur([lidur({ efni_id: "e" })], "e")?.id, "l");
  for (const a of [{ stada: "slokktur" as const }, { fost_upphaed: 100 }, { uppskrift_id: "U" }, { efni_id: "x" }]) assert.equal(stakurLidur([lidur({ efni_id: "e", ...a })], "e"), undefined);
});

test("efni í notkun: í lið eða útfærslu", () => {
  assert.ok(efniNotad("e", [lidur({ efni_id: "e" })], []));
  assert.ok(efniNotad("e", [], [uppskrift([{ efni_id: "e", magn: 1, rymun: 0 }])]));
  assert.ok(!efniNotad("e", [lidur()], [uppskrift([])]));
});

test("hlekkur úr límdum texta", () => {
  assert.equal(slodUrTexta("Skoðaðu þetta https://prufubud.is/vara/1 flott"), "https://prufubud.is/vara/1");
  assert.equal(slodUrTexta(" prufubud.is/vara/1 "), "https://prufubud.is/vara/1");
  assert.equal(slodUrTexta("Pera 9 W"), null);
  assert.equal(slodUrTexta("pera"), null);
  assert.equal(slodUrTexta(""), null);
});

test("VSK fram og til baka: heil króna kemur heil til baka", () => {
  for (const n of [1, 850, 1490, 7230, 12990, 999999]) assert.equal(medVsk(anVsk(n, 24), 24), n);
  assert.equal(anVsk(1240, 24), 1000);
  assert.equal(medVsk(1000, 0), 1000);
  assert.equal(medVsk(0.4, 24), 0.5);
});

test("heiti borin saman án tillits til hástafa og bila, en tölur halda sér", () => {
  assert.ok(samaHeiti(" Snjallpera  E27", "snjallpera e27"));
  assert.ok(!samaHeiti("Skrúfa 3,5x25", "Skrúfa 35x25"));
});

test("tveir dálkar: röðin helst og jafnast sem best", () => {
  const d = (...x: number[]) => tveirDalkar(x, (y) => y).map((y) => y.length);
  assert.deepEqual(d(5, 1, 1, 3), [1, 3]);
  assert.deepEqual(d(1, 1, 1, 1), [2, 2]);
  assert.deepEqual(d(4), [1, 0]);
  assert.deepEqual(d(), [0, 0]);
});

test("vara sem er til: pakkningin kemur af sama hlekk, sömu verslun, valda verðinu og loks því fyrsta", () => {
  const V = [{ ...verd("1", null), pakkning: 1000 }, { ...verd("2", null), birgir_id: "B", pakkning: 500 }, { ...verd("3", null), birgir_id: "B", url: "https://a.is/3", pakkning: 200 }];
  assert.equal(fyrirmynd(V, "e", { birgir: "A", url: "https://a.is/3" })?.id, "3");
  assert.equal(fyrirmynd(V, "e", { birgir: "B", valid: "1" })?.id, "2");
  assert.equal(fyrirmynd(V, "e", { birgir: "X", valid: "2" })?.id, "2");
  assert.equal(fyrirmynd(V, "e", {})?.id, "1");
  const P = [{ ...verd("stakt", null) }, { ...verd("pakki", null), pakkning: 1000 }, { ...verd("annars", null), birgir_id: "B", pakkning: 200 }];
  assert.equal(fyrirmynd(P, "e", { birgir: "A", valid: "pakki" })?.id, "pakki", "verðið sem listinn notar gengur fyrir öðrum hjá sömu verslun");
  assert.equal(fyrirmynd(P, "e", { birgir: "ny", valid: "pakki" })?.id, "pakki");
  assert.equal(fyrirmynd(V, "annað", { birgir: "A" }), null);
});

test("sama vara hjá sömu verslun fær nýtt verð á sömu röð, líka sé sérverð á henni", () => {
  const V = [{ ...verd("1", null), serverd: 50 }, { ...verd("2", null), pakkning: 10 }, { ...verd("3", null), birgir_id: "B", url: "https://a.is/3" }];
  assert.equal(samaVerd(V, "e", "A", 1, "https://a.is/x")?.id, "1");
  assert.equal(samaVerd(V, "e", "A", 10, null)?.id, "2");
  assert.equal(samaVerd(V, "e", "A", 5, null), undefined, "önnur pakkning er önnur vara");
  assert.equal(samaVerd(V, "e", "B", 1, "https://a.is/annar"), undefined, "annar hlekkur er önnur vara");
  const T = [verd("1", null), { ...verd("2", null), url: "https://a.is/2" }, verd("3", null)];
  assert.equal(samaVerd(T, "e", "A", 1, "https://a.is/2")?.id, "2", "sami hlekkur ræður");
  assert.equal(samaVerd(T, "e", "A", 1, null, "3")?.id, "3", "annars verðið sem listinn notar");
});
