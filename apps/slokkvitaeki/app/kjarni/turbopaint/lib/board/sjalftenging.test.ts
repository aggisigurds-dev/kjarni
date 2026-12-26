import assert from "node:assert/strict";
import { test } from "node:test";
import { midiTakns } from "./hus3d";
import { lykillFyrir } from "./merkjasafn";
import {
  erOtengtTaekjaTakn,
  liturMerkimida,
  MIDI_NYTT,
  MIDI_OTENGT,
  MIDI_TENGT,
  MIDI_YFIR,
  nyttTexti,
  stadsettirLyklar,
  TaekjaSjodur,
  takaFraFyrirTegund,
  tegundTakns,
  uthlutaTaekjum,
} from "./sjalftenging";
import type { BoardObject, ImageObject, SymbolObject } from "./types";
import { taknFyrirMerki, utbuaVistun, type UttektHaed, type UttektMerki, type UttektTaeki } from "./uttekt";

// Álfaborg (661) í smækkaðri mynd: frummynd 2000×2000 á borðinu 1000×1000 (kvarði 0,5). Skráð tæki eins og á
// staðnum 07.10.2026: 5 Brunaslanga, 4 CO2, 4 Léttvatn, 1 ABC Duft.
const FRUM = { b: 2000, h: 2000 };
const S = 20;
function mynd(id: string, haedId: string, x = 0): ImageObject {
  return {
    id,
    type: "image",
    assetId: "a",
    x,
    y: 0,
    width: 1000,
    height: 1000,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    name: id,
    uttekt: { companyId: 661, haedId, frumB: FRUM.b, frumH: FRUM.h, skurdur: null, merki: [] },
  };
}
const TAEKI: UttektTaeki[] = [
  { id: 8214, serial: "AE-00009", type: "Léttvatn", status: "loaned" },
  { id: 8215, serial: "AE-00010", type: "Léttvatn", status: "loaned" },
  { id: 8216, serial: "AE-00011", type: "Léttvatn", status: "loaned" },
  { id: 8217, serial: "AE-00012", type: "Léttvatn", status: "loaned" },
  { id: 8218, serial: "AE-00013", type: "ABC Duft", status: "active" },
  { id: 8219, serial: "AE-00014", type: "CO2", status: "active" },
  { id: 8220, serial: "AE-00015", type: "CO2", status: "active" },
  { id: 8221, serial: "AE-00016", type: "CO2", status: "active" },
  { id: 8222, serial: "AE-00017", type: "CO2", status: "active" },
  { id: 8223, serial: "AE-00018", type: "Brunaslanga", status: "active" },
  { id: 8224, serial: "AE-00019", type: "Brunaslanga", status: "active" },
  { id: 8225, serial: "AE-00020", type: "Brunaslanga", status: "active" },
  { id: 8226, serial: "AE-00021", type: "Brunaslanga", status: "active" },
  { id: 8227, serial: "AE-00022", type: "Brunaslanga", status: "active" },
];
/** 1. hæð: 8214, 8215 staðsett; 2. hæð: 8217 (léttvatn) og 8218 (duft) staðsett — má EKKI taka. */
function haedir(): UttektHaed[] {
  return [
    {
      id: "h1",
      nafn: "1. hæð",
      markers: [
        { x: 100, y: 100, unitId: 8214 },
        { x: 200, y: 100, unitId: 8215 },
        { x: 300, y: 100, rot: 0, kind: "sign", sign: "rafmagn", color: "#eab308", unitId: "s:rafmagn:aaa" },
      ],
    },
    { id: "h2", nafn: "2. hæð", markers: [{ x: 100, y: 100, unitId: 8217 }, { x: 150, y: 150, unitId: 8218 }] },
  ];
}
let nr = 0;
function takn(symbolId: string, cx: number, cy: number, extra: Partial<SymbolObject> = {}): SymbolObject {
  nr++;
  return { id: "t" + nr, type: "symbol", symbolId, x: cx - S / 2, y: cy - S / 2, size: S, label: "", rotation: 0, opacity: 1, locked: false, hidden: false, name: symbolId, parentId: "m1", ...extra };
}
const lyklar = () => {
  let i = 0;
  return (t: string) => `n:${t}:test${++i}`;
};

