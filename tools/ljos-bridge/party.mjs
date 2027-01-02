// Hreyfing í ljósunum: partý, litaflæði og kertaljós. Litaljósin (borðarnir og Hue-perurnar) skipta um lit, en hvítu
// perurnar breyta aðeins birtu, eitt herbergi í einu, svo IKEA-stöðin fái eina skipun í senn. Hvergi er blikkað hraðar en
// tvisvar á sekúndu: hraðara ljós getur kallað fram flog hjá fólki með ljósnæma flogaveiki.
import { hsToHex } from "./sameiginlegt.mjs";

const klemma = (x) => Math.round(Math.min(100, Math.max(1, x)));
const einn = (l, slembi) => l[Math.floor(slembi() * l.length)];
const LITIR = [0, 28, 52, 120, 175, 205, 265, 315].map((h) => hsToHex(h, 1));

/** byrja: birta og tónn á hvítu perunum. litir og perur: næsta skref og biðin eftir það. `m` er minni sem skrefin eiga saman. */
export const HREYFINGAR = {
  party: {
    byrja: { on: true, bri: 30, white: "cool" },
    litir: { bil: 650, skref: (m, slembi) => ({ on: true, bri: 100, color: (m.litur = einn(LITIR.filter((x) => x !== m.litur), slembi)) }) },
    perur: { bil: 1400, skref: (m, slembi, herbergi) => { const sidast = m.herbergi; m.herbergi = herbergi.length > 1 ? einn(herbergi.filter((x) => x !== sidast), slembi) : herbergi[0]; m.upp = herbergi.length > 1 || !m.upp; return [...(sidast && sidast !== m.herbergi ? [[sidast, { on: true, bri: 20 }]] : []), [m.herbergi, { on: true, bri: m.upp ? 100 : 20 }]]; } },
  },
  litir: {
    byrja: { on: true, bri: 20, white: "warm" },
    litir: { bil: 900, skref: (m) => ({ on: true, bri: 70, color: hsToHex((m.h = ((m.h ?? 200) + 9) % 360), 1) }) },
    perur: { bil: 60_000, skref: () => [] },
  },
  kerti: {
    byrja: { on: true, bri: 8, white: "candle" },
    litir: { bil: 550, skref: (m, slembi) => ({ on: true, bri: klemma((m.bri = Math.min(55, Math.max(18, (m.bri ?? 35) + (slembi() - 0.5) * 26)))), color: "#FF8A2A" }) },
    perur: { bil: 3000, skref: (m, slembi, herbergi) => [[einn(herbergi, slembi), { on: true, bri: klemma(4 + slembi() * 10) }]] },
  },
};
const HAMARK = 3 * 3600_000;

/** Keyrir eina hreyfingu þar til hætt er. `stilla` sendir ljósunum, `lokid` er kallað þegar tíminn er úti. */
export function keyraHreyfingu(id, ljos, { stilla, nuna, lokid, hradi = 1, slembi = Math.random }) {
  const h = HREYFINGAR[id], m = {}, til = nuna() + HAMARK, lit = ljos.filter((l) => l.canColor), hvit = ljos.filter((l) => !l.canColor), vekja = new Set();
  const herbergi = [...Map.groupBy(hvit, (l) => l.k.forskeyti + (l.room ?? l.id)).values()];
  let virk = true;
  const hvila = (ms) => new Promise((r) => { const lokid = () => { clearTimeout(t); vekja.delete(lokid); r(); }, t = setTimeout(lokid, ms / hradi); vekja.add(lokid); });
  const byrjad = stilla([...hvit.map((l) => [l, h.byrja]), ...lit.map((l) => [l, h.litir.skref(m, slembi)])]);
  // Hvert skref bíður eftir því síðasta, svo stöð sem er sein fái ekki fleiri og fleiri skipanir.
  const lykkja = async ({ bil, skref }) => {
    for (await byrjad; virk; ) {
      await hvila(bil);
      if (!virk) return;
      if (nuna() > til) return void lokid();
      const par = skref();
      if (par.length) await stilla(par);
    }
  };
  const leidir = [
    lit.length && lykkja({ bil: h.litir.bil, skref: () => { const b = h.litir.skref(m, slembi); return lit.map((l) => [l, b]); } }),
    lykkja({ bil: h.perur.bil, skref: () => (herbergi.length ? h.perur.skref(m, slembi, herbergi).flatMap(([p, b]) => p.map((l) => [l, b])) : []) }),
  ];
  return { byrjad, haetta: () => { virk = false; for (const f of [...vekja]) f(); return Promise.allSettled(leidir); } };
}
