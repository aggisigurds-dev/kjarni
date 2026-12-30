// Borðaskipti (persistence.ts): efni borðs má ALDREI skrifast undir auðkenni annars. Áður færðist currentBoardId strax við
// opnun en efni fyrra borðsins stóð áfram í store á meðan beðið var eftir skýinu — ýting eða vistun á þeim tíma skrifaði
// efni A yfir borð B, í skýinu og á tækinu (gerðist í framleiðslu, fannst 30.12.2026). Prófin læsa:
//   · óýtt vinna á A fer í skýið undir A þótt skipt sé um borð strax, og í tækið þótt hún hafi ekki náð að vistast,
//   · á meðan B er sótt er A enn opna borðið og ekkert skrifast undir B nema efni B,
//   · náist B ekki er A áfram opið og kallarinn fær villu,
//   · seint svar (pullIfNewer, fyrri opnun) lendir ekki á borði sem var opnað á eftir,
//   · borð sem hverfur (eyðing) skilur efnið sitt ekki eftir undir nýju auðkenni.
//
// Gervi-umhverfið er það sama og í eyding-sync.test.ts, með hægu og rofnu neti til viðbótar.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import type { BoardDocument } from "./types";

// ── Gervi-IndexedDB (sama og skodun.test.ts) ─────────────────────────────────────────────────────────────────────
const idbGogn = new Map<string, unknown>();
type Bid = { result?: unknown; onsuccess?: () => void; oncomplete?: () => void; onupgradeneeded?: () => void };
const ljuka = (r: Bid, result?: unknown) =>
  setTimeout(() => {
    r.result = result;
    r.onsuccess?.();
    r.oncomplete?.();
  }, 0);
function faersla() {
  const tx: Bid & { objectStore?: () => unknown } = {};
  const store = {
    transaction: tx,
    put(v: unknown, k: string) {
      idbGogn.set(k, structuredClone(v));
      ljuka(tx);
      return {};
    },
    delete(k: string) {
      idbGogn.delete(k);
      ljuka(tx);
      return {};
    },
    get(k: string) {
      const r: Bid = {};
      ljuka(r, structuredClone(idbGogn.get(k)));
      return r;
    },
  };
  tx.objectStore = () => store;
  return tx;
}
const gerviDb = { createObjectStore() {}, transaction: () => faersla() };
(globalThis as Record<string, unknown>).indexedDB = {
  open() {
    const r: Bid = {};
    setTimeout(() => {
      r.result = gerviDb;
      r.onupgradeneeded?.();
      r.onsuccess?.();
    }, 0);
    return r;
  },
};

// ── Gervi-vafri með stýranlegum tímamælum ────────────────────────────────────────────────────────────────────────
const bidandi = new Map<number, () => void>();
let naestaTimaId = 1;
(globalThis as Record<string, unknown>).window = {
  setTimeout: (fn: () => void) => {
    const id = naestaTimaId++;
    bidandi.set(id, fn);
    return id;
  },
  clearTimeout: (id: number) => void bidandi.delete(id),
  addEventListener() {},
  removeEventListener() {},
};
(globalThis as Record<string, unknown>).document = { addEventListener() {}, visibilityState: "visible" };
const bida = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Keyrir tímamæla sem bíða (t.d. schedulePush eftir 2,5 s) strax og bíður eftir að ýtingin klárist. */
async function keyraBidandi() {
  for (let umferd = 0; umferd < 4 && bidandi.size; umferd++) {
    const fns = [...bidandi.values()];
    bidandi.clear();
    for (const fn of fns) fn();
    await bida(60);
  }
}

