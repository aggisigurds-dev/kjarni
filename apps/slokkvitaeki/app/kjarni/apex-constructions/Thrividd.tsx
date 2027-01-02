"use client";

import { Check, Copy, Layers, Minus, Plus, RotateCw, Ruler, Trash2, Undo2, X } from "lucide-react";
import { Component, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { saekjaThree } from "../turbopaint/lib/board/three-hleda";
import type { Ferningur, Hlutur, Osk, Utgafa } from "./hus3d/gerdir";
import { bilTilHlida, breidd, dypt, erHus, faeraBil, flatarmal, innan, radad, snyrta, stadarkassi, veggirNu } from "./hus3d/rumfraedi";
import { losaHlut } from "./hus3d/leidretting";
import { Malalisti, Malform, Malreitur, nyttId, thekkt, useMalin, type Opidmal } from "./hus3d/malin";
import { Sena, type Hamur, type Synt } from "./hus3d/sena";
import { VORUR } from "./hus3d/vorur";
import { useApexc } from "./samhengi";
import h3 from "./hus3d/hus3d.module.css";
import s from "./apexc.module.css";

const THRONGT = "(max-width:900px)"; // sama breidd og í hus3d.module.css
const hlustaThrongt = (f: () => void) => { const m = matchMedia(THRONGT); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };

const HAMIR: [Hamur, string][] = [["yfirlit", "Yfirlit"], ["ofan", "Ofan frá"], ["inni", "Ganga inn"]];
const FLIPAR3D = [["herbergi", "Herbergi"], ["rada", "Raða inn"], ["mal", "Mál"], ["oskir", "Óskir"]] as const;
const ALLT_HUSID = "annad";
/** Hökin sem ráða því hvað sést, auk „Öll mál“ sem stendur alltaf á myndinni. Þau geymast með verkinu, svo þau standi eins í öllum tækjum. */
const SYNT: [keyof Synt, string][] = [["m2", "Fermetrar"], ["husgogn", "Húsgögn"], ["hair", "Háir veggir"], ["nofn", "Nöfn"]];
const HOK: (keyof Synt)[] = [...SYNT.map(([k]) => k), "mal"];
const SJALFGEFID: Synt = { nofn: true, m2: true, mal: false, husgogn: true, hair: false };
const cm = (n: number) => Math.round(n * 100);
const m2 = (n: number) => n.toFixed(1).replace(".", ",") + " m²";

/** Falli teikningin stendur restin af síðunni. */
class Villumork extends Component<{ children: ReactNode }, { fell: boolean }> {
  state = { fell: false };
  static getDerivedStateFromError() { return { fell: true }; }
  render() { return this.state.fell ? <p className={`${s.kort} ${s.kortEfni}`} role="alert">Þrívíddin af þessu húsi opnaðist ekki. Hinir fliparnir virka áfram.</p> : this.props.children; }
}
export default function Thrividd() {
  const { verk } = useApexc();
  // Síða sem hefur staðið opin kann ekki endilega á nýrri gögn. Flipinn hvarf þá þegjandi.
  if (!erHus(verk.hus3d)) return (
    <div className={`${s.kort} ${s.kortEfni}`} role="alert">
      <p>Húsið hefur verið uppfært síðan þessi síða var opnuð. Sjáist þetta aftur eftir að hún er sótt er galli í gögnum hússins.</p>
      <div className={s.rod} style={{ marginTop: 12 }}><button type="button" className={`${s.takki} ${s.blar}`} onClick={() => location.reload()}>Sækja nýju útgáfuna</button></div>
    </div>
  );
  return <Villumork><Husmynd /></Villumork>;
}

function Husmynd() {
  const { segja } = useApexc(), malin = useMalin(), { grunnur, stada, hus, val, eigin, saga, vista } = malin;
  const strigi = useRef<HTMLCanvasElement>(null), merki = useRef<HTMLDivElement>(null), attaviti = useRef<HTMLDivElement>(null), svid = useRef<HTMLDivElement>(null), oskreitur = useRef<HTMLTextAreaElement>(null);
  const [sena, setSena] = useState<Sena | null>(null), [villa, setVilla] = useState("");
  const throngt = useSyncExternalStore(hlustaThrongt, () => matchMedia(THRONGT).matches, () => false);
  const [hamur, setHamur] = useState<Hamur>("yfirlit"), [utgafa, setUtgafa] = useState<Utgafa>("idag");
  const [maelir, setMaelir] = useState(false), [punktar, setPunktar] = useState(0), [maelt, setMaelt] = useState<Opidmal | undefined>(), [synaOpid, setSynaOpid] = useState(false);
  const [valid, setValid] = useState<string | null>(null), [dregid, setDregid] = useState<Hlutur | null>(null);
  const [flipi, setFlipi] = useState<(typeof FLIPAR3D)[number][0]>("herbergi"), [opid, setOpid] = useState<string | null>(null);
  const [osk, setOsk] = useState(""), [oskHerb, setOskHerb] = useState(hus.herbergi[0]?.id ?? ALLT_HUSID);
  /** Hlutur á ferð með örvalyklunum. Vistast einu sinni, þegar lyklinum er sleppt. */
  const [yta, setYta] = useState<{ id: string; h: Hlutur } | null>(null);

  const innbu = useMemo(() => { const i = radad(hus, stada, thekkt); return yta && i[yta.id] ? { ...i, [yta.id]: yta.h } : i; }, [hus, stada, yta]);
  const veggir = useMemo(() => veggirNu(hus, utgafa, val), [hus, utgafa, val]);
  const syntLykill = HOK.map((k) => stada.val?.[`syna.${k}`] ?? "").join();
  const synt = useMemo(() => Object.fromEntries(HOK.map((k, i) => { const g = syntLykill.split(",")[i]; return [k, g ? g === "ja" : SJALFGEFID[k]]; })) as unknown as Synt, [syntLykill]);
  const oskir = useMemo(() => Object.entries(stada.oskir ?? {}).sort((a, b) => String(a[1].skrad).localeCompare(String(b[1].skrad))), [stada]);
  const fjoldi = useMemo(() => oskir.reduce<Record<string, number>>((f, [, o]) => (o.gert ? f : { ...f, [o.herb]: (f[o.herb] ?? 0) + 1 }), {}), [oskir]);
  const tvaerUtgafur = hus.veggir.some((v) => v.utgafa);

  const synaEda = (k: keyof Synt, a: boolean) => { if (k === "husgogn") setValid(null); malin.syna(k, a, SJALFGEFID[k]); };
  const vistaHlut = (id: string, x: Hlutur | null) => {
    setYta(null);
    void vista({ innbu: { [id]: x ? snyrta(x) : hus.innbu?.[id] ? { burt: true } : null }, ...losaHlut(stada, id) });
  };
  const ljukaYtu = () => { if (yta) vistaHlut(yta.id, yta.h); };
  const afturkalla = () => { setValid(null); sena?.hreinsaMaelingu(); malin.afturkalla(); };
  const opnaHerbergi = (id: string) => { setFlipi("herbergi"); setOpid(id); };

  // Sviðið lifir lengur en hver teikning á síðunni: það kallar alltaf í nýjustu föllin.
  const punktarKomnir = (n: number, q?: typeof maelt) => { setPunktar(n); setMaelt(q); };
  const bod = useRef({ valid: setValid, dregid: setDregid, faerdur: vistaHlut, herbergi: opnaHerbergi, maelt: punktarKomnir });
  useEffect(() => { bod.current = { valid: setValid, dregid: setDregid, faerdur: vistaHlut, herbergi: opnaHerbergi, maelt: punktarKomnir }; });
  useEffect(() => {
    let lifandi = true, x: Sena | null = null;
    saekjaThree().then((T) => {
      if (!lifandi || !strigi.current || !merki.current) return;
      x = new Sena(T, strigi.current, merki.current, { herb: h3.herb, fjoldi: h3.fjoldi, mal: h3.mal, butur: h3.butur, maeling: h3.maeling, eigin: h3.eigin }, {
        valid: (i) => bod.current.valid(i), dregid: (i) => bod.current.dregid(i), faerdur: (i, o) => bod.current.faerdur(i, o), herbergi: (i) => bod.current.herbergi(i), maelt: (n, q) => bod.current.maelt(n, q),
      });
      x.eftirTeikningu = () => attaviti.current?.style.setProperty("--n", `${x?.nordur() ?? 0}deg`);
      if (process.env.NODE_ENV !== "production") (window as unknown as { __sena?: Sena }).__sena = x; // prófin spyrja hvar hlutir lenda á skjánum
      setSena(x);
    }).catch(() => lifandi && setVilla("Þrívíddin opnaðist ekki. Athugaðu netsambandið og opnaðu flipann aftur."));
    return () => { lifandi = false; x?.eyda(); setSena(null); };
  }, []);
  useEffect(() => { sena?.setjaHus(hus, utgafa, val, grunnur); }, [sena, hus, utgafa, val, grunnur]);
  useEffect(() => { sena?.setjaInnbu(innbu); }, [sena, innbu]);
  useEffect(() => { sena?.setjaOskir(fjoldi); }, [sena, fjoldi]);
  useEffect(() => { sena?.setjaEiginMal(eigin); }, [sena, eigin]);
  useEffect(() => { sena?.setjaSyna(synt); }, [sena, synt]);
  useEffect(() => { sena?.setjaMaeli(maelir); }, [sena, maelir]);
  useEffect(() => { sena?.velja(valid); }, [sena, valid]);

  const skiptaHam = (h: Hamur, stadur?: [number, number]) => { setHamur(h); if (h === "inni") setValid(null); sena?.setjaHam(h, stadur); };
  const baetaVid = (t: string) => {
    if (!sena) return;
    const [x, z] = sena.lending(), id = nyttId("h"), v = VORUR[t];
    setUtgafa("idag");
    synaEda("husgogn", true);
    setMaelir(false);
    sena.hreinsaMaelingu();
    vistaHlut(id, { t, x, z, r: 0, ...(v.teygja ? { b: v.b } : {}) });
    if (hamur === "inni") skiptaHam("ofan");
    setValid(id);
    if (innerWidth <= 900) svid.current?.scrollIntoView({ block: "start" });
  };

  const hlutur = valid ? (dregid ?? innbu[valid]) : undefined, vara = hlutur ? VORUR[hlutur.t] : undefined;
  useEffect(() => { if (valid && !innbu[valid]) setValid(null); }, [valid, innbu]);
  const bil = hlutur && vara ? bilTilHlida(hlutur, vara, veggir) : null;
  const stilla = (f: (x: Hlutur) => Hlutur) => { if (valid && hlutur) vistaHlut(valid, f(hlutur)); };
  const snua = () => stilla((x) => sena?.leggja({ ...x, r: x.r + 90 }, valid) ?? x);
  /** Ný breidd eða dýpt. Hluturinn stendur kyrr upp við vegginn sem hann snýr bakinu að. */
  const staerd = (k: "b" | "d" | "h", m: number) => stilla((x) => {
    const n = innan(m), v = (x.r * Math.PI) / 180, fram = k === "d" ? (n - dypt(x, vara!)) / 2 : 0;
    return { ...x, [k]: n, x: x.x + Math.sin(v) * fram, z: x.z + Math.cos(v) * fram };
  });
  const afrita = () => {
    if (!hlutur || !vara) return;
    const k = stadarkassi(hlutur, vara), id = nyttId("h"), thvert = hlutur.r % 180 !== 0;
    vistaHlut(id, { ...hlutur, x: hlutur.x + (thvert ? 0 : k[2] - k[0]), z: hlutur.z + (thvert ? k[3] - k[1] : 0) });
    setValid(id);
  };
  const fjarlaegja = () => { if (valid) { setValid(null); vistaHlut(valid, null); } };

  const lyklar = (e: React.KeyboardEvent) => {
    const k = e.key, att: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "z") { e.preventDefault(); return yta ? setYta(null) : afturkalla(); }
    if (k === "Escape") { setValid(null); setMaelir(false); if (maelt) sena?.hreinsaMaelingu(); return; }
    if (att[k] && (valid || hamur === "inni")) {
      e.preventDefault();
      if (sena?.skref(...att[k]) || !valid || !hlutur) return;
      const [dx, dz] = sena?.afSkja(...att[k]) ?? att[k];
      const [x, z] = sena?.innan(hlutur.x + dx * 0.05, hlutur.z + dz * 0.05) ?? [hlutur.x, hlutur.z];
      setYta({ id: valid, h: { ...hlutur, x, z } });
    } else if (valid && k.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey) snua();
    else if (valid && (k === "Delete" || k === "Backspace")) { e.preventDefault(); fjarlaegja(); }
  };

  const byrjaAdMaela = () => {
    setValid(null);
    setSynaOpid(false);
    setUtgafa("idag");
    synaEda("mal", true);
    setMaelir(true);
    if (innerWidth <= 900) svid.current?.scrollIntoView({ block: "start" });
  };
  const lysa = useCallback((k: Ferningur[]) => sena?.lysa(k), [sena]), lokaMali = useCallback(() => sena?.hreinsaMaelingu(), [sena]);
  const opnaIMynd = (q: Opidmal) => {
    if (hamur === "inni") skiptaHam("ofan");
    setUtgafa("idag");
    setMaelir(false);
    sena?.skodaMal(q);
    setTimeout(() => sena?.opnaMal(q)); // á eftir mælihamnum, sem hreinsar mál sem er opið
    if (innerWidth <= 900) svid.current?.scrollIntoView({ block: "start" });
  };
  const skraOsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = osk.trim();
    if (!t) return oskreitur.current?.focus();
    setOsk("");
    if (await vista({ oskir: { [nyttId("o")]: { texti: t, herb: oskHerb, gert: false, skrad: new Date().toISOString() } } })) segja("Óskin er skráð");
    else setOsk((x) => (x ? `${t}\n${x}` : t)); // textinn má ekki týnast
  };
  const breytaOsk = (id: string, o: Osk | null) => void vista({ oskir: { [id]: o } });
  const visbending = maelir ? (punktar === 1 ? "Ýttu á hinn endann." : "Dragðu línu frá einum stað að öðrum og slepptu. Hún grípur í veggi, hurðir og horn.")
    : utgafa === "teikning" ? "Gult er á teikningunni en ekki í húsinu í dag."
    : synt.mal && !synaOpid ? "Ýttu á mál til að leiðrétta það."
    : hamur === "inni" ? "Dragðu til að horfa í kringum þig. Smelltu á gólfið til að ganga þangað." : "";
  const stadir = [...hus.herbergi.map((x) => ({ id: x.id, heiti: x.heiti })), { id: ALLT_HUSID, heiti: "Allt húsið" }];
  /** Ósk á herbergi sem er ekki lengur til stendur undir „Allt húsið". */
  const hvar = (o: Osk) => (stadir.some((x) => x.id === o.herb) ? o.herb : ALLT_HUSID);
  const flettaFlipum = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    const f = FLIPAR3D[(FLIPAR3D.findIndex(([x]) => x === flipi) + d + FLIPAR3D.length) % FLIPAR3D.length][0];
    setFlipi(f);
    document.getElementById(`h3f-${f}`)?.focus();
  };

  // Í síma stendur spjaldið undir myndinni: ofan á henni huldi það hlutinn sem á að draga
  const valinn = hlutur && vara ? (
    <div className={h3.valinn} role="group" aria-label={`Valið: ${vara.heiti}`}>
      <div>
        <strong>{vara.heiti}</strong>
        {vara.frjalst ? null : <span>{cm(breidd(hlutur, vara))} × {cm(dypt(hlutur, vara))} × {cm(vara.h)} cm</span>}
      </div>
      <div className={h3.reitir}>
        {vara.teygja ? <Malreitur key={`b${valid}`} heiti="Breidd" min={0.05} max={8} m={breidd(hlutur, vara)} setja={(m) => staerd("b", m)} /> : null}
        {vara.frjalst?.includes("d") ? <Malreitur key={`d${valid}`} heiti="Dýpt" min={0.05} max={8} m={dypt(hlutur, vara)} setja={(m) => staerd("d", m)} /> : null}
        {vara.frjalst?.includes("h") ? <Malreitur key={`h${valid}`} heiti="Hæð" min={0.05} max={8} m={hlutur.h ?? vara.h - (vara.hangir ?? 0)} setja={(m) => staerd("h", m)} /> : null}
        {bil?.map((q, i) => q ? <Malreitur key={`${i}${valid}`} heiti={`${i ? "Hægri" : "Vinstri"}: að ${q.ad === "op" ? "opi" : q.ad}`} m={q.m} setja={(m) => stilla((x) => faeraBil(x, vara, veggir, i as 0 | 1, m))} /> : null)}
      </div>
      <div className={h3.hnappar}>
        <button type="button" onClick={snua}><RotateCw size={17} aria-hidden="true" />Snúa</button>
        <button type="button" onClick={afrita}><Copy size={16} aria-hidden="true" />Afrita</button>
        <button type="button" onClick={fjarlaegja}><Trash2 size={16} aria-hidden="true" />Taka út</button>
        <button type="button" className={h3.buid} onClick={() => setValid(null)}><Check size={17} aria-hidden="true" />Búið</button>
      </div>
    </div>
  ) : null;
  return (
    <div className={h3.grind}>
      <div className={`${s.kort} ${h3.svid}`} ref={svid}>
        <canvas ref={strigi} tabIndex={0} role="application" aria-label="Húsið í þrívídd. Dragðu til að snúa, skrunaðu til að stækka." onKeyDown={lyklar} onKeyUp={(e) => { if (e.key.startsWith("Arrow")) ljukaYtu(); }} onBlur={ljukaYtu} />
        <div ref={merki} className={h3.merki} aria-hidden="true" />
        {villa ? <p className={h3.bida} role="alert">{villa}</p> : sena ? null : <p className={h3.bida} role="status">Opna þrívíddina …</p>}
        <div className={h3.efri}>
          <div className={h3.rofi} role="group" aria-label="Sjónarhorn">{HAMIR.map(([h, t]) => <button key={h} type="button" aria-pressed={hamur === h} onClick={() => skiptaHam(h)}>{t}</button>)}</div>
          {tvaerUtgafur ? <div className={h3.rofi} role="group" aria-label="Útgáfa hússins">{(["idag", "teikning"] as const).map((u) => <button key={u} type="button" aria-pressed={utgafa === u} onClick={() => { setValid(null); setUtgafa(u); }}>{u === "idag" ? "Í dag" : "Teikningin"}</button>)}</div> : null}
        </div>
        <div className={h3.nedri}>
          {visbending && !hlutur && !maelt ? <p className={h3.visbending} role="status">{visbending}</p> : null}
          {maelt ? <Malform key={`${maelt.eigid?.id}${maelt.a}${maelt.b}`} malin={malin} maelt={maelt} lysa={lysa} loka={lokaMali} vistad={() => { setUtgafa("idag"); synaEda("mal", true); }} /> : hlutur && vara && !throngt ? valinn : (<>
            <div className={`${h3.synt} ${synaOpid ? h3.opid : ""}`} id="h3-synt" role="group" aria-label="Hvað á að sjást?">
              {SYNT.filter(([k]) => (hamur !== "inni" || k === "husgogn") && (k !== "husgogn" || utgafa === "idag")).map(([k, t]) => <label key={k}><input type="checkbox" checked={synt[k]} onChange={(e) => synaEda(k, e.target.checked)} />{t}</label>)}
            </div>
            <div className={h3.tol} role="group" aria-label="Verkfæri">
              <button type="button" className={h3.adeinsSimi} aria-expanded={synaOpid} aria-controls="h3-synt" onClick={() => setSynaOpid(!synaOpid)}><Layers size={17} aria-hidden="true" />Sýna</button>
              <label className={h3.hak}><input type="checkbox" checked={synt.mal} onChange={(e) => synaEda("mal", e.target.checked)} />Öll mál</label>
              <button type="button" aria-pressed={maelir} onClick={() => (maelir ? setMaelir(false) : byrjaAdMaela())}><Ruler size={17} aria-hidden="true" />Mæla</button>
              {saga.length ? <button type="button" onClick={afturkalla}><Undo2 size={17} aria-hidden="true" />Afturkalla</button> : null}
            </div>
          </>)}
        </div>
        {hamur === "inni" || (hlutur && !throngt) || maelt ? null : <div className={h3.adhverfing} role="group" aria-label="Stækkun"><button type="button" aria-label="Stækka" onClick={() => sena?.staekkaUmTakka(true)}><Plus size={19} aria-hidden="true" /></button><button type="button" aria-label="Minnka" onClick={() => sena?.staekkaUmTakka(false)}><Minus size={19} aria-hidden="true" /></button></div>}
        <div className={h3.attaviti} ref={attaviti} aria-hidden="true"><i /><span>N</span></div>
      </div>

      {throngt ? valinn : null}

      <section className={`${s.kort} ${h3.spjald}`} aria-label="Herbergi, húsgögn og óskir">
        <div className={h3.flipar} role="tablist" onKeyDown={flettaFlipum}>
          {FLIPAR3D.map(([f, t]) => (
            <button key={f} type="button" role="tab" tabIndex={flipi === f ? 0 : -1} id={`h3f-${f}`} aria-controls={`h3s-${f}`} aria-selected={flipi === f} onClick={() => setFlipi(f)}>{t}{f === "oskir" && oskir.some(([, o]) => !o.gert) ? <b className={h3.fjoldi}>{oskir.filter(([, o]) => !o.gert).length}</b> : null}</button>
          ))}
        </div>

        {flipi === "herbergi" ? (
          <div role="tabpanel" id="h3s-herbergi" aria-labelledby="h3f-herbergi">
            {hus.lysing ? <p className={h3.skyring}>{hus.lysing}</p> : null}
            <ul className={h3.herbergi}>
              {hus.herbergi.map((x) => (
                <li key={x.id}>
                  <button type="button" aria-expanded={opid === x.id} onClick={() => { const o = opid === x.id ? null : x.id; setOpid(o); if (o) sena?.skoda(o); }}><span>{x.heiti}</span><span>{x.mal}</span><span>{m2(x.m2 || flatarmal(x.p))}</span></button>
                  {opid === x.id ? (
                    <div>
                      <p>{x.lysing}{fjoldi[x.id] ? ` Skráðar óskir: ${fjoldi[x.id]}.` : ""}</p>
                      <button type="button" onClick={() => { setOskHerb(x.id); setFlipi("oskir"); setTimeout(() => oskreitur.current?.focus()); }}>Skrá ósk hér</button>
                      <button type="button" onClick={() => { const xs = x.p.map((q) => q[0]), zs = x.p.map((q) => q[1]); skiptaHam("inni", x.midja ?? [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]); }}>Ganga þangað inn</button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
            {hus.valkostir?.length ? (
              <div className={h3.valkostir}>
                <h3>Hvernig er þetta í dag?</h3>
                <p>Veldu eða sláðu inn það sem er rétt.</p>
                {hus.valkostir.map((v) => (
                  <div key={v.id} role="group" aria-label={v.heiti}>
                    <span>{v.heiti}</span>
                    {v.lengd ? <Malreitur heiti="Lengd" falid m={Number(val[v.id])} min={v.lengd.min} max={v.lengd.max} setja={(m) => { setUtgafa("idag"); void vista({ val: { [v.id]: String(m) } }); }} /> : <div className={h3.rofi}>{v.kostir.map((k) => <button key={k.gildi} type="button" aria-pressed={val[v.id] === k.gildi} onClick={() => { setUtgafa("idag"); void vista({ val: { [v.id]: k.gildi } }); }}>{k.heiti}</button>)}</div>}
                  </div>
                ))}
              </div>
            ) : null}
            {hus.ath ? <p className={h3.skyring}>{hus.ath}</p> : null}
          </div>
        ) : flipi === "rada" ? (
          <div role="tabpanel" id="h3s-rada" aria-labelledby="h3f-rada">
            <p className={h3.skyring}>Hluturinn lendir á miðri mynd. Dragðu hann á sinn stað, hann leggst sjálfur að vegg.</p>
            {[...new Set(Object.values(VORUR).map((v) => v.flokkur))].map((f) => (
              <div key={f} className={h3.vorur}>
                <h3>{f}</h3>
                {Object.entries(VORUR).filter(([, v]) => v.flokkur === f).map(([t, v]) => (
                  <button key={t} type="button" disabled={!sena} onClick={() => baetaVid(t)}>
                    <Skuggamynd b={v.b} h={v.h} hangir={v.hangir ?? 0} />
                    <span><strong>{v.heiti}</strong><small>{v.ath ?? `${cm(v.b)} × ${cm(v.d)} × ${cm(v.h)} cm`}</small></span>
                    <Plus size={19} aria-hidden="true" />
                  </button>
                ))}
              </div>
            ))}
          </div>
        ) : flipi === "mal" ? (
          <div role="tabpanel" id="h3s-mal" aria-labelledby="h3f-mal">
            <Malalisti malin={malin} opna={opnaIMynd} byrja={byrjaAdMaela} ovirkt={!sena} nota="Ofnar og fataskápar eru undir „Raða inn“, í flokknum „Fyrir í húsinu“. Þar slærðu inn stærðina og bilið að hurð, horni eða vegg." />
          </div>
        ) : (
          <div role="tabpanel" id="h3s-oskir" aria-labelledby="h3f-oskir">
            <form className={h3.oskform} onSubmit={skraOsk}>
              <label htmlFor="h3-osk">Hverju viltu breyta eða bæta við?</label>
              <textarea id="h3-osk" ref={oskreitur} rows={2} maxLength={600} value={osk} onChange={(e) => setOsk(e.target.value)} />
              <div><select aria-label="Herbergi" value={oskHerb} onChange={(e) => setOskHerb(e.target.value)}>{stadir.map((x) => <option key={x.id} value={x.id}>{x.heiti}</option>)}</select><button type="submit" className={`${s.takki} ${s.blar}`}>Skrá ósk</button></div>
            </form>
            {oskir.length ? stadir.filter((x) => oskir.some(([, o]) => hvar(o) === x.id)).map((x) => (
              <div key={x.id} className={h3.oskir}>
                <h3>{x.heiti}</h3>
                {oskir.filter(([, o]) => hvar(o) === x.id).map(([id, o]) => (
                  <div key={id} className={o.gert ? h3.gert : undefined}>
                    <label><input type="checkbox" checked={!!o.gert} onChange={() => breytaOsk(id, { ...o, gert: !o.gert })} /><span>{o.texti}</span></label>
                    <button type="button" aria-label={`Taka út: ${o.texti}`} onClick={() => breytaOsk(id, null)}><X size={18} aria-hidden="true" /></button>
                  </div>
                ))}
              </div>
            )) : <p className={h3.skyring}>Engar óskir enn. Það sem þú skrifar hér sést líka sem tala á herberginu í myndinni.</p>}
          </div>
        )}
      </section>
    </div>
  );
}

/** Lítil framhlið vörunnar í réttum hlutföllum við lofthæð. */
function Skuggamynd({ b, h, hangir }: { b: number; h: number; hangir: number }) {
  const k = 42 / 2.6, br = Math.min(50, b * k);
  return <svg viewBox="0 0 52 44" width="52" height="44" aria-hidden="true"><path d="M0 43.5h52" stroke="#8ea3c0" /><rect x={26 - br / 2} y={43 - h * k} width={br} height={(h - hangir) * k} rx="1" fill="#f3f8ff" stroke="#0b2146" strokeWidth="1.3" /></svg>;
}
