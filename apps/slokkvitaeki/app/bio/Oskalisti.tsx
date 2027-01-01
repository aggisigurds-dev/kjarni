"use client";

// Flipinn „Óskalisti“: leita, haka við nokkra í einu og setja á listann. Listinn flokkar sig sjálfur eftir því
// hvað er komið í Plex og vísar á hvar má horfa. Ekkert er sótt héðan.
import { useEffect, useState } from "react";
import { hvarMaHorfa, iPlex, leitaMynda, leitaThatta, samaOsk, stadaOskar, type Osk, type PlexSvar, type SafnNofn, type Tillaga, type VantarStada } from "./osk";
import s from "./bio.module.css";

type Props = {
  oskir: Osk[]; valdar: Tillaga[]; vistar: boolean;
  safn: SafnNofn | null; fylgst: VantarStada[];
  velja: (t: Tillaga) => void; fjarlaegja: (lyklar: string[]) => void;
};
const TEGUND = { mynd: "Mynd", thattur: "Þáttur", vantar: "Vantar" } as const;

export default function Oskalisti({ oskir, valdar, vistar, safn, fylgst, velja, fjarlaegja }: Props) {
  const [leit, setLeit] = useState("");
  const [fundid, setFundid] = useState<Tillaga[] | null>(null);
  const [villa, setVilla] = useState("");

  useEffect(() => {
    const q = leit.trim();
    setVilla("");
    if (q.length < 2) { setFundid(null); return; }
    const stopp = new AbortController();
    const t = setTimeout(async () => {
      const [m, th] = await Promise.allSettled([leitaMynda(q, stopp.signal), leitaThatta(q, stopp.signal)]);
      if (stopp.signal.aborted) return;
      setFundid([...(m.status === "fulfilled" ? m.value : []), ...(th.status === "fulfilled" ? th.value : [])]);
      const nidri = [m.status === "rejected" && "myndaleitina", th.status === "rejected" && "þáttaleitina"].filter(Boolean);
      if (nidri.length) setVilla(`Ekki náðist í ${nidri.join(" og ")}. Reyndu aftur eftir smástund.`);
    }, 350);
    return () => { clearTimeout(t); stopp.abort(); };
  }, [leit]);

  const merkt = oskir.map((o) => ({ o, ...stadaOskar(o, safn, fylgst) })).sort((a, b) => b.o.baett.localeCompare(a.o.baett));
  const vantar = merkt.filter((x) => x.plex !== "ja");
  const komid = merkt.filter((x) => x.plex === "ja");

  const rod = ({ o, plex, texti }: { o: Osk; plex: PlexSvar; texti: string }) => (
    <li key={o.lykill} className={s.oskRod}>
      {o.mynd ? <img src={o.mynd} alt="" loading="lazy" /> : <span className={s.engin} />}
      <span className={s.nidurNafn}>
        <span>{o.nafn}{o.ar ? <span className={s.daufur}> ({o.ar})</span> : null}</span>
        <span className={s.daufur}>{texti}</span>
      </span>
      {plex === "ja"
        ? <span className={s.merkiPlex}>Í Plex</span>
        : <a className={s.textatakki} href={hvarMaHorfa(o.nafn)} target="_blank" rel="noreferrer">Hvar má horfa</a>}
      <button className={s.textatakki} disabled={vistar} onClick={() => fjarlaegja([o.lykill])} aria-label={`Taka ${o.nafn} af listanum`}>Taka af</button>
    </li>
  );

  return (
    <section>
      <div className={s.leit}>
        <input className={s.inntak} type="search" value={leit} onChange={(e) => setLeit(e.target.value)} placeholder="Leita að mynd eða þætti" aria-label="Leita að mynd eða þætti" />
        {villa && <p className={s.villa} role="status">{villa}</p>}
        {fundid && (fundid.length > 0 ? (
          <ul className={s.nidurstodur}>
            {fundid.map((r) => {
              const aLista = oskir.some((o) => samaOsk(o, r));
              return (
                <li key={r.lykill}>
                  <label className={s.leitRod}>
                    <input type="checkbox" disabled={aLista} checked={aLista || valdar.some((v) => samaOsk(v, r))} onChange={() => velja(r)} />
                    {r.mynd ? <img src={r.mynd} alt="" /> : <span className={s.engin} />}
                    <span className={s.nidurNafn}>
                      <span>{r.nafn}{r.ar ? <span className={s.daufur}> ({r.ar})</span> : null}</span>
                      <span className={s.daufur}>{[TEGUND[r.tegund], r.undir].filter(Boolean).join(", ")}</span>
                    </span>
                    {iPlex(r, safn) === "ja" && <span className={s.merkiPlex}>Í Plex</span>}
                    {aLista && <span className={s.daufur}>Á listanum</span>}
                  </label>
                </li>
              );
            })}
          </ul>
        ) : !villa && <p className={s.daufur}>Ekkert fannst undir þessu heiti.</p>)}
      </div>

      {oskir.length === 0 && !fundid && <p className={s.daufur}>Listinn er tómur. Leitaðu hér, eða hakaðu við í „Nýir þættir“ og „Nýjar myndir“.</p>}
      {vantar.length > 0 && (<><h2 className={s.oskHaus}>Fannst ekki í Plex <span className={s.daufur}>{vantar.length}</span></h2><ul className={s.oskListi}>{vantar.map(rod)}</ul></>)}
      {safn && !safn.myndaNofn && vantar.length > 0 && <p className={s.daufur}>Listinn verður borinn saman við Plex í næstu samstillingu.</p>}
      {komid.length > 0 && (
        <>
          <h2 className={s.oskHaus}>
            Komið í Plex <span className={s.daufur}>{komid.length}</span>
            <button className={s.textatakki} disabled={vistar} onClick={() => fjarlaegja(komid.map((x) => x.o.lykill))}>Taka allt komið af</button>
          </h2>
          <ul className={s.oskListi}>{komid.map(rod)}</ul>
        </>
      )}
    </section>
  );
}
