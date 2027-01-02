import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { connect } from "node:net";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { erLykill, hreinnKodi, iTexta, loka, lyklarUr, nyPorun, nyrKodi, opna, opnaPorun, sonnun, svarVidBeidni } from "../../apps/slokkvitaeki/app/ljos/ras.ts";
import { athygli, flokka, gildirStadir, gildSkrad, sameina, upptalning } from "../../apps/slokkvitaeki/app/ljos/bunadur.ts";
import { herbergiEftirStad, herbergiLykill, herbergiVid, herbergjalisti } from "../../apps/slokkvitaeki/app/ljos/herbergi.ts";
import { bunadarskra } from "./bunadarskra.mjs";
import { afgreidsla, gildBreyting, medRofa, teikningaskra } from "./heimabru.mjs";
import { rofi } from "./rofi.mjs";
import { stemningaskra } from "./stemningaskra.mjs";
import { hueKerfi } from "./hue.mjs";
import { bidrod, hopaskipanir, innstungustada, ljosalisti, sendaSkipanir, stilla, taekiUrStod, veljaTakka } from "./ikea.mjs";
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
  assert.deepEqual(gildBreyting({ white: "candle" }), { white: "candle", on: true }); assert.deepEqual(gildBreyting({ on: false }), { on: false });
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
      if (q.url.endsWith("/config")) return j({ name: "Brúin", bridgeid: id });
      if (q.url.endsWith("/sensors")) return j({
        1: { name: "Daylight", type: "Daylight", config: { on: true } },
        7: { name: "Skífa", type: "ZLLSwitch", productname: "Hue tap dial switch", config: { battery: 100, reachable: true } },
        2: { name: "Rofi", type: "ZLLSwitch", productname: "Hue dimmer switch", config: { battery: 8, reachable: true } },
        3: { name: "Hitinn í skynjaranum", type: "ZLLTemperature", config: { battery: 90 } },
        4: { name: "Gangur", type: "ZLLPresence", modelid: "SML001", config: { battery: null, reachable: false } },
      });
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
  assert.deepEqual(JSON.parse(JSON.stringify(await h.taeki())), [
    { id: "bru", nafn: "Brúin", tegund: "stod", gerd: "Hue Bridge", naest: true },
    { id: "s2", nafn: "Rofi", tegund: "fjarstyring", gerd: "Hue dimmer switch", rafhlada: 8, naest: true },
    { id: "s4", nafn: "Gangur", tegund: "skynjari", gerd: "SML001", naest: false },
    { id: "s7", nafn: "Skífa", tegund: "fjarstyring", gerd: "Hue tap dial switch", rafhlada: 100, naest: true, hringrofi: true, stjornar: ["Öll ljós á heimilinu"] },
  ]);
  await h.stilla("1", { on: true, bri: 10, color: "#00ff00" });
  await h.stilla("1", { on: true, white: "warm" });
  assert.deepEqual(sent.map((x) => x[1]), [{ on: true, bri: 25, hue: 21845, sat: 254 }, { on: true, ct: 370 }]);
  await assert.rejects(h.stilla("9", { on: true }), /not available/);
  id = "AAAAAAAAAAAAAAAA"; slodir.length = 0;
  await assert.rejects(hueKerfi(still, finna).listi(), /Önnur Hue-brú/);
  assert.ok(slodir.every((s) => !s.includes("profunarlykill")));
});

test("þriðja kerfið, Luminus, er með í lestri, skipunum, stöðum á teikningu og skráningu", async () => {
  const t = 1_800_000_000_000, l = gervi("Luminus", "l:"), sv = afgreidsla([gervi("IKEA", "i:"), l], () => t);
  assert.deepEqual((await sv({ teg: "lesa", id: "1" })).kerfi.map((k) => k.heiti), ["IKEA", "Luminus"]);
  assert.equal((await sv({ teg: "breyta", id: "2", nu: t, ids: ["l:bf12ab"], breyting: { bri: 1 } })).ok, true);
  assert.deepEqual(l.kall, [["bf12ab", { bri: 1, on: true }]]);
  assert.deepEqual(gildirStadir({ "l:bf12ab": { x: 1, y: 2 } }), { "l:bf12ab": { x: 1, y: 2 } });
  assert.equal(gildSkrad({ id: "l:bf12ab", nafn: "Borði", tegund: "lengja" }).villa, undefined);
});