/** Borðið eins og Agnar raðaði því: ~30 tækjatákn á 1. hæð (tvö þeirra tengd), engin raðnúmer. */
function bord(): BoardObject[] {
  const m1 = mynd("m1", "h1");
  m1.uttekt!.merki = ["8214", "8215", "s:rafmagn:aaa"];
  const o: BoardObject[] = [
    m1,
    takn("teikn:lettvatn", 50, 50, { uttektUnitId: 8214 }),
    takn("teikn:lettvatn", 100, 50, { uttektUnitId: 8215 }),
    takn("teikn:rafmagn", 150, 50, { uttektUnitId: "s:rafmagn:aaa", uttektKind: "sign", uttektSign: "rafmagn" }),
  ];
  // 8 slöngur, 9 léttvatn, 6 CO₂, 3 duft, 2 skilti (stimplar) = 28 ótengd tákn
  for (let i = 0; i < 8; i++) o.push(takn("teikn:slanga", 100 + i * 40, 300));
  for (let i = 0; i < 9; i++) o.push(takn("teikn:lettvatn", 100 + i * 40, 400));
  for (let i = 0; i < 6; i++) o.push(takn("teikn:co2", 100 + i * 40, 500));
  for (let i = 0; i < 3; i++) o.push(takn("teikn:duft", 100 + i * 40, 600));
  o.push(takn("teikn:skilti_slanga", 100, 700), takn("teikn:skilti_slt", 140, 700));
  return o;
}

test("Vista í úttekt: ótengd tækjatákn tengjast óstaðsettum tækjum af SÖMU tegund — restin Nýtt; ekkert tvítalið", () => {
  const b = bord();
  const u = utbuaVistun(b, haedir(), "2026-10-07T12:00:00.000Z", (s) => `s:${s}:t`, 56, { taeki: TAEKI, nyttLykill: lyklar() });
  const h1 = u.haedir.find((h) => h.id === "h1")!;
  const h2 = u.haedir.find((h) => h.id === "h2")!;
  // lausu tækin: slanga 5 (8223–8227), CO2 4 (8219–8222), léttvatn 2 (8216, … 8217 á 2. hæð), duft 0 (8218 á 2. hæð)
  const tengdEftir = (teg: string) => u.sjalftengd.filter((x) => x.type === teg).map((x) => x.unitId);
  assert.deepEqual(tengdEftir("Brunaslanga"), [8223, 8224, 8225, 8226, 8227]);
  assert.deepEqual(tengdEftir("CO2"), [8219, 8220, 8221, 8222]);
  assert.deepEqual(tengdEftir("Léttvatn"), [8216], "8214/8215 staðsett hér, 8217 á 2. hæð — aðeins 8216 laust");
  assert.deepEqual(tengdEftir("ABC Duft"), [], "eina duftið (8218) er á 2. hæð — ekki tekið");
  // Nýtt = restin, eftir tegund
  assert.deepEqual(u.nytt, { slanga: 3, lettvatn: 8, co2: 2, duft: 3 });
  assert.equal(nyttTexti(u.nytt), "16 ný tæki í biðstöðu — bíða samþykkis: Léttvatn 8, ABC Duft 3, CO2 2, Brunaslanga 3");
  const nyttM = h1.markers!.filter((m) => m.nytt);
  assert.equal(nyttM.length, 16);
  assert.ok(nyttM.every((m) => typeof m.unitId === "string" && String(m.unitId).startsWith("n:") && m.stada === "bid"));
  assert.deepEqual(
    [...new Set(nyttM.map((m) => m.tegund))].sort(),
    ["ABC Duft", "Brunaslanga", "CO2", "Léttvatn"]
  );
  // skilti úr slánni eru stimplar (vistast sem merki), ekki tæki
  assert.equal(h1.markers!.filter((m) => m.kind === "sign").length, 3);
  // TÆKI ERU FJÖLDI: ekkert unitId tvisvar yfir hæðir; skráð tæki = 2 + 10 á 1. hæð, 2. hæð óbreytt
  const oll = u.haedir.flatMap((h) => (h.markers || []).map((m) => String(m.unitId)));
  assert.equal(new Set(oll).size, oll.length, "ekkert unitId tvisvar");
  const skrad = h1.markers!.filter((m) => typeof m.unitId === "number").map((m) => m.unitId);
  assert.equal(skrad.length, 12);
  assert.deepEqual(h2.markers, haedir()[1].markers, "2. hæð ósnert (tækin þar ekki tekin)");
  // merkin á Teikning-sniði: tengt tæki {unitId, x, y}; Nýtt {unitId: n:…, x, y, nytt, tegund, stada}
  assert.deepEqual(h1.markers!.find((m) => m.unitId === 8223), { unitId: 8223, x: 200, y: 600 });
  assert.deepEqual(nyttM[0], { unitId: "n:slanga:test1", x: 600, y: 600, nytt: true, tegund: "Brunaslanga", stada: "bid" });
  assert.equal(u.otengd, 0);
});

