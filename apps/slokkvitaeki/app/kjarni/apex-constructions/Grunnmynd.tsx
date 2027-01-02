"use client";

// Grunnmynd hússins, teiknuð af sömu gögnum og þrívíddin. Ýtt á mál breytir því, og dregin lína verður nýtt mál.
import { Box, Minus, Plus, Ruler, Undo2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Kafli } from "./hlutar";
import g from "./grunnmynd.module.css";
import type { Ferningur, Herbergi, Op, Punktur, Rumpunktur, Veggur3d } from "./hus3d/gerdir";
import h3 from "./hus3d/hus3d.module.css";
import { cmTexti, Malalisti, Malform, useMalin, type Opidmal } from "./hus3d/malin";
import { bilMilli, dreginLina, flatarmal, malpunktur, midja, sillan, stadarkassi, veggbutar } from "./hus3d/rumfraedi";
import { VORUR } from "./hus3d/vorur";
import { useApexc } from "./samhengi";
import s from "./apexc.module.css";

/** Hvað er á miðri mynd (metrar) og hve margir px eru í metranum. Ferningur í staðinn: það sem á að fylla myndina, hvernig sem hún er í laginu. */
interface Sjon { x: number; z: number; k: number }
interface Merki { x: number; y: number; b: number; h: number; texti: string; undir?: string; tegund: "eigid" | "lengd" | "smatt" | "nafn"; mal?: Opidmal; herb?: Herbergi }
const GOLF = 0.03;
const langsX = (r: Ferningur) => r[2] - r[0] >= r[3] - r[1];
const utan = (r: Ferningur[], brun: number): Ferningur => [Math.min(...r.map((q) => q[0])) - brun, Math.min(...r.map((q) => q[1])) - brun, Math.max(...r.map((q) => q[2])) + brun, Math.max(...r.map((q) => q[3])) + brun];
const kassiHerb = (h: Herbergi, brun = 0.3): Ferningur => utan(h.p.map((q): Ferningur => [q[0], q[1], q[0], q[1]]), brun);

