"use client";

import { ArrowLeft, Box, Building2, LayoutDashboard, Link2, ListChecks, Plus, ShoppingCart, Tags, Unplug, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Merki } from "./hlutar";
import { baeta as baetaRod, breyta as breytaRod, bordId, LYKILL_MYNSTUR, lesaBord, OPID, opinSkuffa, saekjaAllt, stofnaVerk, type Tafla, type Toflur } from "./lib/gagnalag";
import { Geymir, type Breyting } from "./lib/geymir";
import { reikna, type Gogn } from "./lib/reikna";
import { idag as iDag } from "./lib/tolur";
import { ApexcSamhengi, FLIPAR, type Flipi, type Samhengi } from "./samhengi";
import s from "./apexc.module.css";
import Birgjar from "./Birgjar";
import Efnislisti from "./Efnislisti";
import Husid from "./Husid";
import Thrividd from "./Thrividd";
import Utgafa from "./Utgafa";
import Verklidir from "./Verklidir";
import { ovistudDrog } from "./Voruform";
import Yfirlit from "./Yfirlit";

const GAMLA_LENID = "slokkvitaeki.vercel.app", GEYMSLA = "apexc-lykill", FLUTT = "apexc-flutt", LYKILL_I_SLOD = /[#&]k=([A-Za-z0-9_-]{32,128})/;
const TAKN = { yfirlit: LayoutDashboard, lidir: ListChecks, efni: ShoppingCart, birgjar: Tags, husid: Building2, thrividd: Box } as const;
const SKJAR = { yfirlit: Yfirlit, lidir: Verklidir, efni: Efnislisti, birgjar: Birgjar, husid: Husid, thrividd: Thrividd } as const;

function lesaLykil(): string | null {
  const w = window as unknown as { __apexc?: string };
  const ur = w.__apexc ?? null;
  delete w.__apexc;
  if (ur) return ur;
  try {
    const g = localStorage.getItem(GEYMSLA);
    return g && LYKILL_MYNSTUR.test(g) ? g : null;
  } catch {
    return null;
  }
}
function lesaSlod(): { flipi: Flipi; verk: string | null } {
  const q = new URLSearchParams(location.search), f = q.get("flipi");
  return { flipi: FLIPAR.find((x) => x.id === f)?.id ?? "yfirlit", verk: q.get("verk") };
}

export default function ApexcClient({ utgafa = "" }: { utgafa?: string }) {
  const [lykill, setLykill] = useState<string | null | undefined>(undefined), [opnunarvilla, setOpnunarvilla] = useState("");
  const [slod, setSlod] = useState<{ flipi: Flipi; verk: string | null }>({ flipi: "yfirlit", verk: null });
  const [hluti, setHluti] = useState<string | null>(null);
  const [nytt, setNytt] = useState(false);
  const [bod, setBod] = useState(""), [villubod, setVillubod] = useState<{ um: string; texti: string } | null>(null);
  const [dagur, setDagur] = useState(iDag);
  const bodTimi = useRef<ReturnType<typeof setTimeout>>(undefined);
  const geymir = useMemo(() => new Geymir({
    saekja: async () => {
      const a = await saekjaAllt(lykill!);
      if (lykill === OPID && !a.verk.length && !(await opinSkuffa())) setLykill(null); // læst á meðan síðan stóð opin
      return a;
    },
    breyta: (t, id, b) => breytaRod(lykill!, t, id, b),
    baeta: async (t, rod) => (await baetaRod(lykill!, t, [rod]))[0],
  }), [lykill]);
  const { allt, vistar, villa, sott, sambandslaust } = useSyncExternalStore(geymir.hlusta, geymir.lesa, geymir.lesa);

  const segja = useCallback((t: string, erVilla = false) => {
    if (erVilla) return setVillubod({ um: "", texti: t });
    setVillubod((v) => (v && !v.um ? null : v));
    setBod(t);
    clearTimeout(bodTimi.current);
    bodTimi.current = setTimeout(() => setBod(""), 4500);
  }, []);
  const tengjast = useCallback((k: string) => {
    try { localStorage.setItem(GEYMSLA, k); } catch { /* lokuð geymsla */ }
    setVillubod(null);
    setOpnunarvilla("");
    setLykill(k);
  }, []);
  /** Lykill tækisins ræður. Án hans er spurt hvort síðan sé opin, og sé hún það ekki er beðið um hlekkinn. */
  const opna = useCallback(async () => {
    const k = lesaLykil();
    setOpnunarvilla("");
    if (k) return setLykill(k);
    try {
      const opin = await opinSkuffa();
      setLykill((x) => x ?? (opin ? OPID : null));
    } catch (e) {
      setOpnunarvilla((e as Error).message);
    }
  }, []);
  /** Boð um vistun sem brást standa þar til sama röð vistast eða þeim er lokað. */
  const vistad = useCallback((um: string, v: string | null, texti: string) => setVillubod((x) => (v ? { um, texti } : x?.um === um ? null : x)), []);

  useEffect(() => {
    // Lykillinn býr í vafranum á einu léni. Gamla lénið færir hann einu sinni með sér á það rétta, svo tækið haldist tengt.
    // Eftir það ræður það sem stendur á rétta léninu: aftenging þar heldur og nýrri lykill víkur ekki fyrir gömlum.
    if (location.hostname === GAMLA_LENID) {
      let k = lesaLykil();
      try { if (k && localStorage.getItem(FLUTT) === k) k = null; else if (k) localStorage.setItem(FLUTT, k); } catch { /* lokuð geymsla */ }
      location.replace(`https://kjarni.vercel.app${location.pathname}${location.search}${k ? `#k=${k}` : ""}`);
      return;
    }
    void opna();
    setSlod(lesaSlod());
    const til = () => { setHluti(null); setSlod(lesaSlod()); };
    // Hlekkur límdur í flipa sem er þegar opinn: síðan hleðst ekki aftur, svo lykillinn er tekinn úr slóðinni hér.
    const nyrHlekkur = () => {
      const k = location.hash.match(LYKILL_I_SLOD)?.[1];
      if (!k) return;
      history.replaceState(null, "", location.pathname + location.search);
      tengjast(k);
    };
    window.addEventListener("popstate", til);
    window.addEventListener("hashchange", nyrHlekkur);
    return () => { window.removeEventListener("popstate", til); window.removeEventListener("hashchange", nyrHlekkur); };
  }, [tengjast, opna]);

  useEffect(() => {
    if (lykill !== null) return;
    const fram = () => { if (!document.hidden) void opna(); }; // síðan gæti hafa verið opnuð síðan síðast
    document.addEventListener("visibilitychange", fram);
    return () => document.removeEventListener("visibilitychange", fram);
  }, [lykill, opna]);

  useEffect(() => {
    if (!lykill) return;
    void geymir.saekja();
    // Annað tæki gæti hafa breytt tölunum: sótt aftur þegar síðan kemur í forgrunn.
    const fram = () => {
      setDagur(iDag());
      if (!document.hidden && !geymir.stada.vistar && Date.now() - geymir.stada.sott > 15000) void geymir.saekja();
    };
    const naSambandi = () => void geymir.saekja();
    // Vistun á leiðinni eða hálfklárað form: vafrinn spyr áður en síðan er yfirgefin eða sótt aftur
    const loka = (e: BeforeUnloadEvent) => { if (geymir.stada.vistar || ovistudDrog() || document.querySelector("[data-ovistad]")) e.preventDefault(); };
    document.addEventListener("visibilitychange", fram);
    window.addEventListener("focus", fram);
    window.addEventListener("online", naSambandi);
    window.addEventListener("beforeunload", loka);
    return () => {
      document.removeEventListener("visibilitychange", fram);
      window.removeEventListener("focus", fram);
      window.removeEventListener("online", naSambandi);
      window.removeEventListener("beforeunload", loka);
    };
  }, [lykill, geymir]);

  const verk = allt?.verk.find((v) => v.id === slod.verk) ?? allt?.verk[0] ?? null;

  const fara = useCallback((flipi: Flipi, h?: string) => {
    const q = new URLSearchParams(location.search);
    if (flipi === "yfirlit") q.delete("flipi"); else q.set("flipi", flipi);
    const n = q.toString();
    history.pushState(null, "", location.pathname + (n ? `?${n}` : ""));
    setHluti(h ?? null);
    setSlod((x) => ({ ...x, flipi }));
    window.scrollTo(0, 0);
  }, []);
  const veljaVerk = (id: string) => {
    const f: Flipi = geymir.stada.allt?.verk.find((v) => v.id === id)?.hus3d ? "thrividd" : "yfirlit";
    history.pushState(null, "", `${location.pathname}?verk=${encodeURIComponent(id)}${f === "yfirlit" ? "" : `&flipi=${f}`}`);
    setHluti(null);
    setSlod({ flipi: f, verk: id });
  };

  const breyta = useCallback(async <T extends Tafla>(t: T, id: string, b: Breyting<T>): Promise<boolean> => {
    const v = await geymir.breyta(t, id, b);
    vistad(`${t}:${id}`, v, `${v}. ${b.hus3d_breyting ? "Reyndu" : "Athugaðu töluna og reyndu"} aftur.`);
    return !v;
  }, [geymir, vistad]);
  const baeta = useCallback(async <T extends Tafla>(t: T, rod: Partial<Toflur[T]>): Promise<Toflur[T] | null> => {
    const { rod: r, villa: v } = await geymir.baeta(t, rod);
    vistad(rod.id ? `${t}:${rod.id}` : `ny:${t}`, v, `${v}. Reyndu aftur.`);
    return r;
  }, [geymir, vistad]);

  const endurlesa = useCallback(() => geymir.ferskt(), [geymir]);
  const samhengi = useMemo((): Samhengi | null => {
    if (!lykill || !allt || !verk) return null;
    const lidir = allt.lidir.filter((l) => l.verk_id === verk.id).sort((a, b) => a.radnr - b.radnr);
    const gogn: Gogn = { verk, lidir, uppskriftir: allt.uppskriftir, efni: allt.efni, birgjar: allt.birgjar, verd: allt.verd };
    return { lykill, idag: dagur, allt, verk, lidir, gogn, n: reikna(gogn, dagur), breyta, baeta, endurlesa, fara, hluti, segja };
  }, [lykill, allt, verk, dagur, breyta, baeta, endurlesa, fara, hluti, segja]);

  // Þrívíddin er aðeins til í verkum sem eiga teiknað hús.
  const flipar = FLIPAR.filter((f) => f.id !== "thrividd" || !!verk?.hus3d), flipi = flipar.some((f) => f.id === slod.flipi) ? slod.flipi : "yfirlit";
  const Skjar = SKJAR[flipi];
  const deila = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}#k=${lykill}`);
      segja("Hlekkurinn er afritaður. Sá sem fær hann sér öll verðin.");
    } catch {
      segja("Tókst ekki að afrita hlekkinn", true);
    }
  };
  const aftengja = () => {
    if (!window.confirm("Aftengja þetta tæki? Sé síðan læst þarftu hlekkinn til að opna aftur.")) return;
    try { localStorage.removeItem(GEYMSLA); } catch { /* lokuð geymsla */ }
    setVillubod(null);
    setLykill(undefined);
    void opna();
  };

  if (!samhengi || nytt) {
    return (
      <div className={s.sida}>
        <Utgafa min={utgafa} vistar={vistar} />
        <div className={s.fletta} />
        <main className={`${s.kort} ${s.inngangur}`}>
          <Merki staerd={64} />
          <h1>Apex Constructions</h1>
          {lykill === null ? (
            <Tengja tengt={tengjast} />
          ) : allt && lykill && (nytt || !verk) ? (
            <>
              <NyttVerk lykill={lykill} fyrsta={!verk} haetta={() => setNytt(false)} stofnad={async (id) => { await geymir.saekja(); setNytt(false); veljaVerk(id); }} />
              {!verk && lykill !== OPID ? <button type="button" className={`${s.takki} ${s.ber}`} onClick={aftengja}>Aftengja þetta tæki</button> : null}
            </>
          ) : villa || opnunarvilla ? (
            <>
              <p role="alert">{villa || opnunarvilla}</p>
              <button type="button" className={s.takki} onClick={() => void (lykill ? geymir.saekja() : opna())}>Reyna aftur</button>
              {lykill ? null : <Tengja tengt={tengjast} />}
            </>
          ) : (
            <p className={s.mjukt} role="status">Sæki gögnin …</p>
          )}
        </main>
      </div>
    );
  }

  return (
    <ApexcSamhengi.Provider value={samhengi}>
      <div className={`${s.sida} ${flipi === "thrividd" ? s.breitt : s.vitt}`}>
        <aside className={s.hlid}>
          <div className={s.vorumerki}>
            <Merki staerd={56} />
            <b>APEX<span>CONSTRUCTIONS</span></b>
          </div>
          <div className={s.fletta} />
          <nav aria-label="Flipar">
            {flipar.map((f) => {
              const T = TAKN[f.id];
              return (
                <button key={f.id} type="button" className={s.flipi} aria-current={flipi === f.id ? "page" : undefined} onClick={() => fara(f.id)}>
                  <T size={20} aria-hidden="true" />{f.heiti}
                </button>
              );
            })}
          </nav>
          <div className={s.fotur}>
            {lykill !== OPID ? (
              <>
                <button type="button" onClick={deila}><Link2 size={17} aria-hidden="true" />Tengja annað tæki</button>
                <button type="button" onClick={aftengja}><Unplug size={17} aria-hidden="true" />Aftengja þetta tæki</button>
              </>
            ) : null}
            <Link href="/kjarni"><ArrowLeft size={17} aria-hidden="true" />Kjarni</Link>
          </div>
        </aside>
        <div className={s.adal}>
          <header className={s.efst}>
            <Link href="/kjarni" className={s.litMerki} aria-label="Til baka í Kjarna"><Merki staerd={40} /></Link>
            <h1>{verk!.heiti}</h1>
            {allt!.verk.length > 1 ? (
              <select aria-label="Verk" className={s.verkval} value={verk!.id} onChange={(e) => veljaVerk(e.target.value)}>
                {allt!.verk.map((v) => <option key={v.id} value={v.id}>{v.heiti}</option>)}
              </select>
            ) : null}
            <button type="button" className={`${s.takki} ${s.litill}`} onClick={() => setNytt(true)}><Plus size={17} aria-hidden="true" />Nýtt verk</button>
          </header>
          <div className={s.fletta} />
          <Utgafa min={utgafa} vistar={vistar || !!villubod} />
          {sambandslaust ? (
            <div className={s.sambandslaust} role="alert">
              <span>Ekkert samband. Tölurnar eru frá kl. {new Date(sott).toLocaleTimeString("is-IS", { hour: "2-digit", minute: "2-digit" })}.</span>
              <button type="button" className={`${s.takki} ${s.litill}`} onClick={() => void geymir.saekja()}>Reyna aftur</button>
            </div>
          ) : null}
          <main className={s.innihald}>
            <Skjar key={verk!.id + flipi} />
            {lykill !== OPID ? (
              <div className={`${s.rod} ${s.simafotur}`}>
                <button type="button" className={s.takki} onClick={deila}><Link2 size={17} aria-hidden="true" />Tengja annað tæki</button>
                <button type="button" className={`${s.takki} ${s.ber}`} onClick={aftengja}>Aftengja þetta tæki</button>
              </div>
            ) : null}
          </main>
        </div>
        <nav className={s.botn} aria-label="Flipar" style={{ gridTemplateColumns: `repeat(${flipar.length},1fr)` }}>
          {flipar.map((f) => {
            const T = TAKN[f.id];
            return (
              <button key={f.id} type="button" aria-current={flipi === f.id ? "page" : undefined} onClick={() => fara(f.id)}>
                <T size={21} aria-hidden="true" />{"stutt" in f ? f.stutt : f.heiti}
              </button>
            );
          })}
        </nav>
        <div className={s.bodin}>
          <div role="alert">{villubod ? <p className={`${s.tilkynning} ${s.villubod}`}>{villubod.texti}<button type="button" aria-label="Loka" onClick={() => setVillubod(null)}><X size={18} aria-hidden="true" /></button></p> : null}</div>
          <div aria-live="polite">{bod ? <p className={s.tilkynning}>{bod}</p> : vistar ? <p className={`${s.tilkynning} ${s.vistar}`}>Vista …</p> : null}</div>
        </div>
      </div>
    </ApexcSamhengi.Provider>
  );
}