test("Nýtt: önnur vistun eftir að borðið fékk lyklana tvítekur ekkert; skráð tæki síðar → Nýtt tengist sjálfkrafa", () => {
  const b = bord();
  const u1 = utbuaVistun(b, haedir(), "k1", (s) => `s:${s}:t`, 56, { taeki: TAEKI, nyttLykill: lyklar() });
  // borðið fær lyklana (eins og WhiteboardApp gerir eftir vistun) og `merki` = lyklarnir á borðinu
  const eftir = b.map((o) => {
    if (o.type !== "symbol") return o;
    const st = u1.sjalftengd.find((x) => x.objId === o.id);
    if (st) return { ...o, uttektUnitId: st.unitId };
    const nm = u1.nyttMerki.find((x) => x.objId === o.id);
    if (nm) return { ...o, uttektUnitId: nm.unitId };
    const ns = u1.nyirStimplar.find((x) => x.objId === o.id);
    if (ns) return { ...o, uttektUnitId: ns.unitId, uttektKind: "sign", uttektSign: ns.sign };
    return o;
  });
  (eftir[0] as ImageObject).uttekt!.merki = u1.hlutar[0].merkiABordi;
  const u2 = utbuaVistun(eftir, u1.haedir, "k2", (s) => `s:${s}:t2`, 56, { taeki: TAEKI, nyttLykill: lyklar() });
  assert.equal(u2.sjalftengd.length, 0, "ekkert tengist aftur");
  assert.equal(u2.nyttMerki.length, 0, "engin ný Nýtt-merki");
  assert.deepEqual(u2.nytt, u1.nytt);
  assert.equal(u2.haedir[0].markers!.length, u1.haedir[0].markers!.length, "sami fjöldi merkja");
  // eigandinn samþykkti: tvö léttvatnstæki skráð → næsta vistun tengir tvö Nýtt-léttvatn við þau
  const fleiri = [...TAEKI, { id: 9001, serial: "NY-1", type: "Léttvatn", status: "active" }, { id: 9002, serial: "NY-2", type: "Léttvatn 6 ltr", status: "active" }];
  const u3 = utbuaVistun(eftir, u1.haedir, "k3", (s) => `s:${s}:t3`, 56, { taeki: fleiri, nyttLykill: lyklar() });
  assert.deepEqual(u3.sjalftengd.map((x) => x.unitId), [9001, 9002]);
  assert.ok(u3.sjalftengd.every((x) => x.varNytt && x.varNytt.startsWith("n:lettvatn:")), "það voru Nýtt-tákn sem tengdust");
  assert.equal(u3.nytt.lettvatn, 6);
  const h1 = u3.haedir[0].markers!;
  for (const x of u3.sjalftengd) assert.ok(!h1.some((m) => m.unitId === x.varNytt), "Nýtt-merkið fór — tækið kom í staðinn");
  assert.ok(h1.some((m) => m.unitId === 9001) && h1.some((m) => m.unitId === 9002));
  const oll = u3.haedir.flatMap((h) => (h.markers || []).map((m) => String(m.unitId)));
  assert.equal(new Set(oll).size, oll.length);
});

