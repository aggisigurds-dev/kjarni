"use client";

// Stjórnspjaldið: eitt spjald sem stýrir öllu húsinu, einu herbergi eða einu ljósi, eftir því hvað er valið.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Sena } from "./bunadur";
import type { Eining, Hus } from "./einingar";
import { herbergi, type Herbergi } from "./herbergi";
import type { Breyting, HeimaLjos } from "./ras";
import { Takn } from "./Takn";
import s from "./stjornbord.module.css";

/** forskoda sýnir birtuna strax á teikningunni á meðan dregið er. senda skilar henni til ljósanna. */
export type Styring = { senda: (ids: string[], b: Breyting) => void; forskoda: (ids: string[], bri: number | null) => void };

const HVITT = [["candle", "Hlýjast"], ["warm", "Heitt"], ["neutral", "Hvítt"], ["cool", "Kalt"]] as const;
const LITIR = [["Rauður", "#FF5A5A"], ["Appelsínugulur", "#FF9A3C"], ["Gulur", "#FFD84A"], ["Grænn", "#7CE07C"], ["Blágrænn", "#3FD6C8"], ["Ljósblár", "#5CC8FF"], ["Blár", "#4C7DFF"], ["Fjólublár", "#B07CFF"], ["Bleikur", "#FF6FC8"], ["Hlýr", "#FFC27A"]] as const;

// Birta og tónn breyta þeim ljósum sem loga. Logi ekkert kviknar á öllum. Annars kveikti stikan á sofandi ljósum.
const loga = (h: Herbergi) => (h.kveikt.length ? h.kveikt : h.naest).map((l) => l.id);
const stada = (h: Herbergi, allt?: boolean) => (!h.kveikt.length ? "Slökkt" : `${h.bri}%${!allt && h.kveikt.length < h.naest.length ? `, ${h.kveikt.length} af ${h.naest.length}` : ""}`);
const ein = (l: HeimaLjos) => herbergi(l.name.trim(), [l]);

/** Margar perur í einu ljósi: færri perur gefa minni birtu en 1% á þeim öllum. Þær sem loga dreifast jafnt á röðina. */
const MARGAR = 5, perufjoldi = (n: number) => [...new Set([n, Math.round(n / 2), Math.round(n / 3), Math.round(n / 6)])].filter((k) => k > 0);
const dreift = (l: HeimaLjos[], k: number) => { const r = [...l].sort((a, b) => a.name.localeCompare(b.name, "is", { numeric: true })); return Array.from({ length: k }, (_, i) => r[Math.floor((i * r.length) / k)]); };

/** Birtan er send þegar stikunni er sleppt. Á meðan dregið er ræður fingurinn en ekki staðan frá stöðinni. */
function Birta({ h, stor, styring: { senda, forskoda } }: { h: Herbergi; stor?: boolean; styring: Styring }) {
  const [drag, setDrag] = useState<number | null>(null);
  const ids = useRef<string[]>([]), iDraetti = useRef(false), ovirkt = !h.naest.length;
  const haetta = () => { if (iDraetti.current) forskoda(ids.current, null); iDraetti.current = false; setDrag(null); };
  const sleppa = () => { if (drag === null) return; senda(ids.current, { bri: drag }); haetta(); };
  // Óvirk stika fær hvorki að vita að henni sé sleppt né að fókusinn fari, svo drátturinn er felldur niður hér.
  const nyjast = useRef(haetta);
  useEffect(() => { nyjast.current = haetta; });
  useEffect(() => { if (ovirkt) nyjast.current(); }, [ovirkt]);
  useEffect(() => () => nyjast.current(), []);
  const v = Math.max(1, drag ?? h.bri);
  return (
    <span className={s.birta} data-stor={stor} data-logar={h.kveikt.length > 0} style={{ "--v": (v - 1) / 99 } as CSSProperties}>
      <input type="range" min={1} max={100} value={v} disabled={ovirkt} aria-label={`Birta, ${h.heiti}`} aria-valuetext={`${v}%`}
        onChange={(e) => { const n = Number(e.target.value); if (!iDraetti.current) ids.current = loga(h); iDraetti.current = true; setDrag(n); forskoda(ids.current, n); }}
        onPointerUp={sleppa} onPointerCancel={haetta} onBlur={sleppa} onKeyUp={(e) => { if (/^(Arrow|Page|Home|End)/.test(e.key)) sleppa(); }} />
    </span>
  );
}

