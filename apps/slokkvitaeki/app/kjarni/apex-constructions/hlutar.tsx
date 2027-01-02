"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { lesaTolu, tala } from "./lib/tolur";
import s from "./apexc.module.css";

/** Vistar það sem stendur óvistað í reit sem hverfur af skjánum, t.d. þegar ýtt er á bakka með bendilinn í honum. */
function useVistaVidBrottfor(vista: () => void) {
  const f = useRef(vista);
  useEffect(() => { f.current = vista; });
  useEffect(() => () => f.current(), []);
}

/** Talnareitur: tekur íslenskar tölur og vistar þegar farið er úr honum. Autt = null. Skili `vista` false fer gamla talan aftur í reitinn. */
export function TalaReitur({ gildi, vista, merki, eining, aukastafir = 2, autt = "", mest, mjor, id }: { gildi: number | null; vista: (n: number | null) => unknown; merki: string; eining?: string; aukastafir?: number; autt?: string; mest?: number; mjor?: boolean; id?: string }) {
  const syna = gildi == null ? "" : tala(gildi, aukastafir).replace("−", "-");
  const [t, setT] = useState(syna), [villa, setVilla] = useState(false);
  const ovistad = useRef<string | null>(null);
  const skrifa = (x: string, notandi = false) => { ovistad.current = notandi ? x : null; setT(x); };
  useEffect(() => { ovistad.current = null; setT(syna); setVilla(false); }, [syna]);
  const ljuka = () => {
    const x = ovistad.current?.trim();
    ovistad.current = null;
    if (x == null || x === syna) return setVilla(false);
    const lesid = x ? lesaTolu(x) : null, n = lesid != null && mest != null ? Math.min(mest, lesid) : lesid;
    if (x && (n == null || n < 0)) { ovistad.current = x; return setVilla(true); }
    setVilla(false);
    setT(vista(n) === false ? syna : n == null ? "" : tala(n, aukastafir));
  };
  useVistaVidBrottfor(ljuka);
  return (
    <span className={`${s.tala} ${villa ? s.rangt : ""} ${mjor ? s.mjor : ""}`}>
      <input id={id} inputMode="decimal" aria-label={merki} aria-invalid={villa} placeholder={autt} value={t} onChange={(e) => skrifa(e.target.value, true)} onBlur={ljuka} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { skrifa(syna); setVilla(false); } }} />
      {eining ? <i>{eining}</i> : null}
    </span>
  );
}

export function Texti({ id, gildi, vista, merki, tillogur, mest }: { id?: string; gildi: string; vista: (t: string) => unknown; merki?: string; tillogur?: string[]; mest?: number }) {
  const listi = useId();
  const [t, setT] = useState(gildi);
  const ovistad = useRef<string | null>(null);
  useEffect(() => { ovistad.current = null; setT(gildi); }, [gildi]);
  const ljuka = () => {
    const x = ovistad.current?.trim();
    ovistad.current = null;
    if (x != null && x !== gildi && vista(x) === false) setT(gildi);
  };
  useVistaVidBrottfor(ljuka);
  return <><input id={id} aria-label={merki} maxLength={mest} list={tillogur ? listi : undefined} value={t} onChange={(e) => { ovistad.current = e.target.value; setT(e.target.value); }} onBlur={ljuka} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { ovistad.current = null; setT(gildi); } }} />{tillogur ? <datalist id={listi}>{tillogur.map((x) => <option key={x} value={x} />)}</datalist> : null}</>;
}

export function Reitur({ heiti, id: fast, children }: { heiti: string; id?: string; children: (id: string) => ReactNode }) {
  const sjalf = useId(), id = fast ?? sjalf;
  return (
    <div className={s.reitur}>
      <label htmlFor={id}>{heiti}</label>
      {children(id)}
    </div>
  );
}

export function Kafli({ titill, hnappur, children, id }: { titill: string; hnappur?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className={`${s.kort} sn-kort`} id={id}>
      <header className={`${s.kortHaus} sn-kh`}>
        <h2>{titill}</h2>
        {hnappur}
      </header>
      {children}
    </section>
  );
}

/** Merki kerfisins: hamar í hring með rúnum, þakmænirinn (apex) yfir. */
export function Merki({ staerd = 44 }: { staerd?: number }) {
  const g = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" width={staerd} height={staerd} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${g}s`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".45" stopColor="#b9c8dd" /><stop offset=".6" stopColor="#eef4fb" /><stop offset="1" stopColor="#8ea3c0" /></linearGradient>
        <linearGradient id={`${g}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2f8bff" /><stop offset="1" stopColor="#0644a8" /></linearGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill={`url(#${g}s)`} />
      <circle cx="50" cy="50" r="42" fill={`url(#${g}b)`} />
      <circle cx="50" cy="50" r="30.5" fill="#f7fbff" stroke={`url(#${g}s)`} strokeWidth="2" />
      <g stroke="#dcebff" strokeWidth="1.7" fill="none" strokeLinecap="round">
        {RUNIR.map((d, i) => <path key={i} d={d} transform={`rotate(${i * 30} 50 50) translate(50 14.2)`} />)}
      </g>
      <path d="M31 45 50 25 69 45" fill="none" stroke="#0b2146" strokeWidth="6" strokeLinejoin="miter" />
      <path d="M46.6 43h6.8v12h12.4l4 6.5-4 9.5H34.2l-4-9.5 4-6.5h12.4z" fill={`url(#${g}b)`} stroke="#0b2146" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M38 63h24" stroke="#cfe3ff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
/** Rúnir teiknaðar sem strik svo þær sjáist í öllum tækjum. */
export const RUNIR = [
  "M-1.5-4v8M-1.5-4l3.5 2.600M-1.5-1l3.5 2.600", "M-2-4v8M-2-4h4v8M-2 0h4", "M-2-4v8M2-4v8M-2-4 2-.5M2-4-2-.5", "M0-4v8M-2.5-1.5 0-4l2.5 2.5", "M-1.5-4v8M-1.5-3l3 2-3 2",
  "M0-4v8M-2 1.5 2-1.5", "M-2-4 2 4M2-4-2 4", "M-1.5-4v8M-1.5-4l3 2-3 2 3.5 4", "M2-4-1.5 0 2 4", "M-2-4v8M2-4v8M-2-1.5 2 1.5", "M0-4v8M0-4l2.5 2.5M0-1l2.5 2.5", "M0-4 2.5-1.5 0 1-2.5-1.500zM0 1l-2.5 3M0 1l2.5 3",
];
