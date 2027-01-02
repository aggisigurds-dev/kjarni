// Hue-hringrofinn stýrir öllum ljósum heimilisins, hvaða kerfi sem þau eru í. Takkarnir setja stemningu, hringurinn birtuna.
import { innanTima } from "./sameiginlegt.mjs";

const Luminus = (l) => l.id.startsWith("l:");
export const TAKKAR = {
  1: { nafn: "Dagur", ljos: () => ({ on: true, bri: 100, white: "neutral" }) },
  2: { nafn: "Kvöld", ljos: () => ({ on: true, bri: 20, white: "warm" }) },
  3: { nafn: "Nótt", ljos: (l) => (Luminus(l) ? { on: true, bri: 1, white: "warm" } : { on: false }) },
  4: { nafn: "Slökkva allt", ljos: () => ({ on: false }) },
};
/** Það sem Búnaðarflipinn á síðunni segir um rofann. */
export const LYSING = { stjornar: ["Öll ljós á heimilinu"], senur: [...Object.entries(TAKKAR).map(([n, t]) => `Takki ${n}: ${t.nafn}`), "Hringur: birta á öllu sem logar"] };
const SKREF = 10; // fjórðungssnúningur er um 250 skref, eða 25% birta
const klemma = (x) => Math.min(100, Math.max(1, x));

export function rofi(kerfi, { nuna = Date.now, bil = 350, eftirlit = 7000 } = {}) {
  const lesa = async () => (await Promise.all(kerfi.filter((k) => k.tengt()).map((k) => innanTima(k.listi(), 6000).then((l) => l.filter((x) => x.reachable).map((x) => ({ ...x, id: k.forskeyti + x.id, k, sitt: x.id })), (e) => { console.error(`rofi, ${k.heiti}: ${e.message}`); return []; })))).flat();
  // IKEA-perur segja ekki frá nýrri birtu fyrr en eftir 4 til 5 sek. (mælt). Þangað til gildir það sem rofinn bað um.
  const bedid = new Map();
  const ljosin = async () => (await lesa()).map((l) => { const v = bedid.get(l.id); return v && nuna() - v.t < 8000 ? { ...l, on: v.on ?? l.on, bri: v.bri ?? l.bri } : l; });
  // Kerfi sem kann að stilla mörg ljós í einu fær þau í einu lagi.
  const stilla = async (par) => {
    for (const [l, b] of par) bedid.set(l.id, { on: b.on ?? l.on, bri: b.bri ?? l.bri, t: nuna(), b });
    await Promise.all([...new Set(par.map(([l]) => l.k))].map(async (k) => {
      const min = par.filter(([l]) => l.k === k).map(([l, b]) => [l.sitt, b]);
      const r = await Promise.allSettled(k.stillaMorg ? [k.stillaMorg(min)] : min.map(([id, b]) => innanTima(k.stilla(id, b), 12_000)));
      for (const x of r) if (x.status === "rejected") console.error(`rofi, ${k.heiti}: ${x.reason?.message ?? x.reason}`);
    }));
  };
  // Ein og ein pera sleppir stundum skipun (mælt í svefnherberginu). Þær sem svara aldrei á eftirlitstímanum fá hana aftur,
  // hver fyrir sig. Ljós sem svaraði er ekki elt þó því sé breytt strax aftur, og ekki ljós sem var stillt á síðunni.
  async function fylgjaEftir(mitt, par) {
    for (let i = 0; i < 2; i++) {
      let nu;
      for (let n = 0; n < 4; n++) {
        await new Promise((r) => setTimeout(r, eftirlit / 4));
        nu = new Map((await lesa()).map((l) => [l.id, l]));
        par = par.filter(([l, b]) => { const x = nu.get(l.id); return x && bedid.get(l.id)?.b === b && (x.on !== b.on || (b.on && Math.abs(x.bri - b.bri) > 2)); });
        if (mitt !== nyjast || !par.length) return;
      }
      // Sé birtan orðin einhver þriðja stillti einhver ljósið sjálfur. Pera sem var slökkt getur þó kviknað í rangri birtu (mælt).
      par = par.filter(([l, b]) => { const x = nu.get(l.id); return x.on !== b.on ? l.on !== b.on : !l.on || Math.abs(x.bri - l.bri) <= 2; });
      if (!par.length) return;
      console.log(`rofi: ${par.length} ljós brugðust ekki við, reyni aftur`);
      await Promise.allSettled(par.map(([l, b]) => innanTima(l.k.stilla(l.sitt, b), 12_000)));
    }
  }
  /** Ljósið var stillt annars staðar, t.d. á síðunni: það sem rofinn bað um gildir ekki lengur. Án auðkennis: öll ljós. */
  const handvirkt = (id) => { if (id) bedid.delete(id); else bedid.clear(); snuningur = null; };

  // Ýti einhver á annan takka á meðan sá fyrri er að klárast gildir sá síðasti.
  let rod = Promise.resolve(), snyst = Promise.resolve(), nyjast = 0;
  function takki(n) {
    const t = TAKKAR[n];
    if (!t) return rod;
    const mitt = ++nyjast;
    snuningur = null;
    return (rod = rod.then(() => Promise.race([snyst, new Promise((r) => setTimeout(r, 2000))])).then(async () => { // skipun frá hringnum sem er á leiðinni klárast fyrst
      if (mitt !== nyjast) return;
      const t0 = performance.now(), par = (await ljosin()).map((l) => { const { white, ...b } = t.ljos(l); return [l, white && l.canWhite ? { ...b, white } : b]; });
      // Fyrst kviknar, svo slokknar, svo aldrei verði alveg dimmt á milli.
      for (const kveikja of [true, false]) { const h = par.filter(([, b]) => b.on === kveikja); if (h.length) await stilla(h); }
      console.log(`rofi: takki ${n}, ${t.nafn}, ${par.length} ljós, ${Math.round(performance.now() - t0)} ms`);
      void fylgjaEftir(mitt, par).catch((e) => console.error(`rofi: ${e.message}`));
    }).catch((e) => console.error(`rofi: ${e.message}`)));
  }

  // Snúningur kemur sem mörg skeyti. Staðan er lesin einu sinni í byrjun, svo er markið fært og sent í mesta lagi á `bil` fresti.
  let snuningur = null;
  function snua(skref) {
    if (!snuningur || nuna() - snuningur.t > 5000) snuningur = { t: 0, safnad: 0, ljos: null, virkt: false };
    const s = snuningur;
    s.t = nuna(); s.safnad += skref / SKREF;
    return s.virkt ? s.bid : (s.virkt = true, s.bid = (async () => {
      try {
        await rod; // stemning sem er að kvikna klárast fyrst
        s.ljos ??= (await ljosin()).filter((l) => l.on);
        while (snuningur === s && Math.abs(s.safnad) >= 1) {
          const d = s.safnad; s.safnad = 0;
          const par = s.ljos.map((l) => { const bri = Math.round(klemma(l.bri + d)); return bri === l.bri ? null : ((l.bri = bri), [l, { bri }]); }).filter(Boolean);
          if (par.length) await (snyst = stilla(par));
          await new Promise((r) => setTimeout(r, bil));
        }
      } catch (e) { console.error(`rofi: ${e.message}`); } finally { s.virkt = false; }
    })());
  }
  return { takki, snua, handvirkt };
}
