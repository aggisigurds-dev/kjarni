// Heimabrúin: tengir öll ljósakerfin heima við /ljos. Tölvan hringir sjálf út, svo ekkert er opnað inn á heimanetið
// og hvorki þarf göng (tunnel) né lykla í Vercel. Skeytin eru dulkóðuð, sjá apps/slokkvitaeki/app/ljos/ras.ts.
//
//   node heimabru.mjs              keyrir brúna
//   node heimabru.mjs --vakta      keyrir hana og ræsir aftur ef hún stöðvast (notað af verkáætlun Windows)
//   node heimabru.mjs --samthykkja <kóði>      tengir símann sem sýnir þennan kóða á /ljos
//   node heimabru.mjs --opna       opnar /ljos tengda í vafra þessarar tölvu
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, renameSync, statSync } from "node:fs";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { erLykill, hreinnKodi, iTexta, loka, lyklarUr, nyrKodi, opna, PORUN_RAS, svarVidBeidni } from "../../apps/slokkvitaeki/app/ljos/ras.ts";
import { SUPABASE_KEY, SUPABASE_URL } from "../../apps/slokkvitaeki/app/lib/supabase.ts";
import { bunadarskra } from "./bunadarskra.mjs";
import { hueKerfi } from "./hue.mjs";
import { ikeaKerfi } from "./ikea.mjs";
import { luminusKerfi } from "./luminus.mjs";
import { rofi } from "./rofi.mjs";
import { innanTima, stillingar } from "./sameiginlegt.mjs";
import { stemningaskra } from "./stemningaskra.mjs";
import { INNBYGGDAR, SJALFGEFINN_ROFI, yfirlit } from "../../apps/slokkvitaeki/app/ljos/stemning.ts";

const MAPPA = fileURLToPath(new URL(".", import.meta.url));
const bida = (ms) => new Promise((r) => setTimeout(r, ms));
const GLUGGI_MS = 60_000; // hve gömul skipun má vera
const HLUTI = 60_000; // stafir af teikningunni í hverju skeyti, vel undir hámarki rásarinnar

// Teikningin af húsinu (teikning.json, í .gitignore). Lesin aftur þegar skránni er skipt út.
export function teikningaskra(slod) {
  let t = null;
  return () => {
    try {
      const texti = readFileSync(slod, "utf8"); // tímastimpill dugar ekki: tvær vistanir geta fengið þann sama
      if (t?.texti !== texti) { JSON.parse(texti); t = { texti, utgafa: createHash("sha256").update(texti).digest("hex").slice(0, 16) }; }
      return t;
    } catch (e) {
      if (e?.code !== "ENOENT") console.error(`teikning: ${e?.message ?? e}`);
      return null;
    }
  };
}