// ── Gervi-ský: turbopaint_boards ─────────────────────────────────────────────────────────────────────────────────
type Rod = { id: string; name: string; doc: BoardDocument | null; deleted: boolean; updated_at: string };
const sky = new Map<string, Rod>();
const skrif: { adgerd: "upsert" | "update"; id: string; gogn: Record<string, unknown> }[] = [];
let uppfaerslaBregst = false;
let getBregst = false; // án nets við lestur
let postBregst = false; // ýting nær ekki í gegn
/** Lestur sem skilar rétt (staða raðar þegar beðið var um hana) en svarið kemur ekki fyrr en prófið sleppir því. */
let haegur: { bid: Promise<void> } | null = null;
function haegtNet() {
  let sleppa!: () => void;
  haegur = { bid: new Promise<void>((r) => (sleppa = r)) };
  return () => {
    haegur = null;
    sleppa();
  };
}

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const req = input instanceof Request ? input : null;
  const url = new URL(req ? req.url : String(input));
  const method = (init?.method || req?.method || "GET").toUpperCase();
  const json = { "content-type": "application/json" };
  if (!url.pathname.endsWith("/rest/v1/turbopaint_boards")) return new Response("[]", { status: 200, headers: json });
  const p = url.searchParams;
  const passar = (r: Rod) => {
    for (const [k, v] of p) {
      if (k === "select" || k === "order" || k === "limit") continue;
      const gildi = String((r as unknown as Record<string, unknown>)[k]);
      if (v.startsWith("eq.") && gildi !== v.slice(3)) return false;
      if (v.startsWith("in.(") && !v.slice(4, -1).split(",").map((x) => x.replace(/^"|"$/g, "")).includes(gildi)) return false;
    }
    return true;
  };
  if (method === "GET") {
    if (getBregst) throw new TypeError("Failed to fetch");
    const dalkar = (p.get("select") || "*").split(",").map((d) => d.trim());
    const radir = [...sky.values()].filter(passar).map((r) => Object.fromEntries(dalkar.map((d) => [d, (r as unknown as Record<string, unknown>)[d]])));
    const svar = JSON.stringify(radir);
    if (haegur) await haegur.bid;
    return new Response(svar, { status: 200, headers: json });
  }
  const body = JSON.parse(String(init?.body ?? "null")) as Record<string, unknown> | Record<string, unknown>[];
  if (method === "POST") {
    if (postBregst) throw new TypeError("Failed to fetch");
    for (const r of Array.isArray(body) ? body : [body]) {
      skrif.push({ adgerd: "upsert", id: String(r.id), gogn: r });
      sky.set(String(r.id), { ...(sky.get(String(r.id)) as Rod), ...(r as unknown as Rod) });
    }
    return new Response(null, { status: 201 });
  }
  if (method === "PATCH") {
    if (uppfaerslaBregst) throw new TypeError("Failed to fetch"); // án nets
    const hittar = [...sky.values()].filter(passar);
    for (const r of hittar) {
      skrif.push({ adgerd: "update", id: r.id, gogn: body as Record<string, unknown> });
      Object.assign(r, body);
    }
    return new Response(JSON.stringify(hittar), { status: 200, headers: json });
  }
  return new Response("[]", { status: 200, headers: json });
}) as typeof fetch;

// ── Hjálparföll ──────────────────────────────────────────────────────────────────────────────────────────────────
function skjal(id: string, name: string, updatedAt: string): BoardDocument {
  return {
    version: 2,
    name,
    objects: [],
    camera: { x: 0, y: 0, scale: 1 },
    pixelsPerMeter: null,
    grid: true,
    snap: true,
    assetIds: [],
    frumAssetIds: [],
    boardId: id,
    updatedAt,
    syncRev: 2,
  } as BoardDocument;
}
/** Borð á þessu tæki (IndexedDB + borðalisti). */
function aTaekinu(id: string, name: string, updatedAt: string) {
  idbGogn.set(`tp-board-v1:${id}`, skjal(id, name, updatedAt));
  const index = (idbGogn.get("tp-index-v1") as { currentId: string | null; boards: { id: string; name: string; updatedAt: string }[] }) ?? {
    currentId: null,
    boards: [],
  };
  index.boards = [...index.boards.filter((b) => b.id !== id), { id, name, updatedAt }];
  idbGogn.set("tp-index-v1", index);
}
/** Röð í skýinu. Skýið skilar tíma á „+00:00"-sniði — staðbundin skjöl bera „Z": samanburður verður að vera tölulegur. */
function iSkyinu(id: string, name: string, updatedAtZ: string, deleted: boolean) {
  sky.set(id, { id, name, doc: skjal(id, name, updatedAtZ), deleted, updated_at: updatedAtZ.replace(".000Z", "+00:00") });
}
// Efni borðs skrifað í skýið: ný röð (insert) eða skilyrt uppfærsla (update með doc)
const upsertA = (id: string) => skrif.filter((s) => s.id === id && (s.adgerd === "upsert" || !!s.gogn.doc));

