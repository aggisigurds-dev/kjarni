"use client";

// Stjórnborðið á breiðum skjá: grunnmynd, senur, herbergi og búnaður sjást í einu og glugginn skrunast ekki.
import { useEffect, useState, type ReactNode } from "react";
import type { Sena } from "./bunadur";
import { herbergi, herbergjalisti, type Herbergi } from "./herbergi";
import type { Breyting, HeimaLjos } from "./ras";
import t from "./litir.module.css";
import s from "./stjornbord.module.css";

type Senda = (ids: string[], b: Breyting) => void;
const HVITT = [["warm", "Heitt", "#FFC27A"], ["neutral", "Hvítt", "#FFF1DE"], ["cool", "Kalt", "#E2ECFF"]] as const;

/** Birtan er send þegar sleðanum er sleppt. Á meðan dregið er ræður fingurinn en ekki staðan frá stöðinni. */
function Birta({ gildi, heiti, logar, ovirkt, senda }: { gildi: number; heiti: string; logar: boolean; ovirkt?: boolean; senda: (bri: number) => void }) {
  const [drag, setDrag] = useState<number | null>(null);
  // Óvirkur sleði fær hvorki að vita að honum sé sleppt né að fókusinn fari, svo drátturinn er felldur niður hér.
  useEffect(() => { if (ovirkt) setDrag(null); }, [ovirkt]);
  const sleppa = () => { if (drag !== null) senda(drag); setDrag(null); };
  const v = drag ?? gildi;
  return (
    <span className={s.birta} data-logar={logar}>
      <input type="range" min={1} max={100} value={Math.max(1, v)} disabled={ovirkt} aria-label={`Birta, ${heiti}`}
        onChange={(e) => setDrag(Number(e.target.value))} onPointerUp={sleppa} onPointerCancel={() => setDrag(null)} onBlur={sleppa}
        onKeyUp={(e) => { if (/^(Arrow|Page|Home|End)/.test(e.key)) sleppa(); }} />
      <span className={s.prosent}>{ovirkt ? "" : `${v}%`}</span>
    </span>
  );
}

export function Rofi({ on, heiti, ovirkt, smella }: { on: boolean; heiti: string; ovirkt?: boolean; smella: () => void }) {
  return <button role="switch" aria-checked={on} aria-label={heiti} disabled={ovirkt} className={s.rofi} onClick={smella}><span /></button>;
}