test("TaekjaSjodur: aldrei sama tæki tvisvar, úrelt aldrei, staðsett aldrei; Nýtt-merki eru ekki staðsett tæki", () => {
  const stadsett = stadsettirLyklar(
    [{ id: "h", markers: [{ unitId: 8223 }, { unitId: "n:slanga:x" }, { unitId: "s:hose:y", kind: "sign" }] }],
    [takn("teikn:slanga", 0, 0, { uttektUnitId: 8224 }), takn("teikn:slanga", 0, 0, { uttektUnitId: "n:slanga:z" })]
  );
  assert.deepEqual([...stadsett].sort(), ["8223", "8224"]);
  const sj = new TaekjaSjodur([...TAEKI, { id: 1, serial: "A", type: "Brunaslanga", status: "urelt" }], stadsett);
  const tekin = [sj.taka(["slanga"]), sj.taka(["slanga"]), sj.taka(["slanga"]), sj.taka(["slanga"])].map((t) => t?.id ?? null);
  assert.deepEqual(tekin, [8225, 8226, 8227, null]);
});

test("tegundTakns / erOtengtTaekjaTakn: tækjatákn eftir tegund; stimplar og tengd tæki ekki", () => {
  assert.equal(tegundTakns("teikn:slanga"), "slanga");
  assert.equal(tegundTakns("teikn:co2"), "co2");
  assert.equal(tegundTakns("hose"), "slanga");
  assert.equal(tegundTakns("teikn:skilti_slt"), null);
  assert.equal(tegundTakns("extinguisher"), null, "almennt eldra slökkvitæki á sér enga tegund");
  assert.equal(erOtengtTaekjaTakn(takn("teikn:lettvatn", 0, 0)), true);
  assert.equal(erOtengtTaekjaTakn(takn("teikn:lettvatn", 0, 0, { uttektUnitId: 8214 })), false);
  assert.equal(erOtengtTaekjaTakn(takn("teikn:lettvatn", 0, 0, { uttektUnitId: "n:lettvatn:a" })), false, "Nýtt er ekki „ótengt“");
  assert.equal(erOtengtTaekjaTakn(takn("teikn:ut", 0, 0)), false);
});

test("midiTakns (3D): tengt grænt, tengt og komið fram yfir rautt, ótengt grátt „ótengt“, Nýtt indígó „Nýtt · tegund“", () => {
  const tengt = takn("teikn:lettvatn", 0, 0, { uttektUnitId: 8214 });
  assert.deepEqual(midiTakns(tengt, { id: 8214, serial: "AE-00009", type: "Léttvatn", status: "active" }), { texti: "Léttvatn", litur: MIDI_TENGT });
  assert.deepEqual(midiTakns(tengt, { id: 8214, serial: "AE-00009", type: "Léttvatn", status: "overdue" }), { texti: "Léttvatn", litur: MIDI_YFIR });
  const otengt = takn("teikn:lettvatn", 0, 0);
  assert.deepEqual(midiTakns(otengt), { texti: "Léttvatn · ótengt", litur: MIDI_OTENGT });
  assert.notEqual(midiTakns(otengt).litur, MIDI_YFIR, "ótengt er EKKI rautt");
  const slangaOtengd = takn("teikn:slanga", 0, 0);
  assert.equal(midiTakns(slangaOtengd).litur, MIDI_OTENGT, "ótengd slanga er ekki rauð heldur");
  const nytt = takn("teikn:slanga", 0, 0, { uttektUnitId: "n:slanga:abc" });
  assert.deepEqual(midiTakns(nytt), { texti: "Nýtt · Brunaslanga", litur: MIDI_NYTT });
  // 2D-miðinn undir tákninu fylgir sömu reglu
  assert.equal(liturMerkimida(nytt), MIDI_NYTT);
  assert.equal(liturMerkimida(otengt), MIDI_OTENGT);
  assert.equal(liturMerkimida(tengt), undefined);
});

