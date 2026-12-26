"use client";

import { ChevronRight, Plus, X } from "lucide-react";
import { useState } from "react";
import { Kafli, Reitur, TalaReitur } from "./hlutar";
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
  const verdlaust = n.efni.filter((e) => e.alls == null), opnar = verk.hindranir.filter((h) => !h.lokid), bidur = n.lidir.filter((l) => l.lidur.stada === "bidur");
  const vantarAlls = verdlaust.length + bidur.length;
  const stadur = n.haerra > n.laegra ? ((n.alls - n.laegra) / (n.haerra - n.laegra)) * 100 : 50;

  const notaTillogur = async () => {
    setVinnur(true);
    let ok = 0;
    for (const id of n.tillaga.uppskriftir) {
      const u = allt.uppskriftir.find((x) => x.id === id);
      if (u?.klst_tillaga != null && (await breyta("uppskriftir", id, { klst: u.klst_tillaga, klst_heimild: "Tillaga, samþykkt" }))) ok++;
    }
    setVinnur(false);
    if (ok) segja(`Vinnustundir teknar inn í töluna (${ok} uppskriftir)`);
  };

  return (
    <>
      <section className={s.hetja}>
        <Landslag />
        <div className={s.heild}>
          <p className={s.sterkt}>{vantarAlls || n.tillaga.klst > 0 ? "Komið með verð, án VSK" : "Líklegur kostnaður án VSK"}</p>
          <b>{krUm(n.alls)}</b>
          <p className={s.mjukt}>{krUm(n.medVsk)} með VSK</p>
          {vantarAlls || n.tillaga.klst > 0 ? <p className={`${s.gult} ${s.sterkt}`}>Ekki heildin enn: {[vantarAlls ? `${vantarAlls} atriði vantar verð` : "", n.tillaga.klst > 0 ? "vinnan er óstaðfest" : ""].filter(Boolean).join(" og ")}</p> : null}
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
        <button type="button" className={s.tolu} onClick={() => fara("lidir")}><b>{krUm(n.vinna)}</b><span>Vinna, {tala(n.klst)} klst</span></button>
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
              </span>
            </button>
          ))}
        </div>
        <div className={s.skyring}><span><i className={s.sEfni} />Efni</span><span><i className={s.sVinna} />Vinna</span><span><i className={s.sFost} />Fast verð</span></div>
      </Kafli>

      <Kafli titill="Ekki í tölunni" id="vantar">
        <ul className={s.listi}>
          {verdlaust.map((e) => (
            <li key={e.efni.id}>
              <span className={s.sterkt}>{e.efni.heiti}</span>
              <span className={`${s.merkimidi} ${s.mGult}`}>vantar verð</span>
              <button type="button" className={`${s.takki} ${s.litill} ${s.enda}`} onClick={() => fara("birgjar", e.efni.id)}>Setja verð<ChevronRight size={16} aria-hidden="true" /></button>
            </li>
          ))}
          {bidur.map((l) => (
            <li key={l.lidur.id}><span className={s.sterkt}>{l.lidur.hluti}: {l.lidur.heiti}</span><span className={s.mjukt}>{l.lidur.ath || "bíður"}</span></li>
          ))}
          {verk.ekki_i_tolu.map((t, i) => (
            <li key={t + i}>
              <span style={{ flex: "1 1 0", minWidth: 0 }}>{t}</span>
              <button type="button" className={`${s.takki} ${s.litill} ${s.ber}`} aria-label={`Taka af listanum: ${t}`} onClick={() => breyta("verk", verk.id, { ekki_i_tolu: verk.ekki_i_tolu.filter((_, j) => j !== i) })}><X size={17} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
        <form className={`${s.kortEfni} ${s.linuform}`} onSubmit={(e) => { e.preventDefault(); if (!nytt.trim()) return; void breyta("verk", verk.id, { ekki_i_tolu: [...verk.ekki_i_tolu, nytt.trim()] }); setNytt(""); }}>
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
          <Reitur heiti="Taxti á vinnu">{(id) => <TalaReitur id={id} merki="Taxti á vinnu, án VSK" gildi={verk.taxti} eining="kr/klst" vista={(t) => breyta("verk", verk.id, { taxti: t })} />}</Reitur>
          <Reitur heiti="Gæti orðið lægra um">{(id) => <TalaReitur id={id} merki="Lægra um prósent" gildi={verk.oviss_nidur} eining="%" vista={(t) => breyta("verk", verk.id, { oviss_nidur: Math.min(100, t ?? 0) })} />}</Reitur>
          <Reitur heiti="Gæti orðið hærra um">{(id) => <TalaReitur id={id} merki="Hærra um prósent" gildi={verk.oviss_upp} eining="%" vista={(t) => breyta("verk", verk.id, { oviss_upp: Math.min(500, t ?? 0) })} />}</Reitur>
        </div>
        <p className={`${s.mjukt} ${s.smatt} ${s.undirtexti}`}>Taxtinn er án VSK. Settu lægri tölu ef þú vilt sjá eigin kostnað í stað útselds taxta. Efnið er nú {kr(Math.round(n.efniskostnadur))} án VSK, keypt í heilum pakkningum.</p>
      </Kafli>
    </>
  );
}
