// Luminus-ljósaborðarnir (Tuya) beint á heimanetinu, án Smart Life og án skýs. Lyklarnir voru sóttir einu sinni úr
// Smart Life og eru aðeins í lyklar.json í heimatölvunni. Þeir eru aldrei prentaðir.
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { herbergiLykill } from "../../apps/slokkvitaeki/app/ljos/herbergi.ts";
import { hexToHs, hsToHex, hvitLitur, innanTima, WHITE_K } from "./sameiginlegt.mjs";
import { tuyaTaeki } from "./tuya.mjs";

const HLYTT = 2700, KALT = 6500; // tónn 0 til 1000 á borðanum
const bil = (x, min, max) => Math.min(max, Math.max(min, Math.round(x)));

// Borðarnir segja stöðuna í gildi 24 (í hvítu: birta og tónn, í lit: litblær, mettun og birta) en taka við henni í gildi 61,
// „málningu“ á allan borðann: útgáfa, hvítt (0) eða litur (2), engin hreyfing, 20 bútar, málningarfata og svo gildin sjálf.
function lesaStodu(dps) {
  const [a, b, c] = /^[0-9a-f]{12}$/i.test(dps[24] ?? "") ? [0, 4, 8].map((i) => parseInt(dps[24].slice(i, i + 4), 16)) : [1000, 0, 0];
  return dps[21] === "colour" ? { litur: [a, b], birta: c } : { tonn: dps[21] === "white" ? b : 0, birta: dps[21] === "white" ? a : 1000 };
}
function malning({ litur, tonn, birta }) {
  const t = litur ? [...litur, birta] : [birta, tonn], m = Buffer.alloc(5 + t.length * 2);
  m.set([0, litur ? 2 : 0, 0, 20, 0]);
  t.forEach((x, i) => m.writeUInt16BE(x, 5 + i * 2));
  return { 21: litur ? "colour" : "white", 61: m.toString("base64") };
}

/** Öll tæki á heimanetinu sem svara á Tuya-gáttinni. */
export async function skannaNet(gatt = 6668, ms = 800) {
  const net = new Set(Object.values(networkInterfaces()).flat().filter((x) => x.family === "IPv4" && !x.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(x.address)).map((x) => x.address.replace(/\d+$/, "")));
  const reyna = (ip) => new Promise((ok) => {
    const s = connect(gatt, ip), lok = (x) => { s.destroy(); ok(x); };
    s.setTimeout(ms, () => lok(null)); s.on("connect", () => lok(`${ip}:${gatt}`)); s.on("error", () => lok(null));
  });
  return (await Promise.all([...net].flatMap((n) => Array.from({ length: 254 }, (_, i) => reyna(n + (i + 1)))))).filter(Boolean);
}