export function Rofi({ on, heiti, ovirkt, smella }: { on: boolean; heiti: string; ovirkt?: boolean; smella: () => void }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={`${on ? "Slökkva" : "Kveikja"}, ${heiti}`} disabled={ovirkt} className={s.rofi} onClick={smella}><span /></button>;
}
const Ljosarofi = ({ h, styring }: { h: Herbergi; styring: Styring }) => <Rofi on={h.kveikt.length > 0} heiti={h.heiti} ovirkt={!h.naest.length} smella={() => styring.senda(h.naest.map((l) => l.id), { on: !h.kveikt.length })} />;

/** Ein lína: heiti, birta og rofi. Sama línan fyrir herbergi, ljós og peru. */
function Lina({ h, valin = false, velja, styring, children }: { h: Herbergi; valin?: boolean; velja?: () => void; styring: Styring; children?: ReactNode }) {
  const texti = <><b>{h.heiti}</b>{h.kveikt.length > 0 && <small>{stada(h)}</small>}</>;
  return (
    <li className={s.lina} data-valin={valin}>
      <div>
        {velja ? <button type="button" className={s.heiti} aria-pressed={valin} onClick={velja}>{texti}</button> : <span className={s.heiti}>{texti}</span>}
        <Birta h={h} styring={styring} />
        <Ljosarofi h={h} styring={styring} />
      </div>
      {children}
    </li>
  );
}

/** Tómt val stýrir öllu húsinu. Annars er valið heiti herbergis, eða lykill ljóss með forskeytinu „ljos:“. */
export const ljosval = (e: Eining) => `ljos:${e.lykill}`;

