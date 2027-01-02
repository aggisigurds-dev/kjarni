// Stemningar á öll ljós heimilisins, hvaða kerfi sem þau eru í. Hue-hringrofinn og síðan fara sömu leið hingað:
// takkarnir setja stemningu, hringurinn birtuna. Partý og önnur hreyfing er í party.mjs.
import { einsOgNu, INNBYGGDAR, SJALFGEFINN_ROFI } from "../../apps/slokkvitaeki/app/ljos/stemning.ts";
import { keyraHreyfingu } from "./party.mjs";
import { innanTima } from "./sameiginlegt.mjs";

/** Það sem Búnaðarflipinn á síðunni segir um rofann. Hvað takkarnir gera er stillt þar og geymt í stemningar.json. */
export const LYSING = { hringrofi: true, stjornar: ["Öll ljós á heimilinu"] };
const SKREF = 10; // fjórðungssnúningur er um 250 skref, eða 25% birta
const klemma = (x) => Math.min(100, Math.max(1, x));

export function rofi(kerfi, { nuna = Date.now, bil = 350, eftirlit = 7000, skra = null, hradi = 1 } = {}) {
  const val = () => { try { return skra?.lesa(); } catch (e) { console.error(`stemningar: ${e.message}`); } };
  const finna = (id) => { const u = INNBYGGDAR.find((x) => x.id === id), e = val()?.stemningar.find((x) => x.id === id); return e ? { nafn: e.nafn, ljos: (l) => e.ljos[l.id] ?? u?.ljos(l) } : u; };
  const lesa = async () => (await Promise.all(kerfi.filter((k) => k.tengt()).map((k) => innanTima(k.listi(), 6000).then((l) => l.filter((x) => x.reachable).map((x) => ({ ...x, id: k.forskeyti + x.id, k, sitt: x.id })), (e) => { console.error(`rofi, ${k.heiti}: ${e.message}`); return []; })))).flat();
  // IKEA-perur segja ekki frá nýrri birtu fyrr en eftir 4 til 5 sek. (mælt). Þangað til gildir það sem rofinn bað um.
  const bedid = new Map(), nylegt = (id) => { const v = bedid.get(id); return v && !v.brast && nuna() - v.t < 8000 ? v : undefined; };
  const minnast = (id, b, l) => { const f = nylegt(id), g = f?.sed ? undefined : f; bedid.set(id, { on: b.on ?? g?.on ?? l?.on, bri: b.bri ?? g?.bri ?? l?.bri, tonn: b.white ? { white: b.white } : b.color ? { color: b.color } : f?.tonn, t: nuna(), b }); };
  /** Ljósið eins og það verður. Um leið og peran hefur sagt frá því einu sinni gildir hún, svo fjarstýring á eftir sjáist strax. */
  const yfir = (l) => {
    const v = nylegt(l.id);
    if (!v || v.sed) return l;
    const on = v.on ?? l.on, bri = v.bri ?? l.bri;
    if (l.on === on && (!on || Math.abs(l.bri - bri) <= 2)) { v.sed = true; return l; }
    return { ...l, on, bri };
  };
  const ljosin = async () => (await lesa()).map(yfir);
  /** Ljósið eins og það er, með birtu og tóni þó það sé slökkt. Tónninn skilar sér seint frá perunni, eins og birtan. */
  const astand = (l) => {
    const { white, color, ...b } = einsOgNu({ ...l, on: true }), t = nylegt(l.id)?.tonn;
    return { ...b, on: l.on, ...(t && (t.white ? l.canWhite : l.canColor) ? t : white ? { white } : color ? { color } : {}) };
  };
  // Kerfi sem kann að stilla mörg ljós í einu fær þau í einu lagi. Skilar þeim kerfum sem tóku við einhverju.
  const stilla = async (par, haett, veisla) => {
    for (const [l, b] of par) minnast(l.id, b, l);
    const tokst = new Set();
    await Promise.all([...new Set(par.map(([l]) => l.k))].map(async (k) => {
      const min = par.filter(([l]) => l.k === k);
      const r = await Promise.allSettled((k.stillaMorg ? [k.stillaMorg(min.map(([l, b]) => [l.sitt, b]), haett)] : min.map(([l, b]) => k.stilla(l.sitt, b))).map((p) => innanTima(p, 15_000)));
      for (const x of r) if (x.status === "rejected" && !veisla?.kvartad) { console.error(`rofi, ${k.heiti}: ${x.reason?.message ?? x.reason}`); if (veisla) veisla.kvartad = true; } // einu sinni á hvert partý
      min.forEach(([l, b], n) => {
        const x = r[k.stillaMorg ? 0 : n], m = bedid.get(l.id);
        if (x.status === "fulfilled" || x.reason?.hluti) tokst.add(k.forskeyti);
        else if (m?.b === b) m.brast = true; // síðan sýnir þá raunstöðuna
      });
    }));
    return tokst;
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
  const merkja = (id, b) => { if (!id) bedid.clear(); else if (b) minnast(id, b); else bedid.delete(id); snuningur = null; if (!veisla) id ? aftur?.ljos.delete(id) : (aftur = null); };
  /** Ljósið er stillt á síðunni: það sem rofinn bað um gildir ekki lengur, heldur `b`. Án auðkennis: öll ljós. Partý er stoppað
   *  og stemning sem er að kvikna klárast fyrst, svo skipunin af síðunni sé sú síðasta sem ljósið fær. */
  const handvirkt = (id, b) => { if (iGangiNuna()) void stoppa(); const bid = iGangi ? rod : null; return bid ? stutt(bid, 12_000).then(() => merkja(id, b)) : void merkja(id, b); };
  const stutt = (p, ms = 2000) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]); // kerfi sem svarar ekki stíflar ekki takkana

  // Ýti einhver á annan takka á meðan sá fyrri er að klárast gildir sá síðasti.
  let rod = Promise.resolve(), snyst = Promise.resolve(), nyjast = 0, iGangi = 0;
  const iRod = (f) => { iGangi++; return (rod = rod.then(f).catch((e) => { console.error(`rofi: ${e.message}`); return new Set(); }).finally(() => iGangi--)); };
  /** Skilar þeim kerfum sem tóku við, eða undefined ef önnur ýting tók við á meðan. */
  function setja(t, hvadan = "") {
    const mitt = ++nyjast, fyrir = fyrri(), v = haettaVeislu(), haett = () => mitt !== nyjast;
    snuningur = null;
    return iRod(async () => {
      await stutt(Promise.all([snyst, v])); // skipun frá hringnum eða partýinu sem er á leiðinni klárast fyrst
      if (haett()) return;
      const t0 = performance.now(), par = (await ljosin()).flatMap((l) => { const f = fyrir?.ljos.get(l.id), s = t.ljos(l) ?? (f && (f.on ? f : { on: false })); if (!s) return []; const { white, color, ...b } = s; return [[l, color && l.canColor ? { ...b, color } : white && l.canWhite ? { ...b, white } : b]]; });
      const kvikna = par.filter(([, b]) => b.on), slokkna = par.filter(([, b]) => !b.on);
      // Ljós sem er í partýlit og á að slokkna fær fyrst sína gömlu birtu og tón, annars kviknaði það í partýinu næst.
      const undan = slokkna.flatMap(([l]) => { const f = l.on && fyrir?.ljos.get(l.id); if (!f) return []; const { on, ...b } = f; return [[l, b]]; });
      // Fyrst kviknar, svo slokknar, svo aldrei verði alveg dimmt á milli.
      const fyrst = [...kvikna, ...undan], tokst = fyrst.length ? await stilla(fyrst, haett) : new Set();
      if (undan.length) await dimmast(haett);
      if (haett()) return;
      if (slokkna.length) for (const k of await stilla(slokkna, haett)) tokst.add(k);
      if (!haett() && fyrir) { for (const id of [...fyrir.ljos.keys()]) if (tokst.has(id.slice(0, 2))) fyrir.ljos.delete(id); if (!fyrir.ljos.size) aftur = null; }
      console.log(`rofi: ${hvadan && `${hvadan}, `}${t.nafn}, ${par.length} ljós, ${Math.round(performance.now() - t0)} ms`);
      void fylgjaEftir(mitt, par).catch((e) => console.error(`rofi: ${e.message}`));
      return tokst;
    });
  }
  const dimmast = async (haett) => { for (const til = performance.now() + 2000 / hradi; performance.now() < til && !haett(); ) await new Promise((r) => setTimeout(r, 50 / hradi)); };

  // Partýið man hvernig ljósin voru. Allt annað sem ljósunum er sagt að gera stoppar það.
  let veisla = null; // { id, keyrsla, reynt, sumt }
  // Þetta gleymist ekki fyrr en ljósin hafa fengið það, þó önnur ýting komi á milli eða stöðin svari ekki. Takist það aldrei
  // er það úrelt mínútu eftir að partýið hætti.
  let aftur = null; // { ljos: auðkenni → ástand, t }
  const fyrri = () => { if (aftur && !veisla?.keyrsla && nuna() - aftur.t >= 60_000) aftur = veisla = null; return aftur; };
  const iGangiNuna = () => (fyrri(), veisla);
  const haettaVeislu = async () => { const v = veisla; veisla = null; if (v && aftur) aftur.t = nuna(); await v?.keyrsla?.haetta(); };
  function hefja(t) {
    fyrri();
    const min = { id: t.id }, gamla = veisla, v = haettaVeislu();
    const mistokst = () => { veisla = gamla && aftur ? { id: gamla.id } : null; return new Set(); }; // enn hægt að stoppa það gamla
    nyjast++;
    snuningur = null;
    veisla = min;
    return iRod(async () => {
      await stutt(Promise.all([snyst, v]));
      const l = veisla === min ? await ljosin() : [];
      if (veisla !== min) return;
      if (!l.length) return mistokst();
      aftur ??= { ljos: new Map(), t: nuna() };
      for (const x of l) if (!aftur.ljos.has(x.id)) aftur.ljos.set(x.id, astand(x));
      min.keyrsla = keyraHreyfingu(t.id, l, { stilla: (par) => stilla(par, () => veisla !== min, min), nuna, lokid: () => { if (veisla === min) void stoppa(); }, hradi });
      console.log(`rofi: ${t.nafn}, ${l.length} ljós`);
      const tokst = await stutt(min.keyrsla.byrjad);
      if (!tokst || tokst.size || veisla !== min) return tokst;
      void min.keyrsla.haetta();
      return mistokst();
    });
  }
  /** Stoppar partýið og setur ljósin eins og þau voru á undan því. Skilar null svari ljósin ekki, og þá má reyna aftur. */
  async function stoppa() {
    const v = iGangiNuna();
    if (!v) { await rod; return true; }
    const bid = setja({ nafn: "Eins og áður", ljos: () => undefined }), mitt = nyjast, tokst = await bid;
    if (mitt !== nyjast || !aftur) return true;
    const sumt = v.sumt || tokst?.size > 0;
    if (v.reynt && sumt) { aftur = null; return true; } // kerfi sem svarar heldur ekki í seinna skiptið heldur partýinu ekki opnu
    veisla = { id: v.id, reynt: true, sumt };
    return null;
  }
  const raesa = (t, hvadan) => (t.hreyfing ? hefja(t) : setja(t, hvadan));
  /** Skilar hvort stemningin er til, eða null ef ekkert ljós tók við henni. */
  const stemning = async (id) => { const t = finna(id); if (!t) return false; const tokst = await raesa(t); return !tokst || tokst.size > 0 || null; };
  function takki(n) {
    const t = finna(val()?.rofi.takkar[n]) ?? finna(SJALFGEFINN_ROFI.takkar[n]);
    return !t ? rod : t.hreyfing && iGangiNuna()?.id === t.id ? stoppa() : raesa(t, `takki ${n}`);
  }

  // Snúningur kemur sem mörg skeyti. Staðan er lesin einu sinni í byrjun, svo er markið fært og sent í mesta lagi á `bil` fresti.
  let snuningur = null;
  function snua(skref) {
    if (iGangiNuna()) void stoppa(); // ljósin fara í fyrra horf og dimmast þaðan
    if (!snuningur || nuna() - snuningur.t > 5000) snuningur = { t: 0, safnad: 0, ljos: null, virkt: false };
    const s = snuningur;
    s.t = nuna(); s.safnad += skref / SKREF;
    return s.virkt ? s.bid : (s.virkt = true, s.bid = (async () => {
      try {
        await rod; // stemning sem er að kvikna, eða partý sem er að hætta, klárast fyrst
        const h = val()?.rofi.hringur;
        s.ljos ??= (await ljosin()).filter((l) => l.on && (!h || h.ids.includes(l.id)));
        while (snuningur === s && Math.abs(s.safnad) >= 1) {
          const d = s.safnad; s.safnad = 0;
          const par = s.ljos.map((l) => { const bri = Math.round(klemma(l.bri + d)); return bri === l.bri ? null : ((l.bri = bri), [l, { bri }]); }).filter(Boolean);
          if (par.length) await (snyst = stilla(par));
          await new Promise((r) => setTimeout(r, bil));
        }
      } catch (e) { console.error(`rofi: ${e.message}`); } finally { s.virkt = false; }
    })());
  }
  /** Öll ljós sem næst í eins og þau eru núna, tilbúin í stemningu. */
  const nuverandi = async () => (await rod, Object.fromEntries((await ljosin()).map((l) => [l.id, l.on ? astand(l) : { on: false }])));
  /** Hvað stemningin gerir við ljósin sem næst í. null sé hún ekki til. */
  const innihald = async (id) => { const t = finna(id); return t && !t.hreyfing ? Object.fromEntries((await ljosin()).map((l) => [l.id, t.ljos(l)])) : null; };
  return { takki, snua, handvirkt, stemning, stoppa, yfir, nuverandi, innihald, hreyfing: () => iGangiNuna()?.id ?? null };
}
