"use client";

// Breytingahamurinn við hlið hússins: það sem er valið á teikningunni, rofar sem eiga eftir að fara á hana, og Hue-rofinn.
import { useState, type ReactNode } from "react";
import { LENGD_NAFNS } from "./stemning";
import b from "./breytibord.module.css";
import s from "./ljos.module.css";

/** Nafnið sem er slegið inn gildir aðeins hér á síðunni. Tómt nafn sækir aftur það sem ljósaappið segir. */
export function Valid({ heiti, perur, nefna, stillingar, taka }: { heiti: string; perur: number; nefna?: (nafn: string) => Promise<void>; stillingar?: () => void; taka?: () => void }) {
  // Innslátturinn gildir þar til hann er vistaður, annars nafnið eins og það er, líka þó því sé breytt í öðru tæki.
  const [innslattur, setInnslattur] = useState<string | null>(null), [bidur, setBidur] = useState(false), [villa, setVilla] = useState(""), nafn = innslattur ?? heiti, nytt = nafn.trim(), kyrrt = bidur || nytt === heiti;
  return (
    <form className={b.valid} aria-label={`Valið, ${heiti}`} onSubmit={async (e) => {
      e.preventDefault();
      if (!nefna || kyrrt) return;
      setBidur(true); setVilla("");
      try { await nefna(nytt); setInnslattur(null); } catch (x) { setVilla(x instanceof Error ? x.message : "Náði ekki að vista"); }
      setBidur(false);
    }}>
      {nefna ? (
        <div className={b.nafn}>
          <label className={s.merki}>Nafn<input className={s.reitur} maxLength={LENGD_NAFNS} value={nafn} onChange={(e) => setInnslattur(e.target.value)} /></label>
          <button type="submit" className={s.adal} aria-disabled={kyrrt}>Vista</button>
        </div>
      ) : <h2>{heiti}{perur > 1 && <small>{perur} perur á sama stað</small>}</h2>}
      {villa && <p role="alert" className={s.villa}>{villa}</p>}
      {(stillingar || taka) && (
        <div className={s.takkarod}>
          {stillingar && <button type="button" className={s.takki} onClick={stillingar}>Stillingar</button>}
          {taka && <button type="button" className={s.takki} onClick={taka}>Taka af teikningunni</button>}
        </div>
      )}
    </form>
  );
}

export const Kafli = ({ heiti, children }: { heiti: string; children: ReactNode }) => <section className={b.kafli} aria-label={heiti}><h2>{heiti}</h2>{children}</section>;
