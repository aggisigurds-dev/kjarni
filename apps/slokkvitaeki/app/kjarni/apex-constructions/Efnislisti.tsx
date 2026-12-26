"use client";

import { ChevronDown, Copy, Download, Pin, Printer } from "lucide-react";
import { useState } from "react";
import { Kafli } from "./hlutar";
import type { EfnisThorf } from "./lib/reikna";
import { dagur, kr, krEin, krUm, magnTexti, pakkaTexti } from "./lib/tolur";
import { useApexc } from "./samhengi";
import s from "./apexc.module.css";

/** Efnisþörfin án verða og án birgja: það sem er sent til að biðja um tilboð. */
function linur(efni: EfnisThorf[]) {
  return efni.map((e) => ({ flokkur: e.efni.flokkur, heiti: e.efni.heiti, ath: e.efni.ath ?? "", magn: magnTexti(e.magn, e.efni.eining), pakkar: e.valid ? pakkaTexti(e.valid.pakkar, e.valid.v.pakkning_heiti) : "" }));
}

export default function Efnislisti() {
  const { n, verk, segja, fara, idag } = useApexc();
  const [opid, setOpid] = useState<string | null>(null);
  const [anVerda, setAnVerda] = useState(false);
  const flokkar = [...new Set(n.efni.map((e) => e.efni.flokkur))];
  const perBirgi = new Map<string, number>();
  for (const e of n.efni) if (e.valid?.birgir && e.alls != null) perBirgi.set(e.valid.birgir.heiti, (perBirgi.get(e.valid.birgir.heiti) ?? 0) + e.alls);

  const afrita = async () => {
    const l = linur(n.efni);
    const texti = [`Efnislisti: ${verk.heiti}`, dagur(idag), ...flokkar.flatMap((f) => ["", f, ...l.filter((x) => x.flokkur === f).map((x) => `- ${x.heiti}${x.ath ? ` (${x.ath})` : ""}: ${x.magn}${x.pakkar ? `, ${x.pakkar}` : ""}`)]), "", "Óska eftir verði í hvern lið, án VSK, og upplýsingum um afhendingu."].join("\n");
    try { await navigator.clipboard.writeText(texti); segja("Listinn er afritaður, án verða og birgja"); } catch { segja("Tókst ekki að afrita"); }
  };
  const saekja = () => {
    const q = (t: string) => `"${t.replace(/"/g, '""')}"`;
    const csv = "\ufeff" + [["Flokkur", "Efni", "Skýring", "Magn", "Pakkningar", "Verð án VSK"], ...linur(n.efni).map((x) => [x.flokkur, x.heiti, x.ath, x.magn, x.pakkar, ""])].map((r) => r.map(q).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `Efnislisti ${verk.heiti}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const prenta = () => {
    setAnVerda(true);
    setTimeout(() => { window.print(); setAnVerda(false); }, 80);
  };

  if (!n.efni.length) return <p className={`${s.kort} ${s.tomt}`}>Enginn verkliður er með efni enn. Veldu útfærslu á liðunum í Verkliðum.</p>;
  return (
    <div className={`${s.stafli} ${anVerda ? s.anVerda : ""}`}>
      <section className={`${s.kort} ${s.kortEfni} ${s.ekkiPrenta}`}>
        <h3>Biðja um tilboð</h3>
        <p className={s.mjukt}>Listinn fer út án verða og án þess að nefna aðra birgja. Þú sendir hann sjálfur.</p>
        <div className={s.rod}>
          <button type="button" className={`${s.takki} ${s.blar}`} onClick={afrita}><Copy size={17} aria-hidden="true" />Afrita lista</button>
          <button type="button" className={s.takki} onClick={saekja}><Download size={17} aria-hidden="true" />Excel</button>
          <button type="button" className={s.takki} onClick={prenta}><Printer size={17} aria-hidden="true" />Prenta eða PDF</button>
        </div>
      </section>
      <Kafli titill="Efni sem þarf að kaupa" hnappur={<span className={`${s.sterkt} ${s.verdid}`}>{krUm(n.efniskostnadur)} án VSK</span>}>
        {flokkar.map((f) => {
          const l = n.efni.filter((e) => e.efni.flokkur === f), alls = l.reduce((a, e) => a + (e.alls ?? 0), 0);
          return (
            <div key={f}>
              <div className={s.flokkur}>{f}<span className={s.verdid}>{alls ? krUm(alls) : ""}</span></div>
              {l.map((e) => <Vara key={e.efni.id} e={e} opid={opid === e.efni.id} opna={() => setOpid(opid === e.efni.id ? null : e.efni.id)} />)}
            </div>
          );
        })}
      </Kafli>
      {perBirgi.size ? (
        <div className={s.ekkiPrenta}>
          <Kafli titill="Hvar er keypt" hnappur={<button type="button" className={`${s.takki} ${s.litill}`} onClick={() => fara("birgjar")}>Birgjar og verð</button>}>
            <ul className={s.listi}>{[...perBirgi].sort((a, b) => b[1] - a[1]).map(([b, x]) => <li key={b}><span className={s.sterkt}>{b}</span><span className={s.enda}>{krUm(x)}</span></li>)}</ul>
          </Kafli>
        </div>
      ) : null}
    </div>
  );
}

function Vara({ e, opid, opna }: { e: EfnisThorf; opid: boolean; opna: () => void }) {
  const { verk, breyta, fara } = useApexc();
  const festa = (id: string | null) => {
    const v = { ...verk.val_birgja };
    if (id) v[e.efni.id] = id; else delete v[e.efni.id];
    void breyta("verk", verk.id, { val_birgja: v });
  };
  const odyrast = e.tilbod[0]?.alls ?? null;
  return (
    <>
      <button type="button" className={s.vara} aria-expanded={opid} onClick={opna}>
        <span><span className={s.sterkt}>{e.efni.heiti}</span><br /><span className={s.mjukt}>{magnTexti(e.magn, e.efni.eining)}{e.valid ? ` · ${pakkaTexti(e.valid.pakkar, e.valid.v.pakkning_heiti)}` : ""}</span></span>
        <span className={`${s.birgirinn} ${s.verdid}`}>{e.valid ? <>{e.valid.birgir?.heiti}{e.fastvalid ? <Pin size={14} aria-label="fastvalið" style={{ marginLeft: 5, verticalAlign: -2 }} /> : null}<br /><span className={`${s.mjukt} ${s.smatt}`}>{kr(e.valid.gildandi!.verd)} án VSK</span></> : null}</span>
        <span className={`${s.haegri} ${s.sterkt} ${s.verdid}`}>{e.alls != null ? krUm(e.alls) : <span className={s.gult}>vantar verð</span>}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {opid ? (
        <div className={`${s.opid} ${s.ekkiPrenta}`}>
          {e.tilbod.length ? (
            <table className={`${s.tafla} ${s.stafla}`}>
              <thead><tr><th scope="col">Birgir og vara</th><th scope="col" className={s.haegri}>Á {magnTexti(1, e.efni.eining).slice(2)}</th><th scope="col" className={s.haegri}>Allt magnið</th><th scope="col"><span className={s.fela}>Val</span></th></tr></thead>
              <tbody>
                {e.tilbod.map((t) => (
                  <tr key={t.v.id} className={t === e.valid ? s.valin : undefined}>
                    <td><span className={s.sterkt}>{t.birgir?.heiti}</span><br /><span className={`${s.mjukt} ${s.smatt}`}>{t.v.heiti}</span></td>
                    <td className={s.haegri} data-h="Einingarverð">{t.einingarverd != null ? krEin(t.einingarverd) : "vantar"}</td>
                    <td className={s.haegri}>{t.alls != null ? kr(t.alls) : ""}{t.alls != null && odyrast != null && t.alls > odyrast + 1 ? <><br /><span className={`${s.mjukt} ${s.smatt}`}>+{krUm(t.alls - odyrast)}</span></> : null}</td>
                    <td className={s.haegri}>
                      {e.fastvalid && t === e.valid ? <button type="button" className={`${s.takki} ${s.litill}`} onClick={() => festa(null)}>Losa</button> : t.alls != null ? <button type="button" className={`${s.takki} ${s.litill}`} onClick={() => festa(t.v.id)}>{t === e.valid ? "Festa" : "Velja"}</button> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          <p className={s.mjukt}>Notað í: {e.notkun.map((x) => `${x.lidur.hluti}, ${x.lidur.heiti.toLowerCase()} (${magnTexti(x.magn, e.efni.eining)})`).join(" · ")}</p>
          <div className={s.rod}><button type="button" className={`${s.takki} ${s.litill}`} onClick={() => fara("birgjar", e.efni.id)}>Breyta verðum</button></div>
        </div>
      ) : null}
    </>
  );
}