export default function Grunnmynd() {
  const { fara } = useApexc(), malin = useMalin(), { hus, veggir, u, eigin, lengdir, saga } = malin;
  const kort = useRef<HTMLDivElement>(null), flotur = useRef<HTMLDivElement>(null);
  const [[W, H], setStaerd] = useState<[number, number]>([0, 0]), [sjon, setSjon] = useState<Sjon | Ferningur | null>(null);
  const [maelir, setMaelir] = useState(() => matchMedia("(pointer: fine)").matches), [lina, setLina] = useState<[Rumpunktur, Rumpunktur] | null>(null), [bendill, setBendill] = useState<Rumpunktur | null>(null);
  const [maelt, setMaelt] = useState<Opidmal | null>(null), [ljos, setLjos] = useState<Ferningur[]>([]);
  // Með mús er línan alltaf tilbúin. Með fingri þarf að kveikja á henni, annars væri ekki hægt að skruna síðunni yfir myndina.
  const snert = useRef(false), fingur = useRef(new Map<number, { x: number; y: number }>()), byrjun = useRef<{ x: number; y: number; hreyft: boolean; fra?: Rumpunktur } | null>(null), fyrir = useRef<Sjon | Ferningur | null | undefined>(undefined);
  const malSynd = malin.syn("grunnmal", true), husgogn = malin.syn("husgogn", true);

  useEffect(() => {
    const f = flotur.current;
    if (!f) return;
    const o = new ResizeObserver(() => setStaerd([f.clientWidth, f.clientHeight]));
    o.observe(f);
    return () => o.disconnect();
  }, []);

  const heild = useMemo(() => utan([hus.plata], 0.45), [hus]), ystu = useMemo(() => utan([hus.plata, ...(hus.svalir ?? []).map((v) => v.r)], 0.25), [hus]); // svalirnar sjást betur þegar myndin er minnkuð
  const passa = (r: Ferningur): Sjon => ({ x: (r[0] + r[2]) / 2, z: (r[1] + r[3]) / 2, k: Math.max(1, Math.min(W / (r[2] - r[0]), H / (r[3] - r[1]))) });
  const allt = passa(heild), minnst = passa(ystu).k, nu = Array.isArray(sjon) ? passa(sjon) : sjon ?? allt, { x: mx, z: mz, k } = nu;
  // Tveir fingur geta hreyfst oftar en einu sinni í sama ramma: þá er reiknað áfram frá síðustu stöðu, ekki þeirri sem er á skjánum.
  const nuna = useRef(nu), faeraSjon = (v: Sjon) => { nuna.current = v; setSjon(v); };
  useEffect(() => { nuna.current = { x: mx, z: mz, k }; });
  const px = useCallback((x: number, z: number): Punktur => [(x - mx) * k + W / 2, (z - mz) * k + H / 2], [mx, mz, k, W, H]);
  const kassi = ([a, b, c, d]: Ferningur) => { const [x, y] = px(a, b); return { x, y, width: (c - a) * k, height: (d - b) * k }; };

  const hlutir = useMemo(() => (husgogn ? Object.entries(u.innbu).map(([id, h]) => ({ id, uppi: (VORUR[h.t].hangir ?? 0) > 1, r: stadarkassi(h, { ...VORUR[h.t], umgjord: undefined }) })).sort((a, b) => Number(a.uppi) - Number(b.uppi)) : []), [husgogn, u]);
  const ihlutir = useMemo(() => hlutir.filter((h) => !h.uppi).map((h) => h.r), [hlutir]), butar = useMemo(() => veggbutar(veggir), [veggir]);

  /* Merkin, það mikilvægasta fyrst. Það sem kemst ekki fyrir sést þegar herbergið er stækkað. */
  const merki = useMemo(() => {
    const ut: Merki[] = [], laust = (m: Merki) => m.x > m.b / 2 - 4 && m.x < W - m.b / 2 + 4 && m.y > m.h / 2 - 2 && m.y < H - m.h / 2 + 2 && !ut.some((o) => Math.abs(o.x - m.x) < (o.b + m.b) / 2 + 2 && Math.abs(o.y - m.y) < (o.h + m.h) / 2 + 2);
    const setja = (m: Omit<Merki, "x" | "y">, stadir: Punktur[], alltaf = false) => { for (const [x, y] of stadir) if (laust({ ...m, x, y })) return void ut.push({ ...m, x, y }); if (alltaf) ut.push({ ...m, x: stadir[0][0], y: stadir[0][1] }); };
    const aLinu = (q: { a: Rumpunktur; b: Rumpunktur }, hlutfoll: number[]) => hlutfoll.map((t) => px(q.a[0] + (q.b[0] - q.a[0]) * t, q.a[2] + (q.b[2] - q.a[2]) * t));
    if (!W) return ut;
    if (malSynd) for (const [id, q] of Object.entries(eigin)) { const texti = `${q.texti && !q.afHusi ? `${q.texti} ` : ""}${cmTexti(q.m)}`; setja({ b: texti.length * 7.6 + 14, h: 22, texti, tegund: "eigid", mal: { a: q.a, b: q.b, m: bilMilli(q.a, q.b), heiti: q.texti, eigid: { id, q } } }, aLinu(q, [0.5, 0.35, 0.65, 0.2, 0.8]), true); }
    for (const h of hus.herbergi) {
      const r = kassiHerb(h, 0), rymi = (r[3] - r[1]) * k, [x, y] = px(...midja(h)), undir = rymi > 90 ? `${(h.m2 || flatarmal(h.p)).toFixed(1).replace(".", ",")} m²` : undefined, b = Math.max(h.heiti.length * 7.6, (undir?.length ?? 0) * 6.6) + 6;
      setja({ b, h: undir ? 34 : 18, texti: h.heiti, undir, tegund: "nafn", herb: h }, [0, 22, -22, 40, -40].filter((d) => Math.abs(y + d - px(0, (r[1] + r[3]) / 2)[1]) < rymi / 2 - 12).map((d) => [x, y + d]));
    }
    if (malSynd) for (const q of lengdir) if (q.tegund === "lengd" || q.tegund === "veggur") { const texti = cmTexti(q.m); setja({ b: texti.length * 7.4 + 12, h: 20, texti, tegund: "lengd", mal: q }, aLinu(q, [0.5, 0.38, 0.62, 0.28, 0.72, 0.18, 0.82])); }
    if (malSynd) for (const q of lengdir) if (k > 52 && (q.tegund === "op" || q.tegund === "butur")) {
      const texti = cmTexti(q.m), b = texti.length * 6.8 + 8;
      if (q.m * k >= (Math.abs(q.a[0] - q.b[0]) > 0.02 ? b : 18)) setja({ b, h: 17, texti, tegund: "smatt", mal: q }, aLinu(q, [0.5]));
    }
    return ut;
  }, [W, H, k, px, malSynd, eigin, lengdir, hus]);

  const loka = useCallback(() => { const til = fyrir.current; fyrir.current = undefined; snert.current = false; setMaelt(null); setLjos([]); if (til !== undefined) setSjon(til); }, []);
  /** Opnar mál. Í síma er herbergið stækkað á meðan, svo málið sjáist vel fyrir ofan formið. */
  const opna = (q: Opidmal) => {
    const smatt = W < 620, h = hus.herbergi.find((x) => x.id === q.herb);
    if (!maelt) fyrir.current = sjon;
    setMaelt(q);
    if (smatt || q.m * k < 60) setSjon(h ? utan([kassiHerb(h), [Math.min(q.a[0], q.b[0]), Math.min(q.a[2], q.b[2]), Math.max(q.a[0], q.b[0]), Math.max(q.a[2], q.b[2])]], 0) : utan([[Math.min(q.a[0], q.b[0]), Math.min(q.a[2], q.b[2]), Math.max(q.a[0], q.b[0]), Math.max(q.a[2], q.b[2])]], 1));
  };
  // Í síma minnkar myndin á meðan formið er opið og stækkar aftur þegar það lokast. Hún á að standa efst á skjánum í bæði skiptin.
  const opid = !!maelt, varOpid = useRef(false);
  useEffect(() => {
    if (opid !== varOpid.current && innerWidth <= 900) kort.current?.scrollIntoView({ block: "start" });
    varOpid.current = opid;
  }, [opid]);
  const staekka = (hlutfall: number, um?: { x: number; y: number }, hnik: Punktur = [0, 0]) => {
    const v = nuna.current, nk = Math.min(400, Math.max(minnst, v.k * hlutfall)), [cx, cy] = um ? [um.x - W / 2, um.y - H / 2] : [0, 0];
    faeraSjon({ k: nk, x: v.x + cx / v.k - (cx + hnik[0]) / nk, z: v.z + cy / v.k - (cy + hnik[1]) / nk });
  };
  useEffect(() => { // ctrl og hjól, eða klip á snertiborði, stækkar. Hjólið eitt skrunar síðunni
    const f = flotur.current, hjol = (e: WheelEvent) => { if (!e.ctrlKey) return; e.preventDefault(); const r = f!.getBoundingClientRect(); staekka(Math.exp(-Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 100) * 0.003), { x: e.clientX - r.left, y: e.clientY - r.top }); };
    f?.addEventListener("wheel", hjol, { passive: false });
    return () => f?.removeEventListener("wheel", hjol);
  });

  /* ── Fingur og mús ── */
  const hja = (e: { clientX: number; clientY: number }) => { const r = flotur.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const iHusi = (p: { x: number; y: number }): Rumpunktur => [(p.x - W / 2) / k + mx, GOLF, (p.y - H / 2) / k + mz];
  const grip = (e: { pointerType: string }) => Math.min(0.25, (e.pointerType === "mouse" ? 16 : 26) / k);
  const ad = (fra: Rumpunktur, e: React.PointerEvent): [Rumpunktur, Rumpunktur] | null => { const l = dreginLina(fra, iHusi(hja(e)), veggir, ihlutir, grip(e)).map((p) => p.map((n) => Math.round(n * 1000) / 1000)) as [Rumpunktur, Rumpunktur]; return bilMilli(...l) < 0.01 ? null : l; };
  const malUndir = (e: { clientX: number; clientY: number; pointerType: string }) => {
    const p = hja(e), lagm = e.pointerType === "mouse" ? 4 : 44;
    return merki.filter((m) => m.mal && Math.abs(p.x - m.x) <= Math.max(m.b, lagm) / 2 && Math.abs(p.y - m.y) <= Math.max(m.h, lagm) / 2).sort((a, b) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(p.x - b.x, p.y - b.y))[0]?.mal;
  };
  const nidur = (e: React.PointerEvent) => {
    const p = hja(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    fingur.current.set(e.pointerId, p);
    setBendill(null);
    if (fingur.current.size > 1) { setLina(null); if (byrjun.current) byrjun.current = { ...byrjun.current, hreyft: true, fra: undefined }; return; } // tveir fingur stækka og færa myndina
    byrjun.current = { ...p, hreyft: false, fra: maelir && !e.button && !e.shiftKey && !(maelt && snert.current) ? iHusi(p) : undefined };
  };
  const faera = (e: React.PointerEvent) => {
    const p = hja(e), f = fingur.current.get(e.pointerId), b = byrjun.current;
    if (!f || !b) { if (e.pointerType === "mouse") setBendill(maelir && !maelt && !malUndir(e) ? malpunktur(iHusi(p), veggir, ihlutir, grip(e)) : null); return; }
    if (fingur.current.size === 2) {
      const hinn = [...fingur.current].find(([id]) => id !== e.pointerId)![1], bil = (q: { x: number; y: number }) => Math.hypot(q.x - hinn.x, q.y - hinn.y);
      fingur.current.set(e.pointerId, p);
      if (bil(f) > 20 && bil(p) > 20) staekka(bil(p) / bil(f), { x: (f.x + hinn.x) / 2, y: (f.y + hinn.y) / 2 }, [(p.x - f.x) / 2, (p.y - f.y) / 2]);
      return;
    }
    if (!b.hreyft && Math.hypot(p.x - b.x, p.y - b.y) < 7) return;
    b.hreyft = true;
    fingur.current.set(e.pointerId, p);
    if (b.fra) setLina(ad(b.fra, e));
    else if (sjon) { const v = nuna.current; faeraSjon({ k: v.k, x: v.x - (p.x - f.x) / v.k, z: v.z - (p.y - f.y) / v.k }); }
  };
  const upp = (e: React.PointerEvent) => {
    const b = byrjun.current;
    fingur.current.delete(e.pointerId);
    if (fingur.current.size) return;
    byrjun.current = null;
    setLina(null);
    if (!b || e.type !== "pointerup") return;
    if (b.hreyft) { const l = b.fra && ad(b.fra, e); if (l) opna({ a: l[0], b: l[1], m: bilMilli(...l) }); return; }
    if (e.button || (maelt && snert.current)) return; // talan sem verið er að slá inn má ekki týnast
    const q = malUndir(e), p = hja(e), nafn = merki.find((m) => m.herb && Math.abs(p.x - m.x) < m.b / 2 && Math.abs(p.y - m.y) < m.h / 2);
    if (q) return opna(q);
    if (nafn?.herb && !maelt) setSjon(kassiHerb(nafn.herb));
  };

  const strik = (q: { a: Rumpunktur; b: Rumpunktur }, flokkur: string, lykill?: string) => {
    const [x0, y0] = px(q.a[0], q.a[2]), [x1, y1] = px(q.b[0], q.b[2]), l = Math.hypot(x1 - x0, y1 - y0) || 1, tx = (-(y1 - y0) / l) * 5, ty = ((x1 - x0) / l) * 5;
    return <path key={lykill} className={flokkur} d={`M${x0} ${y0}L${x1} ${y1}M${x0 - tx} ${y0 - ty}L${x0 + tx} ${y0 + ty}M${x1 - tx} ${y1 - ty}L${x1 + tx} ${y1 + ty}`} />;
  };
  const opin = lina ?? (maelt ? ([maelt.a, maelt.b] as const) : null), opinMidja = opin && px((opin[0][0] + opin[1][0]) / 2, (opin[0][2] + opin[1][2]) / 2);
  const visbending = maelt ? "" : maelir ? "Dragðu línu á milli tveggja staða og slepptu, eða ýttu á mál." : sjon ? "Ýttu á mál til að breyta því. Með „Draga línu“ bætirðu við nýju máli." : "Ýttu á mál til að breyta því, eða á nafn herbergis til að stækka það.";
  return (
    <Kafli titill="Grunnmynd og mál" hnappur={<button type="button" className={`${s.takki} ${s.litill} ${s.blar}`} onClick={() => fara("thrividd")}><Box size={16} aria-hidden="true" />Opna í þrívídd</button>}>
      <div ref={kort} data-upptekid={maelt || lina ? "" : undefined} className={`${g.kort} ${maelt ? g.medFormi : ""}`} style={{ "--hlutfall": (heild[2] - heild[0]) / (heild[3] - heild[1]) } as React.CSSProperties}>
        <div className={g.mynd}>
          <div ref={flotur} className={`${g.flotur} ${maelir ? g.maelir : ""} ${maelir || sjon ? g.fast : ""}`} tabIndex={0} role="application" aria-label="Grunnmynd hússins. Sömu mál eru í listanum við hliðina."
            onPointerDown={nidur} onPointerMove={faera} onPointerUp={upp} onPointerCancel={upp} onPointerLeave={() => setBendill(null)} onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); malin.afturkalla(); } else if (e.key === "Escape") loka(); }}>
            {W ? (
              <svg width={W} height={H} aria-hidden="true">
                {(hus.svalir ?? []).map((v, i) => <g key={i}><rect className={v.golf ? g.hnota : g.svalir} {...kassi(v.r)} />{v.handrid.map((r, n) => { const [x0, y0] = px(r[0], r[1]), [x1, y1] = px(r[2], r[3]); return <line key={n} className={v.kantur ? g.steypa : g.handrid} style={v.kantur ? { strokeWidth: 0.15 * k } : undefined} x1={x0} y1={y0} x2={x1} y2={y1} />; })}</g>)}
                <rect className={g.plata} {...kassi(hus.plata)} />
                {hus.herbergi.map((h) => <polygon key={h.id} className={h.flisar ? g.flisar : g.golf} points={h.p.map(([x, z]) => px(x, z).join()).join(" ")} />)}
                {hlutir.map((h) => <rect key={h.id} className={h.uppi ? g.uppi : g.hlutur} rx="2" {...kassi(h.r)} />)}
                {butar.map((r, i) => <rect key={i} className={g.veggur} {...kassi(r)} />)}
                {veggir.flatMap((v, i) => (v.farinn ? [] : (v.op ?? []).map((o) => <Opid key={`${i}.${o.lykill ?? o.a}`} v={v} o={o} px={px} k={k} />)))}
                {ljos.map((r, i) => <rect key={i} className={g.ljos} {...kassi([r[0] - 0.03, r[1] - 0.03, r[2] + 0.03, r[3] + 0.03])} />)}
                {merki.map((m, i) => (m.mal ? strik(m.mal, m.tegund === "eigid" ? g.eiginlina : m.tegund === "lengd" ? g.lina : g.smalina, `l${i}`) : null))}
                {merki.map((m, i) => (
                  <g key={i} className={g[m.tegund]} transform={`translate(${m.x} ${m.y})`}>
                    {m.tegund === "nafn" ? null : <rect x={-m.b / 2} y={-m.h / 2} width={m.b} height={m.h} rx="5" />}
                    <text dy={m.undir ? "-.15em" : ".35em"}>{m.texti}</text>{m.undir ? <text dy="1.15em" className={g.undir}>{m.undir}</text> : null}
                  </g>
                ))}
                {opin ? <>{strik({ a: opin[0], b: opin[1] }, g.opinlina)}{opin.map((p, i) => { const [x, y] = px(p[0], p[2]); return <circle key={i} className={g.punktur} cx={x} cy={y} r="6" />; })}</> : null}
                {opin && opinMidja ? <g className={g.opid} transform={`translate(${opinMidja[0]} ${opinMidja[1]})`}><rect x="-36" y="-13" width="72" height="26" rx="7" /><text dy=".35em">{cmTexti(bilMilli(opin[0], opin[1]))} cm</text></g> : null}
                {bendill && !opin ? (() => { const [x, y] = px(bendill[0], bendill[2]); return <circle className={g.punktur} cx={x} cy={y} r="5" />; })() : null}
              </svg>
            ) : null}
          </div>
        </div>
        <div className={g.verkfaeri}>
          <div className={h3.tol} role="group" aria-label="Verkfæri">
            <button type="button" aria-pressed={maelir} onClick={() => setMaelir(!maelir)}><Ruler size={17} aria-hidden="true" />Draga línu</button>
            <label className={h3.hak}><input type="checkbox" checked={malSynd} onChange={(e) => malin.syna("grunnmal", e.target.checked, true)} />Öll mál</label>
            <label className={h3.hak}><input type="checkbox" checked={husgogn} onChange={(e) => malin.syna("husgogn", e.target.checked, true)} />Húsgögn</label>
            {saga.length ? <button type="button" onClick={malin.afturkalla}><Undo2 size={17} aria-hidden="true" />Afturkalla</button> : null}
          </div>
          <div className={g.nedst}>
            <p className={g.visbending}>{visbending}</p>
            <div className={g.staekkun} role="group" aria-label="Stækkun">
              {sjon && !maelt ? <button type="button" onClick={() => setSjon(null)}>Allt húsið</button> : null}
              <button type="button" aria-label="Minnka" disabled={k <= minnst * 1.001} onClick={() => staekka(1 / 1.5)}><Minus size={19} aria-hidden="true" /></button><button type="button" aria-label="Stækka" onClick={() => staekka(1.5)}><Plus size={19} aria-hidden="true" /></button>
            </div>
          </div>
        </div>
        <div className={g.spjald}>
          {maelt ? <Malform key={`${maelt.eigid?.id}${maelt.a}${maelt.b}`} malin={malin} maelt={maelt} lysa={setLjos} loka={loka} vistad={() => malin.syna("grunnmal", true, true)} snert={snert} /> : null}
          <Listi><Malalisti malin={malin} opna={opna} dalkar={g.dalkar} nota="Húsgögn og skápa færirðu í Þrívídd, undir „Raða inn“." /></Listi>
        </div>
      </div>
    </Kafli>
  );
}