export function gildBreyting(b) {
  const s = {};
  if (typeof b?.on === "boolean") s.on = b.on;
  if (typeof b?.bri === "number" && Number.isFinite(b.bri)) { s.bri = Math.min(100, Math.max(1, Math.round(b.bri))); s.on ??= true; }
  if (typeof b?.color === "string" && /^#[0-9a-fA-F]{6}$/.test(b.color)) { s.color = b.color; s.on = true; }
  if (["candle", "warm", "neutral", "cool"].includes(b?.white)) { s.white = b.white; s.on = true; }
  return Object.keys(s).length ? s : null;
}

// Svarar skeytum. Aðskilið frá netinu svo hægt sé að prófa það eitt og sér.
export function afgreidsla(kerfi, nuna = Date.now, hamark = 8000, skra = null, teikning = () => null, stemn = null) { // síminn bíður í 12 s
  const sed = new Map(), tk = new Map();
  let geymt = null, parar = false;
  const saekja = async () => {
    const ljos = [];
    const stada = await Promise.all(kerfi.map(async (k) => {
      if (!k.tengt()) return { heiti: k.heiti, stada: "otengt", fjoldi: 0 };
      try {
        const l = await innanTima(k.listi(), hamark);
        ljos.push(...l.map((x) => ({ ...x, id: k.forskeyti + x.id, room: x.room ?? undefined })).map((x) => stemn?.rofi.yfir(x) ?? x));
        return { heiti: k.heiti, stada: "tengt", fjoldi: l.length };
      } catch (e) {
        console.error(`${k.heiti}: ${e?.message ?? e}`);
        return { heiti: k.heiti, stada: "naest-ekki", fjoldi: 0 };
      }
    }));
    return { ljos, kerfi: stada };
  };
  // Fjarstýringar og annar búnaður breytist sjaldan: sótt á mínútu fresti til hliðar, svo ljósin bíði ekki eftir því.
  const taekjalisti = async () => {
    const sott = kerfi.filter((k) => k.taeki).map((k) => {
      if (!k.tengt()) return void tk.delete(k.forskeyti);
      const g = tk.get(k.forskeyti) ?? { t: -Infinity, v: null, p: null, kyn: 0 };
      tk.set(k.forskeyti, g);
      if (!g.p && nuna() - g.t >= 60_000) {
        g.t = nuna();
        const kyn = g.kyn; // lestur sem byrjaði fyrir breytingu á takka er úreltur
        const p = innanTima(k.taeki(), hamark).then((v) => { if (g.kyn === kyn) { g.v = v; g.ferskt = false; } }, (e) => {
          console.error(`${k.heiti}, búnaður: ${e?.message ?? e}`);
          g.v = g.v?.map((x) => ({ ...x, naest: undefined })) ?? null; // rafhlaðan stendur, sambandið er óvíst
        }).finally(() => { if (g.p === p) g.p = null; });
        g.p = p;
      }
      return g.v && !g.ferskt ? undefined : g.p;
    });
    await innanTima(Promise.all(sott), Math.min(hamark, 1500)).catch(() => {});
    return {
      taeki: kerfi.flatMap((k) => (tk.get(k.forskeyti)?.v ?? []).map((x) => ({ ...x, id: k.forskeyti + x.id, kerfi: k.heiti }))),
      senur: kerfi.flatMap((k) => (k.senur?.() ?? []).map((x) => ({ ...x, id: k.forskeyti + x.id }))),
      olesid: kerfi.filter((k) => tk.has(k.forskeyti) && !tk.get(k.forskeyti).v).map((k) => k.heiti), // ekki það sama og „engin tæki“
    };
  };
  // Rofinn á innstungu fylgir ljósalestrinum, annað um hana er allt að mínútu gamalt.
  const medRofa = (x) => {
    const kveikt = kerfi.find((k) => x.id.startsWith(k.forskeyti))?.innstungur?.().get(x.id.slice(2));
    return kveikt === undefined ? x : { ...x, kveikt };
  };
  const skrad = () => { try { return { skrad: skra.listi(), stadir: skra.stadir() }; } catch (e) { console.error(`búnaðarskrá: ${e?.message ?? e}`); return { skrad: null }; } };
  const stemningar = ({ stemningar: l, rofi }) => ({ stemningar: l.map(yfirlit), rofi });
  // Stemningar, val á rofanum og nöfn sem voru gefin á síðunni. Sé skráin ólæsileg virka ljósin samt.
  const medStemningum = (s) => {
    if (!stemn) return s;
    let x = null;
    try { x = stemn.skra.lesa(); } catch (e) { console.error(`stemningar: ${e?.message ?? e}`); }
    const nafn = (id, annars) => x?.nofn[id] ?? annars;
    return { ...s, ljos: s.ljos.map((l) => ({ ...l, name: nafn(l.id, l.name) })), taeki: s.taeki.map((y) => ({ ...y, nafn: nafn(y.id, y.nafn) })), ...(x ? stemningar(x) : { stemningar: null, rofi: SJALFGEFINN_ROFI }), hreyfing: stemn.rofi.hreyfing() };
  };
  const STEMNINGASKEYTI = {
    stemning: async (m) => { const r = await stemn.rofi.stemning(m.stemning); return r ? {} : { villa: r === false ? "Stemningin er ekki lengur til" : "Ljósin svara ekki" }; },
    stoppa: async () => ((await stemn.rofi.stoppa()) ? {} : { villa: "Ljósin svara ekki" }),
    // Ljósin koma héðan en ekki úr símanum: `nuna` tekur þau eins og þau eru, annars halda þau sér og aðeins nafnið breytist.
    // Ljós sem næst ekki í núna heldur því sem stemningin sagði um það.
    "vista-stemningu": async ({ stemning: s, nuna: takaNuna }) => {
      const hreyfing = takaNuna === true && INNBYGGDAR.find((x) => x.id === stemn.rofi.hreyfing());
      if (hreyfing) return { villa: `${hreyfing.nafn} er í gangi. Stoppaðu það fyrst.` };
      const gomul = stemn.skra.lesa().stemningar.find((x) => x.id === s?.id)?.ljos, ljos = takaNuna === true ? { ...gomul, ...(await stemn.rofi.nuverandi()) } : gomul ?? (await stemn.rofi.innihald(s?.id));
      return ljos ? stemn.skra.vista({ id: s?.id, nafn: s?.nafn, ny: s?.ny, ljos }) : { villa: "Stemningin er ekki lengur til" };
    },
    "eyda-stemningu": async (m) => stemn.skra.eyda(m.stemning),
    "stilla-rofa": async (m) => stemn.skra.rofi(m.rofi),
    nefna: async (m) => stemn.skra.nefna(m.taeki, m.nafn),
  };
  // Margir símar í einu deila sama svari í tæpa sekúndu, svo stöðvarnar fái ekki of margar fyrirspurnir.
  const stada = () => {
    if (!geymt || nuna() - geymt.t > 900) geymt = { t: nuna(), p: Promise.all([saekja(), taekjalisti()]).then(([s, b]) => ({ ...s, ...b, taeki: b.taeki.map(medRofa) })) };
    return geymt.p;
  };
  return async function svara(m) {
    if (!m || typeof m.id !== "string" || m.id.length > 64) return null;
    if (m.teg === "lesa") return { teg: "svar", id: m.id, nu: nuna(), ok: true, ...medStemningum(await stada()), ...(skra ? skrad() : {}), teikning: teikning()?.utgafa };
    if (m.teg === "teikning") {
      const t = teikning(), n = m.hluti;
      if (!t || t.utgafa !== m.utgafa || !Number.isInteger(n) || n < 0 || n * HLUTI >= t.texti.length) return { teg: "svar", id: m.id, nu: nuna(), ok: false, villa: "Teikningin fannst ekki" };
      return { teg: "svar", id: m.id, nu: nuna(), ok: true, hluti: t.texti.slice(n * HLUTI, (n + 1) * HLUTI), hlutar: Math.ceil(t.texti.length / HLUTI) };
    }
    // Allt sem breytir einhverju þarf að vera nýtt og má aðeins gerast einu sinni.
    for (const [id, t] of sed) if (nuna() - t > GLUGGI_MS * 3) sed.delete(id);
    if (typeof m.nu !== "number" || Math.abs(nuna() - m.nu) > GLUGGI_MS || sed.has(m.id)) return { teg: "svar", id: m.id, nu: nuna(), ok: false, villa: "Skipunin rann út. Reyndu aftur." };
    sed.set(m.id, nuna());
    if (m.teg === "breyta") {
      const b = gildBreyting(m.breyting);
      const ids = Array.isArray(m.ids) ? [...new Set(m.ids.filter((i) => typeof i === "string" && /^[ihl]:[\w-]{1,80}$/.test(i)))].slice(0, 100) : [];
      if (!b || !ids.length) return { teg: "svar", id: m.id, nu: nuna(), ok: false, villa: "Ekkert að breyta" };
      const r = await Promise.allSettled(ids.map(async (i) => {
        const k = kerfi.find((x) => i.startsWith(x.forskeyti) && x.tengt());
        if (!k) throw new Error("kerfið er ótengt");
        return k.stilla(i.slice(2), b);
      }));
      const mistokst = ids.filter((_, n) => r[n].status === "rejected");
      r.forEach((x, n) => x.status === "rejected" && console.error(`${ids[n].slice(0, 8)}…: ${x.reason?.message ?? x.reason}`));
      geymt = null;
      return { teg: "svar", id: m.id, nu: nuna(), ok: mistokst.length < ids.length, mistokst, ...(mistokst.length === ids.length ? { villa: "Ljósin svara ekki" } : {}) };
    }
    if (stemn && Object.hasOwn(STEMNINGASKEYTI, m.teg)) {
      try {
        const r = (await STEMNINGASKEYTI[m.teg](m)) ?? {};
        return { teg: "svar", id: m.id, nu: nuna(), ok: !r.villa, ...(r.villa ? { villa: r.villa } : r.stemningar ? stemningar(r) : {}) };
      } catch (e) {
        console.error(`${m.teg}: ${e?.message ?? e}`);
        return { teg: "svar", id: m.id, nu: nuna(), ok: false, villa: "Stemningaskráin í heimatölvunni er ólæsileg. Ekkert var vistað." };
      } finally {
        geymt = null;
      }
    }
    if (skra && ["skra-taeki", "eyda-taeki", "stadir"].includes(m.teg)) {
      try {
        const r = m.teg === "stadir" ? skra.setjaStadi(m.stadir) : m.teg === "skra-taeki" ? skra.vista(m.taeki) : skra.eyda(m.taeki);
        return { teg: "svar", id: m.id, nu: nuna(), ok: !r.villa, ...r };
      } catch (e) {
        console.error(`búnaðarskrá: ${e?.message ?? e}`);
        return { teg: "svar", id: m.id, nu: nuna(), ok: false, villa: "Búnaðarskráin í heimatölvunni er ólæsileg. Ekkert var vistað." };
      }
    }
    if (m.teg === "innstunga") {
      const id = typeof m.taeki === "string" && /^[ih]:[\w-]{1,80}$/.test(m.taeki) ? m.taeki : "", k = kerfi.find((x) => id.startsWith(x.forskeyti) && x.innstunga && x.tengt());
      if (!k || typeof m.on !== "boolean") return { teg: "svar", id: m.id, nu: nuna(), ok: false, villa: "Ógilt val" };
      try {
        await k.innstunga(id.slice(2), m.on);
        return { teg: "svar", id: m.id, nu: nuna(), ok: true };
      } catch (e) {
        console.error(`innstunga: ${e?.message ?? e}`);
        return { teg: "svar", id: m.id, nu: nuna(), ok: false, villa: "Innstungan svarar ekki" };
      } finally {
        geymt = null;
      }
    }
    if (m.teg === "velja-takka" || m.teg === "sena") {
      const k = kerfi.find((x) => x.veljaTakka && x.tengt()), id = (x) => (typeof x === "string" && /^i:[\w-]{1,80}$/.test(x) ? x.slice(2) : null);
      const takki = id(m.takki), sena = m.sena === "" && m.teg === "velja-takka" ? "" : id(m.sena);
      if (!k || sena === null || (m.teg === "velja-takka" && (!takki || typeof m.mynstur !== "string"))) return { teg: "svar", id: m.id, nu: nuna(), ok: false, villa: "Ógilt val" };
      try {
        if (m.teg === "sena") await k.raesaSenu(sena);
        else await k.veljaTakka({ takki, mynstur: m.mynstur, sena });
      } catch (e) {
        console.error(`${m.teg}: ${e?.message ?? e}`);
        return { teg: "svar", id: m.id, nu: nuna(), ok: false, villa: m.teg === "sena" ? "Senan fór ekki í gang" : e?.message ?? "Stöðin svarar ekki" };
      } finally {
        geymt = null;
        const g = tk.get(k.forskeyti);
        if (g && m.teg === "velja-takka") { g.t = -Infinity; g.p = null; g.kyn++; g.ferskt = true; }
      }
      return { teg: "svar", id: m.id, nu: nuna(), ok: true };
    }
    if (m.teg === "para-hue") {
      const hue = kerfi.find((k) => k.heiti === "Hue");
      if (parar || !hue) return { teg: "svar", id: m.id, nu: nuna(), ok: false, villa: "Leit er þegar í gangi" };
      parar = true;
      try {
        const ok = await hue.para();
        geymt = null;
        tk.delete(hue.forskeyti);
        return { teg: "svar", id: m.id, nu: nuna(), ok, ...(ok ? {} : { villa: "Það var ekki ýtt á takkann á Hue-brúnni. Reyndu aftur." }) };
      } catch (e) {
        return { teg: "svar", id: m.id, nu: nuna(), ok: false, villa: e?.message ?? "Hue svarar ekki" };
      } finally {
        parar = false;
      }
    }
    return null;
  };
}

/** Kerfin eins og síðan notar þau: það sem er stillt þar gildir framar því sem rofinn bað um rétt á undan. */
export const medRofa = (kerfi, r) => kerfi.map((k) => ({
  ...k,
  async stilla(id, b) {
    await r.handvirkt(k.forskeyti + id, b); // partý sem er í gangi klárar skrefið sitt fyrst
    try { return await k.stilla(id, b); } catch (e) { r.handvirkt(k.forskeyti + id); throw e; }
  },
  ...(k.raesaSenu ? { raesaSenu: async (id) => { await r.handvirkt(); return k.raesaSenu(id); } } : {}),
}));

const tenging = () => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

export async function keyra(heimilislykill, kerfi, skra = null, teikning = undefined, stemn = null) {
  const { ras, aes } = await lyklarUr(heimilislykill);
  const svara = afgreidsla(kerfi, Date.now, 8000, skra, teikning, stemn);
  const c = tenging().channel(ras, { config: { broadcast: { ack: true, self: false } } });
  let tengd = 0;
  c.on("broadcast", { event: "simi" }, async ({ payload }) => {
    const m = await opna(aes, "simi", payload ?? {});
    if (!m) return;
    try {
      const s = await svara(m);
      if (s) await c.send({ type: "broadcast", event: "heima", payload: await loka(aes, "heima", s) });
    } catch (e) {
      console.error("svar barst ekki:", e?.message ?? e);
    }
  });
  c.subscribe((s) => { tengd = s === "SUBSCRIBED" ? Infinity : tengd === Infinity ? Date.now() : tengd; if (s === "SUBSCRIBED") console.log("tengd við rásina"); });
  const byrjun = Date.now();
  // Náist rásin ekki aftur innan tveggja mínútna hættir ferlið og --vakta ræsir það hreint.
  return new Promise((_, nei) => setInterval(() => {
    if (tengd !== Infinity && Date.now() - Math.max(tengd, byrjun) > 120_000) nei(new Error("rásin náðist ekki"));
  }, 10_000));
}

export async function samthykkja(heimilislykill, kodi, ms) {
  const c = tenging().channel(PORUN_RAS, { config: { broadcast: { ack: true } } });
  const buid = new Promise((ok) => {
    c.on("broadcast", { event: "beidni" }, async ({ payload }) => {
      try {
        const s = await svarVidBeidni(heimilislykill, kodi, payload);
        // Mistakist sendingin reynir síminn aftur eftir þrjár sekúndur.
        if (s && (await c.send({ type: "broadcast", event: "lykill", payload: s })) === "ok") ok(true);
      } catch {}
    });
  });
  c.subscribe();
  const r = await Promise.race([buid, bida(ms).then(() => false)]);
  if (r) await bida(1500);
  return r;
}

async function adal() {
  const [hvad, gildi] = process.argv.slice(2);
  const still = stillingar(MAPPA + ".env");
  if (!erLykill(still.lesa("LJOS_LYKILL"))) still.vista("LJOS_LYKILL", iTexta(crypto.getRandomValues(new Uint8Array(32))));
  const lykill = still.lesa("LJOS_LYKILL");

  if (hvad === "--samthykkja") {
    const k = hreinnKodi(gildi ?? "");
    if (!k) throw new Error("Kóðinn er 16 stafir, eins og hann stendur í símanum");
    console.log(`Bíð eftir símanum með kóðann ${k} …`);
    const ok = await samthykkja(lykill, k, 20 * 60_000);
    console.log(ok ? "Síminn er tengdur." : "Síminn kom ekki fram.");
    process.exit(ok ? 0 : 2);
  }
  if (hvad === "--opna") {
    const kodi = nyrKodi(), slod = `https://kjarni.vercel.app/ljos#p=${kodi}`; // einnota, lykillinn er ekki í slóðinni
    const chrome = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"].find((x) => existsSync(x));
    if (!chrome) throw new Error("Chrome fannst ekki");
    spawn(chrome, [`--app=${slod}`, "--window-size=520,900"], { detached: true, stdio: "ignore" }).unref();
    const ok = await samthykkja(lykill, kodi, 90_000);
    console.log(ok ? "Vafrinn er tengdur." : "Vafrinn kom ekki fram.");
    process.exit(ok ? 0 : 2);
  }
  if (hvad === "--vakta") {
    const log = MAPPA + "heimabru.log";
    const skra = (t) => {
      try { if (statSync(log).size > 1_000_000) renameSync(log, `${log}.1`); } catch {}
      try { appendFileSync(log, t); } catch {} // læst annálsskrá má ekki fella vaktina
    };
    for (let bid = 5; ; ) {
      const t0 = Date.now();
      const p = spawn(process.execPath, [fileURLToPath(import.meta.url)], { cwd: MAPPA, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
      for (const s of [p.stdout, p.stderr]) s.on("data", (d) => skra(`${new Date().toISOString().slice(0, 19)} ${d}`));
      const kodi = await new Promise((r) => { p.on("exit", r); p.on("error", () => r(-1)); });
      if (kodi === 3) return; // önnur brú er þegar í gangi
      bid = Date.now() - t0 > 600_000 ? 5 : Math.min(300, bid * 2);
      skra(`${new Date().toISOString().slice(0, 19)} brúin stöðvaðist (${kodi}), ræsi aftur eftir ${bid} s\n`);
      await bida(bid * 1000);
    }
  }

  // Lás: aðeins ein brú í einu á tölvunni.
  await new Promise((ok) => createServer().on("error", () => { console.log("Brúin er þegar í gangi."); process.exit(3); }).listen(8788, "127.0.0.1", ok));
  const kerfi = [ikeaKerfi(still), hueKerfi(still), luminusKerfi(join(homedir(), ".kjarni-ljos", "luminus"))];
  for (const k of kerfi) console.log(`${k.heiti}: ${k.tengt() ? await k.listi().then((l) => `${l.length} ljós`, (e) => `næst ekki (${e.message})`) : "ótengt"}`);
  const skra = stemningaskra(MAPPA + "stemningar.json"), r = rofi(kerfi, { skra });
  kerfi.find((k) => k.heiti === "Hue").hlusta(({ takki, skref }) => void (takki ? r.takki(takki) : r.snua(skref)));
  await keyra(lykill, medRofa(kerfi, r), bunadarskra(MAPPA + "bunadur.json"), teikningaskra(MAPPA + "teikning.json"), { skra, rofi: r });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  adal().catch((e) => { console.error("Brúin hætti:", e?.message ?? e); process.exit(1); });
}