function Tengja({ tengt }: { tengt: (k: string) => void }) {
  const [t, setT] = useState(""), [villa, setVilla] = useState(false);
  return (
    <form
      className={s.kortEfni}
      style={{ padding: 0, width: "100%" }}
      onSubmit={(e) => {
        e.preventDefault();
        const k = t.match(LYKILL_I_SLOD)?.[1] ?? t.trim();
        if (LYKILL_MYNSTUR.test(k)) tengt(k); else setVilla(true);
      }}
    >
      <p>Þetta tæki er ekki tengt. Opnaðu hlekkinn sem þú fékkst, eða límdu hann hér.</p>
      <div className={s.reitur}>
        <label htmlFor="apexc-hlekkur">Hlekkur</label>
        <input id="apexc-hlekkur" type="password" autoComplete="off" value={t} aria-invalid={villa} onChange={(e) => { setT(e.target.value); setVilla(false); }} />
        {villa ? <p role="alert" className={`${s.rautt} ${s.smatt}`}>Þetta er ekki heill hlekkur. Afritaðu hann allan.</p> : null}
      </div>
      <div className={s.rod}>
        <button type="submit" className={`${s.takki} ${s.blar}`}>Opna</button>
        <Link href="/kjarni" className={`${s.takki} ${s.ber}`}>Til baka í Kjarna</Link>
      </div>
    </form>
  );
}