const T0 = "2026-11-10T10:00:00.000Z";
const T1 = "2026-11-12T10:00:00.000Z";

const idb = (id: string) => idbGogn.get(`tp-board-v1:${id}`) as BoardDocument | undefined;
const nuverandiIListanum = () => (idbGogn.get("tp-index-v1") as { currentId: string | null }).currentId;
/** Allt sem fór í skýið undir `id` ber nafn sem byrjar á `forskeyti` — bæði röðin og skjalið. */
function adeinsEfni(id: string, forskeyti: string) {
  for (const s of upsertA(id)) {
    const doc = s.gogn.doc as BoardDocument;
    assert.ok(String(s.gogn.name).startsWith(forskeyti) && doc.name.startsWith(forskeyti), `efni „${doc.name}" skrifaðist undir borði ${id}`);
  }
}
beforeEach(() => {
  haegur = null;
  getBregst = postBregst = uppfaerslaBregst = false;
});
async function ny() {
  const p = await import("./persistence");
  const { useBoardStore } = await import("./store");
  return { p, store: useBoardStore, nafn: () => useBoardStore.getState().name, skira: (n: string) => useBoardStore.getState().setName(n) };
}
/** Opnar borð sem er bæði á tækinu og í skýinu og hreinsar allt sem beið. */
async function opna(id: string, name: string) {
  const { p } = await ny();
  aTaekinu(id, name, T1);
  iSkyinu(id, name, T1, false);
  await p.switchBoard(id);
  await keyraBidandi();
  skrif.length = 0;
  assert.equal(p.getCurrentBoardId(), id);
}

test("óýtt vinna á A fer í skýið undir A þótt skipt sé strax yfir á annað borð", async () => {
  const { p, skira } = await ny();
  await opna("A1", "A1 efni");
  aTaekinu("B1", "B1 efni", T1);
  iSkyinu("B1", "B1 efni", T1, false);
  skira("A1 breytt");
  await p.persistBoard(); // tímamælir ýtingar bíður enn
  await p.switchBoard("B1");
  await keyraBidandi();
  assert.equal(sky.get("A1")!.doc!.name, "A1 breytt", "vinnan á A náði aldrei í skýið");
  adeinsEfni("A1", "A1");
  adeinsEfni("B1", "B1");
  assert.equal(nuverandiIListanum(), "B1");
});

test("hægt net: á meðan B er sótt skrifast ekkert undir B nema efni B, og vinna á A á meðan tapast ekki", async () => {
  const { p, nafn, skira } = await ny();
  await opna("A2", "A2 efni");
  iSkyinu("B2", "B2 efni", T0, false); // aðeins í skýinu
  skira("A2 breytt");
  const sleppa = haegtNet();
  const opnun = p.switchBoard("B2");
  await bida(30);
  // Ýtingartímamælir A rennur út og notandinn heldur áfram að teikna á A á meðan beðið er
  for (const fn of [...bidandi.values()]) fn();
  bidandi.clear();
  skira("A2 breytt aftur");
  await p.persistBoard();
  await bida(30);
  sleppa();
  await opnun;
  await keyraBidandi();
  assert.equal(p.getCurrentBoardId(), "B2");
  assert.equal(nafn(), "B2 efni");
  adeinsEfni("B2", "B2");
  adeinsEfni("A2", "A2");
  assert.equal(sky.get("B2")!.doc!.name, "B2 efni");
  assert.equal(idb("B2")!.name, "B2 efni");
  assert.equal(idb("A2")!.name, "A2 breytt aftur");
  assert.equal(sky.get("A2")!.doc!.name, "A2 breytt aftur");
});

