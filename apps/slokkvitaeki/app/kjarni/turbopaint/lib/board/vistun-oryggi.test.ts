// Vistun TurboPaint sem mældist rofin á framleiðslu 30.12.2026: (1) ýting sem brást var aldrei reynd aftur þótt ljósið
// segði það, (2) flipi sem var lokað innan 3 s tapaði síðustu breytingu, (3) tvö tæki með sama borð opið skrifuðu hvort yfir annað.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import type { BoardDocument, BoardObject } from "./types";

const idbGogn = new Map<string, unknown>();
type Bid = { result?: unknown; onsuccess?: () => void; oncomplete?: () => void; onupgradeneeded?: () => void };
const ljuka = (r: Bid, result?: unknown) => setTimeout(() => ((r.result = result), r.onsuccess?.(), r.oncomplete?.()), 0);
const gerviDb = {
  createObjectStore() {},
  transaction() {
    const tx: Bid & { objectStore?: () => unknown } = {};
    const store = {
      transaction: tx,
      put: (v: unknown, k: string) => (idbGogn.set(k, structuredClone(v)), ljuka(tx), {}),
      delete: (k: string) => (idbGogn.delete(k), ljuka(tx), {}),
      get(k: string) {
        const r: Bid = {};
        ljuka(r, structuredClone(idbGogn.get(k)));
        return r;
      },
    };
    tx.objectStore = () => store;
    return tx;
  },
};
const G = globalThis as Record<string, unknown>;
G.indexedDB = {
  open() {
    const r: Bid = {};
    setTimeout(() => ((r.result = gerviDb), r.onupgradeneeded?.(), r.onsuccess?.()), 0);
    return r;
  },
};
const bidandi = new Map<number, { fn: () => void; ms: number }>();
let nr = 1;
const hlustarar: Record<string, (() => void)[]> = {};
const ls = new Map<string, string>();
const localStorage_ = { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => void ls.set(k, v), removeItem: (k: string) => void ls.delete(k) };
const hlusta = (t: string, f: () => void) => void (hlustarar[t] ??= []).push(f);
G.window = {
  setTimeout: (fn: () => void, ms: number) => (bidandi.set(nr, { fn, ms }), nr++),
  clearTimeout: (id: number) => void bidandi.delete(id),
  localStorage: localStorage_,
  addEventListener: hlusta,
  removeEventListener() {},
};
const skjal = { addEventListener: hlusta, visibilityState: "visible" };
G.document = skjal;
const bida = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function keyra() {
  const fns = [...bidandi.values()];
  bidandi.clear();
  for (const { fn } of fns) fn();
  await bida(80);
}

type Rod = { id: string; name: string; doc: BoardDocument; deleted: boolean; updated_at: string };
const sky = new Map<string, Rod>();
let postBregst = false;
let aMilli: (() => void) | null = null;
const beidnir: { m: string; keepalive: boolean }[] = [];
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const m = (init?.method || "GET").toUpperCase(), h = { "content-type": "application/json" };
  if (!url.pathname.endsWith("/turbopaint_boards")) return new Response("[]", { headers: h });
  beidnir.push({ m, keepalive: !!init?.keepalive });
  const p = url.searchParams;
  const sia = () => [...sky.values()].filter((r) => {
    const id = p.get("id"), kl = p.get("updated_at"), eytt = p.get("deleted");
    return (!id || "eq." + r.id === id) && (!kl || Date.parse(kl.slice(3)) === Date.parse(r.updated_at)) && (!eytt || eytt === "eq." + r.deleted);
  });
  let val = sia();
  if (m === "GET") return new Response(JSON.stringify(val), { headers: h });
  if (postBregst) throw new TypeError("Failed to fetch");
  if (aMilli) {
    // Annað tæki nær að vista eftir að röðin var lesin en áður en þessi skrif lenda
    const f = aMilli;
    aMilli = null;
    f();
    val = sia();
  }
  const body = JSON.parse(String(init?.body)) as Rod;
  if (m === "POST") sky.set(body.id, body);
  else val.forEach((r) => Object.assign(r, body));
  return new Response(JSON.stringify(m === "POST" ? [] : val), { status: 200, headers: h });
}) as typeof fetch;

const hlutur = (id: string, x = 0) => ({ id, type: "rect", x, y: 0, width: 9, height: 9, name: id, layerId: "almennt" }) as unknown as BoardObject;
const bord = (id: string, objects: BoardObject[], updatedAt: string) =>
  ({ version: 2, name: "Borð " + id, objects, camera: { x: 0, y: 0, scale: 1 }, pixelsPerMeter: null, grid: true, snap: true, assetIds: [], boardId: id, updatedAt, syncRev: 2 }) as BoardDocument;
const iSky = (id: string, objects: BoardObject[], kl: string) => sky.set(id, { id, name: "Borð " + id, doc: bord(id, objects, kl), deleted: false, updated_at: kl.replace("Z", "+00:00") });
const T1 = "2026-11-12T10:00:00.000Z";
const nofn = (id: string) => sky.get(id)!.doc.objects.map((o) => o.id).join(",");
const seinna = (s = 0) => new Date(Date.now() + 60_000 + s).toISOString();

beforeEach(() => {
  postBregst = false;
  aMilli = null;
  beidnir.length = 0;
  skjal.visibilityState = "visible";
});
async function opna(id: string) {
  const p = await import("./persistence");
  const { useBoardStore: st } = await import("./store");
  idbGogn.set("tp-index-v1", { currentId: id, boards: [{ id, name: "Borð " + id, updatedAt: T1 }] });
  iSky(id, [hlutur("g")], T1);
  await p.loadBoard();
  await keyra();
  assert.equal(p.getCurrentBoardId(), id);
  return { p, st, baeta: (o: BoardObject) => st.setState({ objects: [...st.getState().objects, o] }), stada: () => st.getState().syncState };
}

