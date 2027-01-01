import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { erLykill, hreinnKodi, iTexta, loka, lyklarUr, nyPorun, nyrKodi, opna, opnaPorun, sonnun, svarVidBeidni } from "../../apps/slokkvitaeki/app/ljos/ras.ts";
import { afgreidsla, gildBreyting } from "./heimabru.mjs";
import { hueKerfi } from "./hue.mjs";
import { hexToHs, hsToHex, stillingar } from "./sameiginlegt.mjs";

const nyrLykill = () => iTexta(crypto.getRandomValues(new Uint8Array(32)));

test("skeyti opnast aðeins með réttum lykli og réttum sendanda", async () => {
  const k = nyrLykill(), a = await lyklarUr(k), b = await lyklarUr(k), annar = await lyklarUr(nyrLykill());
  assert.ok(erLykill(k));
  assert.equal(a.ras, b.ras);
  assert.notEqual(a.ras, annar.ras);
  assert.ok(!a.ras.includes(k));
  const s = await loka(a.aes, "simi", { teg: "lesa", texti: "ljósið á Ægi" });
  assert.deepEqual(await opna(b.aes, "simi", s), { teg: "lesa", texti: "ljósið á Ægi" });
  assert.equal(await opna(b.aes, "heima", s), null);
  assert.equal(await opna(annar.aes, "simi", s), null);
  assert.equal(await opna(b.aes, "simi", { iv: s.iv, d: s.d.slice(0, -4) + "AAAA" }), null);
  assert.equal(await opna(b.aes, "simi", {}), null);
  await assert.rejects(lyklarUr("stutt"));
});

test("nýr sími fær lykilinn aðeins með réttum kóða, og tekur ekki við lykli frá ókunnugum", async () => {
  const k = nyrLykill(), simi = await nyPorun(), { kodi, opinber } = simi;
  const beidni = { opinber, sonnun: await sonnun(kodi, opinber) };
  assert.match(kodi, /^([0-9A-Z]{4}-){3}[0-9A-Z]{4}$/);
  assert.ok(!JSON.stringify(beidni).includes(kodi), "kóðinn fer ekki á rásina");
  const s = await svarVidBeidni(k, kodi, beidni);
  assert.ok(!JSON.stringify(s).includes(k));
  assert.equal(await opnaPorun(JSON.parse(JSON.stringify(simi)), s), k);
  // Ókunnugur sem hlustar á rásina: afritar sönnunina á eigin lykil, eða sendir símanum sinn eigin lykil.
  const okunnugur = await nyPorun();
  assert.equal(await svarVidBeidni(k, kodi, { opinber: okunnugur.opinber, sonnun: beidni.sonnun }), null);
  assert.equal(await svarVidBeidni(k, kodi, { opinber, sonnun: undefined }), null);
  assert.equal(await svarVidBeidni(k, kodi, null), null);
  assert.equal(await opnaPorun({ ...okunnugur, opinber }, s), null);
  const giskad = nyrKodi(), falskt = await svarVidBeidni(nyrLykill(), giskad, { opinber, sonnun: await sonnun(giskad, opinber) });
  assert.equal(await opnaPorun(simi, falskt), null, "falskur lykill frá ókunnugum");
  assert.equal(hreinnKodi(` ${kodi.toLowerCase().replaceAll("-", " ").replace(/0/g, "o").replace(/1/g, "l")} `), kodi);
  assert.equal(hreinnKodi("K7QF-2MXA"), "");
});

const gervi = (heiti, forskeyti, x = {}) => {
  const kall = [];
  return { kall, heiti, forskeyti, tengt: () => true, listi: async () => [{ id: "a", name: "A", room: null, on: true, bri: 50, reachable: true }], stilla: async (id, b) => { kall.push([id, b]); }, ...x };
};

test("staða beggja kerfa í einu svari, þó annað svari ekki", async () => {
  const sv = afgreidsla([gervi("IKEA", "i:"), gervi("Hue", "h:", { listi: async () => { throw new Error("dautt"); } })]);
  const s = await sv({ teg: "lesa", id: "1" });
  assert.deepEqual(s.kerfi, [{ heiti: "IKEA", stada: "tengt", fjoldi: 1 }, { heiti: "Hue", stada: "naest-ekki", fjoldi: 0 }]);
  assert.deepEqual(s.ljos.map((l) => l.id), ["i:a"]);
});

test("kerfi sem svarar ekki tefur hin ekki", async () => {
  const s = await afgreidsla([gervi("IKEA", "i:", { listi: () => new Promise(() => {}) }), gervi("Hue", "h:")], Date.now, 50)({ teg: "lesa", id: "1" });
  assert.deepEqual(s.kerfi.map((k) => k.stada), ["naest-ekki", "tengt"]);
  assert.equal(s.ljos.length, 1);
});

test("skipun fer á rétt kerfi, aðeins einu sinni og aðeins ný", async () => {
  let t = 1_000_000;
  const i = gervi("IKEA", "i:"), h = gervi("Hue", "h:"), sv = afgreidsla([i, h], () => t);
  const m = { teg: "breyta", id: "x1", nu: t, ids: ["i:a", "h:2", "h:2", "../x", 7], breyting: { bri: 400 } };
  assert.equal((await sv(m)).ok, true);
  assert.deepEqual(i.kall, [["a", { bri: 100, on: true }]]);
  assert.deepEqual(h.kall, [["2", { bri: 100, on: true }]]);
  assert.equal((await sv(m)).ok, false, "sama skeyti aftur");
  assert.equal((await sv({ ...m, id: "x2", nu: t - 61_000 })).ok, false, "gamalt skeyti");
  assert.equal((await sv({ ...m, id: "x3", nu: undefined })).ok, false);
  t += 400_000;
  assert.equal((await sv(m)).ok, false, "upptekið skeyti löngu síðar");
  assert.equal(h.kall.length, 1);
});

