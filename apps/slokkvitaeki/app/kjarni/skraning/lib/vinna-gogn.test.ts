import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import type { BidPunktur } from "./bidrod";

// Skráning (Vinna, Starfsmannahamur, Prenta), fundið 30.12.2026:
//  · PostgREST skilar mest 1000 röðum: verk með fleiri punkta sýndi aðeins þá fyrstu og rangar talningar.
//  · Mynd sem komst ekki upp eftir að punkturinn var vistaður: endursendingin stofnaði punktinn AFTUR.
// Gervi: Supabase-REST/geymsla í minni (með 1000 raða þaki), IndexedDB biðraðarinnar og myndaminnkunin.

type Rod = Record<string, unknown>;
let toflur: Record<string, Rod[]> = {};
let myndirIGeymslu: string[] = [];
let naesteId = 1;
let fyrirspurnir: string[] = [];
/** Skilar villu fyrir kallið (net) — `eftir`: skrifin náðu í gegn en svarið ekki. */
let bregst: (method: string, tafla: string) => false | "adur" | "eftir" = () => false;
let myndLesanleg = true;

const svar = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
function sia(rows: Rod[], q: URLSearchParams) {
  let r = [...rows];
  for (const [k, v] of q) {
    if (["select", "order", "limit", "offset", "columns", "on_conflict"].includes(k)) continue;
    const [, op, gildi] = /^(eq|gt|in|is)\.(.*)$/.exec(v)!;
    r = r.filter((x) => {
      if (op === "in") return gildi.slice(1, -1).split(",").includes(String(x[k]));
      if (op === "gt") return Number(x[k]) > Number(gildi);
      return String(x[k]) === gildi;
    });
  }
  for (const [dalkur, att] of (q.get("order") || "").split(",").filter(Boolean).map((o) => o.split(".")).reverse())
    r.sort((a, b) => (Number(a[dalkur]) - Number(b[dalkur])) * (att === "desc" ? -1 : 1));
  const fra = Number(q.get("offset") || 0);
  return r.slice(fra, fra + Math.min(1000, Number(q.get("limit") || 1000)));
}
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  const method = (init?.method || "GET").toUpperCase();
  const geymsla = url.pathname.startsWith("/storage/");
  const tafla = geymsla ? "geymsla" : url.pathname.split("/").pop()!;
  const b = bregst(method, tafla);
  if (b === "adur") throw new TypeError("Failed to fetch");
  let ut: Response;
  if (geymsla) {
    myndirIGeymslu.push(decodeURIComponent(url.pathname.split("/skraning/")[1]));
    ut = svar({ Key: "x" });
  } else {
    fyrirspurnir.push(`${method} ${tafla} ${url.searchParams}`);
    const rows = (toflur[tafla] ??= []);
    const einn = String(new Headers(init?.headers).get("accept")).includes("vnd.pgrst.object");
    if (method === "GET") {
      const r = sia(rows, url.searchParams);
      ut = einn ? (r.length === 1 ? svar(r[0]) : svar({ code: "PGRST116", message: "no rows", details: "0 rows" }, 406)) : svar(r);
    } else if (method === "POST") {
      const inn = [JSON.parse(String(init!.body))].flat() as Rod[];
      const lykill = url.searchParams.get("on_conflict")?.split(",");
      if (tafla === "skr_skraningar" && inn.some((n) => rows.some((x) => x.verk_id === n.verk_id && x.radnr === n.radnr))) return svar({ code: "23505", message: "duplicate key value" }, 409);
      const nyjar = inn.map((n) => {
        const til = lykill && rows.find((x) => lykill.every((k) => x[k] === n[k]));
        if (til) return Object.assign(til, n);
        const x = { id: naesteId++, eytt: false, ...n };
        rows.push(x);
        return x;
      });
      ut = einn ? svar(nyjar[0], 201) : svar(nyjar, 201);
    } else {
      for (const x of sia(rows, url.searchParams)) Object.assign(x, JSON.parse(String(init!.body)));
      ut = svar([]);
    }
  }
  if (b === "eftir") throw new TypeError("Failed to fetch");
  return ut;
}) as typeof fetch;

