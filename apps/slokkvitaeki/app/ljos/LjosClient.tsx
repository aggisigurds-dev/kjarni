"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Ljos } from "../api/ljos/route";
import { athygli, sameina, type Sena, type Skrad, type Taeki } from "./bunadur";
import { Bunadarflipi } from "./Bunadarflipi";
import { Heimatenging, type Svar } from "./heimatenging";
import { herbergiLykill } from "./herbergi";
import { erLykill, hreinnKodi, nyrKodi, type Breyting, type Kerfi } from "./ras";
import { Stjornbord } from "./Stjornbord";
import { Kerfalisti, TengjaAnnad, TengjaThennanSima } from "./Tengjast";
import t from "./litir.module.css";
import s from "./ljos.module.css";

const LYKILL_LS = "ljos-lykill";

const SENUR = [
  { key: "kosy10", label: "Kósý 10%", swatch: "#FFB066", on: true, bri: 10, color: "#FFB066" },
  { key: "kosy", label: "Kósý", swatch: "#FFC27A", on: true, bri: 40, color: "#FFC27A" },
  { key: "bjart", label: "Bjart", swatch: "#FFF4E0", on: true, bri: 100, color: "#FFF4E0" },
  { key: "hvitt", label: "Hvítt", swatch: "#FBFBFF", on: true, bri: 80, white: "neutral" as const },
  { key: "slokkt", label: "Slökkt", swatch: "#2E323D", on: false },
] as const;

const senubreyting = (x: (typeof SENUR)[number]): Breyting => (x.on ? { on: true, bri: x.bri, ...("white" in x ? { white: x.white } : { color: x.color }) } : { on: false });

const LITIR = ["#FF5A5A", "#FF9A3C", "#FFD84A", "#7CE07C", "#3FD6C8", "#5CC8FF", "#4C7DFF", "#B07CFF", "#FF6FC8", "#FFC27A"];

// Herbergi (smellusvæði) í hnitum teikningarinnar /ljos-grunnmynd.jpg (1080×1170). Röð skiptir máli.
const HERBERGI = [
  { key: "hjon", nafn: "Hjón", x: 180, y: 150, w: 270, h: 360 },
  { key: "barn1", nafn: "Barn", x: 455, y: 150, w: 195, h: 350 },
  { key: "stofa", nafn: "Stofa", x: 655, y: 150, w: 305, h: 565 },
  { key: "thvottur", nafn: "Þvottur", x: 180, y: 510, w: 240, h: 255 },
  { key: "hol", nafn: "Sjónvarpshol", x: 345, y: 505, w: 405, h: 360 },
  { key: "barn2", nafn: "Barn", x: 180, y: 770, w: 240, h: 330 },
  { key: "bad", nafn: "Bað", x: 420, y: 870, w: 155, h: 230 },
  { key: "anddyri", nafn: "Anddyri", x: 575, y: 870, w: 180, h: 230 },
  { key: "eldhus", nafn: "Eldhús", x: 755, y: 715, w: 205, h: 385 },
  { key: "svalir", nafn: "Svalir", x: 650, y: 10, w: 335, h: 140 },
] as const;

// Staðir þar sem ljós eru á teikningunni (merkt af eiganda). Ljós raðast á þessa staði eftir herbergi.
const LJOSASTADIR: Record<string, { x: number; y: number }[]> = {
  living: [{ x: 822, y: 312 }],
  dining: [{ x: 826, y: 523 }],
  hol: [{ x: 535, y: 588 }, { x: 530, y: 775 }, { x: 584, y: 772 }, { x: 684, y: 769 }],
  eldhus: [{ x: 861, y: 765 }, { x: 869, y: 881 }, { x: 869, y: 981 }],
  anddyri: [{ x: 684, y: 973 }],
};
const NAFN: Record<string, string> = {
  hjon: "Hjón", barn1: "Barn (norður)", barn2: "Barn (suður)", stofa: "Stofa", thvottur: "Þvottur",
  hol: "Sjónvarpshol", bad: "Bað", anddyri: "Anddyri", eldhus: "Eldhús", svalir: "Svalir",
};