function Herbergisrod({ h, opid, opna, senda, litir, stadsetja, allt }: { h: Herbergi; opid: boolean; opna?: () => void; senda: Senda; litir: readonly string[]; stadsetja?: (id: string) => void; allt?: boolean }) {
  const ids = h.naest.map((l) => l.id), on = h.kveikt.length > 0, ovirkt = !ids.length, an = h.ljos.length - h.naest.length;
  // Birta og tónn breyta þeim ljósum sem loga. Logi ekkert kviknar á öllum. Annars kveikti sleðinn á sofandi herbergjum.
  const loga = (h.kveikt.length ? h.kveikt : h.naest).map((l) => l.id);
  const [litaval, setLitaval] = useState<string | null>(null);
  const texti = ovirkt ? "Ekkert í sambandi" : `${h.kveikt.length} af ${h.naest.length} kveikt${an ? `, ${an} án sambands` : ""}`;
  return (
    <li className={allt ? s.allt : undefined}>
      <div className={s.rod}>
        <button className={s.heiti} aria-expanded={opna ? opid : undefined} disabled={!opna} onClick={opna}>
          <i style={on ? { background: h.kveikt[0].color, boxShadow: `0 0 0 2px var(--kveikt), 0 0 14px ${h.kveikt[0].color}` } : undefined} />
          <span><b>{h.heiti}</b><small className={ovirkt ? s.gult : undefined}>{texti}</small></span>
        </button>
        <Birta gildi={h.bri} heiti={h.heiti} logar={on} ovirkt={ovirkt} senda={(bri) => senda(loga, { bri })} />
        <Rofi on={on} ovirkt={ovirkt} heiti={`${on ? "Slökkva" : "Kveikja"}, ${h.heiti}`} smella={() => senda(ids, { on: !on })} />
      </div>
      {opid && (
        <div className={s.opid}>
          {!ovirkt && (
            <div className={s.tonar}>
              {HVITT.map(([k, t, c]) => <button key={k} onClick={() => senda(loga, { white: k })}><i style={{ background: c }} />{t}</button>)}
            </div>
          )}
          <ul>
            {h.ljos.map((l: HeimaLjos) => (
              <li key={l.id}>
                <div className={s.rod}>
                  <span className={s.ljos}><b>{l.name}</b>{!l.reachable && <small className={s.gult}>Ekki í sambandi</small>}</span>
                  {stadsetja && <button className={s.smatt} aria-label={`Færa ${l.name} á teikningu`} onClick={() => stadsetja(l.id)}>Færa</button>}
                  {l.canColor && l.reachable && <button className={s.smatt} aria-label={`Litur á ${l.name}`} aria-expanded={litaval === l.id} onClick={() => setLitaval(litaval === l.id ? null : l.id)}>Litur</button>}
                  <Birta gildi={l.bri} heiti={l.name} logar={l.on && l.reachable} ovirkt={!l.reachable} senda={(bri) => senda([l.id], { bri })} />
                  <Rofi on={l.on && l.reachable} ovirkt={!l.reachable} heiti={`${l.on ? "Slökkva" : "Kveikja"}, ${l.name}`} smella={() => senda([l.id], { on: !l.on })} />
                </div>
                {litaval === l.id && <div className={s.litir}>{litir.map((c) => <button key={c} aria-label={`Litur ${c}`} style={{ background: c }} onClick={() => senda([l.id], { color: c })} />)}</div>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

export function Stjornbord({ ljos, stada, grunnmynd, bunadur, tengingar, villa, senda, senur, ikeaSenur, raesaSenu, litir, stadsetja }: {
  ljos: HeimaLjos[]; stada: ReactNode; grunnmynd: ReactNode; bunadur: ReactNode; tengingar: ReactNode; villa: string; senda: Senda;
  senur: readonly { key: string; label: string; swatch: string; breyting: Breyting }[]; ikeaSenur: Sena[]; raesaSenu: (id: string) => void; litir: readonly string[]; stadsetja: (id: string) => void;
}) {
  const [opid, setOpid] = useState<string | null>(null);
  const allt = herbergi("Allt húsið", ljos), listi = herbergjalisti(ljos), ids = allt.naest.map((l) => l.id);
  return (
    <main className={`${s.bord} ${t.thema}`}>
      <header className={s.haus}>
        <h1>Langamýri 22</h1>
        <p>{ljos.length ? `${allt.kveikt.length} af ${ljos.length} ljósum kveikt` : "Sæki stöðuna"}</p>
        <div className={s.stada}>{stada}</div>
        {villa && <p role="alert" className={s.villa}>{villa}</p>}
      </header>
      <section className={s.mynd} aria-label="Grunnmynd">{grunnmynd}</section>
      <section className={s.midja} aria-label="Ljós">
        <div className={s.senur}>
          {senur.map((x) => <button key={x.key} onClick={() => senda(ids, x.breyting)}><i style={{ background: x.swatch }} />{x.label}</button>)}
        </div>
        <ul className={s.herbergi}>
          <Herbergisrod h={allt} opid={false} senda={senda} litir={litir} allt />
          {listi.map((h) => <Herbergisrod key={h.heiti} h={h} opid={opid === h.heiti} opna={() => setOpid(opid === h.heiti ? null : h.heiti)} senda={senda} litir={litir} stadsetja={stadsetja} />)}
        </ul>
        {ikeaSenur.length > 0 && (
          <div>
            <h2>Senur úr IKEA-appinu</h2>
            <div className={s.ikeaSenur}>{ikeaSenur.map((x) => <button key={x.id} onClick={() => raesaSenu(x.id)}>{x.nafn}</button>)}</div>
          </div>
        )}
      </section>
      <section className={s.haegri} aria-label="Fjarstýringar og búnaður">{bunadur}{tengingar}</section>
    </main>
  );
}