test("ýting sem bregst er reynd aftur án þess að notandinn geri neitt", async () => {
  const { p, baeta, stada } = await opna("E1");
  baeta(hlutur("nytt"));
  postBregst = true;
  await p.persistBoard();
  assert.equal(stada(), "saving", "ljósið er ekki grænt á meðan breytingin er ókomin í skýið");
  await keyra();
  assert.equal(stada(), "error");
  assert.equal(nofn("E1"), "g");
  postBregst = false;
  await keyra(); // aðeins tímamælirinn — hvorki ný breyting né „online"
  assert.equal(stada(), "synced");
  assert.equal(nofn("E1"), "g,nytt");
});

test("flipi hverfur strax eftir breytingu: hún er vistuð í tækið og send með beiðni sem lifir af lokun", async () => {
  const { baeta } = await opna("L1");
  baeta(hlutur("nytt"));
  skjal.visibilityState = "hidden";
  hlustarar.visibilitychange.forEach((f) => f());
  await bida(80); // enginn tímamælir keyrður
  assert.deepEqual((idbGogn.get("tp-board-v1:L1") as BoardDocument).objects.map((o) => o.id), ["g", "nytt"]);
  assert.equal(nofn("L1"), "g,nytt");
  assert.ok(beidnir.some((b) => b.m === "PATCH" && b.keepalive));
});

test("tvö tæki: það sem hitt tækið vistaði á meðan heldur sér, og kemur líka á skjáinn hér", async () => {
  const { p, st, baeta } = await opna("S1");
  iSky("S1", [hlutur("g"), hlutur("fra-hinu")], seinna());
  baeta(hlutur("mitt"));
  await p.persistBoard();
  await keyra();
  assert.equal(nofn("S1"), "g,fra-hinu,mitt");
  assert.equal(st.getState().objects.map((o) => o.id).join(","), "g,fra-hinu,mitt");
  assert.ok(Date.parse(sky.get("S1")!.updated_at) > Date.now() + 59_000, "nýja útgáfan er alltaf nýrri en sú sem hún er gerð ofan á");
});

test("tvö tæki og flipa lokað: beiðnin skrifar ekki yfir vinnu hins", async () => {
  const { baeta } = await opna("S2");
  iSky("S2", [hlutur("g"), hlutur("fra-hinu")], seinna());
  baeta(hlutur("mitt"));
  skjal.visibilityState = "hidden";
  hlustarar.visibilitychange.forEach((f) => f());
  await bida(80);
  assert.equal(nofn("S2"), "g,fra-hinu");
  await keyra(); // flipinn lifði (skipt um app): sameinað
  assert.equal(nofn("S2"), "g,fra-hinu,mitt");
});

test("tvö tæki á sömu sekúndu: vistað er milli lesturs og skrifa — hvorugt hverfur", async () => {
  const { p, st, baeta, stada } = await opna("K1");
  baeta(hlutur("mitt"));
  aMilli = () => iSky("K1", [hlutur("g"), hlutur("fra-hinu")], seinna());
  await p.persistBoard();
  await keyra();
  assert.equal(nofn("K1"), "g,fra-hinu,mitt");
  assert.equal(st.getState().objects.map((o) => o.id).join(","), "g,fra-hinu,mitt");
  assert.equal(stada(), "synced");
});

test("yfirgefið borð með óýtta vinnu: árekstur á sömu sekúndu sameinast í næstu tilraun", async () => {
  const { p, baeta } = await opna("K2");
  baeta(hlutur("mitt"));
  iSky("ANNAD2", [], T1);
  idbGogn.set("tp-board-v1:ANNAD2", bord("ANNAD2", [], T1));
  aMilli = () => iSky("K2", [hlutur("g"), hlutur("fra-hinu")], seinna());
  await p.switchBoard("ANNAD2");
  await keyra();
  await keyra();
  assert.deepEqual(nofn("K2").split(",").sort(), ["fra-hinu", "g", "mitt"]);
});

test("eigin vistanir í röð teljast ekki árekstur", async () => {
  const { p, baeta } = await opna("R1");
  for (const n of ["a", "b", "c"]) {
    baeta(hlutur(n));
    await p.persistBoard();
    await keyra();
  }
  assert.equal(nofn("R1"), "g,a,b,c");
});

test("neyðarafrit: nái IndexedDB ekki að skrifa við lokun kemur breytingin úr afritinu við næstu ræsingu", async () => {
  const { p, st, baeta } = await opna("N1");
  const gamalt = structuredClone(idbGogn.get("tp-board-v1:N1"));
  baeta(hlutur("nytt"));
  hlustarar.pagehide.forEach((f) => f());
  await bida(80);
  idbGogn.set("tp-board-v1:N1", gamalt); // vafrinn dó áður en IndexedDB kláraði
  iSky("N1", [hlutur("g")], T1);
  await p.switchBoard((idbGogn.set("tp-board-v1:ANNAD", bord("ANNAD", [], T1)), iSky("ANNAD", [], T1), "ANNAD"));
  idbGogn.set("tp-board-v1:N1", gamalt);
  const idx = idbGogn.get("tp-index-v1") as { currentId: string };
  idbGogn.set("tp-index-v1", { ...idx, currentId: "N1" });
  await p.loadBoard();
  assert.equal(st.getState().objects.map((o) => o.id).join(","), "g,nytt");
  await keyra();
  assert.equal(nofn("N1"), "g,nytt");
});
