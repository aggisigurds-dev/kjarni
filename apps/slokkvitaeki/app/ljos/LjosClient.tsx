"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { gildirStadir, sameina, type Sena, type Skrad, type Stadir, type Stadur, type Taeki } from "./bunadur";
import { Bunadarflipi } from "./Bunadarflipi";
import { erTeikning, husid, type Eining } from "./einingar";
import { Grunnmynd, type Adgerdir } from "./Grunnmynd";
import { Heimatenging, type Svar } from "./heimatenging";
import { herbergisheiti, type Teikning } from "./herbergi";
import { letur } from "./letur";
import { erLykill, hreinnKodi, nyrKodi, type Breyting, type HeimaLjos, type Kerfi } from "./ras";
import { ljosval, Senur, Stjornbord, type Senuval, type Styring } from "./Stjornbord";
import { Takn } from "./Takn";
import { Kerfalisti, TengjaAnnad, TengjaThennanSima } from "./Tengjast";
import t from "./litir.module.css";
import s from "./ljos.module.css";

const LYKILL_LS = "ljos-lykill", TEIKNING_LS = "ljos-teikning", STADIR_LS = "ljos-stadir";
const geymt = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } };
const geyma = (k: string, v: unknown) => { try { if (v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch {} };
/** Staðan er lesin á fimm sekúndna fresti. Sé hún óbreytt heldur hún sér, svo síðan og teikningin teiknast ekki aftur. */
const efNytt = <T,>(nytt: T) => (fyrri: T) => (JSON.stringify(fyrri) === JSON.stringify(nytt) ? fyrri : nytt);

const lit = (key: string, label: string, bri: number, color: string): Senuval => ({ key, label, bri, litur: color, breyting: { on: true, bri, color } });
const SENUR: Senuval[] = [
  lit("kosy10", "Kósý 10%", 10, "#FFB066"), lit("kosy", "Kósý", 40, "#FFC27A"), lit("bjart", "Bjart", 100, "#FFF4E0"),
  { key: "hvitt", label: "Hvítt", bri: 80, litur: "#F4F6FF", breyting: { on: true, bri: 80, white: "neutral" } },
  { key: "slokkt", label: "Slökkt", bri: 0, litur: "#FFFFFF", breyting: { on: false } },
];
const HVITT = { warm: "#FFC27A", neutral: "#FFF1DE", cool: "#E2ECFF" };

// Táknið á skjáborðinu opnar síðuna í eigin glugga með #bord. Chrome man síðustu stærð, svo gluggi sem er of lítill
// fyrir stjórnborðið er stækkaður. Í venjulegum flipa gerir vafrinn ekkert við þessu.
function staekkaGlugga() {
  const b = Math.min(screen.availWidth, 1760), h = Math.min(screen.availHeight, 1040);
  if (b < 1360 || matchMedia("(min-width: 1360px) and (min-height: 560px)").matches) return;
  const { availLeft = 0, availTop = 0 } = screen as Screen & { availLeft?: number; availTop?: number }; // annar skjár eða verkstika til hliðar
  try {
    window.moveTo(availLeft + Math.round((screen.availWidth - b) / 2), availTop + Math.round((screen.availHeight - h) / 2));
    window.resizeTo(b, h);
  } catch {}
}
const eintala = (n: number) => n % 10 === 1 && n % 100 !== 11;

export default function LjosClient() {
  const [ljos, setLjos] = useState<HeimaLjos[]>([]);
  const [demo, setDemo] = useState(false);
  const [villa, setVilla] = useState("");
  const [pin, setPin] = useState("");
  const [val, setVal] = useState(""); // hvað stjórnspjaldið stýrir, sjá Stjornbord
  const [forsyn, setForsyn] = useState<{ ids: string[]; bri: number } | null>(null); // birta sem er verið að draga til
  const [synaAn, setSynaAn] = useState(false);

  // Húsið: myndin kemur frá heimatölvunni og staðir ljósanna líka, svo öll tæki sýni það sama.
  const [teikning, setTeikning] = useState<Teikning>();
  const [stadir, setStadir] = useState<Stadir>({});
  const [radar, setRadar] = useState(false);
  const [aftur, setAftur] = useState<Record<string, Stadur | null>[]>([]); // fyrri staðir, svo hægt sé að afturkalla
  const teikningUtgafa = useRef(""), teikningBid = useRef(0);
  const stadirBreytt = useRef(0), stadirIGangi = useRef(0), stadirHeima = useRef(false), flutt = useRef<Heimatenging | null>(null);
  const stadarod = useRef<Promise<unknown>>(Promise.resolve()); // ein færsla í einu, svo sú síðasta gildi

  // Heimatengingin: lykillinn er í þessu tæki, skeytin fara dulkóðuð beint til heimatölvunnar.
  const [lykill, setLykill] = useState<string | null>(null);
  const [kerfi, setKerfi] = useState<Kerfi[]>([]);
  const [synaQr, setSynaQr] = useState(""); // einnota kóðinn, tómur ef QR-kóðinn er lokaður
  const [taeki, setTaeki] = useState<Taeki[]>(); // vantar þar til brúin sendir listann
  const [skrad, setSkrad] = useState<Skrad[]>([]);
  const [olaesileg, setOlaesileg] = useState(false); // búnaðarskráin í heimatölvunni
  const skradBreytt = useRef(0);
  const [ikeaSenur, setIkeaSenur] = useState<Sena[]>([]); // senur sem eru stilltar í IKEA-appinu
  const heima = useRef<Heimatenging | null>(null);
  const sidastBreytt = useRef(0);
  const iGangi = useRef(0);
  const sidastTokst = useRef(0);
  const villaTil = useRef(0); // villa úr skipun stendur í nokkrar sekúndur þó staðan sé lesin aftur
  const [einnotaKodi, setEinnotaKodi] = useState<string>();
  const bunadargluggi = useRef<HTMLDialogElement>(null), hus = useRef<HTMLElement>(null);

  const tengjast = useCallback((l: string) => {
    try { localStorage.setItem(LYKILL_LS, l); } catch {}
    setEinnotaKodi(undefined);
    setLykill(l);
  }, []);
  // Einnota tengill sem virkar ekki lengur: tæki sem var þegar tengt heldur áfram, annað fær venjulegan kóða.
  const haettaVidTengil = useCallback((sjalfvirkt: boolean) => {
    let l: string | null = null;
    try { l = localStorage.getItem(LYKILL_LS); } catch {}
    if (erLykill(l)) tengjast(l);
    else if (!sjalfvirkt) setEinnotaKodi(undefined);
  }, [tengjast]);
  function aftengja() {
    if (!confirm("Aftengja þetta tæki? Það þarf nýjan kóða til að tengja það aftur.")) return;
    for (const k of [LYKILL_LS, TEIKNING_LS, STADIR_LS]) geyma(k, undefined);
    teikningUtgafa.current = "";
    bunadargluggi.current?.close();
    setLykill(null); setLjos([]); setDemo(true); setKerfi([]); setVilla(""); setSynaQr(""); setTaeki(undefined); setSkrad([]); setIkeaSenur([]);
    setTeikning(undefined); setStadir({}); setRadar(false); setAftur([]); setVal(""); setSynaAn(false);
  }

  const kvarta = (e: unknown) => { villaTil.current = Date.now() + 6000; setVilla(e instanceof Error ? e.message : "Villa"); };
  async function breytaSkra(f: (h: Heimatenging) => Promise<Svar>) {
    if (!heima.current) throw new Error("Tækið er ótengt");
    const x = await f(heima.current);
    skradBreytt.current = Date.now();
    if (x.skrad) setSkrad(x.skrad);
  }

  async function skipun(f: (h: Heimatenging) => Promise<Svar>) {
    const h = heima.current;
    if (!h) return;
    iGangi.current++;
    try { await f(h); villaTil.current = 0; setVilla(""); } catch (e) { kvarta(e); } finally {
      iGangi.current--;
      sidastBreytt.current = Date.now() + 1200; // stöðvarnar eru um sekúndu að segja rétt frá nýju stöðunni
      setTimeout(() => void lesa(), 1500);
    }
  }
  const raesaSenu = (id: string) => void skipun((h) => h.raesaSenu(id));
  function innstunga(id: string, on: boolean) {
    setTaeki((l) => l?.map((x) => (x.id === id ? { ...x, kveikt: on } : x)));
    void skipun((h) => h.innstunga(id, on));
  }

  /** Ný mynd af húsinu er sótt í bakgrunni. Náist hún ekki stendur það sem fyrir er og reynt er aftur eftir hálfa mínútu. */
  const naIMynd = useCallback(async (h: Heimatenging, utgafa: string) => {
    if (utgafa === teikningUtgafa.current || Date.now() < teikningBid.current) return;
    teikningBid.current = Date.now() + 60_000;
    try {
      const ny = await h.saekjaTeikningu(utgafa);
      if (heima.current !== h || !erTeikning(ny)) return;
      teikningUtgafa.current = utgafa;
      teikningBid.current = 0;
      setTeikning(ny);
      geyma(TEIKNING_LS, { utgafa, teikning: ny });
    } catch { teikningBid.current = Date.now() + 30_000; }
  }, []);

  /** Staðir sem þetta tæki geymdi áður fara heim einu sinni. Það sem er þegar vistað þar gildir framar. */
  const flytjaStadi = useCallback(async (h: Heimatenging, heimastadir: Stadir, ids: string[]) => {
    if (flutt.current === h) return;
    flutt.current = h;
    const bida = Object.entries((geymt(STADIR_LS) ?? {}) as Stadir).filter(([id, p]) => !heimastadir[id] && gildirStadir({ [id]: p })), gomlu = bida.filter(([id]) => ids.includes(id));
    try {
      if (gomlu.length) {
        const { stadir: nyir } = await h.setjaStadi(Object.fromEntries(gomlu));
        stadirBreytt.current = Date.now();
        if (nyir && heima.current === h) setStadir(nyir);
      }
      // Ljós sem vantar í svarið, til dæmis af því að kerfi þess er ótengt, heldur sínum stað hér þar til það sést.
      geyma(STADIR_LS, bida.length > gomlu.length ? Object.fromEntries(bida.filter((x) => !gomlu.includes(x))) : undefined);
    } catch {} // reynt aftur næst þegar síðan er opnuð
  }, []);

  const lesa = useCallback(async () => {
    const h = heima.current;
    if (h) {
      const byrjun = Date.now();
      try {
        const x = await h.lesa();
        if (heima.current !== h) return;
        setKerfi(efNytt(x.kerfi ?? []));
        // Kerfi sem brúin hefur ekki náð að lesa enn heldur því sem síðast sást, svo opið form hverfi ekki.
        // Staða sem var lesin áður en síðasta skipun kláraðist er gömul og má ekki snúa takkanum til baka.
        const gamalt = iGangi.current > 0 || byrjun <= sidastBreytt.current;
        if (x.taeki) setTaeki((fyrri) => [...x.taeki!.map((y) => (gamalt && y.kveikt !== undefined ? { ...y, kveikt: fyrri?.find((z) => z.id === y.id)?.kveikt ?? y.kveikt } : y)), ...(fyrri ?? []).filter((y) => x.olesid?.includes(y.kerfi))]);
        if (x.senur) setIkeaSenur(efNytt(x.senur));
        setOlaesileg(x.skrad === null);
        if (x.skrad && byrjun > skradBreytt.current) setSkrad(efNytt(x.skrad));
        stadirHeima.current = Boolean(x.stadir);
        if (x.stadir) {
          if (!stadirIGangi.current && byrjun > stadirBreytt.current) setStadir(efNytt(x.stadir));
          if (x.ljos?.length) void flytjaStadi(h, x.stadir, x.ljos.map((l) => l.id));
        }
        if (x.teikning) void naIMynd(h, x.teikning);
        setDemo(false);
        if (Date.now() > villaTil.current) setVilla("");
        sidastTokst.current = Date.now();
        if (!gamalt) setLjos(efNytt(x.ljos ?? []));
      } catch (e) {
        // Svar sem týndist við rof má ekki setja villu yfir nýrri og rétta stöðu.
        if (heima.current === h && sidastTokst.current < byrjun) setVilla(e instanceof Error ? e.message : "Villa");
      }
      return;
    }
    try {
      const r = await fetch("/api/ljos", { cache: "no-store", headers: { "x-ljos-pin": sessionStorage.getItem("ljos-pin") ?? "" } });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      if (heima.current) return;
      setLjos((j.lights as HeimaLjos[]).map((l) => ({ ...l, canColor: Boolean(l.canColor), canWhite: true })));
      setDemo(j.demo);
      setVilla("");
    } catch (e) {
      setVilla(e instanceof Error ? e.message : "Villa");
    }
  }, [flytjaStadi, naIMynd]);

  useEffect(() => {
    try {
      setPin(sessionStorage.getItem("ljos-pin") ?? "");
      setStadir((geymt(STADIR_LS) ?? {}) as Stadir);
      const merki = new URLSearchParams(location.hash.slice(1)), einnota = hreinnKodi(merki.get("p") ?? "");
      if (merki.has("bord")) staekkaGlugga();
      if (location.hash) history.replaceState(null, "", location.pathname);
      const l = localStorage.getItem(LYKILL_LS);
      if (einnota) setEinnotaKodi(einnota);
      else if (erLykill(l)) { tengjast(l); return; }
    } catch {}
    void lesa();
  }, [lesa, tengjast]);

  useEffect(() => {
    if (!lykill) return;
    sidastTokst.current = 0;
    const g = geymt(TEIKNING_LS) as { utgafa?: string; teikning?: unknown } | null;
    if (typeof g?.utgafa === "string" && erTeikning(g.teikning)) { teikningUtgafa.current = g.utgafa; setTeikning(g.teikning); }
    const h = new Heimatenging(lykill);
    heima.current = h;
    setLjos([]);
    void lesa();
    const timi = setInterval(() => { if (!document.hidden) void lesa(); }, 5000);
    const synilegt = () => { if (!document.hidden) void lesa(); };
    document.addEventListener("visibilitychange", synilegt);
    return () => { clearInterval(timi); document.removeEventListener("visibilitychange", synilegt); heima.current = null; h.loka(); };
  }, [lykill, lesa]);

  async function senda(ids: string[], body: Breyting) {
    if (!ids.length) return;
    setLjos((cur) => cur.map((l) => (ids.includes(l.id) ? { ...l, on: body.on ?? (body.bri || body.color || body.white ? true : l.on), bri: body.bri ?? l.bri, color: body.white ? HVITT[body.white] : body.color ?? l.color } : l)));
    if (heima.current) return skipun((h) => h.breyta(ids, body));
    try {
      const r = await fetch("/api/ljos", { method: "PUT", headers: { "Content-Type": "application/json", "x-ljos-pin": pin }, body: JSON.stringify({ ids, ...body }) });
      if (r.ok) setVilla("");
      else { setVilla((await r.json().catch(() => ({}))).error ?? "Villa"); void lesa(); }
    } catch (e) { setVilla(e instanceof Error ? e.message : "Villa"); void lesa(); }
  }

  /** Eina leiðin sem staður ljóss breytist: sést strax, og svo er hann vistaður heima. null tekur ljósið af sínum stað. Skilar hvort það tókst. */
  async function vistaStadi(breyting: Record<string, Stadur | null>): Promise<boolean> {
    const nyir = { ...stadir };
    for (const [id, p] of Object.entries(breyting)) if (p) nyir[id] = p; else delete nyir[id];
    setStadir(nyir);
    const h = heima.current;
    if (!h || !stadirHeima.current) { geyma(STADIR_LS, nyir); return true; }
    stadirIGangi.current++;
    try {
      const svar = stadarod.current.then(() => h.setjaStadi(breyting));
      stadarod.current = svar.catch(() => {});
      const x = await svar;
      if (x.stadir && stadirIGangi.current === 1) setStadir(efNytt(x.stadir));
      return true;
    } catch (e) { kvarta(e); setTimeout(() => void lesa(), 300); return false; } finally { stadirIGangi.current--; stadirBreytt.current = Date.now(); }
  }

  const styring: Styring = { senda: (ids, b) => void senda(ids, b), forskoda: (ids, bri) => setForsyn(bri === null ? null : { ids, bri }) };
  const synd = useMemo(() => (forsyn ? ljos.map((l) => (forsyn.ids.includes(l.id) ? { ...l, on: true, bri: forsyn.bri } : l)) : ljos), [ljos, forsyn]);
  const h = useMemo(() => husid(synd, stadir, teikning), [synd, stadir, teikning]);
  const naest = ljos.filter((l) => l.reachable).map((l) => l.id), kveikt = synd.filter((l) => l.on && l.reachable).length;
  const rodVal = h.rodir.find((r) => r.heiti === val), valin = useMemo(() => (rodVal ? rodVal.einingar : h.einingar.filter((e) => ljosval(e) === val)).flatMap((e) => e.ids), [rodVal, h, val]);

  // Teikningin er aðeins teiknuð upp á nýtt þegar ljósin breytast, svo aðgerðirnar sem hún fær eru alltaf þær sömu.
  const nyjast = useRef<Adgerdir>(null!);
  useEffect(() => {
    nyjast.current = {
      smellaLjos: (e, valid) => { if (!valid) setVal(ljosval(e)); else void senda(e.ljos.filter((l) => l.reachable).map((l) => l.id), { on: !e.ljos.some((l) => l.on) }); },
      smellaGolf: (e) => { const r = h.rodir.find((x) => x.einingar.includes(e))?.heiti ?? ""; setVal(r === val ? "" : r); },
      faera: (e, x, y) => { setAftur((a) => [...a, Object.fromEntries(e.ids.map((id) => [id, stadir[id] ?? null]))]); void vistaStadi(Object.fromEntries(e.ids.map((id) => [id, { x, y }]))); },
    };
  });
  const adgerdir = useMemo<Adgerdir>(() => ({ smellaLjos: (e: Eining, valid: boolean) => nyjast.current.smellaLjos(e, valid), smellaGolf: (e: Eining) => nyjast.current.smellaGolf(e), faera: (e: Eining, x: number, y: number) => nyjast.current.faera(e, x, y) }), []);

  function rada(a: boolean) {
    setRadar(a);
    setAftur([]);
    if (a) hus.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }
  function afturkalla() {
    const sidast = aftur.at(-1);
    if (!sidast) return;
    setAftur((a) => a.slice(0, -1));
    void vistaStadi(sidast).then((tokst) => { if (!tokst) setAftur((a) => [...a, sidast]); });
  }

  const rafhlodur = sameina(taeki ?? [], skrad).filter((l) => l.rafhlada !== undefined && l.rafhlada <= 10).length;
  const anHerbergi = [...new Set(h.an.map((l) => herbergisheiti(l.room)))].map((r) => `${r}: ${h.an.filter((l) => herbergisheiti(l.room) === r).map((l) => l.name.trim()).join(", ")}`);

  const synaHus = Boolean(lykill) || (!demo && ljos.length > 0), villubord = villa && <p role="alert" className={s.villubord}>{villa}</p>;
  const tengja = !lykill && <TengjaThennanSima key={einnotaKodi ?? "kodi"} aLykil={tengjast} einnotaKodi={einnotaKodi} haetta={haettaVidTengil} />;

  return (
    <main className={`${s.sida} ${t.thema} ${letur.className}`} style={{ "--hlutfall": h.rammi[2] / h.rammi[3] } as CSSProperties}>
      <header className={s.haus}>
        <div className={s.heiti}>
          <h1>Ljósin heima</h1>
          <p>{demo ? "Sýnishorn, tækið er ótengt" : lykill && !ljos.length ? "Sæki stöðuna" : `${kveikt} af ${ljos.length} ljósum kveikt`}</p>
        </div>
        {lykill && (
          <section aria-label="Fjarstýringar og búnaður">
            <button type="button" className={s.bunadartakki} aria-haspopup="dialog" onClick={() => bunadargluggi.current?.showModal()}>
              <Takn n="fjarstyring" />
              <span>Búnaður{rafhlodur > 0 && <small>{rafhlodur} {eintala(rafhlodur) ? "þarf" : "þurfa"} rafhlöðu</small>}</span>
            </button>
            {/* Listinn og formin lifa áfram þó glugganum sé lokað eða skjánum snúið, svo innsláttur tapist ekki. */}
            <dialog ref={bunadargluggi} className={s.gluggi} aria-label="Búnaður" onClose={() => setSynaQr("")} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
              <div className={s.bladid}>
                <div className={s.gluggahaus}>
                  <h2>Búnaður</h2>
                  <button type="button" className={s.hringur} aria-label="Loka" onClick={() => bunadargluggi.current?.close()}><Takn n="loka" /></button>
                </div>
                {taeki && <Bunadarflipi taeki={taeki} skrad={skrad} olaesileg={olaesileg} senur={ikeaSenur} innstunga={innstunga} velja={async (x, sena) => { await heima.current?.veljaTakka(x, sena); await lesa(); }} herbergiLjosa={ljos.map((l) => l.room)} vista={(x) => breytaSkra((y) => y.skraTaeki(x))} eyda={(id) => breytaSkra((y) => y.eydaTaeki(id))} />}
                <section className={s.tengingar} aria-label="Tengingar">
                  <h3>Tengingar</h3>
                  {kerfi.length > 0 && <Kerfalisti kerfi={kerfi} paraHue={async () => { await heima.current?.paraHue(); await lesa(); }} />}
                  {synaQr ? <TengjaAnnad lykill={lykill} kodi={synaQr} loka={() => setSynaQr("")} /> : (
                    <div className={s.takkarod}>
                      <button type="button" className={s.takki} onClick={() => setSynaQr(nyrKodi())}>Tengja annan síma</button>
                      <button type="button" className={s.takki} onClick={aftengja}>Aftengja þetta tæki</button>
                    </div>
                  )}
                  <p>Heimatölvan stýrir ljósunum, svo það þarf að vera kveikt á henni.</p>
                </section>
              </div>
              {villubord /* glugginn liggur ofan á síðunni og skyggir á villuna þar */}
            </dialog>
          </section>
        )}
        <button type="button" className={s.slokkva} disabled={!kveikt} aria-label="Slökkva á öllum ljósum" onClick={() => void senda(naest, { on: false })}><Takn n="slokkva" /><span>Slökkva allt</span></button>
      </header>

      {synaHus ? (
        <section ref={hus} className={s.hus} aria-label="Grunnmynd">
          <Grunnmynd rammi={h.rammi} teikning={teikning} einingar={h.einingar} synaAn={synaAn} radar={radar} valin={valin} {...adgerdir} />
        </section>
      ) : <div className={s.otengt}>{tengja}</div>}

      <section className={s.stjorn} aria-label="Ljós">
        {radar && (
          <div className={s.radarbord} role="status">
            <p>Dragðu ljósin á sinn stað</p>
            <button type="button" className={s.takki} disabled={!aftur.length} onClick={afturkalla}>Afturkalla</button>
            <button type="button" className={s.adal} onClick={() => rada(false)}>Lokið</button>
          </div>
        )}
        {synaHus && tengja}
        {!lykill && !demo && (ljos.length > 0 || villa === "Rangt PIN") && (
          <label className={s.merki}>PIN
            <input className={s.reitur} type="password" inputMode="numeric" value={pin} onBlur={() => void lesa()} onChange={(e) => { setPin(e.target.value); try { sessionStorage.setItem("ljos-pin", e.target.value); } catch {} }} />
          </label>
        )}
        <Senur senur={SENUR} velja={(b) => void senda(naest, b)} />
        <Stjornbord hus={h} val={val} velja={setVal} styring={styring} ikeaSenur={ikeaSenur} raesaSenu={raesaSenu} />
        <div className={s.nedst}>
          {h.an.length > 0 && <button type="button" className={s.kyrr} aria-expanded={synaAn} onClick={() => setSynaAn(!synaAn)}>{h.an.length} ljós {eintala(h.an.length) ? "nær" : "ná"} ekki sambandi<Takn n="or" /></button>}
          {synaHus && !radar && h.einingar.length > 0 && <button type="button" className={s.kyrr} onClick={() => rada(true)}><Takn n="rada" />Raða ljósum</button>}
          {synaAn && h.an.length > 0 && <ul>{anHerbergi.map((x) => <li key={x}>{x}</li>)}</ul>}
        </div>
      </section>

      {villubord}
    </main>
  );
}
