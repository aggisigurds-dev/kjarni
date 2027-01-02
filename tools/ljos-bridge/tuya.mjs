// Tuya-tæki beint á heimanetinu, útgáfa 3.5 (TCP 6668, AES-128-GCM). Lykill tækisins fer aldrei út á netið og er aldrei prentaður.
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { connect } from "node:net";

export const SKEYTI = { hefja: 3, svar: 4, stadfesta: 5, breytt: 8, hjartslattur: 9, stilla: 13, lesa: 16 };
const HAUS = 18, UPPHAF = 0x6699, ENDIR = Buffer.from("00009966", "hex"), MEST = 64 * 1024;
const hmac = (lykill, d) => createHmac("sha256", lykill).update(d).digest();

// Haus: upphaf 4, ónotað 2, númer 4, tegund 4, lengd 4. Svo iv 12, dulkóðað efni, merki 16 og endir 4.
export function pakka(nr, teg, efni, lykill) {
  const iv = randomBytes(12), h = Buffer.alloc(HAUS);
  h.writeUInt32BE(UPPHAF, 0); h.writeUInt32BE(nr, 6); h.writeUInt32BE(teg, 10); h.writeUInt32BE(efni.length + 28, 14);
  const c = createCipheriv("aes-128-gcm", lykill, iv).setAAD(h.subarray(4));
  return Buffer.concat([h, iv, c.update(efni), c.final(), c.getAuthTag(), ENDIR]);
}
/** Tekur heil skeyti framan af straumnum. Afgangurinn bíður eftir næstu sendingu. */
export function skipta(b) {
  const heil = [];
  while (b.length >= HAUS) {
    const n = b.readUInt32BE(14) + 22;
    if (b.readUInt32BE(0) !== UPPHAF || n < HAUS + 32 || n > MEST) throw new Error("óskiljanlegt svar");
    if (b.length < n) break;
    heil.push(b.subarray(0, n));
    b = b.subarray(n);
  }
  return [heil, b];
}
export function opnaSkeyti(p, lykill) {
  const d = createDecipheriv("aes-128-gcm", lykill, p.subarray(HAUS, HAUS + 12), { authTagLength: 16 }).setAAD(p.subarray(4, HAUS)).setAuthTag(p.subarray(-20, -4));
  return { teg: p.readUInt32BE(10), efni: Buffer.concat([d.update(p.subarray(HAUS + 12, -20)), d.final()]) };
}
/** Lykill þessa sambands, búinn til úr tölum beggja. */
export function lotulykill(lykill, okkar, thess) {
  const c = createCipheriv("aes-128-gcm", lykill, okkar.subarray(0, 12));
  return Buffer.concat([c.update(Buffer.from(okkar.map((x, i) => x ^ thess[i]))), c.final()]);
}
/** Gildin í skeytinu. Á undan þeim geta verið fjögurra bæta villunúmer og 15 bæta haus útgáfunnar, og þar má hvaða bæti sem er standa. */
export function gildin(efni) {
  if (efni[0] === 0) efni = efni.subarray(4);
  if (efni.subarray(0, 3).toString() === "3.5") efni = efni.subarray(15);
  if (efni[0] !== 0x7b) return null;
  const j = JSON.parse(efni.toString());
  return j.dps ?? j.data?.dps ?? null;
}

/** Samband við eitt tæki. Það er opnað þegar þess þarf og lokað eftir tvær mínútur án notkunar, svo Smart Life komist líka að. */
export function tuyaTaeki({ ip, lykill, gatt = 6668, frestur = 4000, hvild = 120_000, slag = 9000 }) {
  const LK = Buffer.from(lykill, "latin1"), gildi = {};
  let samband = null, slita = null, rod = Promise.resolve();

  function opna() {
    if (samband) return samband;
    const p = new Promise((ok, nei) => {
      const okkar = randomBytes(16), s = connect(gatt, ip);
      let nr = 1, afgangur = Buffer.alloc(0), S = null, bid = null, hjarta, notad = Date.now();
      const senda = (teg, efni, k = S) => s.write(pakka(nr++, teg, efni, k));
      const fella = (e) => { clearTimeout(t); clearInterval(hjarta); s.destroy(); if (samband === p) samband = null; nei(e); bid?.nei(e); };
      const t = setTimeout(() => fella(new Error("svarar ekki")), frestur);
      slita = () => fella(new Error("lokað"));
      const spyrja = (teg, efni) => new Promise((ok2, nei2) => {
        notad = Date.now();
        const t2 = setTimeout(() => fella(new Error("svarar ekki")), frestur), lokid = (f) => (x) => { clearTimeout(t2); bid = null; f(x); };
        bid = { teg, ok: lokid(ok2), nei: lokid(nei2) };
        senda(teg, Buffer.from(efni));
      });
      const taka = ({ teg, efni }) => {
        if (!S) {
          const svar = efni.subarray(-48), thess = svar.subarray(0, 16);
          if (teg !== SKEYTI.svar || svar.length < 48 || !timingSafeEqual(svar.subarray(16), hmac(LK, okkar))) throw new Error("tækið hafnaði lyklinum");
          senda(SKEYTI.stadfesta, hmac(LK, thess), LK);
          S = lotulykill(LK, okkar, thess);
          clearTimeout(t);
          hjarta = setInterval(() => (Date.now() - notad > hvild ? fella(new Error("í hvíld")) : senda(SKEYTI.hjartslattur, Buffer.from("{}"))), slag);
          return ok({ spyrja });
        }
        const ny = teg === SKEYTI.breytt || teg === SKEYTI.lesa ? gildin(efni) : null;
        Object.assign(gildi, ny);
        if (bid?.teg !== teg) return;
        if (teg === SKEYTI.lesa && !ny) return bid.nei(new Error("svar tækisins skildist ekki")); // annars teldist það slökkt
        // Svar við skipun byrjar á fjögurra bæta villunúmeri, núll ef allt gekk.
        if (teg === SKEYTI.stilla && efni.length >= 4 && efni.readUInt32BE(0)) bid.nei(new Error("tækið hafnaði skipuninni"));
        else bid.ok();
      };
      s.on("error", fella).on("close", () => fella(new Error("sambandið slitnaði")));
      s.on("connect", () => { s.setNoDelay(true); senda(SKEYTI.hefja, okkar, LK); });
      s.on("data", (d) => {
        try {
          const [heil, rest] = skipta(Buffer.concat([afgangur, d]));
          afgangur = rest;
          for (const x of heil) taka(opnaSkeyti(x, S ?? LK));
        } catch (e) { fella(e); }
      });
    });
    return (samband = p);
  }
  // Eitt erindi í einu. Hafi samband sem var fyrir slitnað er reynt einu sinni á nýju. Gildin eru föst en ekki „skipta um“, svo það er óhætt.
  const erindi = (teg, efni) => {
    const p = rod.then(async () => {
      const eldra = Boolean(samband);
      try { return await (await opna()).spyrja(teg, efni); } catch (e) { if (!eldra || samband) throw e; return (await opna()).spyrja(teg, efni); }
    });
    rod = p.catch(() => {});
    return p;
  };
  return {
    loka: () => slita?.(),
    lesa: async () => { await erindi(SKEYTI.lesa, "{}"); return { ...gildi }; },
    async setja(dps) {
      await erindi(SKEYTI.stilla, Buffer.concat([Buffer.from("3.5"), Buffer.alloc(12), Buffer.from(JSON.stringify({ protocol: 5, t: Math.floor(Date.now() / 1000), data: { dps } }))]));
      Object.assign(gildi, dps);
    },
  };
}