const bid = new Map<string, BidPunktur>();
(globalThis as Record<string, unknown>).indexedDB = {
  open() {
    const r: { onsuccess?: () => void; result?: unknown } = {};
    const tx = () => {
      const t: { oncomplete?: () => void; objectStore?: () => unknown } = {};
      const beidni = (gildi: () => unknown) => {
        const rq: { onsuccess?: () => void; result?: unknown } = {};
        setTimeout(() => {
          rq.result = gildi();
          rq.onsuccess?.();
          t.oncomplete?.();
        }, 0);
        return rq;
      };
      t.objectStore = () => ({
        getAll: () => beidni(() => [...bid.values()].map((x) => ({ ...x }))),
        put: (v: BidPunktur) => beidni(() => void bid.set(v.id, { ...v })),
        delete: (k: string) => beidni(() => void bid.delete(k)),
        count: () => beidni(() => bid.size),
      });
      return t;
    };
    r.result = { transaction: tx, close() {} };
    setTimeout(() => r.onsuccess?.(), 0);
    return r;
  },
};
Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
(globalThis as Record<string, unknown>).createImageBitmap = async () => {
  if (!myndLesanleg) throw new Error("The source image could not be decoded.");
  return { width: 100, height: 80, close() {} };
};
(globalThis as Record<string, unknown>).document = {
  createElement: () => ({ getContext: () => ({ drawImage() {} }), toBlob: (f: (b: Blob) => void) => f(new Blob(["x"], { type: "image/jpeg" })) }),
};

const mynd = (n: string) => new File(["abc"], n, { type: "image/jpeg", lastModified: 1 });
const punktur = (yfir: Record<string, unknown> = {}) => ({ verk_id: 1, teikning_id: 7, x_px: 10, y_px: 20, flokkur_id: 3, efni: [5, 6], lysing: "við hurð", starfsm: "4", myndir: [mynd("a"), mynd("b")], ...yfir });
const iBid = (id: string, yfir: Record<string, unknown> = {}): BidPunktur => {
  const { myndir, ...p } = punktur(yfir);
  return { ...p, id, myndir: myndir.map((f) => ({ blob: f, name: f.name, lastModified: 1 })), stofnad: "2026-12-30T10:00:00.000Z" };
};
const punktar = () => toflur.skr_skraningar ?? [];

beforeEach(() => {
  toflur = { skr_starfsmenn: [{ id: 40, numer: 4, nafn: "D" }], skr_skraningar: [{ id: 900, verk_id: 1, radnr: 12, eytt: false }] };
  myndirIGeymslu = [];
  fyrirspurnir = [];
  naesteId = 1000;
  bregst = () => false;
  myndLesanleg = true;
  bid.clear();
});

test("biðröð: mynd kemst ekki upp eftir að punkturinn vistaðist → endursending heldur áfram með SAMA punkt", async () => {
  const { sendaBidrod } = await import("./vinna-gogn");
  bid.set("b1", iBid("b1"));
  let n = 0;
  bregst = (m, t) => (t === "geymsla" && ++n === 2 ? "adur" : false); // fyrri myndin fer, sú seinni ekki
  assert.deepEqual((({ sent, eftir }) => ({ sent, eftir }))(await sendaBidrod()), { sent: 0, eftir: 1 });
  bregst = () => false;
  assert.equal((await sendaBidrod()).sent, 1);
  assert.equal(punktar().length, 2, "punkturinn tvískráðist");
  const id = punktar()[1].id;
  assert.equal(punktar()[1].radnr, 13);
  assert.equal(toflur.skr_myndir.length, 2, "hvor mynd einu sinni");
  assert.ok(toflur.skr_myndir.every((m) => m.skraning_id === id));
  assert.equal(toflur.skr_gatlisti_svor.length, 2);
  assert.equal(toflur.skr_atburdir.filter((a) => a.hvad === "stofnad").length, 1);
  assert.equal(bid.size, 0);
});

test("mynd sem er ekki hægt að lesa (engin netvilla) tvískráir ekki heldur, sama hve oft er sent", async () => {
  const { sendaBidrod } = await import("./vinna-gogn");
  bid.set("b1", iBid("b1"));
  myndLesanleg = false;
  for (let i = 0; i < 3; i++) await sendaBidrod();
  assert.equal(punktar().length, 2);
  assert.match(bid.get("b1")!.villa!, /decoded/);
});

test("innsetningin tókst en svarið glataðist: punkturinn finnst á raðnúmerinu og er ekki settur inn aftur", async () => {
  const { sendaBidrod } = await import("./vinna-gogn");
  bid.set("b1", iBid("b1"));
  bregst = (m, t) => (m === "POST" && t === "skr_skraningar" ? "eftir" : false);
  await sendaBidrod();
  bregst = () => false;
  assert.equal((await sendaBidrod()).sent, 1);
  assert.equal(punktar().length, 2);
  assert.equal(toflur.skr_myndir.length, 2);
});

