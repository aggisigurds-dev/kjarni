"use client";

// Hvað takkarnir fjórir og hringurinn á Hue-rofanum gera. Vistast í heimatölvunni um leið og valið er.
import { useState } from "react";
import type { Rofaval, Takki } from "./stemning";
import type { Spjald } from "./Stemningar";
import b from "./bunadur.module.css";
import s from "./ljos.module.css";

export type Herbergisljos = { heiti: string; ids: string[] };
const TAKKAR: readonly Takki[] = ["1", "2", "3", "4"];

export function Hringrofi({ rofi: vistad, listi, herbergi, vista }: { rofi: Rofaval; listi: Spjald[]; herbergi: Herbergisljos[]; vista: (r: Rofaval) => Promise<void> }) {
  // Valið sést strax. Það næsta byggir á því, líka þó það fyrra sé enn á leiðinni heim.
  const [valid, setValid] = useState<Rofaval | null>(null), [villa, setVilla] = useState(""), rofi = valid ?? vistad;
  async function velja(nytt: Rofaval) {
    setValid(nytt); setVilla("");
    try { await vista(nytt); } catch (e) { setVilla(e instanceof Error ? e.message : "Náði ekki að vista"); }
    setValid((x) => (x === nytt ? null : x));
  }
  const hopar = [["Stemningar", listi.filter((x) => !x.hreyfing && !x.eigin)], ["Þínar stemningar", listi.filter((x) => x.eigin)], ["Á hreyfingu", listi.filter((x) => x.hreyfing)]] as const, h = rofi.hringur;
  return (
    <div className={b.hringrofi}>
      {TAKKAR.map((n) => (
        <label key={n} className={s.merki}>Takki {n}
          <select className={s.reitur} value={rofi.takkar[n]} onChange={(e) => void velja({ ...rofi, takkar: { ...rofi.takkar, [n]: e.target.value } })}>
            {hopar.map(([heiti, l]) => l.length > 0 && <optgroup key={heiti} label={heiti}>{l.map((x) => <option key={x.id} value={x.id}>{x.nafn}</option>)}</optgroup>)}
          </select>
        </label>
      ))}
      <label className={s.merki}>Hringurinn dimmar
        <select className={s.reitur} value={h?.heiti ?? ""} onChange={(e) => { const r = herbergi.find((x) => x.heiti === e.target.value); void velja({ ...rofi, hringur: r ? { heiti: r.heiti, ids: r.ids } : null }); }}>
          <option value="">Öll ljós sem loga</option>
          {h && !herbergi.some((r) => r.heiti === h.heiti) && <option value={h.heiti} disabled>{h.heiti}</option>}
          {herbergi.map((r) => <option key={r.heiti} value={r.heiti}>{r.heiti}</option>)}
        </select>
      </label>
      {villa && <p role="alert" className={s.villa}>{villa}</p>}
    </div>
  );
}