test("hringrofinn á Hue: ýting og snúningur koma úr straumi brúarinnar, aðrir rofar ekki, og sambandið kemur aftur", async (t) => {
  const svor = new Set(), leidir = []; let straumar = 0;
  const srv = createServer((q, r) => {
    leidir.push([q.url, q.headers["hue-application-key"]]);
    if (q.url === "/api/config") return r.end(JSON.stringify({ bridgeid: "0017AAFFFE000001" }));
    if (q.url.endsWith("/relative_rotary")) return r.end(JSON.stringify({ data: [{ id: "hr", owner: { rid: "skifa" } }] }));
    if (q.url.endsWith("/button")) return r.end(JSON.stringify({ data: [{ id: "b1", owner: { rid: "skifa" }, metadata: { control_id: 1 } }, { id: "b3", owner: { rid: "skifa" }, metadata: { control_id: 3 } }, { id: "x1", owner: { rid: "annar" }, metadata: { control_id: 1 } }] }));
    if (q.url === "/eventstream/clip/v2") { r.writeHead(200, { "content-type": "text/event-stream" }); r.write(": hi\n\n"); svor.add(r); straumar++; r.on("close", () => svor.delete(r)); return; }
    r.writeHead(404).end("{}");
  }).listen(0, "127.0.0.1");
  await new Promise((r) => srv.on("listening", r));
  const still = stillingar(join(mkdtempSync(join(tmpdir(), "ljos-")), ".env"));
  for (const [k, v] of [["HUE_ID", "0017AAFFFE000001"], ["HUE_IP", `127.0.0.1:${srv.address().port}`], ["HUE_LYKILL", "profunarlykill"]]) still.vista(k, v);
  const fekk = [], haetta = hueKerfi(still).hlusta((x) => fekk.push(x), { tengjaVid: async () => connect(srv.address().port, "127.0.0.1"), bid: 20 });
  t.after(() => { haetta(); srv.closeAllConnections(); srv.close(); });
  const thar = async (f) => { for (let i = 0; i < 300 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(f()); };
  const segja = (data) => { const s = `id: 1:0\ndata: ${JSON.stringify([{ type: "update", data }])}\n\n`; for (const r of svor) { r.write(s.slice(0, 25)); setTimeout(() => r.write(s.slice(25)), 5); } };
  await thar(() => svor.size === 1);
  segja([{ type: "button", id: "b3", button: { button_report: { event: "initial_press" } } }, { type: "button", id: "x1", button: { button_report: { event: "initial_press" } } }, { type: "light", id: "l" }]);
  await thar(() => fekk.length === 1);
  segja([{ type: "button", id: "b3", button: { button_report: { event: "short_release" } } }, { type: "relative_rotary", id: "hr", relative_rotary: { rotary_report: { action: "start", rotation: { direction: "counter_clock_wise", steps: 30 } } } }]);
  await thar(() => fekk.length === 2);
  for (const r of svor) r.destroy(); // brúin endurræst
  await thar(() => straumar === 2 && svor.size === 1);
  segja([{ type: "relative_rotary", id: "hr", relative_rotary: { rotary_report: { action: "repeat", rotation: { direction: "clock_wise", steps: 75 } } } }]);
  await thar(() => fekk.length === 3);
  for (const r of svor) r.write(`data: ${JSON.stringify([{ type: "add", data: [{ type: "button", id: "ny" }] }])}\n\n`); // rofinn tengdur upp á nýtt í Hue-appinu
  await thar(() => straumar === 3 && svor.size === 1);
  assert.deepEqual(fekk, [{ takki: 3 }, { skref: -30 }, { skref: 75 }]);
  assert.ok(leidir.every(([u, k]) => u === "/api/config" || k === "profunarlykill"));
});

test("hringrofinn lifir af nýja IP-tölu á Hue-brúnni og brú sem þegir", async (t) => {
  const still = stillingar(join(mkdtempSync(join(tmpdir(), "ljos-")), ".env")), tengt = [], ny = createServer((q, r) => {
    if (q.url === "/api/config") return r.end(JSON.stringify({ bridgeid: "0017AAFFFE000001" }));
    if (q.url.startsWith("/clip")) return r.end(JSON.stringify({ data: [] }));
    r.writeHead(200).write(": hi\n\n");
  }).listen(0, "127.0.0.1"), gamla = createServer((q, r) => { if (q.url === "/api/config") r.end(JSON.stringify({ bridgeid: "0017AAFFFE000001" })); }).listen(0, "127.0.0.1"); // tekur við en svarar ekki á nýju leiðinni
  await Promise.all([ny, gamla].map((s) => new Promise((r) => (s.listening ? r() : s.on("listening", r)))));
  const g = gamla.address().port, n = ny.address().port;
  for (const [k, v] of [["HUE_ID", "0017AAFFFE000001"], ["HUE_IP", `127.0.0.1:${g}`], ["HUE_LYKILL", "profunarlykill"]]) still.vista(k, v);
  const haetta = hueKerfi(still, async () => ({ ip: `127.0.0.1:${n}` })).hlusta(() => {}, { tengjaVid: async (ip) => { tengt.push(ip); return connect(Number(still.lesa("HUE_IP").split(":")[1]), "127.0.0.1"); }, bid: 20, svarfrestur: 60, thogn: 150 });
  t.after(() => { haetta(); for (const s of [ny, gamla]) { s.closeAllConnections(); s.close(); } });
  const thar = async (f, h) => { for (let i = 0; i < 300 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(f(), h); };
  await thar(() => tengt.length >= 3, "reynir aftur þó brúin svari ekki");
  gamla.closeAllConnections(); gamla.close();
  await thar(() => still.lesa("HUE_IP") === `127.0.0.1:${n}`, "finnur brúna aftur á nýrri tölu");
  const f = tengt.length; await thar(() => tengt.length >= f + 6, "straumur sem þegir of lengi er opnaður aftur");
});
test("þögull Hue-straumur er opnaður aftur án biðar, svo ýting týnist ekki á meðan", async (t) => {
  const still = stillingar(join(mkdtempSync(join(tmpdir(), "ljos-")), ".env")); let straumar = 0;
  const bru = createServer((q, r) => {
    if (q.url === "/api/config") return r.end(JSON.stringify({ bridgeid: "0017AAFFFE000001" }));
    if (q.url.startsWith("/clip")) return r.end(JSON.stringify({ data: [] }));
    straumar++; r.writeHead(200).write(": hi\n\n");
  }).listen(0, "127.0.0.1");
  await new Promise((r) => bru.on("listening", r));
  const n = bru.address().port; for (const [k, v] of [["HUE_ID", "0017AAFFFE000001"], ["HUE_IP", `127.0.0.1:${n}`], ["HUE_LYKILL", "profunarlykill"]]) still.vista(k, v);
  const haetta = hueKerfi(still).hlusta(() => {}, { tengjaVid: async () => connect(n, "127.0.0.1"), bid: 3000, thogn: 80 });
  t.after(() => { haetta(); bru.closeAllConnections(); bru.close(); });
  for (let i = 0; i < 200 && straumar < 3; i++) await new Promise((r) => setTimeout(r, 10));
  assert.ok(straumar >= 3, `${straumar} straumar`);
});
test("það sem er stillt á síðunni er tilkynnt rofanum áður en það er sent", async () => {
  const rod = [], k = gervi("IKEA", "i:", { stilla: async (id) => { rod.push(`stilla ${id}`); if (id === "bilad") throw new Error("svarar ekki"); }, raesaSenu: async (id) => void rod.push(`sena ${id}`) }), [f, g] = medRofa([k, gervi("Hue", "h:")], { handvirkt: (id, b) => void rod.push(`rofi ${id ?? "allt"}${b ? ` ${JSON.stringify(b)}` : ""}`) });
  await f.stilla("a", { on: true }); await f.raesaSenu("S"); await assert.rejects(f.stilla("bilad", { on: true }));
  assert.deepEqual(rod, ['rofi i:a {"on":true}', "stilla a", "rofi allt", "sena S", 'rofi i:bilad {"on":true}', "stilla bilad", "rofi i:bilad"]);
  assert.equal(g.raesaSenu, undefined); assert.equal(f.heiti, "IKEA");
});

const medStemningum = (x = {}) => {
  const t = { nu: 1_800_000_000_000 }, ljos = [{ id: "1", name: "Light 1", room: "Stofa", on: true, bri: 50, reachable: true, color: "#FFC27A", canColor: false, canWhite: true }, { id: "2", name: "Light 2", room: "Stofa", on: false, bri: 9, reachable: true, color: "#FFC27A", canColor: false, canWhite: true }];
  const k = gervi("IKEA", "i:", { listi: async () => ljos.map((l) => ({ ...l })), stilla: async (id, b) => { k.kall.push([id, b]); Object.assign(ljos.find((l) => l.id === id), x.sein ? {} : b); }, taeki: async () => [{ id: "r1", nafn: "Gangrofi", tegund: "fjarstyring" }] });
  const slod = join(mkdtempSync(join(tmpdir(), "stemn-")), "stemningar.json"), skra = stemningaskra(slod), r = rofi([k], { nuna: () => t.nu, bil: 5, eftirlit: 20, hradi: 50, skra }), sv = afgreidsla(medRofa([k], r), () => t.nu, 8000, null, undefined, { skra, rofi: r });
  let n = 0; return { ljos, k, slod, r, t, senda: (teg, m = {}) => sv({ teg, id: `m${n++}`, nu: t.nu, ...m }) };
};
test("eigin stemning úr símanum: staðan núna vistast, hún er sett aftur, endurnefnd, uppfærð og henni eytt", async () => {
  const { k, ljos, senda } = medStemningum();
  const v = await senda("vista-stemningu", { stemning: { id: "s:1", nafn: "Bíó", ny: true }, nuna: true });
  assert.deepEqual([v.ok, v.stemningar], [true, [{ id: "s:1", nafn: "Bíó", bri: 50, litur: "#FFC27A", fjoldi: 2 }]]);
  assert.ok(!JSON.stringify(await senda("lesa")).includes('"ljos":{'), "ljósin í stemningunni fara ekki í símann");
  Object.assign(ljos[0], { on: false }); Object.assign(ljos[1], { on: true, bri: 80 });
  assert.equal((await senda("stemning", { stemning: "s:1" })).ok, true);
  assert.deepEqual(ljos.map((l) => l.on && l.bri), [50, false]);
  await senda("lesa"); Object.assign(ljos[0], { bri: 5 }); // peran er búin að svara, svo dimmar einhver hana með fjarstýringu
  assert.deepEqual((await senda("vista-stemningu", { stemning: { id: "s:1", nafn: "Bíókvöld" } })).stemningar[0], { id: "s:1", nafn: "Bíókvöld", bri: 50, litur: "#FFC27A", fjoldi: 2 }, "nýtt nafn breytir ekki ljósunum");
  assert.equal((await senda("vista-stemningu", { stemning: { id: "s:1", nafn: "Bíókvöld" }, nuna: true })).stemningar[0].bri, 5);
  assert.deepEqual((await senda("eyda-stemningu", { stemning: "s:1" })).stemningar, []);
  const x = await senda("stemning", { stemning: "s:1" }); assert.deepEqual([x.ok, /ekki lengur til/.test(x.villa)], [false, true]);
  assert.match((await senda("vista-stemningu", { stemning: { id: "s:1", nafn: "Bíó" } })).villa, /ekki lengur til/);
  assert.ok(k.kall.length);
});
test("innbyggð stemning úr símanum: endurnefnd, hvert ljós stillt fyrir sig, og sett aftur í upphaflegt horf", async () => {
  const { k, ljos, senda } = medStemningum(), fa = async () => (await senda("lesa")).stemningar;
  assert.deepEqual((await senda("vista-stemningu", { stemning: { id: "kosy10", nafn: "Seint" } })).stemningar, [{ id: "kosy10", nafn: "Seint", bri: 10, litur: "#FFB35C", fjoldi: 2 }]);
  await senda("stemning", { stemning: "kosy10" }); assert.deepEqual(ljos.map((l) => l.bri), [10, 10]);
  await senda("breyta", { ids: ["i:1"], breyting: { bri: 1 } }); await senda("breyta", { ids: ["i:2"], breyting: { on: false } });
  assert.equal((await senda("vista-stemningu", { stemning: { id: "kosy10", nafn: "Seint" }, nuna: true })).ok, true);
  await senda("stemning", { stemning: "bjart" }); await senda("stemning", { stemning: "kosy10" }); assert.deepEqual(ljos.map((l) => l.on && l.bri), [1, false]);
  k.listi = async () => [{ ...ljos[0] }]; // hin peran missti samband
  await senda("lesa"); await senda("vista-stemningu", { stemning: { id: "kosy10", nafn: "Seint" }, nuna: true }); assert.equal((await fa())[0].fjoldi, 2, "pera sem næst ekki í heldur sínu");
  assert.deepEqual((await senda("eyda-stemningu", { stemning: "kosy10" })).stemningar, []);
  assert.match((await senda("vista-stemningu", { stemning: { id: "party", nafn: "x" } })).villa, /ekki/);
});
test("takkar rofans og nöfn úr símanum: vistast, sjást í næsta svari og gilda strax", async () => {
  const { k, r, senda } = medStemningum(), takkar = { 1: "kosy", 2: "kvold", 3: "nott", 4: "slokkva" };
  assert.deepEqual((await senda("lesa")).rofi, { takkar: { 1: "dagur", 2: "kvold", 3: "nott", 4: "slokkva" }, hringur: null });
  assert.equal((await senda("stilla-rofa", { rofi: { takkar, hringur: null } })).ok, true);
  await r.takki(1); assert.equal(k.kall.find(([id]) => id === "1")[1].bri, 40);
  assert.match((await senda("stilla-rofa", { rofi: { takkar: { ...takkar, 1: "x" }, hringur: null } })).villa, /Ógilt/);
  assert.equal((await senda("nefna", { taeki: "i:1", nafn: "Loftljós" })).ok, true); assert.equal((await senda("nefna", { taeki: "i:r1", nafn: "Við hurðina" })).ok, true);
  const s = await senda("lesa"); assert.deepEqual([s.ljos.map((l) => l.name), s.taeki.map((x) => x.nafn), s.rofi.takkar[1]], [["Loftljós", "Light 2"], ["Við hurðina"], "kosy"]);
});
test("partý úr símanum: í gangi, stoppað með takka eða með því að stilla ljós", async () => {
  const { ljos, senda } = medStemningum();
  assert.equal((await senda("lesa")).hreyfing, null);
  await senda("stemning", { stemning: "party" }); assert.equal((await senda("lesa")).hreyfing, "party");
  await senda("stoppa"); assert.deepEqual([(await senda("lesa")).hreyfing, ljos.map((l) => l.on && l.bri)], [null, [50, false]]);
  await senda("stemning", { stemning: "kerti" }); await senda("breyta", { ids: ["i:1"], breyting: { bri: 90 } });
  await new Promise((x) => setTimeout(x, 120)); assert.equal(ljos[0].bri, 90); assert.equal((await senda("lesa")).hreyfing, null);
});
test("síminn sér birtuna sem hann bað um þó peran segi seint frá, og skipun sem mistókst sést ekki sem gerð", async () => {
  const { k, t, senda } = medStemningum({ sein: true });
  await senda("breyta", { ids: ["i:1"], breyting: { bri: 90 } }); assert.equal((await senda("lesa")).ljos[0].bri, 90);
  t.nu += 9000; assert.equal((await senda("lesa")).ljos[0].bri, 50, "svari hún aldrei sést raunstaðan");
  k.stilla = async () => { throw new Error("svarar ekki"); };
});
test("stemningaskipanir eru aðeins nýjar og aðeins einu sinni, og skemmd skrá stöðvar ekki ljósin", async () => {
  const { k, slod, t, senda } = medStemningum(), m = { teg: "stemning", id: "sama", stemning: "kosy", nu: t.nu };
  assert.equal((await senda("stemning", { ...m })).ok, true); const n = k.kall.length;
  assert.equal((await senda("stemning", { ...m })).ok, false); assert.equal((await senda("stemning", { stemning: "kosy", nu: t.nu - 120_000 })).ok, false); assert.equal(k.kall.length, n);
  writeFileSync(slod, "{");
  const s = await senda("lesa"); assert.deepEqual([s.ok, s.stemningar, s.ljos.length], [true, null, 2]);
  assert.match((await senda("vista-stemningu", { stemning: { id: "s:2", nafn: "x", ny: true }, nuna: true })).villa, /ólæsileg/);
});

test("IKEA fær eina skipun á herbergi þegar öll ljós þess fá það sama, annars eina á ljós", () => {
  const l = (id, room, x = {}) => ({ id, type: "light", room: { id: room }, isReachable: true, ...x }), list = [l("a", "R1"), l("b", "R1"), l("c", "R1", { isReachable: false }), l("d", "R2"), l("e", "R2"), { id: "s", type: "outlet", room: { id: "R1" }, isReachable: true }, l("f", undefined)];
  const hop = (par) => hopaskipanir(list, par).map(([hvar, id, b]) => `${hvar} ${id} ${JSON.stringify(b)}`);
  assert.deepEqual(hop([["a", { on: true, bri: 20, white: "warm" }], ["b", { on: true, bri: 20 }]]), ['room R1 {"on":true}', 'ljos a {"white":"warm"}', 'room R1 {"bri":20}'], "stöðin hunsar birtu sem kemur með kveikju (mælt), birtan fer síðust, og tónn fer aðeins á þá peru sem hefur hann");
  assert.deepEqual(hop([["a", { bri: 20 }], ["b", { bri: 30 }], ["d", { bri: 5 }], ["e", { bri: 5 }]]), ['ljos a {"bri":20}', 'ljos b {"bri":30}', 'room R2 {"bri":5}']);
  assert.deepEqual(hop([["d", { bri: 5 }]]), ['ljos d {"bri":5}'], "hitt ljósið í herberginu á ekki að breytast");
  assert.deepEqual(hopaskipanir(list, [["d", { on: true, color: "#ff0000" }], ["e", { on: true, color: "#ff0000" }]]).map((x) => x[0]), ["room", "ljos", "ljos"], "litur fer á hverja peru, herbergisskipun á lit er ómæld");
  const falid = [...list, l("g", "R2", { isHidden: true })];
  assert.deepEqual(hopaskipanir(falid, [["d", { bri: 5 }], ["e", { bri: 5 }]]).map((x) => x[0]), ["ljos", "ljos"], "falið ljós í herberginu breytist ekki");
  assert.deepEqual(hop([["f", { on: false }], ["a", { on: false }], ["b", { on: false }]]), ['ljos f {"on":false}', 'room R1 {"on":false}'], "ljós utan herbergja");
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

const stodvartaeki = () => taekiUrStod([
  { id: "L1", type: "light", attributes: { customName: "Loft" }, remoteLinks: ["F1", "S_2"] },
  { id: "L2", type: "light", attributes: { customName: "Loft" }, remoteLinks: ["F1"] },
  { id: "F1", type: "controller", attributes: { customName: "Aðalrofi", model: "Remote Control N2", batteryPercentage: 90 }, room: { name: "Stofa" }, isReachable: true },
  { id: "S_2", type: "controller", relationId: "S", attributes: { customName: "", model: "SOMRIG shortcut button" }, isReachable: true },
  { id: "S_1", type: "controller", relationId: "S", attributes: { customName: "Flýtihnappur", model: "SOMRIG shortcut button", batteryPercentage: 55 }, isReachable: false },
  { id: "F2", type: "controller", attributes: { customName: " ", model: "TRADFRI on/off switch", batteryPercentage: 1 }, isReachable: false, lastSeen: "2027-01-01" },
  { id: "P1", type: "outlet", attributes: { customName: "Kaffivél", model: "TRADFRI control outlet", isOn: true }, isReachable: true, remoteLinks: ["F2"] },
  { id: "X1", type: "nytt", attributes: { model: "Óþekkt" }, isReachable: true },
  { id: "H1", type: "controller", isHidden: true, attributes: { model: "RODRET Dimmer" } },
]);

test("IKEA: fjarstýringar, tveir hnappar verða ein og tengingunni er snúið við", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(stodvartaeki())), [
    { id: "F1", nafn: "Aðalrofi", tegund: "fjarstyring", gerd: "STYRBAR", herbergi: "Stofa", rafhlada: 90, rafhlodugerd: "2 × AAA", naest: true, stjornar: ["Loft", "Loft"] },
    { id: "S_1", nafn: "Flýtihnappur", tegund: "fjarstyring", gerd: "SOMRIG", rafhlada: 55, rafhlodugerd: "1 × AAA", naest: true, stjornar: ["Loft"] },
    { id: "F2", nafn: "TRÅDFRI-rofi", tegund: "fjarstyring", gerd: "TRÅDFRI-rofi", rafhlada: 1, rafhlodugerd: "1 × CR2032", naest: false, stjornar: ["Kaffivél"] },
    { id: "P1", nafn: "Kaffivél", tegund: "innstunga", gerd: "TRÅDFRI-innstunga", naest: true },
    { id: "X1", nafn: "Óþekkt", tegund: "annad", gerd: "Óþekkt", naest: true },
  ]);
  const sena = (name, deviceId, clickPattern, x = {}) => ({ info: { name }, triggers: [{ type: "app" }, { type: "controller", trigger: { deviceId, clickPattern }, ...x }] });
  const s = taekiUrStod([
    { id: "S_1", type: "controller", relationId: "S", attributes: { customName: "Flýtihnappur" } },
    { id: "S_2", type: "controller", relationId: "S", attributes: {} },
  ], [sena("Kvöld", "S_2", "singlePress"), sena("Bjart", "S_1", "doublePress"), sena("Rólegt", "S_1", "singlePress"), sena("Slökkt á", "S_1", "longPress", { disabled: true }), { info: { name: "Án kveikju" } }]);
  assert.deepEqual(s[0].senur, ["Takki 1, smellur: Rólegt", "Takki 1, tvísmellur: Bjart", "Takki 2, smellur: Kvöld"]);
  assert.equal(upptalning(["Loft", "Loft", "Lampi"]), "Loft (2), Lampi");
  assert.equal(upptalning(["a", "b", "c", "c"], 2), "a, b og 2 til viðbótar");
});

test("búnaður: sóttur á mínútu fresti, tefur ekki ljósin og bilun fellir hann ekki", async () => {
  let t = 1_000_000, kallad = 0, bilar = false;
  const i = gervi("IKEA", "i:", { taeki: async () => { kallad++; if (bilar) throw new Error("dautt"); return stodvartaeki(); } });
  const sv = afgreidsla([i, gervi("Hue", "h:", { taeki: () => new Promise(() => {}) })], () => t, 60), lesa = () => sv({ teg: "lesa", id: "1" });
  const s = await lesa();
  assert.equal(s.ljos.length, 2);
  assert.deepEqual([s.taeki[0].id, s.taeki[0].kerfi, s.taeki.length], ["i:F1", "IKEA", 5]);
  assert.ok(!("skrad" in s), "brú án skrár nefnir hana ekki");
  assert.deepEqual(s.olesid, ["Hue"], "kerfi sem svaraði ekki er ólesið, ekki tómt");
  for (let n = 0; n < 5; n++) { t += 5000; await lesa(); }
  assert.equal(kallad, 1);
  bilar = true; t += 60_000;
  await lesa(); await new Promise((r) => setTimeout(r, 10)); t += 5000;
  const e = (await lesa()).taeki[0];
  assert.deepEqual([kallad, e.rafhlada, e.naest], [2, 90, undefined], "rafhlaðan stendur, sambandið er óvíst");
});

test("búnaðarskrá: skrá, breyta, eyða og viðbót við tæki frá stöðinni", async () => {
  let t = 1_000_000, n = 0;
  const mappa = mkdtempSync(join(tmpdir(), "ljos-")), slod = join(mappa, "bunadur.json");
  const sv = afgreidsla([gervi("IKEA", "i:", { taeki: async () => stodvartaeki() })], () => t, 200, bunadarskra(slod));
  const m = (teg, taeki, x = {}) => sv({ teg, id: `m${++n}`, nu: t, taeki, ...x });
  const tomt = { kerfi: "", herbergi: "", rafhlodugerd: "", athugasemd: "" };
  assert.deepEqual((await sv({ teg: "lesa", id: "0" })).skrad, []);
  assert.deepEqual(readdirSync(mappa), [], "lestur býr ekki til skrá");
  const s = await m("skra-taeki", { nafn: "  Lengja\n1 ", tegund: "lengja", kerfi: "Luminus", herbergi: "Eldhús", lykill: "x" });
  const a = s.skrad[0];
  assert.match(a.id, /^m:[\w-]{36}$/);
  assert.deepEqual(a, { id: a.id, nafn: "Lengja 1", tegund: "lengja", kerfi: "Luminus", herbergi: "Eldhús", rafhlodugerd: "", athugasemd: "" });
  // Svar sem týndist og endurtekin vistun úr sama formi: eitt tæki, ekki tvö.
  const ny = { ...tomt, id: "m:form-1", nytt: true, nafn: "Tvisvar", tegund: "pera" };
  await m("skra-taeki", ny);
  assert.equal((await m("skra-taeki", ny)).skrad.length, 2);
  assert.ok(!("nytt" in (await m("eyda-taeki", ny.id)).skrad[0]));
  await m("skra-taeki", { ...a, nafn: "Lengja 2" });
  await m("skra-taeki", { ...tomt, id: "i:F1", nafn: "Aðalrofi", tegund: "fjarstyring", athugasemd: "Við sófann" });
  const l = await sv({ teg: "lesa", id: "l" });
  const linur = sameina(l.taeki, l.skrad);
  assert.equal(linur.length, 6);
  assert.deepEqual([linur[0].athugasemd, linur[0].herbergi, linur[0].handskrad], ["Við sófann", "Stofa", false]);
  assert.deepEqual([linur[5].nafn, linur[5].handskrad], ["Lengja 2", true]);
  const f = flokka(linur);
  assert.deepEqual(f.map((x) => x.tegund), ["fjarstyring", "innstunga", "lengja", "annad"]);
  assert.equal(athygli(f[0].linur[0]), "Þarf nýja rafhlöðu, 1 × CR2032");
  assert.equal(athygli(sameina([], l.skrad)[1]), "Sést ekki á stöðinni núna");
  // Sama skeyti aftur, gamalt skeyti og röng gildi breyta engu.
  const fyrir = readFileSync(slod, "utf8");
  assert.equal((await sv({ teg: "eyda-taeki", id: "m1", nu: t, taeki: a.id })).ok, false);
  assert.equal((await m("eyda-taeki", a.id, { nu: t - 61_000 })).ok, false);
  for (const x of [null, "x", {}, { nafn: "a" }, { nafn: "a", tegund: "toString" }, { nafn: "a", tegund: "pera", id: "../x" }, { nafn: "a", tegund: "pera", herbergi: 7 }, { nafn: "a".repeat(61), tegund: "pera" }, { nafn: "a", tegund: "pera", id: "m:horfid" }]) {
    const r = await m("skra-taeki", x);
    assert.ok(!r.ok && r.villa, JSON.stringify(x));
  }
  assert.equal(readFileSync(slod, "utf8"), fyrir);
  assert.deepEqual((await m("skra-taeki", { ...tomt, id: "i:F1", nafn: "Aðalrofi", tegund: "fjarstyring" })).skrad.map((x) => x.id), [a.id], "tóm viðbót hverfur");
  assert.deepEqual((await m("eyda-taeki", a.id)).skrad, []);
  assert.equal((await m("eyda-taeki", a.id)).ok, true, "þegar farið");
  assert.deepEqual(readdirSync(mappa), ["bunadur.json", "bunadur.json.bak"]);
});

test("skemmd búnaðarskrá er aldrei skrifuð yfir og ljósin virka áfram", async () => {
  const slod = join(mkdtempSync(join(tmpdir(), "ljos-")), "bunadur.json"), sv = afgreidsla([gervi("IKEA", "i:")], Date.now, 200, bunadarskra(slod));
  for (const [n, skemmt] of ['{"taeki":[{"id":"m:1","naf', "", "[]", '{"taeki":[{"id":"m:1"}]}', '{"taeki":[],"stadir":{"i:1":{"x":"hér","y":2}}}'].entries()) {
    writeFileSync(slod, skemmt);
    const s = await sv({ teg: "lesa", id: "1" });
    assert.deepEqual([s.ok, s.skrad, s.ljos.length], [true, null, 1]);
    const r = await sv({ teg: "skra-taeki", id: `a${n}`, nu: Date.now(), taeki: { nafn: "Ný", tegund: "pera" } });
    assert.match(r.villa, /ólæsileg/);
    assert.equal((await sv({ teg: "eyda-taeki", id: `b${n}`, nu: Date.now(), taeki: "m:1" })).ok, false);
    assert.equal(readFileSync(slod, "utf8"), skemmt);
  }
});

test("búnaðarskrá tekur mest 200 tæki", () => {
  const slod = join(mkdtempSync(join(tmpdir(), "ljos-")), "bunadur.json"), eitt = (n) => ({ ...gildSkrad({ nafn: `T${n}`, tegund: "pera" }).gildi, id: `m:${n}` });
  writeFileSync(slod, JSON.stringify({ taeki: Array.from({ length: 200 }, (_, n) => eitt(n)) }));
  const s = bunadarskra(slod);
  assert.match(s.vista({ nafn: "Of mikið", tegund: "pera" }).villa, /full/);
  assert.equal(s.vista({ ...eitt(5), nafn: "Breytt" }).skrad[5].nafn, "Breytt");
});

test("herbergi: aðeins nákvæmlega sama herbergið er sameinað", () => {
  const l = (id, room, x = {}) => ({ id, name: id, room, on: false, bri: 50, reachable: true, color: "#fff", ...x });
  const h = herbergjalisti([l("1", "Living room", { on: true, bri: 20 }), l("2", "Stofa", { bri: 90 }), l("3", "Borðstofa"), l("4", "Sjónvarpsstofa"), l("5", "Svefnherbergi barna"), l("6", "Svefnherbergi "), l("7", "Gestabað"), l("8", "Bađ"), l("9", "Allt húsid"), l("10", undefined, { reachable: false })]);
  assert.deepEqual(h.map((x) => [x.heiti, x.ljos.map((y) => y.id).join()]), [["Stofa", "1,2"], ["Borðstofa", "3"], ["Svefnherbergi", "6"], ["Bað", "8"], ["Gestabað", "7"], ["Sjónvarpsstofa", "4"], ["Svefnherbergi barna", "5"], ["Annað", "9,10"]]);
  assert.deepEqual([h[0].bri, h[0].kveikt.length, h.at(-1).naest.length], [20, 1, 1]);
  assert.deepEqual(["Borðstofa", "Sjónvarpsstofa", "Allt húsid"].map(herbergiLykill), ["dining", "hol", undefined]);
});

const senustod = () => {
  const T = (id, deviceId, clickPattern) => ({ id, type: "controller", disabled: false, trigger: { deviceId, clickPattern } });
  const senur = [
    { id: "A", type: "userScene", info: { name: "Kvöld" }, actions: [{ deviceId: "L1" }], commands: [], triggers: [T("1", "S_1", "singlePress"), { id: "2", type: "app" }] },
    { id: "B", type: "userScene", info: { name: "Bjart" }, actions: [], commands: [], triggers: [T("3", "S_1", "doublePress")] },
    { id: "C", type: "userScene", info: { name: "Með hljóði" }, actions: [], commands: [{ id: "x" }], triggers: [] },
    { id: "V", type: "wakeUpScene", info: { name: "Vekjari" }, actions: [], commands: [], triggers: [] },
  ];
  const kall = [], a = { bilar: false };
  return { senur, kall, a, client: {
    devices: { list: async () => [{ id: "S_1", type: "controller", deviceType: "shortcutController" }, { id: "F", type: "controller", deviceType: "lightController" }] },
    scenes: { list: async () => structuredClone(senur), get: async ({ id }) => structuredClone(senur.find((x) => x.id === id)), update: async (s) => { kall.push(s.id); if (a.bilar) throw new Error("500"); Object.assign(senur.find((x) => x.id === s.id), structuredClone(s)); } },
  } };
};
const kveikjur = (senur) => senur.map((s) => s.triggers.filter((g) => g.type === "controller").map((g) => `${g.trigger.deviceId} ${g.trigger.clickPattern}`).join());

test("flýtitakki: ný sena tekur við af þeirri gömlu, annað í senunum er óbreytt", async () => {
  const { senur, kall, client, a } = senustod(), fyrir = structuredClone(senur), takki = "S_1";
  await veljaTakka(client, { takki, mynstur: "singlePress", sena: "B" });
  assert.deepEqual(kall, ["B", "A"], "nýja senan fyrst");
  assert.deepEqual(kveikjur(senur), ["", "S_1 doublePress,S_1 singlePress", "", ""]);
  assert.deepEqual(senur[0].triggers, [{ id: "2", type: "app" }], "aðrar kveikjur standa");
  for (const [n, s] of senur.entries()) assert.deepEqual([s.actions, s.info, s.type, s.commands], [fyrir[n].actions, fyrir[n].info, fyrir[n].type, fyrir[n].commands]);
  kall.length = 0;
  await veljaTakka(client, { takki, mynstur: "singlePress", sena: "B" });
  assert.deepEqual(kall, [], "sama val aftur breytir engu");
  await veljaTakka(client, { takki, mynstur: "singlePress", sena: "" });
  assert.deepEqual(kveikjur(senur), ["", "S_1 doublePress", "", ""]);
  for (const v of [{ takki: "F", mynstur: "singlePress", sena: "A" }, { takki, mynstur: "toString", sena: "A" }, { takki, mynstur: "longPress", sena: "V" }, { takki, mynstur: "longPress", sena: "x" }, { takki, mynstur: "longPress", sena: "C" }]) await assert.rejects(veljaTakka(client, v));
  // Óvirk kveikja stendur þar til senan er valin, og heldur þá dagavalinu sínu.
  senur[0].triggers.push({ id: "9", type: "controller", disabled: true, trigger: { deviceId: takki, clickPattern: "longPress", days: ["Sat"] } });
  await veljaTakka(client, { takki, mynstur: "longPress", sena: "B" });
  assert.equal(senur[0].triggers.at(-1).disabled, true);
  await veljaTakka(client, { takki, mynstur: "longPress", sena: "A" });
  assert.deepEqual([senur[0].triggers.at(-1).disabled, senur[0].triggers.at(-1).trigger.days], [false, ["Sat"]]);
  await veljaTakka(client, { takki, mynstur: "longPress", sena: "" });
  // Takki sem ræsir tvær senur: báðar sjást, og val á annarri lagar það.
  senur[3].triggers.push({ type: "controller", trigger: { deviceId: takki, clickPattern: "longPress" } });
  await assert.rejects(veljaTakka(client, { takki, mynstur: "longPress", sena: "A" }), /„Vekjari“ er aðeins/);
  senur[3].triggers = [];
  a.bilar = true;
  await assert.rejects(veljaTakka(client, { takki, mynstur: "longPress", sena: "A" }), /500/);
  assert.deepEqual(kveikjur(senur), ["", "S_1 doublePress", "", ""]);
});

test("brúin: takkaval og senur fara um sömu vörn og ljósin", async () => {
  let t = 1_000_000, n = 0, lesid = 0;
  const gert = [], i = gervi("IKEA", "i:", { taeki: async () => { lesid++; return [{ id: "S_1", nafn: "T", tegund: "fjarstyring" }]; }, senur: () => [{ id: "A", nafn: "Kvöld" }], veljaTakka: async (v) => { if (v.sena === "B") throw new Error("Senan fannst ekki"); gert.push(v); }, raesaSenu: async (s) => { gert.push(s); } });
  const sv = afgreidsla([gervi("Hue", "h:"), i], () => t, 200), m = (x) => sv({ id: `m${++n}`, nu: t, ...x });
  assert.deepEqual((await sv({ teg: "lesa", id: "0" })).senur, [{ id: "i:A", nafn: "Kvöld" }]);
  assert.equal((await m({ teg: "velja-takka", takki: "i:S_1", mynstur: "longPress", sena: "i:A" })).ok, true);
  assert.equal((await m({ teg: "velja-takka", takki: "i:S_1", mynstur: "longPress", sena: "" })).ok, true);
  await sv({ teg: "lesa", id: "0" });
  assert.equal(lesid, 2, "listinn er lesinn strax aftur eftir val");
  assert.equal((await m({ teg: "sena", sena: "i:A" })).ok, true);
  assert.deepEqual(gert, [{ takki: "S_1", mynstur: "longPress", sena: "A" }, { takki: "S_1", mynstur: "longPress", sena: "" }, "A"]);
  for (const x of [{ teg: "sena", sena: "" }, { teg: "sena", sena: "h:A" }, { teg: "sena", sena: "i:../x" }, { teg: "velja-takka", takki: "i:S_1", mynstur: 1, sena: "" }, { teg: "velja-takka", mynstur: "longPress", sena: "" }, { teg: "sena", sena: "i:A", nu: t - 61_000 }, { teg: "sena", sena: "i:A", id: "m1" }]) assert.equal((await m(x)).ok, false, JSON.stringify(x));
  assert.match((await m({ teg: "velja-takka", takki: "i:S_1", mynstur: "longPress", sena: "i:B" })).villa, /fannst ekki/);
  assert.equal(gert.length, 3);
});

test("innstunga: staðan fylgir ljósunum, skipunin fer um sömu vörn og aldrei með ljósunum", async () => {
  const P = (id, isOn, x = {}) => ({ id, type: "outlet", attributes: { isOn }, ...x }), L = { id: "L", type: "light", attributes: { isOn: true }, isReachable: true };
  const listi = [P("P1", true), P("P2", false), P("P3", true, { isHidden: true }), L];
  assert.deepEqual([...innstungustada(listi)], [["P1", true], ["P2", false]]);
  assert.deepEqual((await ljosalisti(null, listi)).map((x) => x.id), ["L"], "innstunga telst aldrei sem ljós");
  let t = 1_000_000, n = 0, bilar = false;
  const on = new Map([["P1", true]]), gert = [];
  const i = gervi("IKEA", "i:", { taeki: async () => [{ id: "P1", nafn: "Kaffivél", tegund: "innstunga" }, { id: "F", nafn: "Rofi", tegund: "fjarstyring" }], innstungur: () => on, innstunga: async (id, v) => { if (bilar) throw new Error("dautt"); gert.push([id, v]); on.set(id, v); } });
  const sv = afgreidsla([i, gervi("Hue", "h:")], () => t, 200), m = (x) => sv({ teg: "innstunga", id: `m${++n}`, nu: t, ...x }), lesa = async () => (await sv({ teg: "lesa", id: "0" })).taeki;
  assert.deepEqual((await lesa()).map((x) => x.kveikt), [true, undefined]);
  assert.equal((await m({ taeki: "i:P1", on: false })).ok, true);
  assert.equal((await lesa())[0].kveikt, false, "nýja staðan sést strax, ekki eftir mínútu");
  for (const x of [{ taeki: "i:P1" }, { taeki: "i:P1", on: "já" }, { on: true }, { taeki: "h:1", on: true }, { taeki: "m:1", on: true }, { taeki: "i:../x", on: true }, { taeki: "i:P1", on: true, nu: t - 61_000 }, { taeki: "i:P1", on: true, id: "m1" }]) assert.equal((await m(x)).ok, false, JSON.stringify(x));
  bilar = true;
  assert.equal((await m({ taeki: "i:P1", on: true })).villa, "Innstungan svarar ekki");
  assert.deepEqual([gert, i.kall], [[["P1", false]], []]);
});

test("flýtitakki: tvö völ í einu skrifa ekki hvort yfir annað", async () => {
  const { senur, client } = senustod(), takki = "S_1", hratt = client.scenes.update;
  client.scenes.update = async (s) => { await new Promise((r) => setTimeout(r, 40)); return hratt(s); };
  const velja = bidrod((v, haett) => veljaTakka(client, v, haett));
  const fyrra = velja({ takki, mynstur: "singlePress", sena: "B" });
  await new Promise((r) => setTimeout(r, 15));
  await Promise.all([fyrra, velja({ takki, mynstur: "longPress", sena: "A" })]);
  assert.deepEqual(kveikjur(senur), ["S_1 longPress", "S_1 doublePress,S_1 singlePress", "", ""]);
});

test("flýtitakki: hæg stöð, síminn hættir að bíða og velur aftur", async () => {
  const { senur, client, kall } = senustod(), takki = "S_1", hratt = client.scenes.update;
  let haegt = 450;
  client.scenes.update = async (s) => { const ms = haegt; haegt = 0; await new Promise((r) => setTimeout(r, ms)); return hratt(s); };
  const velja = bidrod((v, haett) => veljaTakka(client, v, haett), 300);
  await assert.rejects(velja({ takki, mynstur: "singlePress", sena: "B" }), /svarar ekki/);
  const seinna = velja({ takki, mynstur: "singlePress", sena: "" });
  await new Promise((r) => setTimeout(r, 210)); // fyrra skrifið er nú komið í gegn
  senur[0].actions = [{ deviceId: "L1", attributes: { lightLevel: 77 } }]; // breytt í IKEA-appinu á meðan
  await seinna;
  assert.deepEqual(kveikjur(senur), ["", "S_1 doublePress", "", ""]);
  assert.equal(senur[0].actions[0].attributes.lightLevel, 77);
  assert.deepEqual(kall, ["B", "A", "B"], "hætt var við seinna skrifið í fyrra valinu");
});

test("takkaval sýnir allar senur sem gilda, og lestur frá því fyrir breytingu er hunsaður", async () => {
  const { senur } = senustod(), S = { id: "S_1", type: "controller", deviceType: "shortcutController", attributes: {} };
  senur[3].triggers.push({ type: "controller", trigger: { deviceId: "S_1", clickPattern: "singlePress" } });
  assert.deepEqual(taekiUrStod([S], senur)[0].takkar.map((x) => x.senur.map((s) => s.nafn).join("+")), ["Kvöld+Vekjari", "Bjart", ""]);
  let t = 1_000_000, leysa, val = "gamalt", n = 0;
  const i = gervi("IKEA", "i:", { taeki: () => { const v = [{ id: "S_1", nafn: val, tegund: "fjarstyring" }]; return ++n === 2 ? new Promise((ok) => { leysa = () => ok(v); }) : Promise.resolve(v); }, veljaTakka: async () => { val = "nytt"; } });
  const sv = afgreidsla([i], () => t, 500), lesa = () => sv({ teg: "lesa", id: "0" });
  await lesa(); t += 61_000; await lesa(); // annar lesturinn hangir
  await sv({ teg: "velja-takka", id: "v", nu: t, takki: "i:S_1", mynstur: "longPress", sena: "" });
  const nu = lesa();
  leysa();
  assert.equal((await nu).taeki[0].nafn, "nytt");
  t += 1000;
  assert.equal((await lesa()).taeki[0].nafn, "nytt");
});

test("staðir ljósa: geymdir við hlið búnaðarins og hvorugt skrifar yfir hitt", async () => {
  let n = 0;
  const slod = join(mkdtempSync(join(tmpdir(), "ljos-")), "bunadur.json"), sv = afgreidsla([gervi("IKEA", "i:")], Date.now, 200, bunadarskra(slod));
  const m = (teg, x) => sv({ teg, id: `s${++n}`, nu: Date.now(), ...x });
  assert.deepEqual((await m("lesa")).stadir, {});
  assert.deepEqual((await m("stadir", { stadir: { "i:a": { x: 10.4, y: 20 }, "h:1": { x: 1, y: 2, auka: "x" } } })).stadir, { "i:a": { x: 10, y: 20 }, "h:1": { x: 1, y: 2 } });
  await m("skra-taeki", { taeki: { nafn: "Lengja", tegund: "lengja" } });
  assert.deepEqual((await m("stadir", { stadir: { "h:1": null } })).stadir, { "i:a": { x: 10, y: 20 } });
  const fyrir = readFileSync(slod, "utf8"), l = await m("lesa");
  assert.deepEqual([l.skrad.length, l.stadir], [1, { "i:a": { x: 10, y: 20 } }]);
  for (const x of [null, [], {}, { "i:a": {} }, { "i:a": { x: "1", y: 2 } }, { "i:a": { x: 1, y: NaN } }, { "i:a": { x: 1, y: 9999 } }, { "x:a": { x: 1, y: 2 } }, { "i:a": undefined }]) assert.equal((await m("stadir", { stadir: x })).ok, false, JSON.stringify(x));
  assert.equal((await m("stadir", { stadir: { "i:a": null }, nu: Date.now() - 61_000 })).ok, false);
  assert.equal(readFileSync(slod, "utf8"), fyrir);
});

test("staðir ljósa: mest 200 samtals og full skrá læsist ekki", () => {
  const s = bunadarskra(join(mkdtempSync(join(tmpdir(), "ljos-")), "bunadur.json")), hopur = (fra, til) => Object.fromEntries(Array.from({ length: til - fra }, (_, n) => [`i:${fra + n}`, { x: n, y: n }]));
  assert.equal(Object.keys(s.setjaStadi(hopur(0, 150)).stadir).length, 150);
  assert.match(s.setjaStadi(hopur(150, 250)).villa ?? "", /200/);
  assert.equal(Object.keys(s.stadir()).length, 150);
  assert.equal(Object.keys(s.setjaStadi({ "i:0": null, "i:1": { x: 7, y: 7 } }).stadir).length, 149);
});

test("teikningin kemur í hlutum og ný skrá tekur við af þeirri gömlu", async () => {
  const slod = join(mkdtempSync(join(tmpdir(), "ljos-")), "teikning.json"), sv = afgreidsla([gervi("IKEA", "i:")], Date.now, 200, null, teikningaskra(slod));
  const lesa = async () => (await sv({ teg: "lesa", id: "l" })).teikning;
  assert.equal(await lesa(), undefined, "engin teikning");
  const allt = JSON.stringify({ mynd: "ö".repeat(130_000) });
  writeFileSync(slod, allt);
  const utgafa = await lesa(), hluti = (n, u = utgafa) => sv({ teg: "teikning", id: "t", utgafa: u, hluti: n }), r = [await hluti(0), await hluti(1), await hluti(2)];
  assert.match(utgafa, /^[0-9a-f]{16}$/);
  assert.deepEqual([r[0].hlutar, r.map((x) => x.hluti).join("") === allt], [3, true]);
  for (const x of [await hluti(3), await hluti(-1), await hluti(0.5), await hluti("0"), await hluti(0, "annad")]) assert.equal(x.ok, false);
  writeFileSync(slod, "{}  ");
  assert.notEqual(await lesa(), utgafa);
  writeFileSync(slod, '{"my');
  assert.equal(await lesa(), undefined, "hálfskrifuð skrá er ekki send");
});

test("ljós telst í því rými sem það er í á teikningunni", () => {
  const hus = [{ key: "stofa", nafn: "Stofa", p: [[50, 0], [100, 0], [100, 100], [80, 100], [80, 50], [50, 50]] }, { key: "hol", nafn: "Hol", p: [[0, 50], [80, 50], [80, 100], [0, 100]] }];
  assert.deepEqual([[60, 20], [60, 70], [90, 90], [5, 5]].map(([x, y]) => herbergiVid(hus, x, y)?.key), ["stofa", "hol", "stofa", undefined]);
  const skahorn = [{ key: "ris", nafn: "Ris", p: [[0, 0], [100, 0], [0, 100]] }]; // skáveggur
  assert.deepEqual([[10, 20], [90, 80]].map(([x, y]) => herbergiVid(skahorn, x, y)?.key), ["ris", undefined]);
  assert.equal(herbergiEftirStad("Living room", hus[1]), "Hol");
  assert.equal(herbergiEftirStad("Dining room", hus[0]), "Dining room", "borðstofan er hluti stofunnar á teikningunni");
  assert.equal(herbergiEftirStad("Living room"), "Living room");
  assert.deepEqual(herbergjalisti([{ id: "1", room: "Hol" }, { id: "2", room: "Living room" }, { id: "3", room: "Eldhus" }].map((l) => ({ reachable: true, on: false, bri: 1, ...l }))).map((h) => h.heiti), ["Stofa", "Hol", "Eldhús"]);
});

// Mælt á ljósakrónunni 02.01.2027: tónn sem kemur á eftir birtu stöðvar dimminguna þar sem hún er stödd (50 til 63% í stað 1%),
// og birta sem kemur innan við 100 ms á eftir tóninum týnist hjá sumum perum.
function trogStod(perur) {
  const s = new Map(perur.map((id) => [id, { bri: 70, k: 4000, tonnKl: -1e9 }])), set = (ids, a) => { for (const id of ids) { const x = s.get(id);
    if (a.colorTemperature) { if (x.dimmir) { clearTimeout(x.dimmir); x.dimmir = null; x.bri = 55; } x.k = a.colorTemperature; x.tonnKl = performance.now(); }
    if (a.lightLevel && performance.now() - x.tonnKl > 100) x.dimmir = setTimeout(() => { x.bri = a.lightLevel; x.dimmir = null; }, 200); } };
  return { s, lights: { setIsOn: async () => {}, get: async () => ({ attributes: {} }), setLightLevel: async ({ id, lightLevel }) => set([id], { lightLevel }), setLightTemperature: async ({ id, colorTemperature }) => set([id], { colorTemperature }), setLightColor: async ({ id }) => set([id], { colorTemperature: 1 }) }, rooms: { setAttributes: async ({ attributes }) => set(perur, attributes) } };
}
for (const [heiti, naest] of [["herbergi í heilu lagi", ["a", "b"]], ["ein pera af tveimur", ["a"]]]) test(`birta og tónn saman: ${heiti} endar í réttri birtu`, async () => {
  const c = trogStod(["a", "b"]), list = ["a", "b"].map((id) => ({ id, type: "light", isReachable: true, room: { id: "r" }, attributes: {} }));
  await sendaSkipanir(c, hopaskipanir(list, naest.map((id) => [id, { on: true, bri: 1, white: "warm" }])));
  await new Promise((r) => setTimeout(r, 300));
  for (const id of naest) assert.deepEqual([c.s.get(id).bri, c.s.get(id).k], [1, 2700]);
});
test("birta og tónn saman á einu ljósi: birtan gildir", async () => {
  const c = trogStod(["a"]); await stilla(c, "a", { on: true, bri: 1, white: "warm" }); await new Promise((r) => setTimeout(r, 300)); assert.equal(c.s.get("a").bri, 1);
  await stilla(c, "a", { bri: 7, color: "#ff0000" }); await new Promise((r) => setTimeout(r, 300)); assert.equal(c.s.get("a").bri, 7);
});
test("skipanir sem er hætt við á leiðinni stöðvast, og villa segir hvort eitthvað tókst", async () => {
  const c = trogStod(["a", "b"]), kall = []; c.lights.setIsOn = async ({ id }) => void kall.push(id); let haett = false;
  const p = sendaSkipanir(c, [["ljos", "a", { on: true }], ["ljos", "a", { white: "warm" }], ["ljos", "a", { bri: 1 }]], () => haett); await new Promise((r) => setTimeout(r, 50)); haett = true; await p;
  await new Promise((r) => setTimeout(r, 300)); assert.deepEqual([kall, c.s.get("a").bri], [["a"], 70]);
  c.lights.setIsOn = async ({ id }) => { if (id === "a") throw new Error("nei"); };
  await assert.rejects(sendaSkipanir(c, [["ljos", "a", { on: true }], ["ljos", "b", { on: true }]]), (e) => e.hluti === true); await assert.rejects(sendaSkipanir(c, [["ljos", "a", { on: true }]]), (e) => e.hluti === false);
});
test("síðan fær að vita þegar ljósin svara ekki, og partýlitir vistast ekki sem stemning", async () => {
  const { k, ljos, senda } = medStemningum(); await senda("stemning", { stemning: "party" });
  const v = await senda("vista-stemningu", { stemning: { id: "s:1", nafn: "Bíó", ny: true }, nuna: true }); assert.deepEqual([v.ok, /Partý er í gangi/.test(v.villa)], [false, true]);
  const listi = k.listi; k.listi = async () => { throw new Error("dautt"); }; assert.deepEqual([(await senda("stoppa")).villa, (await senda("stemning", { stemning: "kosy" })).villa], ["Ljósin svara ekki", "Ljósin svara ekki"]);
  k.listi = listi; assert.equal((await senda("stemning", { stemning: "kosy" })).ok, true); assert.equal(ljos[0].bri, 40);
});
test("pera sem hangir tefur hinar aðeins einu sinni, og skipunin telst hafa tekist að hluta", async () => {
  const c = trogStod(["a", "b"]), t0 = performance.now(); let kall = 0; c.lights.setIsOn = ({ id }) => (id === "a" ? (kall++, new Promise(() => {})) : Promise.resolve()); const f = c.lights.setLightTemperature; c.lights.setLightTemperature = (x) => { if (x.id === "a") kall++; return f(x); };
  const par = ["a", "b"].flatMap((id) => [["ljos", id, { on: true }], ["ljos", id, { white: "warm" }], ["ljos", id, { bri: 1 }]]);
  await assert.rejects(sendaSkipanir(c, par, undefined, 100), (e) => e.hluti === true); await new Promise((r) => setTimeout(r, 250)); assert.deepEqual([kall, c.s.get("b").bri], [1, 1]); assert.ok(performance.now() - t0 < 1500);
  await assert.rejects(sendaSkipanir(c, par.slice(0, 3), undefined, 50), (e) => e.hluti === false, "ein pera sem svarar engu er ekki að hluta");
});
test("pera sem hafnar tóni fær samt birtuna", async () => {
  const c = trogStod(["a"]); c.lights.setLightTemperature = async () => { throw new Error("kann ekki tón"); };
  await assert.rejects(sendaSkipanir(c, [["ljos", "a", { white: "warm" }], ["ljos", "a", { bri: 1 }]]), (e) => e.hluti === true); await new Promise((r) => setTimeout(r, 250)); assert.equal(c.s.get("a").bri, 1);
});