test("villa í einu ljósi stöðvar ekki hin, ótengt kerfi er sagt", async () => {
  const i = gervi("IKEA", "i:", { stilla: async (id) => { if (id === "b") throw new Error("nei"); } }), h = gervi("Hue", "h:", { tengt: () => false });
  const sv = afgreidsla([i, h]), m = (id, ids) => ({ teg: "breyta", id, nu: Date.now(), ids, breyting: { on: true } });
  assert.deepEqual((await sv(m("1", ["i:a", "i:b"]))).mistokst, ["i:b"]);
  const s = await sv(m("2", ["h:1"]));
  assert.equal(s.ok, false);
  assert.equal((await sv({ teg: "lesa", id: "3" })).kerfi[1].stada, "otengt");
  assert.equal(await sv({ teg: "eyda-ollu", id: "4", nu: Date.now() }), null);
  assert.equal(gildBreyting({ color: "red", bri: "50" }), null);
  assert.deepEqual(gildBreyting({ on: false }), { on: false });
});

test("Hue: pörun, ljós, litir og önnur brú fær ekki lykilinn", async (t) => {
  let til = 0, id = "001788FFFE000001";
  const sent = [], slodir = [];
  const srv = createServer((q, r) => {
    let b = "";
    q.on("data", (d) => (b += d)).on("end", () => {
      slodir.push(q.url);
      const j = (x) => r.end(JSON.stringify(x));
      if (q.url === "/api/config") return j({ bridgeid: id });
      if (q.url === "/api") return j(++til < 2 ? [{ error: { type: 101, description: "link button not pressed" } }] : [{ success: { username: "profunarlykill" } }]);
      if (q.url.endsWith("/groups")) return j({ 1: { type: "Room", name: "Stofa", lights: ["1"] }, 2: { type: "Zone", name: "Svæði", lights: ["1", "2"] } });
      if (q.url.endsWith("/lights")) return j({
        1: { name: "Litapera", state: { on: true, bri: 127, hue: 0, sat: 254, ct: 300, colormode: "hs", reachable: true } },
        2: { name: "Hin", state: { on: false, bri: 254, hue: 100, sat: 10, ct: 370, colormode: "ct", reachable: false } },
      });
      if (q.method === "PUT") { sent.push([q.url, JSON.parse(b)]); return j([q.url.includes("/9/") ? { error: { type: 3, description: "not available" } } : { success: {} }]); }
      r.end("{}");
    });
  }).listen(0, "127.0.0.1");
  await new Promise((r) => srv.on("listening", r));
  t.after(() => srv.close());
  const ip = `127.0.0.1:${srv.address().port}`, skra = join(mkdtempSync(join(tmpdir(), "ljos-")), ".env"), still = stillingar(skra);
  still.vista("ANNAD", "óbreytt");
  const finna = async () => ({ ip, id }), h = hueKerfi(still, finna);
  assert.equal(h.tengt(), false);
  assert.equal(await h.para(10_000), true);
  assert.equal(h.tengt(), true);
  assert.match(readFileSync(skra, "utf8"), /^ANNAD=óbreytt$/m);
  const l = await h.listi();
  assert.deepEqual(l.map((x) => [x.name, x.room, x.on, x.bri, x.reachable, x.color]), [["Litapera", "Stofa", true, 50, true, "#ff0000"], ["Hin", null, false, 100, false, "#FFC27A"]]);
  await h.stilla("1", { on: true, bri: 10, color: "#00ff00" });
  await h.stilla("1", { on: true, white: "warm" });
  assert.deepEqual(sent.map((x) => x[1]), [{ on: true, bri: 25, hue: 21845, sat: 254 }, { on: true, ct: 370 }]);
  await assert.rejects(h.stilla("9", { on: true }), /not available/);
  id = "AAAAAAAAAAAAAAAA"; slodir.length = 0;
  await assert.rejects(hueKerfi(still, finna).listi(), /Önnur Hue-brú/);
  assert.ok(slodir.every((s) => !s.includes("profunarlykill")));
});

test("litir fram og til baka", () => {
  for (const c of ["#ff0000", "#00ff00", "#0000ff"]) { const h = hexToHs(c); assert.equal(hsToHex(h.colorHue, h.colorSaturation), c); }
});

test("lestrarvilla á .env eyðir ekki hinum lyklunum", () => {
  const mappa = mkdtempSync(join(tmpdir(), "ljos-")); // mappa í stað skrár: lesturinn mistekst en skráin „er til“
  assert.throws(() => stillingar(mappa).vista("A", "1"));
  const s = stillingar(join(mappa, ".env"));
  assert.equal(s.lesa("A"), "");
  s.vista("A", "1"); s.vista("B", "$&2"); s.vista("A", "3");
  assert.deepEqual([s.lesa("A"), s.lesa("B")], ["3", "$&2"]);
});