export function Stjornbord({ hus, val, velja, styring, hlyjast, ikeaSenur, raesaSenu }: { /** eldri brú þekkir ekki hlýjasta tóninn */ hlyjast: boolean; hus: Hus; val: string; velja: (v: string) => void; styring: Styring; ikeaSenur: Sena[]; raesaSenu: (id: string) => void }) {
  const [opid, setOpid] = useState(""); // „perur“ eða „litir“ undir spjaldinu, bundið við það sem er valið
  const rod = hus.rodir.find((r) => r.heiti === val || r.einingar.some((e) => ljosval(e) === val)), ljosid = rod?.heiti === val ? undefined : rod?.einingar.find((e) => ljosval(e) === val);
  // Missi það sem er valið samband stendur spjaldið óvirkt á sínum stað. Annars lenti næsti smellur á öllu húsinu.
  const tynt = val !== "" && !rod, tyntHeiti = hus.einingar.find((e) => ljosval(e) === val)?.heiti ?? (val.startsWith("ljos:") ? "Ljósið" : val);
  const h = ljosid ? herbergi(ljosid.heiti, ljosid.ljos) : rod ?? (tynt ? herbergi(tyntHeiti, []) : herbergi("Allt húsið", hus.rodir.flatMap((r) => r.ljos)));
  const stok = ljosid ?? (rod?.einingar.length === 1 ? rod.einingar[0] : undefined), perur = stok && stok.ljos.length > 1 ? stok.ljos : [], upp = ljosid && rod && rod.einingar.length > 1 ? rod.heiti : "";
  const litanleg = h.naest.filter((l) => l.canColor && loga(h).includes(l.id)).map((l) => l.id), synir = (k: string) => opid === `${k} ${val}`, skipta = (k: string) => setOpid(synir(k) ? "" : `${k} ${val}`);
  return (
    <>
      <div className={s.spjald} role="group" aria-label={`Stjórnspjald, ${h.heiti}`}>
        <div className={s.titill}>
          {val !== "" && <button type="button" className={s.tilbaka} aria-label={`Til baka, ${upp || "Allt húsið"}`} onClick={() => velja(upp)}><Takn n="or" /></button>}
          <h2>{h.heiti}</h2>
          <span>{tynt ? "Nær ekki sambandi" : stada(h, !rod)}</span>
          <Ljosarofi h={h} styring={styring} />
        </div>
        <Birta h={h} stor styring={styring} />
        <div className={s.tonar}>
          <div role="group" aria-label={`Tónn, ${h.heiti}`}>
            {HVITT.filter(([k]) => hlyjast || k !== "candle").map(([k, t]) => <button key={k} type="button" disabled={!h.naest.length} onClick={() => styring.senda(loga(h), { white: k })}>{t}</button>)}
          </div>
          {litanleg.length > 0 && <button type="button" className={s.meira} aria-expanded={synir("litir")} aria-label={`Litur á ${h.heiti}`} onClick={() => skipta("litir")}><Takn n="litur" />Litur</button>}
          {perur.length > 0 && <button type="button" className={s.meira} aria-expanded={synir("perur")} onClick={() => skipta("perur")}>{perur.length} perur<Takn n="or" /></button>}
        </div>
        {perur.length >= MARGAR && h.naest.length >= MARGAR && (
          <div className={s.fjoldi} role="group" aria-label="Perur sem loga">
            <span>Perur sem loga</span>
            {perufjoldi(h.naest.length).map((k) => <button key={k} type="button" aria-pressed={h.kveikt.length === k} onClick={() => { const a = dreift(h.naest, k).map((l) => l.id), af = h.naest.filter((l) => !a.includes(l.id)).map((l) => l.id); styring.senda(a, { on: true, bri: Math.max(1, h.bri) }); styring.senda(af, { on: false }); }}>{k}</button>)}
          </div>
        )}
        {synir("litir") && <div className={s.litir}>{LITIR.map(([n, c]) => <button key={c} type="button" aria-label={n} style={{ background: c }} onClick={() => styring.senda(litanleg, { color: c })} />)}</div>}
        {synir("perur") && <ul className={s.perur} aria-label="Perur">{perur.map((l) => <Lina key={l.id} h={ein(l)} styring={styring} />)}</ul>}
      </div>

      {/* Þröngt: línurnar undir spjaldinu eru ljósin í valda herberginu. Breitt: herbergin standa alltaf, með ljósunum sínum. */}
      {rod && !ljosid && rod.einingar.length > 1 && (
        <ul className={s.ljosin} aria-label={`Ljós, ${rod.heiti}`}>
          {rod.einingar.map((e) => <Lina key={e.lykill} h={herbergi(e.heiti, e.ljos)} velja={() => velja(ljosval(e))} styring={styring} />)}
        </ul>
      )}
      <ul className={s.herbergin} data-falid={val !== ""} aria-label="Herbergi">
        {hus.rodir.map((r) => (
          <Lina key={r.heiti} h={r} valin={r.heiti === val || (rod === r && r.einingar.length === 1)} velja={() => velja(r.heiti === val ? "" : r.heiti)} styring={styring}>
            {r.einingar.length > 1 && (
              <ul className={s.undir}>
                {r.einingar.map((e) => <Lina key={e.lykill} h={herbergi(e.heiti, e.ljos)} valin={ljosval(e) === val} velja={() => velja(ljosval(e) === val ? "" : ljosval(e))} styring={styring} />)}
              </ul>
            )}
          </Lina>
        ))}
      </ul>

      {ikeaSenur.length > 0 && (
        <div className={s.ikea} role="group" aria-label="Senur úr IKEA-appinu">
          <span>Úr IKEA</span>
          {ikeaSenur.map((x) => <button key={x.id} type="button" onClick={() => raesaSenu(x.id)}>{x.nafn}</button>)}
        </div>
      )}
    </>
  );
}
