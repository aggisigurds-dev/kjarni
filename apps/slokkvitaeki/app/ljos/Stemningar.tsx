"use client";

// Stemningarnar: þær innbyggðu, þær sem notandinn bjó til og þær sem hreyfast. Heimatölvan geymir þær og sendir ljósunum.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { INNBYGGDAR, LENGD_NAFNS, maBreyta, type Rofaval, type Stemningarspjald } from "./stemning";
import { Takn } from "./Takn";
import s from "./ljos.module.css";
import b from "./stjornbord.module.css";

/** Það sem brúin segir um stemningar. stemningar er null ef skráin í heimatölvunni er ólæsileg. */
export type Stemn = { stemningar: Stemningarspjald[] | null; rofi: Rofaval; hreyfing: string | null };
/** breytt: innbyggð stemning sem notandinn hefur stillt upp á nýtt. */
export type Spjald = { id: string; nafn: string; bri: number; litur: string; hreyfing: boolean; eigin: boolean; breytt: boolean };

const FYRST = ["kosy10", "kosy", "bjart", "slokkva"]; // það eina sem eldri brú kann
/** Allar stemningar í þeirri röð sem þær standa á síðunni. */
export function stemningalisti(stemn?: Stemn): Spjald[] {
  const vistad = stemn?.stemningar ?? [], eigin = vistad.filter((x) => !INNBYGGDAR.some((u) => u.id === x.id)).map((x) => ({ ...x, hreyfing: false, eigin: true, breytt: false }));
  const innb = INNBYGGDAR.map((u) => { const x = vistad.find((y) => y.id === u.id); return { id: u.id, nafn: x?.nafn ?? u.nafn, bri: x?.bri ?? u.bri, litur: x?.litur ?? u.litur, hreyfing: Boolean(u.hreyfing), eigin: false, breytt: Boolean(x) }; });
  const fyrst = FYRST.flatMap((id) => innb.filter((x) => x.id === id));
  return stemn ? [...fyrst, ...eigin, ...innb.filter((x) => !FYRST.includes(x.id))] : fyrst;
}

/** Hver stemning er sami lampinn við sama vegg, með þeirri birtu og þeim lit sem hún gefur. Í breytingaham opnar spjaldið stillingar hennar. */
export function Stemningarod({ listi, hreyfing, breytir, velja, ny }: { listi: Spjald[]; hreyfing: string | null; breytir: boolean; velja: (x: Spjald) => void; ny?: () => void }) {
  const synd = breytir ? listi.filter((x) => x.eigin || maBreyta(x.id)) : listi, fjoldi = synd.length + Number(Boolean(ny));
  return (
    <div className={b.senur} role="group" aria-label="Stemningar" data-breytir={breytir} style={{ "--dalkar": fjoldi <= 5 ? 5 : Math.min(8, Math.max(5, Math.ceil(fjoldi / 2))) } as CSSProperties}>
      {synd.map((x) => (
        <button key={x.id} type="button" aria-pressed={x.hreyfing && !breytir ? hreyfing === x.id : undefined} aria-haspopup={breytir ? "dialog" : undefined} aria-label={breytir ? `Breyta ${x.nafn}` : undefined} onClick={() => velja(x)}>
          <span aria-hidden="true" className={b.lampi} data-logar={x.bri > 0} data-hreyfing={x.hreyfing ? x.id : undefined} style={{ "--litur": x.litur, "--r": `${38 + x.bri}%` } as CSSProperties}>
            <svg viewBox="0 0 40 28"><path d="M20 0v11" /><ellipse cx="20" cy="23" rx="5" ry="3" /><path d="M9 23a11 11 0 0 1 22 0z" /></svg>
            {breytir && <i><Takn n="blyantur" /></i>}
          </span>
          <span className={b.heitid}>{x.id === "slokkva" ? "Slökkt" : x.nafn}</span>
        </button>
      ))}
      {ny && (
        <button type="button" aria-haspopup="dialog" onClick={ny}>
          <span aria-hidden="true" className={b.lampi} data-ny="true"><Takn n="plus" /></span>
          <span className={b.heitid}>Ný stemning</span>
        </button>
      )}
    </div>
  );
}

/** Ný stemning fær nafn og vistar ljósin eins og þau eru. Stemning sem er til er endurnefnd, stillt upp á nýtt eða tekin. */
export function Stemningargluggi({ spjald, vista, stilla, taka, loka }: { spjald: Spjald | null; vista: (nafn: string) => Promise<void>; stilla: () => void; taka: () => Promise<void>; loka: () => void }) {
  const gluggi = useRef<HTMLDialogElement>(null);
  const [nafn, setNafn] = useState(spjald?.nafn ?? ""), [bidur, setBidur] = useState(false), [villa, setVilla] = useState("");
  useEffect(() => { const g = gluggi.current; if (g && !g.open) g.showModal(); }, []);
  async function gera(f: () => Promise<void>) {
    setBidur(true); setVilla("");
    try { await f(); gluggi.current?.close(); } catch (e) { setVilla(e instanceof Error ? e.message : "Náði ekki að vista"); setBidur(false); }
  }
  const heiti = spjald ? `Breyta ${spjald.nafn}` : "Ný stemning", mynd = nafn.trim();
  return (
    <dialog ref={gluggi} className={s.litill} aria-label={heiti} onClose={loka} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <form onSubmit={(e) => { e.preventDefault(); if (mynd) void gera(() => vista(mynd)); }}>
        <div className={s.litillhaus}>
          <h2>{heiti}</h2>
          <button type="button" className={s.hringur} aria-label="Loka" onClick={() => gluggi.current?.close()}><Takn n="loka" /></button>
        </div>
        {spjald ? (
          <>
            <button type="button" className={s.adal} disabled={bidur} onClick={() => { stilla(); gluggi.current?.close(); }}>Stilla ljósin</button>
            <p>Þá kviknar á stemningunni og þú stillir hvert ljós fyrir sig á húsinu.</p>
          </>
        ) : <p>Ljósin vistast eins og þau eru núna, hvert með sinni birtu og sínum lit.</p>}
        <label className={s.merki}>Nafn<input className={s.reitur} required maxLength={LENGD_NAFNS} value={nafn} placeholder={spjald ? undefined : "Til dæmis Bíó"} autoFocus={!spjald} onChange={(e) => setNafn(e.target.value)} /></label>
        {villa && <p role="alert" className={s.villa}>{villa}</p>}
        <div className={s.takkarod}>
          <button type="submit" className={spjald ? s.takki : s.adal} disabled={bidur || !mynd || mynd === spjald?.nafn}>{spjald ? "Vista nafn" : "Vista"}</button>
          {(spjald?.eigin || spjald?.breytt) && <button type="button" className={s.takki} disabled={bidur} onClick={() => { if (confirm(spjald.eigin ? `Eyða „${spjald.nafn}“?` : `Setja „${spjald.nafn}“ aftur eins og hún var í upphafi?`)) void gera(taka); }}>{spjald.eigin ? "Eyða" : "Setja í upphaflegt horf"}</button>}
        </div>
      </form>
    </dialog>
  );
}