test("Nýtt-merki opnast í TurboPaint sem tákn tegundarinnar með miðanum „Nýtt“ (og nafni „… (í bið)“)", () => {
  const m: UttektMerki = { unitId: "n:slanga:abc", x: 400, y: 600, nytt: true, tegund: "Brunaslanga", stada: "bid" };
  const s = taknFyrirMerki(m, TAEKI, mynd("m1", "h1"), FRUM, S);
  assert.equal(s.symbolId, "teikn:slanga");
  assert.equal(s.label, "Nýtt");
  assert.equal(s.name, "Nýtt · Brunaslanga (í bið)");
  assert.equal(s.uttektUnitId, "n:slanga:abc");
  assert.equal(lykillFyrir(m), "slanga");
  assert.equal(lykillFyrir({ unitId: "n:co2:x", nytt: true, tegund: "CO2" }), "co2");
});

/* ── Forgangsröð úthlutunar (lifandi prófun 1404, 07.10.2026): tákn með tegund → SLT lestursins → BRSL lestursins ── */

// Staðurinn: 1 Léttvatn, 2 ABC Duft, 1 CO2, 2 Brunaslanga lausar; úrelt duft og duft á 2. hæð má aldrei taka.
const ROD_TAEKI: UttektTaeki[] = [
  { id: 500, serial: "A-00", type: "ABC Duft", status: "urelt" },
  { id: 501, serial: "A-01", type: "Léttvatn", status: "active" },
  { id: 502, serial: "A-02", type: "ABC Duft", status: "active" },
  { id: 503, serial: "A-03", type: "ABC Duft 6 kg", status: "active" },
  { id: 504, serial: "A-04", type: "CO2", status: "active" },
  { id: 505, serial: "A-05", type: "Brunaslanga", status: "active" },
  { id: 506, serial: "A-06", type: "Brunaslanga", status: "active" },
  { id: 509, serial: "A-09", type: "ABC Duft", status: "active" },
];
const rodHaedir = (): UttektHaed[] => [
  { id: "h1", nafn: "1. hæð", markers: [] },
  { id: "h2", nafn: "2. hæð", markers: [{ x: 10, y: 10, unitId: 509 }] },
];
// Lesturinn: 3 SLT (án tegundar) og 2 BRSL — langt frá táknum Agnars (seiling 40)
const ROD_STADIR = [
  { x: 100, y: 200, brsl: false, slt: true, takn: null, sltVid: { x: 100, y: 200 }, ord: [] },
  { x: 300, y: 200, brsl: false, slt: true, takn: null, sltVid: { x: 300, y: 200 }, ord: [] },
  { x: 500, y: 200, brsl: false, slt: true, takn: null, sltVid: { x: 500, y: 200 }, ord: [] },
  { x: 700, y: 200, brsl: true, slt: false, takn: null, sltVid: null, ord: [] },
  { x: 900, y: 200, brsl: true, slt: false, takn: null, sltVid: null, ord: [] },
];
/** Táknin sem Agnar setti sjálfur: 2 Duft, 1 CO₂, 1 Slanga (föst id). */
const taknAgnars = (): SymbolObject[] => [
  takn("teikn:duft", 100, 800, { id: "a-duft1" }),
  takn("teikn:duft", 200, 800, { id: "a-duft2" }),
  takn("teikn:co2", 300, 800, { id: "a-co2" }),
  takn("teikn:slanga", 400, 800, { id: "a-slanga" }),
];
async function lesa(objects: BoardObject[]) {
  const { beitaSltBrsl } = await import("./slt-brsl-bord");
  const plan = objects.find((o): o is ImageObject => o.type === "image")!;
  return beitaSltBrsl(objects, [{ plan, stadir: ROD_STADIR, staerd: S, metri: 20 }], { taeki: ROD_TAEKI, haedir: rodHaedir() }).objects;
}
const vista = (objects: BoardObject[]) =>
  utbuaVistun(objects, rodHaedir(), "k", (s) => `s:${s}:t`, 56, { taeki: ROD_TAEKI, nyttLykill: lyklar() });
