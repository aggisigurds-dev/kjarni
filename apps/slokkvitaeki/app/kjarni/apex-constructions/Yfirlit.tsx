"use client";

import { ChevronRight, FilePlus2, ListPlus, Plus, Ruler, X } from "lucide-react";
import { useState } from "react";
import { Kafli, Reitur, TalaReitur } from "./hlutar";
import { ekkiITolu } from "./lib/reikna";
import { kr, krUm, tala } from "./lib/tolur";
import { Landslag } from "./skraut";
import { useSlodir } from "./slodir";
import { useApexc } from "./samhengi";
import s from "./apexc.module.css";

export default function Yfirlit() {
  const { verk, n, fara, breyta, allt, segja } = useApexc();
  const [nytt, setNytt] = useState("");
  const [vinnur, setVinnur] = useState(false);
  const mynd = allt.skjol.filter((x) => x.verk_id === verk.id && x.mime.startsWith("image/") && x.tegund === "mynd").sort((a, b) => a.radnr - b.radnr)[0];
  const slodir = useSlodir(mynd ? [mynd.slod] : []);
  const mest = Math.max(1, ...n.hlutar.map((h) => h.alls));
  const opnar = verk.hindranir.filter((h) => !h.lokid), ovist = ekkiITolu(n), vantarAlls = ovist.length, heil = !vantarAlls && n.tillaga.klst <= 0;
  const opnirHlutar = new Set(ovist.flatMap((x) => (x.gerd === "lidur" ? [x.lidur.hluti] : x.hlutar)));
  const ekkert = n.alls <= 0;
  const stadur = n.haerra > n.laegra ? ((n.alls - n.laegra) / (n.haerra - n.laegra)) * 100 : 50;

  const notaTillogur = async () => {
    setVinnur(true);
    let ok = 0;
    for (const id of n.tillaga.uppskriftir) {
      const u = allt.uppskriftir.find((x) => x.id === id);
      if (u?.klst_tillaga != null && (await breyta("uppskriftir", id, { klst: u.klst_tillaga, klst_heimild: "Tillaga, samþykkt" }))) ok++;
    }
    setVinnur(false);
    const alls = n.tillaga.uppskriftir.length;
    if (ok < alls) segja(`Vinnustundir vistuðust á ${ok} af ${alls} útfærslum. Ýttu aftur á „Nota tillöguna“ til að klára.`, true);
    else segja(verk.taxti == null ? "Vinnustundirnar eru komnar inn. Settu taxtann neðst á síðunni svo vinnan reiknist." : "Vinnustundir teknar inn í töluna");
  };

  return (
    <>
      <div className={`${s.rod} ${s.flyti}`}>
        <button type="button" className={`${s.takki} ${s.blar}`} onClick={() => fara("efni", "+")}><Plus size={18} aria-hidden="true" />Bæta við vöru</button>
        <button type="button" className={s.takki} onClick={() => fara("lidir", "+")}><ListPlus size={18} aria-hidden="true" />Nýr verkliður</button>
        <button type="button" className={s.takki} onClick={() => fara("husid")}><FilePlus2 size={18} aria-hidden="true" />Bæta við skjali</button>
        {verk.hus3d ? <button type="button" className={s.takki} onClick={() => fara("husid")}><Ruler size={18} aria-hidden="true" />Setja inn mál</button> : null}
      </div>
      <div className={s.yfirlit}>
      <div className={s.stafli}>
      <section className={s.hetja}>
        <Landslag />
        <div className={s.heild}>
          <p className={s.sterkt}>{heil && !ekkert ? "Líklegur kostnaður án VSK" : "Komið með verð, án VSK"}</p>
          <b>{krUm(n.alls)}</b>
          <p className={s.mjukt}>{krUm(n.medVsk)} með VSK</p>
          {!heil ? <p className={`${s.gult} ${s.sterkt}`}>Ekki heildin enn: {[vantarAlls ? `${vantarAlls} atriði ${vantarAlls % 10 === 1 && vantarAlls % 100 !== 11 ? "vantar eða bíður" : "vantar eða bíða"}` : "", n.tillaga.klst > 0 ? "vinnan er óstaðfest" : ""].filter(Boolean).join(" og ")}</p> : null}
          <div className={s.bil}>
            <div className={s.kvardi}><i style={{ left: `calc(${stadur}% - 2px)` }} /></div>
            <div><span>Lægra {krUm(n.laegra)}</span><span>Hærra {krUm(n.haerra)}</span></div>
          </div>
        </div>
        {mynd ? (
          <figure className={s.rammi}>
            {slodir[mynd.slod] ? <img src={slodir[mynd.slod]} alt={mynd.heiti} /> : <div className={s.myndbid} />}
            <div className={s.fletta} />
          </figure>
        ) : null}
      </section>

      <div className={`${s.kort} ${s.tolur}`}>
        <button type="button" className={s.tolu} onClick={() => fara("efni")}><b>{krUm(n.efniskostnadur)}</b><span>Efni</span></button>
        <button type="button" className={s.tolu} onClick={() => fara("lidir")}>{n.klst > 0 && verk.taxti == null ? <b className={s.gult}>vantar taxta</b> : <b>{krUm(n.vinna)}</b>}<span>Vinna, {tala(n.klst)} klst</span></button>
        <div><b>{krUm(n.fost)}</b><span>Föst verð og tilboð</span></div>
        <button type="button" className={s.tolu} onClick={() => document.getElementById("vantar")?.scrollIntoView({ behavior: "smooth" })}><b className={vantarAlls ? s.gult : s.graent}>{vantarAlls}</b><span>Vantar verð eða bíður</span></button>
      </div>

      {n.tillaga.klst > 0 ? (
        <section className={`${s.kort} ${s.kortEfni} ${s.abending}`}>
          <h3>Vinnan er ekki öll með í tölunni</h3>
          <p>Tillaga: {tala(n.tillaga.klst)} klst{verk.taxti ? `, um ${krUm(n.tillaga.upphaed)} án VSK` : ""}. Hún er óstaðfest og telst ekki með fyrr en þú samþykkir hana. Þú getur líka breytt stundunum á hverjum verklið.</p>
          <div className={s.rod}>
            <button type="button" className={`${s.takki} ${s.blar}`} disabled={vinnur} onClick={notaTillogur}>{vinnur ? "Vista …" : "Nota tillöguna"}</button>
            <button type="button" className={s.takki} onClick={() => fara("lidir")}>Fara yfir stundirnar</button>
          </div>
        </section>
      ) : null}

      <Kafli titill="Skipting á verkþætti">
        <div>
          {n.hlutar.map((h) => (
            <button key={h.hluti} type="button" className={s.skipting} onClick={() => fara("lidir", h.hluti)}>
              <span className={s.sterkt}>{h.hluti}</span>
              <span className={s.stika} aria-hidden="true">
                <i className={s.sEfni} style={{ width: `${(h.efni / mest) * 100}%` }} />
                <i className={s.sVinna} style={{ width: `${(h.vinna / mest) * 100}%` }} />
                <i className={s.sFost} style={{ width: `${(h.fost / mest) * 100}%` }} />
              </span>
              <span className={s.haegri}>
                {h.alls > 0 ? krUm(h.alls) : <span className={s.gult}>vantar verð</span>}
                {h.alls > 0 && opnirHlutar.has(h.hluti) ? <><br /><span className={`${s.gult} ${s.smatt}`}>ekki allt með</span></> : null}
              </span>
            </button>
          ))}
        </div>
        <div className={s.skyring}><span><i className={s.sEfni} />Efni</span><span><i className={s.sVinna} />Vinna</span><span><i className={s.sFost} />Fast verð</span></div>
      </Kafli>

      </div>
      <div className={s.stafli}>
      <Kafli titill="Ekki í tölunni" id="vantar">
        <ul className={s.listi}>
          {ovist.map((x) =>
            x.gerd === "efni" ? (
              <li key={x.efni.id}>
                <span className={s.sterkt}>{x.efni.heiti}</span>
                <span className={`${s.merkimidi} ${s.mGult}`}>vantar verð</span>
                <button type="button" className={`${s.takki} ${s.litill} ${s.enda}`} onClick={() => fara("birgjar", x.efni.id)}>Setja verð<ChevronRight size={16} aria-hidden="true" /></button>
              </li>
            ) : x.gerd === "taxti" ? (
              <li key="taxti">
                <span className={s.sterkt}>Vinna, {tala(x.klst)} klst</span>
                <span className={`${s.merkimidi} ${s.mGult}`}>vantar taxta</span>
                <button type="button" className={`${s.takki} ${s.litill} ${s.enda}`} onClick={() => document.getElementById("taxti")?.focus()}>Setja taxta<ChevronRight size={16} aria-hidden="true" /></button>
              </li>
            ) : (
              <li key={x.lidur.id}>
                <span className={s.sterkt}>{x.lidur.hluti}: {x.lidur.heiti}</span>
                {x.lidur.stada === "bidur" ? <span className={s.mjukt}>{x.hvad}</span> : <>
                  <span className={`${s.merkimidi} ${s.mGult}`}>{x.hvad}</span>
                  <button type="button" className={`${s.takki} ${s.litill} ${s.enda}`} onClick={() => fara("lidir", x.lidur.id)}>Opna<ChevronRight size={16} aria-hidden="true" /></button>
                </>}
              </li>
            ))}
          {verk.ekki_i_tolu.map((t, i) => (
            <li key={t + i}>
              <span style={{ flex: "1 1 0", minWidth: 0 }}>{t}</span>
              <button type="button" className={`${s.takki} ${s.litill} ${s.ber}`} aria-label={`Taka af listanum: ${t}`} onClick={() => breyta("verk", verk.id, { ekki_i_tolu: verk.ekki_i_tolu.filter((_, j) => j !== i) })}><X size={17} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
        <form className={`${s.kortEfni} ${s.linuform}`} onSubmit={(e) => { e.preventDefault(); if (!nytt.trim()) return; const x = nytt.trim(); setNytt(""); void breyta("verk", verk.id, { ekki_i_tolu: [...verk.ekki_i_tolu, x] }).then((ok) => { if (!ok) setNytt(x); }); }}>
          <input aria-label="Annað sem er ekki í tölunni" placeholder="Bæta við, t.d. rafmagn" value={nytt} onChange={(e) => setNytt(e.target.value)} />
          <button type="submit" className={s.takki} disabled={!nytt.trim()}><Plus size={17} aria-hidden="true" />Bæta við</button>
        </form>
      </Kafli>

      {opnar.length ? (
        <Kafli titill="Getur stöðvað verkið" hnappur={<button type="button" className={`${s.takki} ${s.litill}`} onClick={() => fara("husid")}>Skoða húsið</button>}>
          <ul className={s.listi}>
            {opnar.map((h) => <li key={h.heiti}><div style={{ flex: "1 1 260px" }}><p className={s.sterkt}>{h.heiti}</p><p className={s.mjukt}>{h.texti}</p></div><span className={`${s.merkimidi} ${s.mBlatt}`}>{h.hver}</span></li>)}
          </ul>
        </Kafli>
      ) : null}

      <Kafli titill="Forsendur">
        <div className={`${s.kortEfni} ${s.reitir}`}>
          <Reitur heiti="Taxti á vinnu" id="taxti">{(id) => <TalaReitur id={id} merki="Taxti á vinnu, án VSK" gildi={verk.taxti} eining="kr/klst" vista={(t) => breyta("verk", verk.id, { taxti: t })} />}</Reitur>
          <Reitur heiti="Gæti orðið lægra um">{(id) => <TalaReitur id={id} merki="Lægra um prósent" gildi={verk.oviss_nidur} eining="%" mest={100} vista={(t) => breyta("verk", verk.id, { oviss_nidur: t ?? 0 })} />}</Reitur>
          <Reitur heiti="Gæti orðið hærra um">{(id) => <TalaReitur id={id} merki="Hærra um prósent" gildi={verk.oviss_upp} eining="%" mest={500} vista={(t) => breyta("verk", verk.id, { oviss_upp: t ?? 0 })} />}</Reitur>
        </div>
        <p className={`${s.mjukt} ${s.smatt} ${s.undirtexti}`}>Taxtinn er án VSK. Settu lægri tölu ef þú vilt sjá eigin kostnað í stað útselds taxta. Efnið er nú {kr(Math.round(n.efniskostnadur))} án VSK, keypt í heilum pakkningum.</p>
      </Kafli>
      </div>
      </div>
    </>
  );
}