test("breyting á A sem hafði ekki náð að vistast (700 ms) þegar B lendir er vistuð undir A", async () => {
  const { p, nafn, skira } = await ny();
  await opna("A3", "A3 efni");
  iSkyinu("B3", "B3 efni", T0, false);
  const sleppa = haegtNet();
  const opnun = p.switchBoard("B3");
  await bida(30);
  skira("A3 á síðustu stundu"); // enginn persistBoard
  sleppa();
  await opnun;
  await keyraBidandi();
  assert.equal(nafn(), "B3 efni");
  assert.equal(idb("A3")!.name, "A3 á síðustu stundu");
  assert.equal(sky.get("A3")!.doc!.name, "A3 á síðustu stundu");
  assert.equal(nuverandiIListanum(), "B3");
});

test("netvilla við opnun borðs sem er ekki í tækinu: villa til kallarans, A er áfram opið og ekkert fer undir D", async () => {
  const { p, nafn, skira } = await ny();
  await opna("A4", "A4 efni");
  iSkyinu("D4", "D4 efni", T0, false);
  getBregst = true;
  await assert.rejects(p.switchBoard("D4"), /Náði ekki í borðið/);
  getBregst = false;
  assert.equal(p.getCurrentBoardId(), "A4");
  assert.equal(nafn(), "A4 efni");
  skira("A4 áfram");
  await p.persistBoard();
  await keyraBidandi();
  assert.equal(sky.get("D4")!.doc!.name, "D4 efni", "efni A fór yfir D í skýinu");
  assert.equal(idb("D4"), undefined);
  assert.equal(sky.get("A4")!.doc!.name, "A4 áfram");
  assert.equal(nuverandiIListanum(), "A4");
});

test("borð sem er hvergi til (eða eytt og ekki í tækinu): sama regla", async () => {
  const { p, nafn } = await ny();
  await opna("A5", "A5 efni");
  await assert.rejects(p.switchBoard("ekki-til"), /fannst ekki/);
  iSkyinu("E5", "E5 efni", T0, true);
  await assert.rejects(p.switchBoard("E5"), /fannst ekki/);
  assert.equal(p.getCurrentBoardId(), "A5");
  assert.equal(nafn(), "A5 efni");
  await keyraBidandi();
  assert.deepEqual(upsertA("E5"), []);
  assert.deepEqual(upsertA("ekki-til"), []);
});

test("án nets: borð sem ER í tækinu opnast, og vinna fyrra borðsins fer upp þegar netið kemur", async () => {
  const { p, nafn, skira } = await ny();
  await opna("A6", "A6 efni");
  aTaekinu("B6", "B6 efni", T1);
  iSkyinu("B6", "B6 efni", T1, false);
  skira("A6 án nets");
  getBregst = postBregst = true;
  await p.switchBoard("B6");
  await keyraBidandi();
  assert.equal(p.getCurrentBoardId(), "B6");
  assert.equal(nafn(), "B6 efni");
  assert.equal(idb("A6")!.name, "A6 án nets");
  getBregst = postBregst = false;
  skira("B6 með neti");
  await p.persistBoard();
  // Lestur supabase-js sem brást er endurtekinn í nokkrar sekúndur áður en ýtingin gefst upp og sú næsta kemst að
  for (let i = 0; i < 40 && !(sky.get("A6")!.doc!.name === "A6 án nets" && sky.get("B6")!.doc!.name === "B6 með neti"); i++) {
    await keyraBidandi();
    await bida(500);
  }
  assert.equal(sky.get("A6")!.doc!.name, "A6 án nets");
  assert.equal(sky.get("B6")!.doc!.name, "B6 með neti");
  adeinsEfni("A6", "A6");
});