/** Niðurstaðan eftir hlutverki (óháð röð og id lestrar-táknanna): „hlutverk@x,y → tæki / Nýtt:tegund". */
function eftirHlutverki(objects: BoardObject[], u: ReturnType<typeof vista>): string[] {
  return objects
    .filter((o): o is SymbolObject => o.type === "symbol" && !o.name.startsWith("165.BR1"))
    .map((o) => {
      const c = `${Math.round(o.x + o.size / 2)},${Math.round(o.y + o.size / 2)}`;
      const hver = o.sltLestur ? o.sltLestur : o.id;
      const st = u.sjalftengd.find((x) => x.objId === o.id);
      const nm = u.nyttMerki.find((x) => x.objId === o.id);
      return `${hver}@${c} → ${st ? st.unitId : nm ? "Nýtt:" + nm.tegund : "?"}`;
    })
    .sort();
}

test("uthlutaTaekjum: (a) tákn með tegund fyrst, svo (b) SLT hvaða slökkvitæki sem er, svo (c) BRSL — óháð röð kostanna", () => {
  const sj = new TaekjaSjodur(ROD_TAEKI, new Set(["509"]));
  const kostir = [
    { flokkur: "slt" as const, tegund: "lettvatn" as const },
    { flokkur: "brsl" as const, tegund: "slanga" as const },
    { flokkur: "slt" as const, tegund: "lettvatn" as const },
    { flokkur: "tegund" as const, tegund: "duft" as const },
    { flokkur: "tegund" as const, tegund: "co2" as const },
    { flokkur: "tegund" as const, tegund: "duft" as const },
    { flokkur: "tegund" as const, tegund: "slanga" as const },
    { flokkur: "brsl" as const, tegund: "slanga" as const },
  ];
  const t = uthlutaTaekjum(kostir, sj).map((x) => x?.id ?? null);
  assert.deepEqual(t, [501, 506, null, 502, 504, 503, 505, null], "Duft/CO2/Slanga Agnars fá sína; SLT fær léttvatnið, svo ekkert; BRSL afgangsslönguna");
  const fengin = t.filter((x) => x != null);
  assert.equal(new Set(fengin).size, fengin.length, "aldrei sama tæki tvisvar");
  assert.ok(!t.includes(500), "úrelt aldrei");
  assert.ok(!t.includes(509), "tæki á annarri hæð aldrei");
});