/** Listinn stendur opinn þar sem hann kemst fyrir við hlið myndarinnar. Í síma opnast hann þegar ýtt er á hann. */
function Listi({ children }: { children: React.ReactNode }) {
  const [opinn, setOpinn] = useState(() => matchMedia("(min-width:901px)").matches);
  return <details className={g.listi} open={opinn} onToggle={(e) => setOpinn(e.currentTarget.open)}><summary>Öll mál í lista og lofthæð</summary>{children}</details>;
}

/** Hurð með boga þangað sem hún opnast, gluggi eða rennihurð. Op er aðeins gat í vegginn. */
function Opid({ v, o, px, k }: { v: Veggur3d; o: Op; px: (x: number, z: number) => Punktur; k: number }) {
  const x = langsX(v.r), [n, f] = x ? [v.r[1], v.r[3]] : [v.r[0], v.r[2]], m = (n + f) / 2, p = (langs: number, thvert: number) => (x ? px(langs, thvert) : px(thvert, langs)).join(" ");
  if (o.t === "op") return null;
  const q = sillan(v, o), horn = q && [px(q[0], q[1]), px(q[2], q[3])];
  if (o.t !== "hurd") return <>{horn ? <rect className={g.hlutur} x={horn[0][0]} y={horn[0][1]} width={horn[1][0] - horn[0][0]} height={horn[1][1] - horn[0][1]} /> : null}<path className={g.gluggi} d={`M${p(o.a, n)}L${p(o.b, n)}L${p(o.b, f)}L${p(o.a, f)}ZM${p(o.a, m)}L${p(o.b, m)}`} /></>;
  const [lom, las] = o.lom === "b" ? [o.b, o.a] : [o.a, o.b], L = o.b - o.a, blad = m + (o.inn ?? 1) * L, r = L * k;
  // Boginn fer stystu leið frá læsingunni að blaðinu: snúningurinn ræðst af því hvorum megin lamirnar eru og hvert opnast.
  const snu = (las > lom) === (o.inn ?? 1) > 0 === x ? 1 : 0;
  return <path className={g.hurd} d={`M${p(las, m)}A${r} ${r} 0 0 ${snu} ${p(lom, blad)}L${p(lom, m)}`} />;
}