test("biðýting fyrra borðs skrifar hvorki yfir nýrri útgáfu af öðru tæki né lífgar eytt borð", async () => {
  const { p, skira } = await ny();
  for (const [A, B, eytt] of [["A7", "B7", false], ["A7b", "B7b", true]] as const) {
    await opna(A, `${A} efni`);
    aTaekinu(B, `${B} efni`, T1);
    iSkyinu(B, `${B} efni`, T1, false);
    skira(`${A} hér`);
    postBregst = true;
    await p.switchBoard(B);
    await keyraBidandi();
    postBregst = false;
    iSkyinu(A, `${A} á hinu tækinu`, "2099-01-01T00:00:00.000Z", eytt);
    skrif.length = 0;
    skira(`${B} breytt`);
    await p.persistBoard();
    await keyraBidandi();
    assert.deepEqual(upsertA(A), [], "biðýting yfirskrifaði nýrri röð");
  }
});

test("pullIfNewer sem svarar eftir borðaskipti lendir ekki á nýja borðinu", async () => {
  const { p, nafn } = await ny();
  await opna("A8", "A8 efni");
  aTaekinu("B8", "B8 efni", T1);
  iSkyinu("B8", "B8 efni", T1, false);
  iSkyinu("A8", "A8 nýrra í skýinu", "2027-01-01T00:00:00.000Z", false);
  const sleppa = haegtNet();
  const pull = p.pullIfNewer();
  await bida(30);
  haegur = null; // opnun B fær hratt net; svar pull er enn á leiðinni
  await p.switchBoard("B8");
  sleppa();
  await pull;
  await keyraBidandi();
  assert.equal(p.getCurrentBoardId(), "B8");
  assert.equal(nafn(), "B8 efni", "efni A birtist á borði B");
  assert.equal(idb("B8")!.name, "B8 efni", "skjal A vistaðist undir B");
  adeinsEfni("B8", "B8");
});

test("tvær opnanir í röð: sú seinni ræður þótt sú fyrri svari síðar", async () => {
  const { p, nafn } = await ny();
  await opna("A9", "A9 efni");
  iSkyinu("H9", "H9 hægt", T0, false);
  aTaekinu("B9", "B9 efni", T1);
  iSkyinu("B9", "B9 efni", T1, false);
  const sleppa = haegtNet();
  const fyrri = p.switchBoard("H9");
  await bida(30);
  haegur = null;
  await p.switchBoard("B9");
  sleppa();
  await fyrri;
  await keyraBidandi();
  assert.equal(p.getCurrentBoardId(), "B9");
  assert.equal(nafn(), "B9 efni");
  adeinsEfni("H9", "H9");
  adeinsEfni("B9", "B9");
  assert.equal(nuverandiIListanum(), "B9");
});

test("nýtt borð: óýtt vinna á A fer í skýið, nýja borðið er tómt og óskrifað", async () => {
  const { p, store, skira } = await ny();
  await opna("A10", "A10 efni");
  skira("A10 breytt");
  await p.createBoard("Nýtt");
  await keyraBidandi();
  const id = p.getCurrentBoardId()!;
  assert.notEqual(id, "A10");
  assert.equal(store.getState().name, "Nýtt");
  assert.deepEqual(upsertA(id), []);
  assert.equal(sky.get("A10")!.doc!.name, "A10 breytt");
});

test("eyðing: á meðan næsta borð er sótt verður eydda efnið ekki að draugaborði; náist ekkert næsta borð kemur autt", async () => {
  const { p, store } = await ny();
  // Aðeins eitt annað borð í listanum og það er ekki í tækinu
  idbGogn.set("tp-index-v1", { currentId: null, boards: [] });
  await opna("A11", "A11 efni");
  const index = idbGogn.get("tp-index-v1") as { currentId: string; boards: { id: string; name: string; updatedAt: string }[] };
  idbGogn.set("tp-index-v1", { currentId: "A11", boards: [index.boards.find((b) => b.id === "A11")!, { id: "N11", name: "N11", updatedAt: T0 }] });
  iSkyinu("N11", "N11 efni", T0, false);
  const sleppa = haegtNet();
  const eyding = p.eydaBordi("A11");
  await bida(60);
  await p.persistBoard(); // tímamælir vistunar rennur út í miðri eyðingu
  getBregst = true;
  sleppa();
  await eyding;
  getBregst = false;
  await keyraBidandi();
  assert.equal(sky.get("A11")!.deleted, true);
  adeinsEfni("N11", "N11");
  const draugar = [...idbGogn.entries()].filter(([k, v]) => k.startsWith("tp-board-v1:") && (v as BoardDocument).name === "A11 efni");
  assert.deepEqual(draugar, [], "eydda efnið vistaðist undir nýju auðkenni");
  if (p.getCurrentBoardId() !== "N11") assert.equal(store.getState().objects.length, 0);
  assert.notEqual(store.getState().name, "A11 efni");
});

