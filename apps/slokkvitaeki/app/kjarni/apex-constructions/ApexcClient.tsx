"use client";

import { ArrowLeft, Building2, LayoutDashboard, Link2, ListChecks, Plus, ShoppingCart, Tags, Unplug } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Merki } from "./hlutar";
import { baeta as baetaRod, breyta as breytaRod, bordId, LYKILL_MYNSTUR, lesaBord, saekjaAllt, stofnaVerk, type Allt, type Tafla, type Toflur } from "./lib/gagnalag";
import { reikna, type Gogn } from "./lib/reikna";
import { idag as iDag } from "./lib/tolur";
import { ApexcSamhengi, FLIPAR, type Flipi, type Samhengi } from "./samhengi";
import s from "./apexc.module.css";
import Birgjar from "./Birgjar";
import Efnislisti from "./Efnislisti";
import Husid from "./Husid";
import Verklidir from "./Verklidir";
import Yfirlit from "./Yfirlit";

const GEYMSLA = "apexc-lykill";
const TAKN = { yfirlit: LayoutDashboard, lidir: ListChecks, efni: ShoppingCart, birgjar: Tags, husid: Building2 } as const;
const SKJAR = { yfirlit: Yfirlit, lidir: Verklidir, efni: Efnislisti, birgjar: Birgjar, husid: Husid } as const;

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

