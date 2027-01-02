import assert from "node:assert/strict";
import { test } from "node:test";
import type { Allt } from "./gagnalag";
import { Geymir, type Adgangur } from "./geymir";

const tomt = (): Allt => ({ verk: [{ id: "v", heiti: "Verk", taxti: 10000, oviss_upp: 20 }], lidir: [], uppskriftir: [], efni: [], birgjar: [], verd: [], skjol: [] }) as unknown as Allt;
const tif = () => new Promise((r) => setTimeout(r, 0));
/** Gervigrunnur: hvert kall bíður þar til prófið svarar því. */
function bekkur() {
  const grunnur = tomt(), koll: { hvad: string; ok: () => void; falla: () => void }[] = [];
  const kall = <R,>(hvad: string, f: () => R) => new Promise<R>((res, rej) => koll.push({ hvad, ok: () => res(f()), falla: () => rej(new Error("samband rofnaði")) }));
  const a: Adgangur = {
    saekja: () => { const mynd = structuredClone(grunnur); return kall("saekja", () => mynd); },
    breyta: (t, id, b) => kall(`breyta ${JSON.stringify(b)}`, () => { Object.assign((grunnur[t] as { id: string }[]).find((r) => r.id === id)!, b); }),
    baeta: (t, rod) => kall("baeta", () => { const r = { id: `n${grunnur[t].length}`, ...rod }; (grunnur[t] as unknown[]).push(r); return r as never; }),
  };
  const g = new Geymir(a, () => 1000);
  const v = () => g.stada.allt!.verk[0] as unknown as { taxti: number; oviss_upp: number };
  const svara = async (hvad: string, ok = true) => { const i = koll.findIndex((k) => k.hvad.startsWith(hvad)); assert.ok(i >= 0, `ekkert kall: ${hvad}`); const [k] = koll.splice(i, 1); if (ok) k.ok(); else k.falla(); await tif(); };
  const byrja = async () => { void g.saekja(); await svara("saekja"); };
  return { g, v, svara, byrja, koll, grunnur };
}

test("tvær breytingar á sömu röð: ein í einu, og báðar til baka falli báðar", async () => {
  const { g, v, svara, byrja, koll } = bekkur();
  await byrja();
  const a = g.breyta("verk", "v", { taxti: 15000 }), b = g.breyta("verk", "v", { oviss_upp: 35 });
  await tif();
  assert.deepEqual([v().taxti, v().oviss_upp, g.stada.vistar], [15000, 35, true]);
  assert.equal(koll.length, 1, "seinni vistunin bíður þeirrar fyrri");
  await svara("breyta", false);
  assert.deepEqual([v().taxti, v().oviss_upp], [10000, 35], "aðeins taxtinn fer til baka");
  await svara("breyta", false);
  assert.deepEqual([v().taxti, v().oviss_upp], [10000, 20]);
  assert.match((await a)!, /samband/);
  assert.match((await b)!, /samband/);
  assert.equal(koll[0].hvad, "saekja", "lesið aftur eftir bilun");
});

test("falli önnur af tveimur stendur hin", async () => {
  const { g, v, svara, byrja } = bekkur();
  await byrja();
  void g.breyta("verk", "v", { taxti: 15000 });
  const b = g.breyta("verk", "v", { oviss_upp: 35 });
  await tif();
  await svara("breyta", false);
  await svara("breyta");
  assert.equal(await b, null);
  assert.deepEqual([v().taxti, v().oviss_upp], [10000, 35]);
  await svara("saekja");
  assert.deepEqual([v().taxti, v().oviss_upp, g.stada.vistar], [10000, 35, false]);
});

test("endurlestur sem lagði af stað fyrir vistun skrifar ekki yfir hana", async () => {
  const { g, v, svara, byrja } = bekkur();
  await byrja();
  void g.saekja();
  const p = g.breyta("verk", "v", { oviss_upp: 40 });
  await tif();
  await svara("breyta");
  assert.equal(await p, null);
  await svara("saekja"); // gamla svarið
  assert.equal(v().oviss_upp, 40);
  await svara("saekja"); // nýr lestur fer af stað í staðinn
  assert.equal(v().oviss_upp, 40);
});

test("bilaður endurlestur sést og tölurnar standa", async () => {
  const { g, v, svara, byrja } = bekkur();
  await byrja();
  void g.saekja();
  await svara("saekja", false);
  assert.deepEqual([g.stada.sambandslaust, g.stada.sott, g.stada.villa, v().taxti], [true, 1000, null, 10000]);
  void g.saekja();
  await svara("saekja");
  assert.equal(g.stada.sambandslaust, false);
});

test("fyrsti lestur sem bregst gefur villu, ekki tóman skjá", async () => {
  const { g, svara } = bekkur();
  void g.saekja();
  await svara("saekja", false);
  assert.deepEqual([g.stada.allt, g.stada.villa], [null, "samband rofnaði"]);
});

test("ný röð birtist þegar hún er vistuð, og ekki falli hún", async () => {
  const { g, svara, byrja } = bekkur();
  await byrja();
  const a = g.baeta("birgjar", { heiti: "A" });
  assert.equal(g.stada.allt!.birgjar.length, 0);
  await svara("baeta");
  assert.equal((await a).villa, null);
  assert.equal(g.stada.allt!.birgjar.length, 1);
  const b = g.baeta("birgjar", { heiti: "B" });
  await svara("baeta", false);
  assert.match((await b).villa!, /samband/);
  assert.equal(g.stada.allt!.birgjar.length, 1);
});

test("breytingar á húsinu sameinast eftir lyklum, og sú sem bregst fer ein til baka", async () => {
  const { g, svara, byrja } = bekkur();
  await byrja();
  const stada = () => (g.stada.allt!.verk[0] as { hus3d_stada?: unknown }).hus3d_stada;
  const osk = { texti: "a", herb: "a", skrad: "1" };
  const a = g.breyta("verk", "v", { hus3d_breyting: { oskir: { o1: osk } } }), b = g.breyta("verk", "v", { hus3d_breyting: { val: { skil: "an" } } });
  assert.deepEqual(stada(), { oskir: { o1: osk }, val: { skil: "an" } });
  assert.equal("hus3d_breyting" in g.stada.allt!.verk[0], false);
  await tif();
  await svara("breyta", false);
  assert.deepEqual(stada(), { val: { skil: "an" } });
  await svara("breyta");
  assert.match((await a)!, /samband/);
  assert.equal(await b, null);
});

test("ferskt skilar því sem stendur í grunninum núna, aldrei gömlum tölum", async () => {
  const { g, svara, byrja, grunnur } = bekkur();
  await byrja();
  const taxti = (a: Allt | null) => (a?.verk[0] as unknown as { taxti: number } | undefined)?.taxti;
  (grunnur.verk[0] as unknown as { taxti: number }).taxti = 12000; // annað tæki
  const a = g.ferskt();
  await svara("saekja");
  assert.equal(taxti(await a), 12000);
  const b = g.ferskt();
  await svara("saekja", false);
  assert.equal(await b, null, "lesturinn brást");
  assert.equal(await g.ferskt(20), null, "ekkert svar í tíma");
});

test("ferskt bíður nýrri lesturs þegar vistun er í gangi", async () => {
  const { g, svara, byrja } = bekkur();
  await byrja();
  void g.breyta("verk", "v", { taxti: 15000 });
  await tif();
  const a = g.ferskt();
  await svara("saekja"); // kom á meðan vistað var: telst ekki
  await svara("breyta");
  await svara("saekja");
  assert.equal((((await a)!.verk[0]) as unknown as { taxti: number }).taxti, 15000);
});