test("SLT / BRSL lesið FYRST, tákn Agnars á eftir: lesturinn tók Duft (bráðabirgða) — vistunin gefur Duft/CO₂-táknunum tækin", async () => {
  const lesid = await lesa([mynd("m1", "h1")]);
  const lesturTakn = lesid.filter((o): o is SymbolObject => o.type === "symbol" && !!o.sltLestur);
  assert.equal(lesturTakn.length, 5);
  // gamla villan, sýnd: SLT án tegundar greip léttvatnið OG bæði duftin strax
  assert.deepEqual(
    lesturTakn.filter((o) => o.sltLestur === "slt").map((o) => o.uttektUnitId ?? null),
    [501, 502, 503],
    "bráðabirgðatenging lestursins"
  );
  const bord = [...lesid, ...taknAgnars()];
  const u = vista(bord);
  assert.deepEqual(eftirHlutverki(bord, u), [
    "a-co2@300,800 → 504",
    "a-duft1@100,800 → 502",
    "a-duft2@200,800 → 503",
    "a-slanga@400,800 → 505",
    "brsl@700,200 → 506",
    "brsl@900,200 → Nýtt:Brunaslanga",
    "slt@100,200 → 501",
    "slt@300,200 → Nýtt:Léttvatn",
    "slt@500,200 → Nýtt:Léttvatn",
  ]);
  assert.deepEqual(u.nytt, { lettvatn: 2, slanga: 1 }, "Duft og CO₂ Agnars urðu EKKI Nýtt");
  // SLT-táknið sem fær tæki sýnir tegund tækisins; Nýtt-SLT verður léttvatn
  assert.equal(u.sjalftengd.find((x) => x.unitId === 501)?.symbolId, "teikn:lettvatn");
  assert.ok(u.nyttMerki.filter((x) => x.tegund === "Léttvatn").every((x) => x.symbolId === "teikn:lettvatn"));
  const h1 = u.haedir.find((h) => h.id === "h1")!.markers!;
  const oll = u.haedir.flatMap((h) => (h.markers || []).map((m) => String(m.unitId)));
  assert.equal(new Set(oll).size, oll.length, "ekkert unitId tvisvar yfir hæðir");
  assert.ok(!h1.some((m) => m.unitId === 500 || m.unitId === 509), "úrelt og tæki 2. hæðar aldrei");
  assert.deepEqual(u.haedir.find((h) => h.id === "h2")!.markers, rodHaedir()[1].markers, "2. hæð ósnert");
});

test("Röðin skiptir ekki máli: tákn Agnars á undan lestrinum gefa SÖMU niðurstöðu — og lesturinn tekur strax frá fyrir þau", async () => {
  const fyrst = await lesa([mynd("m1", "h1")]);
  const a = [...fyrst, ...taknAgnars()];
  const b = await lesa([mynd("m1", "h1"), ...taknAgnars()]);
  // lesturinn á eftir táknunum: Duft/CO₂/Slanga Agnars teknar frá — SLT fær aðeins léttvatnið, BRSL aðeins afgangsslönguna
  const bLestur = b.filter((o): o is SymbolObject => o.type === "symbol" && !!o.sltLestur);
  assert.deepEqual(bLestur.map((o) => o.uttektUnitId ?? null), [501, null, null, 506, null]);
  assert.deepEqual(eftirHlutverki(a, vista(a)), eftirHlutverki(b, vista(b)));
});

test("Eftir vistun er tengingin endanleg: borðið fær tækin, `sltLestur` fer — önnur vistun tengir ekkert upp á nýtt", async () => {
  const bord = [...(await lesa([mynd("m1", "h1")])), ...taknAgnars()];
  const u1 = vista(bord);
  // eins og WhiteboardApp gerir eftir vistun
  const eftir = bord.map((o) => {
    if (o.type !== "symbol") return o;
    const st = u1.sjalftengd.find((x) => x.objId === o.id);
    if (st) return { ...o, uttektUnitId: st.unitId, ...(st.symbolId ? { symbolId: st.symbolId } : {}), sltLestur: undefined };
    const nm = u1.nyttMerki.find((x) => x.objId === o.id);
    if (nm) return { ...o, uttektUnitId: nm.unitId, ...(nm.symbolId ? { symbolId: nm.symbolId } : {}), sltLestur: undefined };
    return o;
  });
  (eftir[0] as ImageObject).uttekt!.merki = u1.hlutar[0].merkiABordi;
  const u2 = utbuaVistun(eftir, u1.haedir, "k2", (s) => `s:${s}:t2`, 56, { taeki: ROD_TAEKI, nyttLykill: lyklar() });
  assert.equal(u2.sjalftengd.length, 0);
  assert.equal(u2.nyttMerki.length, 0);
  assert.deepEqual(u2.nytt, u1.nytt);
  // nýtt Duft-tákn eftir vistun: ekkert duft laust lengur → Nýtt (vistað SLT heldur sínu)
  const u3 = utbuaVistun([...eftir, takn("teikn:duft", 600, 800, { id: "a-duft3" })], u1.haedir, "k3", (s) => `s:${s}:t3`, 56, {
    taeki: ROD_TAEKI,
    nyttLykill: lyklar(),
  });
  assert.deepEqual(u3.nyttMerki.map((x) => `${x.objId}:${x.tegund}`), ["a-duft3:ABC Duft"]);
  assert.equal(u3.sjalftengd.length, 0);
});