export default function ApexcClient() {
  const [lykill, setLykill] = useState<string | null | undefined>(undefined);
  const [allt, setAllt] = useState<Allt | null>(null);
  const [villa, setVilla] = useState<string | null>(null);
  const [slod, setSlod] = useState<{ flipi: Flipi; verk: string | null }>({ flipi: "yfirlit", verk: null });
  const [hluti, setHluti] = useState<string | null>(null);
  const [nytt, setNytt] = useState(false);
  const [bod, setBod] = useState("");
  const [dagur, setDagur] = useState(iDag);
  const bida = useRef(0), sott = useRef(0), bodTimi = useRef<ReturnType<typeof setTimeout>>(undefined);

  const segja = useCallback((t: string) => {
    setBod(t);
    clearTimeout(bodTimi.current);
    bodTimi.current = setTimeout(() => setBod(""), 4500);
  }, []);

  useEffect(() => {
    setLykill(lesaLykil());
    setSlod(lesaSlod());
    const til = () => setSlod(lesaSlod());
    window.addEventListener("popstate", til);
    return () => window.removeEventListener("popstate", til);
  }, []);

  const saekja = useCallback(async (k: string) => {
    try {
      const a = await saekjaAllt(k);
      if (bida.current) return; // vistun í gangi: skjárinn er nýrri en svarið
      sott.current = Date.now();
      setAllt(a);
      setVilla(null);
      setDagur(iDag());
    } catch (e) {
      setVilla((e as Error).message);
    }
  }, []);
  useEffect(() => {
    if (!lykill) return;
    void saekja(lykill);
    // Annað tæki gæti hafa breytt tölunum: sótt aftur þegar síðan kemur í forgrunn.
    const fram = () => { if (!document.hidden && !bida.current && Date.now() - sott.current > 15000) void saekja(lykill); };
    document.addEventListener("visibilitychange", fram);
    window.addEventListener("focus", fram);
    return () => { document.removeEventListener("visibilitychange", fram); window.removeEventListener("focus", fram); };
  }, [lykill, saekja]);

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
    history.pushState(null, "", `${location.pathname}?verk=${encodeURIComponent(id)}`);
    setSlod({ flipi: "yfirlit", verk: id });
  };

  const breyta = useCallback(async <T extends Tafla>(t: T, id: string, b: Partial<Toflur[T]> & { eytt?: boolean }): Promise<boolean> => {
    let fyrri: Toflur[T] | undefined;
    setAllt((a) => {
      if (!a) return a;
      fyrri = a[t].find((r) => r.id === id);
      const rodir = b.eytt ? a[t].filter((r) => r.id !== id) : a[t].map((r) => (r.id === id ? { ...r, ...b } : r));
      return { ...a, [t]: rodir } as Allt;
    });
    bida.current++;
    try {
      await breytaRod(lykill!, t, id, b);
      return true;
    } catch (e) {
      const gamalt = fyrri;
      if (gamalt) setAllt((a) => (a ? ({ ...a, [t]: a[t].some((r) => r.id === id) ? a[t].map((r) => (r.id === id ? gamalt : r)) : [...a[t], gamalt] } as Allt) : a));
      segja((e as Error).message);
      return false;
    } finally {
      bida.current--;
    }
  }, [lykill, segja]);
  const baeta = useCallback(async <T extends Tafla>(t: T, rod: Partial<Toflur[T]>): Promise<Toflur[T] | null> => {
    bida.current++;
    try {
      const [r] = await baetaRod(lykill!, t, [rod]);
      setAllt((a) => (a ? ({ ...a, [t]: [...a[t], r] } as Allt) : a));
      return r;
    } catch (e) {
      segja((e as Error).message);
      return null;
    } finally {
      bida.current--;
    }
  }, [lykill, segja]);

  const samhengi = useMemo((): Samhengi | null => {
    if (!lykill || !allt || !verk) return null;
    const lidir = allt.lidir.filter((l) => l.verk_id === verk.id).sort((a, b) => a.radnr - b.radnr);
    const gogn: Gogn = { verk, lidir, uppskriftir: allt.uppskriftir, efni: allt.efni, birgjar: allt.birgjar, verd: allt.verd };
    return { lykill, idag: dagur, allt, verk, lidir, gogn, n: reikna(gogn, dagur), breyta, baeta, fara, hluti, segja };
  }, [lykill, allt, verk, dagur, breyta, baeta, fara, hluti, segja]);

  const Skjar = SKJAR[slod.flipi];
  const deila = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}#k=${lykill}`);
      segja("Hlekkurinn er afritaður. Sá sem fær hann sér öll verðin.");
    } catch {
      segja("Tókst ekki að afrita hlekkinn");
    }
  };
  const aftengja = () => {
    if (!window.confirm("Aftengja þetta tæki? Þú þarft hlekkinn til að opna aftur.")) return;
    try { localStorage.removeItem(GEYMSLA); } catch { /* lokuð geymsla */ }
    setLykill(null);
    setAllt(null);
  };

  if (!samhengi || nytt) {
    return (
      <div className={s.sida}>
        <div className={s.fletta} />
        <main className={`${s.kort} ${s.inngangur}`}>
          <Merki staerd={64} />
          <h1>Apex Constructions</h1>
          {lykill === null ? (
            <Tengja tengt={(k) => { try { localStorage.setItem(GEYMSLA, k); } catch { /* lokuð geymsla */ } setLykill(k); }} />
          ) : allt && lykill && (nytt || !verk) ? (
            <NyttVerk lykill={lykill} fyrsta={!verk} haetta={() => setNytt(false)} stofnad={async (id) => { await saekja(lykill); setNytt(false); veljaVerk(id); }} />
          ) : villa ? (
            <>
              <p role="alert">{villa}</p>
              <button type="button" className={s.takki} onClick={() => { setVilla(null); if (lykill) void saekja(lykill); }}>Reyna aftur</button>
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
      <div className={s.sida}>
        <aside className={s.hlid}>
          <div className={s.vorumerki}>
            <Merki staerd={56} />
            <b>APEX<span>CONSTRUCTIONS</span></b>
          </div>
          <div className={s.fletta} />
          <nav aria-label="Flipar">
            {FLIPAR.map((f) => {
              const T = TAKN[f.id];
              return (
                <button key={f.id} type="button" className={s.flipi} aria-current={slod.flipi === f.id ? "page" : undefined} onClick={() => fara(f.id)}>
                  <T size={20} aria-hidden="true" />{f.heiti}
                </button>
              );
            })}
          </nav>
          <div className={s.fotur}>
            <button type="button" onClick={deila}><Link2 size={17} aria-hidden="true" />Tengja annað tæki</button>
            <button type="button" onClick={aftengja}><Unplug size={17} aria-hidden="true" />Aftengja þetta tæki</button>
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
          <main className={s.innihald}>
            <Skjar key={verk!.id + slod.flipi} />
            <div className={`${s.rod} ${s.simafotur}`}>
              <button type="button" className={s.takki} onClick={deila}><Link2 size={17} aria-hidden="true" />Tengja annað tæki</button>
              <button type="button" className={`${s.takki} ${s.ber}`} onClick={aftengja}>Aftengja þetta tæki</button>
            </div>
          </main>
        </div>
        <nav className={s.botn} aria-label="Flipar">
          {FLIPAR.map((f) => {
            const T = TAKN[f.id];
            return (
              <button key={f.id} type="button" aria-current={slod.flipi === f.id ? "page" : undefined} onClick={() => fara(f.id)}>
                <T size={21} aria-hidden="true" />{"stutt" in f ? f.stutt : f.heiti}
              </button>
            );
          })}
        </nav>
        <div aria-live="polite">{bod ? <p className={s.tilkynning}>{bod}</p> : null}</div>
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
        const k = t.match(/[#&]k=([A-Za-z0-9_-]{32,128})/)?.[1] ?? t.trim();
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
