"use client";

/* Skjalasnið: sameiginleg umgjörð prentskjala Kjarna (stöðuskýrsla, fundarblað, hæðarskýrsla, efnislisti).
 * Sama útlit og samningar og tilboð í hinum kerfunum: dökkblár haus með merki Brunahólfs og dagsetningarpillu, appelsínugul lína,
 * yfirskrift og titill, og dökkblá rönd neðst. Stílarnir eru í skjalasnid.css og gilda AÐEINS í prentun: á skjá er hausinn falinn
 * og umgjörðin hleypir efninu óbreyttu í gegn (display: contents), svo skjámyndin er sú sama og áður.
 *
 *   <Skjalasnid snid="a4" yfirskrift="Efnislisti" titill={verk.heiti}>…efni skjalsins…</Skjalasnid>
 *
 * Efnið (börnin) er ekki snert: sniðið bætir aðeins haus og rönd utan um það.
 */

import { useEffect, useRef, type ReactNode } from "react";
import { MERKI } from "./merki";

export type Snid = "a4" | "a4-langs" | "a3-langs";

/** Blaðstærð hvers sniðs. Spássían er 0: hausinn og röndin ná út í brún og efnið fær sitt bil í stílunum. */
const BLAD: Record<Snid, string> = { "a4": "A4", "a4-langs": "A4 landscape", "a3-langs": "A3 landscape" };

export default function Skjalasnid({ snid, yfirskrift, titill, haegri, pilla, children }: {
  /** Blaðið: A4 upprétt, A4 á breidd eða A3 á breidd. */
  snid: Snid;
  /** Litla línan yfir titlinum, t.d. „Fundarblað“. */
  yfirskrift: ReactNode;
  titill: ReactNode;
  /** Hægra megin við titilinn: <b> er feitletruð lína, <b className="sn-stort"> stór tala, <span> smærri lína undir. */
  haegri?: ReactNode;
  /** Pillan í hausnum, að jafnaði dagsetning skjalsins. */
  pilla?: ReactNode;
  children: ReactNode;
}) {
  const rot = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    // Letrið er aðeins notað í prentun. Það er sótt strax svo fyrsta prentun þurfi ekki að bíða eftir því og falli ekki í varaletur.
    const el = rot.current;
    if (!el || !document.fonts?.load) return;
    const letur = getComputedStyle(el).getPropertyValue("--sn-letur").trim();
    if (letur) for (const thykkt of [400, 500, 600, 700]) void document.fonts.load(`${thykkt} 12px ${letur}`, "Aáðéíóúýþæö").catch(() => {});
  }, []);
  return (
    <div className={`sn-skjal sn-${snid}`} ref={rot}>
      <header className="sn-haus">
        {/* Blaðstærðin fylgir skjalinu: reglan er til á meðan skjalið er á skjánum og hverfur með því, svo hún lekur ekki á aðrar síður. */}
        <style>{`@page{size:${BLAD[snid]};margin:0}`}</style>
        <div className="sn-band">
          <img className="sn-merki" src={MERKI} alt="Brunahólf" />
          {pilla ? <span className="sn-pilla">{pilla}</span> : null}
        </div>
        <div className="sn-titilrond">
          <div className="sn-titill">
            <div className="sn-yfirskrift">{yfirskrift}</div>
            <div className="sn-heiti">{titill}</div>
          </div>
          {haegri ? <div className="sn-haegri">{haegri}</div> : null}
        </div>
      </header>
      <div className="sn-efni">{children}</div>
      <div className="sn-botn" aria-hidden="true"><div /></div>
      <div className="sn-rond" aria-hidden="true" />
    </div>
  );
}