// Stjórnborðið þarf breidd fyrir þrjá dálka. Annars, og í símum, er síðan ein heild sem skrunast.
const BREITT = "(min-width: 1360px) and (min-height: 560px)";
const fylgjast = (f: () => void) => { const m = matchMedia(BREITT); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };

// Táknið á skjáborðinu opnar síðuna í eigin glugga með #bord. Chrome man síðustu stærð, svo gluggi sem er of lítill
// fyrir stjórnborðið er stækkaður. Í venjulegum flipa gerir vafrinn ekkert við þessu.
function staekkaGlugga() {
  const b = Math.min(screen.availWidth, 1760), h = Math.min(screen.availHeight, 1040);
  if (b < 1360 || matchMedia(BREITT).matches) return;
  const { availLeft = 0, availTop = 0 } = screen as Screen & { availLeft?: number; availTop?: number }; // annar skjár eða verkstika til hliðar
  try {
    window.moveTo(availLeft + Math.round((screen.availWidth - b) / 2), availTop + Math.round((screen.availHeight - h) / 2));
    window.resizeTo(b, h);
  } catch {}
}

export default function LjosClient() {
  const [ljos, setLjos] = useState<Ljos[]>([]);
  const [demo, setDemo] = useState(false);
  const [villa, setVilla] = useState("");
  const [pin, setPin] = useState("");
  const [opid, setOpid] = useState<string | null>(null);
  const [stadir, setStadir] = useState<Record<string, { x: number; y: number }>>({});
  const [stadsetja, setStadsetja] = useState<string | null>(null); // ljós sem er verið að staðsetja
  const [val, setVal] = useState<string | null>(null);

  // Heimatengingin: lykillinn er í þessu tæki, skeytin fara dulkóðuð beint til heimatölvunnar.
  const [lykill, setLykill] = useState<string | null>(null);
  const [kerfi, setKerfi] = useState<Kerfi[]>([]);
  const [synaQr, setSynaQr] = useState(""); // einnota kóðinn, tómur ef QR-kóðinn er lokaður
  const [flipi, setFlipi] = useState<"ljos" | "bunadur">("ljos");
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
  const dregur = useRef(false); // fingur á birtusleða
  const [einnotaKodi, setEinnotaKodi] = useState<string>();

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
    try { localStorage.removeItem(LYKILL_LS); } catch {}
    setLykill(null); setLjos([]); setDemo(true); setKerfi([]); setVilla(""); setSynaQr(""); setFlipi("ljos"); setTaeki(undefined); setSkrad([]);
  }

  async function breytaSkra(f: (h: Heimatenging) => Promise<Svar>) {
    if (!heima.current) throw new Error("Tækið er ótengt");
    const s = await f(heima.current);
    skradBreytt.current = Date.now();
    if (s.skrad) setSkrad(s.skrad);
  }

  async function skipun(f: (h: Heimatenging) => Promise<Svar>) {
    const h = heima.current;
    if (!h) return;
    iGangi.current++;
    try { await f(h); villaTil.current = 0; setVilla(""); } catch (e) {
      villaTil.current = Date.now() + 6000;
      setVilla(e instanceof Error ? e.message : "Villa");
    } finally {
      iGangi.current--;
      sidastBreytt.current = Date.now() + 1200;
      setTimeout(() => void lesa(), 1500);
    }
  }
  const raesaSenu = (id: string) => skipun((h) => h.raesaSenu(id));
  function innstunga(id: string, on: boolean) {
    setTaeki((l) => l?.map((x) => (x.id === id ? { ...x, kveikt: on } : x)));
    void skipun((h) => h.innstunga(id, on));
  }

  const lesa = useCallback(async () => {
    const h = heima.current;
    if (h) {
      const byrjun = Date.now();
      try {
        const s = await h.lesa();
        if (heima.current !== h) return;
        setKerfi(s.kerfi ?? []);
        // Kerfi sem brúin hefur ekki náð að lesa enn heldur því sem síðast sást, svo opið form hverfi ekki.
        // Staða sem var lesin áður en síðasta skipun kláraðist er gömul og má ekki snúa takkanum til baka.
        const gamalt = iGangi.current > 0 || byrjun <= sidastBreytt.current;
        if (s.taeki) setTaeki((fyrri) => [...s.taeki!.map((x) => (gamalt && x.kveikt !== undefined ? { ...x, kveikt: fyrri?.find((y) => y.id === x.id)?.kveikt ?? x.kveikt } : x)), ...(fyrri ?? []).filter((x) => s.olesid?.includes(x.kerfi))]);
        if (s.senur) setIkeaSenur(s.senur);
        setOlaesileg(s.skrad === null);
        if (s.skrad && byrjun > skradBreytt.current) setSkrad(s.skrad);
        setDemo(false);
        if (Date.now() > villaTil.current) setVilla("");
        sidastTokst.current = Date.now();
        if (!gamalt && !dregur.current) setLjos(s.ljos ?? []);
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
      setLjos(j.lights);
      setDemo(j.demo);
      setVilla("");
    } catch (e) {
      setVilla(e instanceof Error ? e.message : "Villa");
    }
  }, []);

  useEffect(() => {
    try {
      setPin(sessionStorage.getItem("ljos-pin") ?? "");
      setStadir(JSON.parse(localStorage.getItem("ljos-stadir") ?? "{}"));
      const merki = new URLSearchParams(location.hash.slice(1)), einnota = hreinnKodi(merki.get("p") ?? "");
      if (merki.has("bord")) staekkaGlugga();
      if (location.hash) history.replaceState(null, "", location.pathname);
      const l = localStorage.getItem(LYKILL_LS);
      if (einnota) setEinnotaKodi(einnota);
      else if (erLykill(l)) { tengjast(l); return; }
    } catch {}
    lesa();
  }, [lesa, tengjast]);

  useEffect(() => {
    if (!lykill) return;
    sidastTokst.current = 0;
    const h = new Heimatenging(lykill);
    heima.current = h;
    setLjos([]);
    lesa();
    const t = setInterval(() => { if (!document.hidden) lesa(); }, 5000);
    const synilegt = () => { if (!document.hidden) lesa(); };
    document.addEventListener("visibilitychange", synilegt);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", synilegt); heima.current = null; h.loka(); };
  }, [lykill, lesa]);

  function vistaStadi(nytt: Record<string, { x: number; y: number }>) {
    setStadir(nytt);
    try { localStorage.setItem("ljos-stadir", JSON.stringify(nytt)); } catch {}
  }
  const herbergiAt = (x: number, y: number) =>
    HERBERGI.find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h)?.key;
  // Vistuð staðsetning gildir; annars sjálfvirk út frá herbergisnafni (dreift yfir herbergið).
  const stadurLjoss = (l: Ljos): { x: number; y: number; auto: boolean; n: number; j: number; g?: string } | undefined => {
    const p = stadir[l.id];
    if (p) return { ...p, auto: false, n: 1, j: 0 };
    const k = herbergiLykill(l.room);
    if (!k) return undefined;
    const sama = ljos.filter((x) => !stadir[x.id] && herbergiLykill(x.room) === k);
    const i = Math.max(0, sama.findIndex((x) => x.id === l.id));
    const spots = LJOSASTADIR[k];
    if (spots?.length) {
      // Mörg ljós á sama stað (t.d. ljósakróna með 12 perum) raðast í hring utan um staðinn.
      const idx = i % spots.length;
      const sp = spots[idx];
      const hopur = sama.filter((_, q) => q % spots.length === idx);
      const n = hopur.length;
      const j = Math.max(0, hopur.findIndex((x) => x.id === l.id));
      if (n <= 1) return { x: sp.x, y: sp.y, auto: true, n, j, g: `${k}:${idx}` };
      const R = n <= 3 ? 28 : 40;
      const a = (2 * Math.PI * j) / n - Math.PI / 2;
      return { x: Math.round(sp.x + R * Math.cos(a)), y: Math.round(sp.y + R * Math.sin(a)), auto: true, n, j, g: `${k}:${idx}` };
    }
    const h = HERBERGI.find((x) => x.key === k);
    if (!h) return undefined;
    return { x: Math.round(h.x + (h.w * (i + 1)) / (sama.length + 1)), y: Math.round(h.y + h.h * 0.28), auto: true, n: 1, j: 0 };
  };
  const rymiLjoss = (id: string) => {
    const l = ljos.find((x) => x.id === id);
    const p = l && stadurLjoss(l);
    return p ? herbergiAt(p.x, p.y) : undefined;
  };
  function smellaKort(e: React.MouseEvent<SVGSVGElement>) {
    const svg = e.currentTarget;
    const m = svg.getScreenCTM();
    if (!m) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    if (stadsetja) {
      vistaStadi({ ...stadir, [stadsetja]: { x: Math.round(pt.x), y: Math.round(pt.y) } });
      setStadsetja(null);
      return;
    }
    const k = herbergiAt(pt.x, pt.y);
    if (k) haettaHerbergi(k);
  }

  async function senda(ids: string[], body: { on?: boolean; bri?: number; color?: string; white?: "warm" | "neutral" | "cool" }) {
    const WHITE = { warm: "#FFC27A", neutral: "#FFF1DE", cool: "#E2ECFF" };
    setLjos((cur) => cur.map((l) => (ids.includes(l.id) ? { ...l, on: body.on ?? (body.bri || body.color || body.white ? true : l.on), bri: body.bri ?? l.bri, color: body.white ? WHITE[body.white] : body.color ?? l.color } : l)));
    const h = heima.current;
    if (h) {
      if (!ids.length) return;
      iGangi.current++;
      try {
        await h.breyta(ids, body);
        villaTil.current = 0;
        setVilla("");
      } catch (e) {
        villaTil.current = Date.now() + 6000;
        setVilla(e instanceof Error ? e.message : "Villa");
      } finally {
        iGangi.current--;
        sidastBreytt.current = Date.now() + 1200; // stöðvarnar eru um sekúndu að segja rétt frá nýju stöðunni
        setTimeout(lesa, 1500);
      }
      return;
    }
    const r = await fetch("/api/ljos", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-ljos-pin": pin },
      body: JSON.stringify({ ids, ...body }),
    });
    if (!r.ok) {
      setVilla((await r.json().catch(() => ({}))).error ?? "Villa");
      lesa();
    } else setVilla("");
  }

  const ljosI = (key: string) => ljos.filter((l) => rymiLjoss(l.id) === key && l.reachable);
  function haettaHerbergi(key: string) {
    const ls = ljosI(key);
    setVal(key);
    if (ls.length === 0) return;
    senda(ls.map((l) => l.id), { on: !ls.some((l) => l.on) });
  }

  const kveikt = ljos.filter((l) => l.on && l.reachable).length;
  const nåanleg = ljos.filter((l) => l.reachable).map((l) => l.id);
  const breitt = useSyncExternalStore(fylgjast, () => matchMedia(BREITT).matches, () => false);
  // Opið form heldur útlitinu sem það var opnað í, svo innslátturinn tapist ekki þó glugganum sé breytt.
  const [form, setForm] = useState(0), [bord, setBord] = useState(false); // fjöldi opinna forma
  const formOpid = useCallback((opid: boolean) => setForm((n) => n + (opid ? 1 : -1)), []);
  useEffect(() => { if (!form) setBord(breitt); }, [breitt, form]);
  const synaBunad = Boolean(lykill && taeki && flipi === "bunadur");
  const tharfAthygli = sameina(taeki ?? [], skrad).filter((l) => athygli(l)).length;
  const synd = val ? ljos.filter((l) => rymiLjoss(l.id) === val) : ljos;

  const grunnmynd = (
    <>
        <svg className={s.grunnmynd} viewBox="160 0 850 1170" role="group" aria-label="Grunnmynd af Langamýri 22" onClick={smellaKort} style={{ cursor: stadsetja ? "crosshair" : "default" }}>
          {/* Pappírinn í skönnuninni er bleikur. Sían gerir hann hvítan án þess að breyta teikningunni sjálfri. */}
          <filter id="hvitur-pappir" colorInterpolationFilters="sRGB"><feColorMatrix values="1.09 0 0 0 0  0 1.15 0 0 0  0 0 1.07 0 0  0 0 0 1 0" /></filter>
          <image href="/ljos-grunnmynd.jpg" x={0} y={0} width={1080} height={1170} filter="url(#hvitur-pappir)" />
          {HERBERGI.map((h) => {
            const ls = ljosI(h.key);
            const lit = ls.filter((l) => l.on);
            const fill = lit.length ? lit[0].color : "transparent";
            const op = lit.length ? 0.25 + (lit.reduce((a, l) => a + l.bri, 0) / lit.length / 100) * 0.35 : 1;
            const merkt = val === h.key;
            return (
              <g key={h.key} role="button" tabIndex={0} aria-pressed={lit.length > 0}
                aria-label={`${NAFN[h.key]}${ls.length ? "" : " (engin ljós skráð)"}`}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); haettaHerbergi(h.key); } }}
                style={{ cursor: "pointer", outline: "none" }}>
                <rect x={h.x} y={h.y} width={h.w} height={h.h} rx={8} fill={fill} fillOpacity={op}
                  style={{ stroke: merkt || lit.length ? "var(--kveikt)" : "none" }} strokeWidth={merkt ? 8 : 3} />
              </g>
            );
          })}
          {ljos.map((l) => {
            const p = stadurLjoss(l);
            if (!p) return null;
            const lit = l.on && l.reachable;
            return (
              <g key={l.id} role="button" tabIndex={0} aria-label={`${l.name}: ${lit ? "kveikt" : "slökkt"}`}
                onClick={(e) => { e.stopPropagation(); if (stadsetja) { vistaStadi({ ...stadir, [stadsetja]: { x: p.x, y: p.y } }); setStadsetja(null); } else if (p.g && p.n > 1) {
                  // Hringur af mörgum perum (t.d. borðstofukróna): kveikja/slökkva á öllum í einu.
                  const hopur = ljos.filter((x) => x.reachable && stadurLjoss(x)?.g === p.g);
                  senda(hopur.map((x) => x.id), { on: !hopur.some((x) => x.on) });
                } else if (l.reachable) senda([l.id], { on: !l.on }); }}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (l.reachable) senda([l.id], { on: !l.on }); } }}
                style={{ cursor: "pointer", outline: "none" }}>
                <circle cx={p.x} cy={p.y} r={p.n <= 1 ? 22 : p.n <= 3 ? 15 : 9} strokeWidth={p.n > 3 ? 4 : 5} strokeDasharray={l.reachable ? undefined : "7 6"}
                  style={lit ? { fill: l.color, stroke: "var(--kveikt)", filter: `drop-shadow(0 0 10px ${l.color})` } : { fill: l.reachable ? "var(--slokkt)" : "var(--flotur)", stroke: "var(--daufur)" }} />
              </g>
            );
          })}
          {/* Nöfnin koma síðast svo perurnar feli þau ekki. */}
          <g aria-hidden="true" textAnchor="middle" fontSize={20} fontWeight={700} strokeWidth={6} paintOrder="stroke" style={{ pointerEvents: "none", fill: "var(--texti)", stroke: "var(--flotur)" }}>
            {ljos.map((l) => {
              const p = stadurLjoss(l);
              if (!p || p.j > 0) return null;
              return <text key={l.id} x={p.x} y={p.y + (p.n > 1 ? 70 : 52)}>{p.n > 1 ? `${l.name.slice(0, 12)} ×${p.n}` : l.name.slice(0, 14)}</text>;
            })}
          </g>
        </svg>
        {stadsetja && (
          <p role="status" style={{ margin: 0, padding: 12, borderRadius: 12, background: "var(--gulurgrunnur)", color: "var(--gulurtexti)", fontSize: 14 }}>
            Ýttu á teikninguna þar sem „{ljos.find((l) => l.id === stadsetja)?.name}" er. <button onClick={() => setStadsetja(null)} style={{ marginLeft: 8, minHeight: 44, background: "transparent", border: 0, color: "var(--texti)", textDecoration: "underline", cursor: "pointer" }}>Hætta við</button>
          </p>
        )}
    </>
  );
  const bunadur = taeki && <Bunadarflipi taeki={taeki} skrad={skrad} olaesileg={olaesileg} formOpid={formOpid} senur={ikeaSenur} innstunga={innstunga} velja={async (x, sena) => { await heima.current?.veljaTakka(x, sena); await lesa(); }} herbergiLjosa={ljos.map((l) => l.room)} vista={(x) => breytaSkra((h) => h.skraTaeki(x))} eyda={(id) => breytaSkra((h) => h.eydaTaeki(id))} />;
  const kerfastada = kerfi.length > 0 && <Kerfalisti kerfi={kerfi} paraHue={async () => { await heima.current?.paraHue(); await lesa(); }} />;
  const tengingar = lykill && (synaQr ? <TengjaAnnad lykill={lykill} kodi={synaQr} loka={() => setSynaQr("")} /> : (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <button onClick={() => setSynaQr(nyrKodi())} style={{ flex: "1 1 180px", minHeight: 48, borderRadius: 24, border: "1px solid var(--lina)", background: "var(--flotur)", color: "var(--texti)", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>Tengja annan síma</button>
      <button onClick={aftengja} style={{ flex: "1 1 120px", minHeight: 48, borderRadius: 24, border: "1px solid var(--lina)", background: "transparent", color: "var(--daufur)", fontSize: 15, cursor: "pointer" }}>Aftengja þetta tæki</button>
    </div>
  ));

  if (bord && lykill) return (
    <Stjornbord ljos={ljos.map((l) => ({ ...l, canColor: Boolean(l.canColor), canWhite: true }))} stada={kerfastada} grunnmynd={grunnmynd} bunadur={bunadur} tengingar={tengingar} villa={villa}
      senda={(ids, b) => void senda(ids, b)} senur={SENUR.map((x) => ({ key: x.key, label: x.label, swatch: x.swatch, breyting: senubreyting(x) }))} ikeaSenur={ikeaSenur} raesaSenu={raesaSenu} litir={LITIR} stadsetja={setStadsetja} />
  );

  return (
    <main className={`${s.sida} ${t.thema}`}>
      <div className={s.rammi}>
        <div className={s.toppur}>
        <header className={s.haus}>
          <div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--daufur)", fontWeight: 600, letterSpacing: ".04em" }}>LJÓS</p>
            <h1 style={{ margin: "4px 0", fontSize: 30, fontWeight: 800 }}>Langamýri 22</h1>
            <p style={{ margin: 0, fontSize: 14, color: "var(--daufur)" }}>{demo ? "Sýnishorn, tækið er ótengt" : lykill && !ljos.length ? "Sæki stöðuna" : `${kveikt} af ${ljos.length} ljósum kveikt`}</p>
          </div>
          <button onClick={() => senda(nåanleg, { on: false })} aria-label="Slökkva á öllum ljósum"
            style={{ width: 48, height: 48, borderRadius: 24, border: "1px solid var(--lina)", background: "var(--flotur)", color: "var(--texti)", display: "grid", placeItems: "center", flexShrink: 0, cursor: "pointer" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 3v9M6.3 7a8 8 0 1 0 11.4 0" /></svg>
          </button>
        </header>
        {lykill && kerfastada && <div className={s.stada}>{kerfastada}</div>}
        {lykill && taeki && (
          <div className={s.flipar} style={{ display: "flex", padding: 4, boxSizing: "border-box", gap: 4, borderRadius: 28, background: "var(--flotur)", border: "1px solid var(--lina)" }}>
            {([["ljos", "Ljós"], ["bunadur", "Búnaður"]] as const).map(([k, t]) => (
              <button key={k} aria-pressed={flipi === k} onClick={() => { setFlipi(k); setStadsetja(null); }}
                style={{ flex: 1, minHeight: 48, borderRadius: 24, border: `1px solid ${flipi === k ? "var(--kveikt)" : "transparent"}`, background: flipi === k ? "var(--gult)" : "transparent", color: "var(--texti)", fontSize: 16, fontWeight: 700, cursor: "pointer" }}>
                {t}
                {k === "bunadur" && tharfAthygli > 0 && <span aria-label={`, ${tharfAthygli} þurfa athygli`} style={{ display: "inline-block", marginLeft: 8, minWidth: 22, padding: "0 6px", boxSizing: "border-box", borderRadius: 11, background: "var(--gulurtexti)", color: "var(--flotur)", fontSize: 14, lineHeight: "22px" }}>{tharfAthygli}</span>}
              </button>
            ))}
          </div>
        )}
        </div>

        {!lykill && <div className={s.mjott}><TengjaThennanSima key={einnotaKodi ?? "kodi"} aLykil={tengjast} einnotaKodi={einnotaKodi} haetta={haettaVidTengil} /></div>}
        {villa && <p role="alert" style={{ margin: 0, color: "var(--villa)", fontSize: 14 }}>{villa}</p>}

        {synaBunad && bunadur}

        {!lykill && !demo && (ljos.length > 0 || villa === "Rangt PIN") && (
          <label className={s.mjott} style={{ fontSize: 13, color: "var(--daufur)", display: "flex", gap: 8, alignItems: "center" }}>
            PIN
            <input type="password" inputMode="numeric" value={pin} onBlur={lesa}
              onChange={(e) => { setPin(e.target.value); try { sessionStorage.setItem("ljos-pin", e.target.value); } catch {} }}
              style={{ flex: 1, minHeight: 44, borderRadius: 12, border: "1px solid var(--jadar)", background: "var(--flotur)", color: "var(--texti)", padding: "0 12px", fontSize: 16 }} />
          </label>
        )}

        {!synaBunad && (<div className={s.tvisk}>
        <div className={s.kort}>
        {grunnmynd}
        {val && (
          <button onClick={() => setVal(null)} style={{ minHeight: 44, borderRadius: 22, border: "1px solid var(--lina)", background: "var(--flotur)", color: "var(--texti)", cursor: "pointer", fontSize: 14, fontWeight: 700 }}>
            Sýna öll ljós (nú: {NAFN[val]})
          </button>
        )}

        </div>
        <div className={s.stjorn}>
        <div className={s.senur}>
          {SENUR.map((s) => (
            <button key={s.key} onClick={() => senda(nåanleg, senubreyting(s))}
              style={{ minHeight: 76, borderRadius: 18, border: "1px solid var(--lina)", background: "var(--flotur)", color: "var(--texti)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, cursor: "pointer", fontSize: 12, fontWeight: 700 }}>
              <span style={{ width: 28, height: 28, borderRadius: 14, background: s.swatch, boxShadow: "inset 0 0 0 1px #1b243338" }} />
              {s.label}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ flex: 1, fontSize: 13, color: "var(--daufur)", fontWeight: 700 }}>
            BIRTA {val ? NAFN[val].toUpperCase() : "ALLS"}
          </span>
          {([-10, 10] as const).map((d) => (
            <button key={d} aria-label={d > 0 ? "Hækka birtu" : "Lækka birtu"}
              onClick={() => synd.filter((l) => l.on && l.reachable).forEach((l) => senda([l.id], { bri: Math.min(100, Math.max(1, l.bri + d)) }))}
              style={{ minWidth: 64, minHeight: 48, borderRadius: 24, border: "1px solid var(--lina)", background: "var(--flotur)", color: "var(--texti)", fontSize: 22, fontWeight: 700, cursor: "pointer" }}>
              {d > 0 ? "+" : "−"}
            </button>
          ))}
        </div>

        <ul className={s.ljosalisti}>
          {synd.map((l) => {
            const lit = l.on && l.reachable;
            return (
              <li key={l.id} style={{ borderRadius: 20, padding: "14px 16px", background: "var(--flotur)", border: "1px solid var(--lina)", display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ width: 40, height: 40, borderRadius: 20, flexShrink: 0, background: lit ? l.color : "var(--slokkt)", boxShadow: lit ? `0 0 0 2px var(--kveikt), 0 0 16px ${l.color}` : "none" }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 16, fontWeight: 700 }}>{l.name}</div>
                    <div style={{ fontSize: 13, color: l.reachable ? "var(--daufur)" : "var(--gulurtexti)" }}>
                      {l.reachable ? (l.on ? "Kveikt" : "Slökkt") : "Ekki í sambandi"}
                    </div>
                  </div>
                  {l.canColor && l.reachable && (
                    <button onClick={() => setOpid(opid === l.id ? null : l.id)} aria-label={`Litir fyrir ${l.name}`}
                      style={{ minWidth: 44, minHeight: 44, borderRadius: 22, border: "1px solid var(--lina)", background: "transparent", color: "var(--texti)", cursor: "pointer" }}>🎨</button>
                  )}
                  {l.reachable && (
                    <button role="switch" aria-checked={l.on} aria-label={(l.on ? "Slökkva á " : "Kveikja á ") + l.name}
                      onClick={() => senda([l.id], { on: !l.on })}
                      style={{ width: 52, height: 32, borderRadius: 16, border: 0, padding: 0, position: "relative", background: l.on ? "var(--kveikt)" : "var(--jadar)", cursor: "pointer" }}>
                      <span style={{ position: "absolute", top: 3, left: l.on ? 23 : 3, width: 26, height: 26, borderRadius: 13, background: "#fff", transition: "left .15s" }} />
                    </button>
                  )}
                </div>
                {opid === l.id && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, paddingLeft: 52 }}>
                    {LITIR.map((c) => (
                      <button key={c} aria-label={`Litur ${c}`} onClick={() => senda([l.id], { color: c })}
                        style={{ width: 44, height: 44, borderRadius: 22, background: c, border: "1px solid #1b243338", cursor: "pointer" }} />
                    ))}
                  </div>
                )}
                <div style={{ paddingLeft: 52, display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--daufur)" }}>
                  <span style={{ flex: 1 }}>{rymiLjoss(l.id) ? NAFN[rymiLjoss(l.id)!] : "Óstaðsett"}</span>
                  <button onClick={() => setStadsetja(stadsetja === l.id ? null : l.id)}
                    style={{ minHeight: 44, padding: "0 14px", borderRadius: 22, border: `1px solid ${stadsetja === l.id ? "var(--kveikt)" : "var(--lina)"}`, background: stadsetja === l.id ? "var(--gult)" : "var(--flotur)", color: "var(--texti)", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
                    {stadurLjoss(l) ? "Færa á teikningu" : "Staðsetja á teikningu"}
                  </button>
                </div>
                {l.reachable && (
                  <div className={l.on ? s.stillir : s.stillirSlokkt} style={{ alignItems: "center", gap: 12, paddingLeft: 52 }}>
                    <input type="range" min={1} max={100} value={l.bri} aria-label={`Birta ${l.name}`} style={{ flex: 1 }}
                      onPointerDown={() => { dregur.current = true; }}
                      onPointerCancel={() => { dregur.current = false; }}
                      onBlur={() => { dregur.current = false; }}
                      onChange={(e) => setLjos((cur) => cur.map((x) => (x.id === l.id ? { ...x, bri: Number(e.target.value) } : x)))}
                      onPointerUp={(e) => { dregur.current = false; senda([l.id], { bri: Number((e.target as HTMLInputElement).value) }); }}
                      onKeyUp={(e) => { if (/^(Arrow|Page|Home|End)/.test(e.key)) senda([l.id], { bri: Number((e.target as HTMLInputElement).value) }); }} />
                    <span style={{ width: 38, textAlign: "right", fontSize: 13, fontWeight: 700 }}>{l.bri}%</span>
                  </div>
                )}
                {l.reachable && (
                  <div className={l.on ? s.stillir : s.stillirSlokkt} style={{ gap: 6, paddingLeft: 52 }}>
                    {([["warm", "Heitt hvítt"], ["neutral", "Hvítt"], ["cool", "Kalt hvítt"]] as const).map(([k, t]) => (
                      <button key={k} onClick={() => senda([l.id], { white: k })}
                        style={{ flex: 1, minHeight: 44, borderRadius: 22, border: "1px solid var(--lina)", background: "var(--flotur)", color: "var(--texti)", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{t}</button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        </div>
        </div>)}

        {tengingar && <div className={s.mjott}>{tengingar}</div>}

        <p hidden={synaBunad} style={{ margin: 0, fontSize: 13, color: "var(--daufur)" }}>
          Staðsetningar ljósa eru geymdar í þessum vafra. Heimatölvan stýrir ljósunum, svo það þarf að vera kveikt á henni.
        </p>
      </div>
    </main>
  );
}