test("Falið tæki lestursins sleppir bráðabirgðatækinu — það fer til tákns með tegund, ekki tvisvar", async () => {
  const lesid = await lesa([mynd("m1", "h1")]);
  const duftSlt = lesid.find((o): o is SymbolObject => o.type === "symbol" && o.uttektUnitId === 502)!;
  const bord: BoardObject[] = lesid.map((o) => (o.id === duftSlt.id ? { ...o, hidden: true } : o));
  bord.push(takn("teikn:duft", 100, 800, { id: "a-duft1" }));
  const u = vista(bord);
  assert.deepEqual(u.slepptBradabirgda, [duftSlt.id]);
  assert.equal(u.sjalftengd.find((x) => x.objId === "a-duft1")?.unitId, 502);
  assert.equal(u.haedir[0].markers!.filter((m) => m.unitId === 502).length, 1);
});

test("Tillaga Arnolds (n:…:gt…) verður aldrei sjálfkrafa að skráðu tæki við vistun; Nýtt-tákn tengjast áfram", () => {
  const til = { x: 400, y: 400, unitId: "n:lettvatn:gt77", nytt: true, tegund: "Léttvatn", stada: "bid" } as UttektMerki;
  const h = haedir();
  h[0].markers!.push(til);
  const m1 = mynd("m1", "h1");
  m1.uttekt!.merki = ["8214", "8215", "s:rafmagn:aaa", "n:lettvatn:gt77"];
  const b: BoardObject[] = [
    m1,
    takn("teikn:lettvatn", 50, 50, { uttektUnitId: 8214 }),
    takn("teikn:lettvatn", 100, 50, { uttektUnitId: 8215 }),
    takn("teikn:rafmagn", 150, 50, { uttektUnitId: "s:rafmagn:aaa", uttektKind: "sign", uttektSign: "rafmagn" }),
    takn("teikn:lettvatn", 200, 200, { uttektUnitId: "n:lettvatn:gt77" }),
  ];
  const vista = (o: BoardObject[]) => utbuaVistun(o, h, "k", (s) => `s:${s}:t`, 56, { taeki: TAEKI, nyttLykill: lyklar() });
  const u = vista(b);
  assert.deepEqual(u.sjalftengd, [], "8216 er laust léttvatnstæki en tillagan má ekki taka það");
  const m = u.haedir[0].markers!.find((x) => x.unitId === "n:lettvatn:gt77");
  assert.ok(m && m.nytt === true && m.stada === "bid" && m.tegund === "Léttvatn", "tillagan stendur óbreytt á teikningunni");
  // tákn sem Agnar setur sjálfur fær lausa tækið þótt tillaga standi framar á borðinu
  assert.deepEqual(vista([...b, takn("teikn:lettvatn", 300, 300)]).sjalftengd.map((x) => x.unitId), [8216]);
});

test("Tillaga Arnolds tekur ekki frá laust tæki fyrir lestrinum (sama niðurstaða og vistunin)", () => {
  const sjodur = () => new TaekjaSjodur(TAEKI, new Set(["8214", "8215", "8217"]));
  assert.equal(takaFraFyrirTegund([takn("teikn:lettvatn", 0, 0, { uttektUnitId: "n:lettvatn:gt1" })], sjodur()), 0);
  assert.equal(takaFraFyrirTegund([takn("teikn:lettvatn", 0, 0, { uttektUnitId: "n:lettvatn:m1abc" }), takn("teikn:lettvatn", 0, 0)], sjodur()), 1, "aðeins 8216 er laust");
});
