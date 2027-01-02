"use client";

// Húsið séð ofan frá. Myndin er lag undir ljósunum: blár skuggi liggur yfir herbergjunum og hvert ljós sem logar
// lýsir sitt herbergi upp að veggjunum, í sínum lit. Gult á síðunni þýðir aðeins að þar logi.
import { memo, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { ljosflotur, samtengd } from "./birta";
import type { Eining } from "./einingar";
import { herbergiVid, type Teikning } from "./herbergi";
import s from "./grunnmynd.module.css";

type Punktar = [number, number][];
const punktar = (p: Punktar) => p.map((q) => q.join(",")).join(" ");

/** Marghyrningurinn færður út um d, svo ljósið nái inn í dyraop og yfir bilið milli rýma sem eru opin hvort í annað. */
function vikka(p: Punktar, d: number): Punktar {
  const n = p.length, att = Math.sign(p.reduce((m, [x, y], i) => { const [a, b] = p[(i + 1) % n]; return m + x * b - a * y; }, 0)) || 1;
  const ut = ([x, y]: [number, number], [a, b]: [number, number]) => { const l = Math.hypot(a - x, b - y) || 1; return [(att * (b - y)) / l, (-att * (a - x)) / l]; };
  return p.map((v, i) => {
    const [a, b] = ut(p[(i - 1 + n) % n], v), [c, e] = ut(v, p[(i + 1) % n]), k = d / (1 + a * c + b * e || 1);
    return [v[0] + (a + c) * k, v[1] + (b + e) * k];
  });
}

const logar = (e: Eining) => e.samband && e.ljos.some((l) => l.on);
export const medalbirta = (ljos: Eining["ljos"]) => { const l = ljos.filter((x) => x.on && x.reachable); return l.length ? Math.round(l.reduce((m, x) => m + x.bri, 0) / l.length) : 0; };
/** Hve mikið ljósið lýsir á myndinni. Augað sér dauft ljós betur en talan segir, svo 10% sést greinilega. */
const styrkur = (e: Eining) => (logar(e) ? (0.55 + 0.45 * (medalbirta(e.ljos) / 100) ** 0.6) * (0.5 + e.ljos.filter((l) => l.on).length / e.ljos.length / 2) : 0);
/** Hve langt það nær, í einingum teikningarinnar. */
const naer = (e: Eining) => 180 + Math.sqrt(medalbirta(e.ljos)) * 30;
const litur = (e: Eining) => (e.ljos.find((l) => l.on) ?? e.ljos[0]).color;

// Ljósið er flötur en ekki punktur: þrír upphafspunktar gefa mýkri skil þar sem horn skyggir á.
const JADRAR = [[0, 0], [-15, 11], [15, -11]];

/** Það sem má færa á teikningunni: ljós, eða fjarstýring á sínum stað í húsinu. */
type Hlutur = Pick<Eining, "lykill" | "heiti" | "ids" | "x" | "y">;
export type Fjarstyring = Hlutur & { stadsett: boolean; hringrofi: boolean };

const PX = 2.4; // einingar teikningarinnar á hvern punkt á mjóasta skjá, þar er þrengst um heitin
/** Hvar heitið stendur við ljósið svo það lendi hvorki á næsta ljósi né út af myndinni. */
function hlid(e: Hlutur, onnur: Hlutur[], [x0, y0, b, h]: Teikning["rammi"]) {
  const w = (18 + e.heiti.length * 7.5) * PX, hae = 24 * PX, bil = (e.ids.length > 2 ? 25 : 20) * PX, r = 17 * PX;
  const reitir = { haegri: [e.x + bil, e.y - hae / 2], vinstri: [e.x - bil - w, e.y - hae / 2], undir: [e.x - w / 2, e.y + bil], yfir: [e.x - w / 2, e.y - bil - hae] };
  const laust = ([x, y]: number[]) => x >= x0 && x + w <= x0 + b && y >= y0 && y + hae <= y0 + h && onnur.every((o) => o.lykill === e.lykill || o.x < x - r || o.x > x + w + r || o.y < y - r || o.y > y + hae + r);
  const rod = e.x > x0 + b * 0.55 ? (["vinstri", "haegri", "undir", "yfir"] as const) : (["haegri", "vinstri", "undir", "yfir"] as const);
  return rod.find((k) => laust(reitir[k])) ?? rod[0];
}

type Dreg = { lykill: string; x: number; y: number };
/** smellaLjos fær líka að vita hvort stjórnspjaldið stýri þessu ljósi einu. Fyrsti smellur velur ljósið, sá næsti kveikir eða slekkur. */
export type Adgerdir = { smellaGolf: (e: Eining) => void; smellaLjos: (e: Eining, valid: boolean) => void; smellaRofa: (r: Fjarstyring) => void; faera: (e: Hlutur, x: number, y: number) => void };

export const Grunnmynd = memo(function Grunnmynd({ rammi, teikning, einingar, rofar, bakki, bidur, setBidur, synaAn, radar, valin, smellaGolf, smellaLjos, smellaRofa, faera }: {
  rammi: Teikning["rammi"]; teikning?: Teikning; einingar: Eining[]; rofar: Fjarstyring[];
  /** Þar bíða rofarnir sem eru ekki á teikningunni á meðan raðað er. Þeir eru dregnir þaðan á húsið. */
  bakki: HTMLElement | null;
  /** Það sem er valið á meðan raðað er, tómt ef ekkert. Næsti smellur á húsið færir það þangað. */
  bidur: string; setBidur: (lykill: string) => void;
  /** Ljós sem ná ekki sambandi sjást aðeins þegar þau eru skoðuð eða þegar ljósum er raðað. */
  synaAn: boolean; radar: boolean;
  /** Ljósin í stjórnspjaldinu. Sé það aðeins eitt ljós stendur heiti þess á teikningunni á meðan. */
  valin: string[];
} & Adgerdir) {
  const id = useId().replace(/\W/g, ""), svg = useRef<SVGSVGElement>(null), audkenni = (teg: string, k: string) => `${id}-${teg}-${k.replace(/[^\w-]/g, "_")}`;
  const [yfir, setYfir] = useState(""); // ljósið eða herbergið sem bent er á
  const [dreg, setDreg] = useState<Dreg | null>(null);
  const grip = useRef<Dreg & { dx: number; dy: number; faerd: boolean }>(null);
  const hverfur = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(hverfur.current), []);
  useEffect(() => { setDreg(null); setYfir(""); grip.current = null; }, [radar]);
  // Fingur fer af skjánum um leið og smellt er, svo heitið stendur áfram í smástund.
  const benda = (k: string, fingur = false) => { clearTimeout(hverfur.current); setYfir(k); if (fingur) hverfur.current = setTimeout(() => setYfir(""), 2400); };

  const [x0, y0, b, h] = rammi, herbergi = teikning?.herbergi ?? [];
  const innan = (x: number, y: number) => ({ x: Math.round(Math.min(x0 + b, Math.max(x0, x))), y: Math.round(Math.min(y0 + h, Math.max(y0, y))) });
  const stadur = (x: number, y: number) => ({ "--x": `${((x - x0) / b) * 100}%`, "--y": `${((y - y0) / h) * 100}%` }) as CSSProperties;
  const hnit = (e: { clientX: number; clientY: number }) => { const r = svg.current!.getBoundingClientRect(); return { x: x0 + ((e.clientX - r.left) / r.width) * b, y: y0 + ((e.clientY - r.top) / r.height) * h }; };
  const synd = einingar.filter((e) => radar || (e.stadsett && (e.samband || synaAn))).map((e) => (dreg?.lykill === e.lykill ? { ...e, x: dreg.x, y: dreg.y } : e));
  const rofarnir = rofar.flatMap((e) => (dreg?.lykill === e.lykill ? [{ ...e, x: dreg.x, y: dreg.y }] : e.stadsett ? [e] : [])), iBid = rofar.filter((e) => !e.stadsett);
  const naest = synd.filter((e) => e.samband), hopar = [...new Set(naest.flatMap((e) => (e.rymi && herbergi.some((r) => r.key === e.rymi) ? samtengd(e.rymi).join("-") : [])))];

  const faeraTil = (lykill: string, x: number, y: number) => { const e = [...einingar, ...rofar].find((m) => m.lykill === lykill), p = innan(x, y); if (e && (p.x !== e.x || p.y !== e.y)) faera(e, p.x, p.y); setDreg(null); };
  const aMynd = ({ x, y }: { x: number; y: number }) => x >= x0 && x <= x0 + b && y >= y0 && y <= y0 + h;
  /** urBakka: rofinn er ekki á myndinni enn og fer þangað sem fingurinn er. Sé honum sleppt utan hennar gerist ekkert. */
  const drattur = (e: Hlutur, urBakka = false) => radar && {
    onPointerDown: (ev: PointerEvent<HTMLElement>) => { if (ev.button) return; const p = hnit(ev); grip.current = { lykill: e.lykill, ...p, dx: urBakka ? 0 : e.x - p.x, dy: urBakka ? 0 : e.y - p.y, faerd: false }; ev.currentTarget.setPointerCapture(ev.pointerId); },
    onPointerMove: (ev: PointerEvent<HTMLElement>) => {
      const g = grip.current;
      if (g?.lykill !== e.lykill) return;
      const p = hnit(ev);
      if (!g.faerd && Math.hypot(p.x - g.x, p.y - g.y) < 8) return;
      g.faerd = true;
      setDreg(urBakka && !aMynd(p) ? null : { lykill: e.lykill, ...innan(p.x + g.dx, p.y + g.dy) });
    },
    onPointerUp: (ev: PointerEvent<HTMLElement>) => {
      const g = grip.current, p = hnit(ev);
      grip.current = null;
      if (g?.lykill !== e.lykill) return;
      setBidur(g.faerd || bidur === e.lykill ? "" : e.lykill);
      if (g.faerd && (!urBakka || aMynd(p))) faeraTil(e.lykill, p.x + g.dx, p.y + g.dy); else setDreg(null);
    },
    onPointerCancel: () => { grip.current = null; setDreg(null); },
  };
  // Lyklaborð: örvarnar færa ljósið um 10 einingar, með Shift um 2. Staðurinn er vistaður þegar lyklinum er sleppt.
  const orvar = (e: Hlutur) => (ev: KeyboardEvent) => {
    const att = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[ev.key], d = ev.shiftKey ? 2 : 10;
    if (!radar || !att) return;
    ev.preventDefault();
    setDreg({ lykill: e.lykill, ...innan(e.x + att[0] * d, e.y + att[1] * d) });
  };
  const ljuka = (e: Hlutur) => { if (!grip.current && dreg?.lykill === e.lykill) faeraTil(e.lykill, dreg.x, dreg.y); };

  /** Smellur á gólf velur herbergi þess ljóss sem er næst. Stofa og borðstofa eru eitt rými á myndinni. */
  function smellaMynd(ev: React.MouseEvent) {
    const p = hnit(ev);
    if (radar) { if (bidur) { faeraTil(bidur, p.x, p.y); setBidur(""); } return; }
    const r = herbergiVid(herbergi, p.x, p.y), [e] = naest.filter((m) => r && m.rymi === r.key).sort((m, n) => Math.hypot(m.x - p.x, m.y - p.y) - Math.hypot(n.x - p.x, n.y - p.y));
    if (e) smellaGolf(e); else if (r) benda(r.key, true);
  }
  const bentRymi = radar ? undefined : herbergi.find((r) => r.key === yfir), iBentu = naest.filter((e) => e.rymi === bentRymi?.key);
  const valid = (e: Eining) => e.ids.some((i) => valin.includes(i)), eittValid = synd.filter(valid).length === 1;
  const eittOgSer = (e: Eining) => valin.length === e.ids.length && valid(e);
  const merkt: Hlutur[] = [...synd.filter((e) => radar || yfir === e.lykill || (eittValid && valid(e))), ...rofarnir.filter((e) => radar || yfir === e.lykill)], allt: Hlutur[] = [...synd, ...rofarnir];
  // Það sem ljós og rofar eiga sameiginlegt á teikningunni: heiti sem birtist, örvar og dráttur.
  const hegdun = (e: Hlutur) => ({
    onKeyDown: orvar(e), onKeyUp: (ev: KeyboardEvent) => { if (ev.key.startsWith("Arrow")) ljuka(e); }, onBlur: () => { ljuka(e); setYfir(""); }, onFocus: (ev: React.FocusEvent) => { if (ev.currentTarget.matches(":focus-visible")) benda(e.lykill); },
    onPointerEnter: (ev: PointerEvent) => { if (ev.pointerType === "mouse") benda(e.lykill); }, onPointerLeave: () => setYfir(""), ...drattur(e),
  });
  const veljaHlut = (e: Hlutur) => setBidur(bidur === e.lykill ? "" : e.lykill);

  const pollar = (teg: "p" | "g") => naest.map((e) => {
    const hopur = e.rymi && herbergi.some((r) => r.key === e.rymi) ? samtengd(e.rymi) : undefined, still = { className: s.pollur, fill: `url(#${audkenni(teg, e.lykill)})`, style: { opacity: styrkur(e) } };
    return hopur ? <g key={e.lykill} clipPath={`url(#${audkenni("r", hopur.join("-"))})`}><g className={still.className} style={still.style}>{(hopur.length > 1 ? JADRAR : JADRAR.slice(0, 1)).map(([dx, dy]) => <path key={dx} d={ljosflotur(herbergi, hopur, e.x + dx, e.y + dy)} fill={still.fill} fillOpacity={hopur.length > 1 ? 0.55 : 0.92} />)}</g></g> : <circle key={e.lykill} cx={e.x} cy={e.y} r={naer(e)} {...still} />;
  });
  return (
    <div className={s.hus} data-radar={radar} data-slett={!teikning}>
      <svg ref={svg} viewBox={rammi.join(" ")} role="img" aria-label="Húsið séð ofan frá" onClick={smellaMynd}>
        <defs>
          {hopar.map((k) => (
            <clipPath key={k} id={audkenni("r", k)}>
              {herbergi.filter((r) => k.split("-").includes(r.key)).map((r) => <polygon key={r.key} points={punktar(vikka(r.p, 5))} />)}
            </clipPath>
          ))}
          {naest.map((e) => (
            <radialGradient key={e.lykill} id={audkenni("p", e.lykill)} gradientUnits="userSpaceOnUse" cx={e.x} cy={e.y} r={naer(e)}>
              <stop offset="0" stopColor={litur(e)} />
              <stop offset=".4" stopColor={litur(e)} stopOpacity=".72" />
              <stop offset="1" stopColor={litur(e)} stopOpacity="0" />
            </radialGradient>
          ))}
          {naest.map((e) => <radialGradient key={e.lykill} id={audkenni("g", e.lykill)} gradientUnits="userSpaceOnUse" cx={e.x} cy={e.y} r={naer(e)}><stop offset=".35" /><stop offset=".7" stopOpacity=".55" /><stop offset="1" stopOpacity="0" /></radialGradient>)}
          <mask id={`${id}-hula`} maskUnits="userSpaceOnUse" x={x0} y={y0} width={b} height={h}>
            {teikning ? herbergi.filter((r) => r.key !== "svalir").map((r) => <polygon key={r.key} points={punktar(vikka(r.p, 5))} fill="#fff" />) : <rect x={x0} y={y0} width={b} height={h} fill="#fff" />}
            {pollar("g")}
          </mask>
        </defs>
        {teikning ? <image href={teikning.mynd} x={x0} y={y0} width={b} height={h} preserveAspectRatio="none" /> : <rect x={x0} y={y0} width={b} height={h} className={s.flotur} />}
        {/* Blá hula liggur yfir herbergjunum. Maskinn tekur hana af í kringum hvert ljós sem logar og glóðin litar gólfið þar. Engin sía. */}
        <rect x={x0} y={y0} width={b} height={h} className={s.hula} mask={`url(#${id}-hula)`} />
        <g className={s.glod}>{pollar("p")}</g>
        {herbergi.map((r) => {
          const min = naest.filter((e) => e.rymi === r.key);
          return <polygon key={r.key} points={punktar(r.p)} className={s.rymi} data-virkt={min.length > 0 && !radar} data-bent={!radar && min.length > 0 && (bentRymi?.key === r.key || min.every(valid))}
            onPointerEnter={(ev) => { if (!radar && ev.pointerType === "mouse") benda(r.key); }} onPointerLeave={(ev) => { if (ev.pointerType === "mouse") setYfir(""); }} />;
        })}
      </svg>
      {synd.map((e) => {
        const on = logar(e);
        return (
          <button key={e.lykill} type="button" className={s.ljos} style={{ ...stadur(e.x, e.y), "--litur": litur(e) } as CSSProperties}
            data-on={on} data-samband={e.samband} data-krona={e.ids.length > 2} data-valid={radar ? bidur === e.lykill || dreg?.lykill === e.lykill : valid(e)}
            aria-pressed={radar ? bidur === e.lykill : undefined} aria-current={(!radar && eittOgSer(e)) || undefined} aria-label={`${e.heiti}: ${!radar && eittOgSer(e) ? "valið, " : ""}${radar ? "færa" : !e.samband ? "nær ekki sambandi" : on ? `kveikt, ${medalbirta(e.ljos)}%` : "slökkt"}`}
            onClick={(ev) => { if (!radar) { if (e.samband) smellaLjos(e, eittOgSer(e)); } else if (!ev.detail) veljaHlut(e); }}
            {...hegdun(e)}>
            <span>{on && !radar ? medalbirta(e.ljos) : ""}</span>
          </button>
        );
      })}
      {rofarnir.map((e) => (
        <button key={e.lykill} type="button" className={s.rofi} style={stadur(e.x, e.y)} data-hringrofi={e.hringrofi} data-valid={radar && (bidur === e.lykill || dreg?.lykill === e.lykill)}
          aria-pressed={radar ? bidur === e.lykill : undefined} aria-haspopup={radar ? undefined : "dialog"} aria-label={`${e.heiti}: ${radar ? "færa" : "rofi"}`} onClick={(ev) => { if (!radar) smellaRofa(e); else if (!ev.detail) veljaHlut(e); }} {...hegdun(e)}>
          <span />
        </button>
      ))}
      {radar && bakki && createPortal(iBid.map((e) => (
        <button key={e.lykill} type="button" className={s.midinn} aria-pressed={bidur === e.lykill} aria-label={`${e.heiti}: setja á teikninguna`} data-hringrofi={e.hringrofi} onClick={(ev) => { if (!ev.detail) veljaHlut(e); }} {...drattur(e, true)}><span aria-hidden="true" className={s.merki} />{e.heiti}</button>
      )), bakki)}
      {merkt.map((e) => <span key={e.lykill} aria-hidden="true" className={s.heiti} data-hlid={radar ? (e.x > x0 + b * 0.55 ? "vinstri" : "haegri") : hlid(e, allt, rammi)} data-krona={e.ids.length > 2} data-framar={dreg?.lykill === e.lykill || yfir === e.lykill} style={stadur(e.x, e.y)}>{e.heiti}</span>)}
      {bentRymi && !iBentu.length && <span aria-hidden="true" className={s.midi} style={stadur(...midja(bentRymi.p))}>{bentRymi.nafn}<i>{einingar.some((e) => e.rymi === bentRymi.key) ? "nær ekki sambandi" : "ekkert ljós"}</i></span>}
    </div>
  );
});

const midja = (p: Punktar): [number, number] => { const x = p.map((q) => q[0]), y = p.map((q) => q[1]); return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]; };