test("raðnúmer sem annar tók á meðan er ekki ruglað saman við okkar punkt", async () => {
  const { sendaBidrod } = await import("./vinna-gogn");
  bid.set("b1", iBid("b1"));
  bregst = (m, t) => (m === "POST" && t === "skr_skraningar" ? "adur" : false);
  await sendaBidrod();
  bregst = () => false;
  toflur.skr_skraningar.push({ id: 901, verk_id: 1, radnr: 13, teikning_id: 8, x_px: 1, y_px: 1, eytt: false });
  await sendaBidrod();
  assert.deepEqual(punktar().map((x) => x.radnr), [12, 13, 14]);
  assert.equal(toflur.skr_myndir.length, 2);
  assert.ok(toflur.skr_myndir.every((m) => m.skraning_id === punktar()[2].id));
});

test("tvær sendingar samtímis (online-atburður + „Senda núna“) senda hvern punkt einu sinni", async () => {
  const { sendaBidrod } = await import("./vinna-gogn");
  bid.set("b1", iBid("b1"));
  bid.set("b2", iBid("b2", { x_px: 99 }));
  await Promise.all([sendaBidrod(), sendaBidrod(), sendaBidrod()]);
  assert.equal(punktar().length, 3);
  assert.equal(bid.size, 0);
});

test("á skjánum: ýtt aftur á „Vista“ eftir villu — sami punktur, með síðustu gildum úr forminu", async () => {
  const { vistaNyjanPunkt } = await import("./vinna-gogn");
  const framvinda = {};
  myndLesanleg = false;
  await assert.rejects(vistaNyjanPunkt(punktur(), framvinda), /decoded/);
  myndLesanleg = true;
  const id = await vistaNyjanPunkt(punktur({ flokkur_id: 9, efni: [6, 8] }), framvinda);
  assert.equal(punktar().length, 2);
  assert.equal(punktar()[1].id, id);
  assert.equal(punktar()[1].flokkur_id, 9);
  assert.deepEqual(toflur.skr_gatlisti_svor.filter((s) => s.hakad).map((s) => s.atridi_id).sort(), [6, 8]);
});

test("starfsmaður sem næst ekki í er villa, ekki „enginn starfsmaður“", async () => {
  const { vistaNyjanPunkt } = await import("./vinna-gogn");
  bregst = (m, t) => (t === "skr_starfsmenn" ? "adur" : false);
  await assert.rejects(vistaNyjanPunkt(punktur(), {}));
  assert.equal(punktar().length, 1);
});

test("síðulyklun: 2.345 punktar skila sér allir, í raðnúmeraröð, og aðeins af valinni teikningu", async () => {
  const { soekjaSkraningar, soekjaTalningu, soekjaMyndir, soekjaSvor } = await import("./saekja");
  toflur.skr_skraningar = Array.from({ length: 2345 }, (_, i) => ({ id: i + 1, verk_id: 1, radnr: 2345 - i, teikning_id: i % 5 === 0 ? null : 7, stada: "done", eytt: i === 3 }));
  const allt = await soekjaSkraningar(1);
  assert.equal(allt.length, 2344);
  assert.deepEqual(allt.slice(0, 3).map((r) => r.radnr), [1, 2, 3]);
  assert.equal((await soekjaSkraningar(1, 7)).length, 1875);
  assert.equal((await soekjaSkraningar(1, null)).length, 469);
  assert.equal((await soekjaTalningu(1)).length, 2344);

  // Myndir og svör: auðkennin í bútum (slóðin má ekki verða of löng) og hver bútur síðaður
  const ids = allt.map((r) => r.id);
  toflur.skr_myndir = ids.flatMap((id) => [0, 1].map((rod) => ({ id: id * 10 + rod, skraning_id: id, rod, path: `${id}-${rod}` })));
  toflur.skr_gatlisti_svor = ids.flatMap((skraning_id) => [1, 2, 3, 4, 5, 6, 7, 8].map((atridi_id) => ({ skraning_id, atridi_id, hakad: atridi_id < 8 })));
  fyrirspurnir = [];
  assert.equal((await soekjaMyndir(ids)).length, 2344 * 2);
  assert.equal((await soekjaSvor(ids)).length, 2344 * 8);
  assert.ok(Math.max(...fyrirspurnir.map((f) => f.length)) < 4000);
  assert.deepEqual(await soekjaMyndir([]), []);
});

test("villa í einni síðu er villa, ekki hálfur listi", async () => {
  const { soekjaSkraningar } = await import("./saekja");
  toflur.skr_skraningar = Array.from({ length: 1500 }, (_, i) => ({ id: i + 1, verk_id: 1, radnr: i, teikning_id: 7, eytt: false }));
  let n = 0;
  bregst = (m, t) => (t === "skr_skraningar" && ++n > 1 ? "adur" : false);
  await assert.rejects(soekjaSkraningar(1), /Failed to fetch/);
});