test("vinna sem er gerð á B á meðan skýið er spurt telst óvistuð og fer upp", async () => {
  const { p, skira, nafn } = await ny();
  await opna("A12", "A12 efni");
  aTaekinu("B12", "B12 efni", T1);
  iSkyinu("B12", "B12 efni", T1, false);
  const sleppa = haegtNet();
  const opnun = p.switchBoard("B12");
  for (let i = 0; i < 50 && nafn() !== "B12 efni"; i++) await bida(20);
  assert.equal(nafn(), "B12 efni", "staðbundna eintakið birtist strax");
  skira("B12 teiknað strax");
  sleppa();
  await opnun;
  await p.persistBoard();
  await keyraBidandi();
  assert.equal(idb("B12")!.name, "B12 teiknað strax");
  assert.equal(sky.get("B12")!.doc!.name, "B12 teiknað strax");
  assert.ok(Date.parse(idb("B12")!.updatedAt!) > Date.parse(T1), "breytingin bar gamlan tímastimpil");
});

test("skoðun opnuð ofan á óýtta vinnu: vinnan fer upp, skoðunin sjálf hvergi; borð sem næst ekki lokar ekki skoðuninni", async () => {
  const { p, nafn, skira } = await ny();
  const { erSkodun } = await import("./skodun");
  await opna("A13", "A13 efni");
  iSkyinu("D13", "D13 efni", T0, false);
  skira("A13 breytt"); // hvorki í tækinu né skýinu
  p.opnaSkodun("Skoðun", "");
  await keyraBidandi();
  assert.equal(sky.get("A13")!.doc!.name, "A13 breytt");
  assert.equal(idb("A13")!.name, "A13 breytt");
  assert.deepEqual([...sky.values()].filter((r) => r.name === "Skoðun"), []);
  getBregst = true;
  await assert.rejects(p.switchBoard("D13"), /Náði ekki í borðið/);
  getBregst = false;
  assert.equal(erSkodun(), true);
  assert.equal(nafn(), "Skoðun");
  await p.switchBoard("D13");
  assert.equal(erSkodun(), false);
  assert.equal(nafn(), "D13 efni");
});

test("ræsing án nets á borði sem er ekki í tækinu: autt borð, ekkert skrifað yfir borðið í skýinu", async () => {
  const { p, store, skira } = await ny();
  await opna("A14", "A14 efni");
  iSkyinu("D14", "D14 efni", T0, false);
  idbGogn.set("tp-index-v1", { currentId: "D14", boards: [] });
  getBregst = true;
  await p.loadBoard();
  getBregst = false;
  assert.notEqual(p.getCurrentBoardId(), "D14");
  assert.equal(store.getState().objects.length, 0);
  assert.equal(store.getState().hydrated, true);
  skira("Teiknað án nets");
  await p.persistBoard();
  await keyraBidandi();
  assert.equal(sky.get("D14")!.doc!.name, "D14 efni");
});

test("borð opnað án nets úr eldra eintaki: þegar netið kemur er nýrri útgáfa sótt, ekki yfirskrifuð", async () => {
  const { p, nafn } = await ny();
  await opna("A15", "A15 efni");
  aTaekinu("B15", "B15 gamalt eintak", T0);
  iSkyinu("B15", "B15 nýrra í skýinu", T1, false);
  getBregst = true;
  await p.switchBoard("B15");
  assert.equal(nafn(), "B15 gamalt eintak");
  getBregst = false;
  await keyraBidandi();
  await bida(100);
  assert.equal(sky.get("B15")!.doc!.name, "B15 nýrra í skýinu", "eldra eintak fór yfir nýrri útgáfu");
  assert.equal(nafn(), "B15 nýrra í skýinu");
});