export function luminusKerfi(mappa, { skanna = skannaNet, frestur = 2500, nuna = Date.now } = {}) {
  const lesa = (skra, annars) => { try { return JSON.parse(readFileSync(join(mappa, skra), "utf8")); } catch (e) { if (e.code !== "ENOENT") console.error(`Luminus, ${skra}: ${e.code ?? "ólæsileg"}`); return annars; } };
  const samband = new Map(); // auðkenni → { slod, t, dps, nidri }
  let leit = null, leitad = -Infinity;
  const lyklar = () => [lesa("lyklar.json", [])].flat().filter((x) => x?.flokkur === "dd" && typeof x.id === "string" && x.lykill?.length === 16).sort((a, b) => (a.id < b.id ? -1 : 1));
  const taeki = (slod, lykill) => { const [ip, gatt] = slod.split(":"); return tuyaTaeki({ ip, gatt: Number(gatt), lykill, frestur }); };
  const setja = (id, slod, t, dps = null) => { samband.get(id)?.t.loka(); samband.set(id, { slod, t, dps, nidri: dps ? null : samband.get(id)?.nidri ?? null }); };

  // Lykillinn þekkir borðann: aðeins réttur borði svarar með honum, svo engu skiptir þó þeir fái nýja tölu á netinu.
  const leita = () => (leit ??= (async () => {
    leitad = nuna();
    const thekkt = new Set([...samband.values()].filter((x) => x.nidri === null).map((x) => x.slod)), fundust = (await skanna()).filter((x) => !thekkt.has(x));
    for (const x of lyklar()) {
      if (samband.get(x.id)?.nidri === null) continue;
      for (const slod of fundust) {
        const t = taeki(slod, x.lykill);
        try { setja(x.id, slod, t, await t.lesa()); fundust.splice(fundust.indexOf(slod), 1); break; } catch { t.loka(); }
      }
    }
    const skra = join(mappa, "stadir.json");
    writeFileSync(`${skra}.tmp`, JSON.stringify(Object.fromEntries([...samband].map(([id, x]) => [id, x.slod]))));
    renameSync(`${skra}.tmp`, skra);
  })().catch((e) => console.error(`Luminus, leit: ${e.message}`)).finally(() => { leit = null; }));

  const byrja = async () => {
    if (samband.size) return;
    const stadir = lesa("stadir.json", {}) ?? {};
    for (const x of lyklar()) if (typeof stadir[x.id] === "string") setja(x.id, stadir[x.id], taeki(stadir[x.id], x.lykill));
    if (!samband.size && nuna() - leitad > 60_000) await innanTima(leita(), 7000);
    if (!samband.size) throw new Error("enginn borði svaraði á heimanetinu");
  };
  const reyna = (id, x) => (x.reynir ??= x.t.lesa().then((dps) => { x.dps = dps; x.nidri = null; }, (e) => {
    if (x.nidri === null) console.error(`Luminus …${id.slice(-4)}: ${e.message}`);
    x.nidri = nuna();
  }).finally(() => { x.reynir = null; }));
  // Borði sem svarar ekki tefur hin ljósin aðeins einu sinni. Eftir það er hann reyndur á hálfrar mínútu fresti og beðið mest
  // í hálfa sekúndu. Heill borði svarar á 50 ms, svo sá sem er kominn aftur er með strax í fyrstu ýtingu.
  const stada = async (id) => {
    const x = samband.get(id);
    if (x.nidri === null) await reyna(id, x);
    else if (nuna() - x.nidri >= 30_000) await Promise.race([reyna(id, x), new Promise((r) => setTimeout(r, 500))]);
    return x;
  };
  // Borðar sem heita það sama í Smart Life eru eitt ljós. Auðkennið er af þeim fyrsta, hvort sem hann er í sambandi eða ekki.
  const ljosin = () => [...Map.groupBy(lyklar(), (x) => x.nafn)].map(([nafn, l]) => ({ id: l[0].id, nafn, bordar: l.map((x) => x.id).filter((id) => samband.has(id)) })).filter((x) => x.bordar.length);
  return {
    heiti: "Luminus",
    forskeyti: "l:",
    tengt: () => lyklar().length > 0,
    leitad: () => leit,
    loka: () => { for (const x of samband.values()) x.t.loka(); },
    async listi() {
      await byrja();
      const ut = await Promise.all(ljosin().map(async ({ id, nafn, bordar }) => {
        const st = await Promise.all(bordar.map(stada)), naest = st.filter((x) => x.nidri === null);
        const { dps } = naest.find((x) => x.dps?.[20]) ?? naest[0] ?? st[0], s = lesaStodu(dps ?? {}), herb = herbergiLykill(nafn);
        return {
          id, name: !herb ? nafn : bordar.length > 1 ? "Ljósaborðar" : "Ljósaborði", room: herb ? nafn : null,
          on: Boolean(dps?.[20]), bri: bil(s.birta / 10, 1, 100), reachable: naest.length > 0,
          color: s.litur ? hsToHex(s.litur[0], s.litur[1] / 1000) : hvitLitur(HLYTT + (s.tonn / 1000) * (KALT - HLYTT)),
          canColor: true, canWhite: true,
        };
      }));
      // Týndur borði, eða borði sem hefur aldrei fundist: leitað til hliðar á tíu mínútna fresti á meðan einhver er að nota ljósin.
      if (nuna() - leitad > 600_000 && lyklar().some((x) => samband.get(x.id)?.nidri !== null)) void leita(); // á eftir lestrinum, því leitin slítur gömlum samböndum
      return ut;
    },
    async stilla(id, { on, bri, color, white }) {
      await byrja();
      const l = ljosin().find((x) => x.id === id);
      if (!l) throw new Error("borðinn fannst ekki");
      const dps = typeof on === "boolean" ? { 20: on } : {};
      if (bri !== undefined || color || white) {
        const st = await Promise.all(l.bordar.map(stada)), naest = st.filter((x) => x.nidri === null);
        const s = lesaStodu((naest.find((x) => x.dps?.[20]) ?? naest[0] ?? st[0]).dps ?? {}); // það sem er ekki verið að breyta heldur sér
        if (typeof bri === "number") s.birta = bri * 10;
        if (Object.hasOwn(WHITE_K, white ?? "")) { s.litur = undefined; s.tonn = ((WHITE_K[white] - HLYTT) / (KALT - HLYTT)) * 1000; }
        else if (/^#[0-9a-fA-F]{6}$/.test(color ?? "")) { const c = hexToHs(color); s.litur = [c.colorHue, Math.round(c.colorSaturation * 1000)]; }
        Object.assign(dps, malning({ litur: s.litur, tonn: bil(s.tonn ?? 0, 0, 1000), birta: bil(s.birta, 10, 1000) }));
      }
      const virkir = l.bordar.filter((b) => samband.get(b).nidri === null);
      const r = await Promise.allSettled((virkir.length ? virkir : l.bordar).map(async (b) => {
        const x = samband.get(b);
        try { await x.t.setja(dps); x.nidri = null; } catch (e) { x.nidri = nuna(); throw e; }
      }));
      if (r.every((x) => x.status === "rejected")) throw r[0].reason;
    },
  };
}