function NyttVerk({ lykill, fyrsta, haetta, stofnad }: { lykill: string; fyrsta: boolean; haetta: () => void; stofnad: (id: string) => Promise<void> }) {
  const [heiti, setHeiti] = useState(""), [stadur, setStadur] = useState(""), [bord, setBord] = useState("");
  const [vinnur, setVinnur] = useState(false), [villa, setVilla] = useState("");
  return (
    <form
      className={s.kortEfni}
      style={{ padding: 0, width: "100%" }}
      onSubmit={async (e) => {
        e.preventDefault();
        setVinnur(true);
        setVilla("");
        try {
          const id = bord.trim() ? bordId(bord) : null;
          if (bord.trim() && !id) throw new Error("Þetta er ekki hlekkur á TurboPaint-borð");
          const m = id ? (await lesaBord(id)).maelingar : [];
          const v = await stofnaVerk(lykill, { heiti: heiti.trim(), stadur: stadur.trim(), bord_id: id }, m);
          await stofnad(v.id);
        } catch (x) {
          setVilla((x as Error).message);
          setVinnur(false);
        }
      }}
    >
      <h2>Nýtt verk</h2>
      {fyrsta ? <p className={s.mjukt}>Ekkert verk er skráð undir þessum hlekk. Bjóstu við að sjá verk? Þá er þetta rangur hlekkur.</p> : null}
      <div className={s.reitur}><label htmlFor="nv-heiti">Heiti</label><input id="nv-heiti" required maxLength={200} value={heiti} onChange={(e) => setHeiti(e.target.value)} /></div>
      <div className={s.reitur}><label htmlFor="nv-stadur">Staður</label><input id="nv-stadur" value={stadur} onChange={(e) => setStadur(e.target.value)} /></div>
      <div className={s.reitur}>
        <label htmlFor="nv-bord">Hlekkur á TurboPaint-borð (má vera autt)</label>
        <input id="nv-bord" value={bord} onChange={(e) => setBord(e.target.value)} />
        <p className={`${s.mjukt} ${s.smatt}`}>Borð úr hamnum „Hús og breytingar“ í kvarða. Magnið er þá lesið af teikningunni.</p>
      </div>
      {villa ? <p role="alert" className={s.rautt}>{villa}</p> : null}
      <div className={s.rod}>
        <button type="submit" className={`${s.takki} ${s.blar}`} disabled={vinnur || !heiti.trim()}>{vinnur ? "Stofna …" : "Stofna verk"}</button>
        {fyrsta ? null : <button type="button" className={`${s.takki} ${s.ber}`} onClick={haetta}>Hætta við</button>}
      </div>
    </form>
  );
}
