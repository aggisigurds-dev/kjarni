"use client";

import { ExternalLink, FileText, Plus, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Kafli, Reitur, Texti } from "./hlutar";
import { bordId, hladaUpp, LEYFD_SKJOL } from "./lib/gagnalag";
import type { Skjal } from "./lib/gerdir";
import { useSlodir } from "./slodir";
import { useApexc } from "./samhengi";
import s from "./apexc.module.css";

export default function Husid() {
  const { verk, allt, breyta, baeta, lykill, segja } = useApexc();
  const skjol = allt.skjol.filter((x) => x.verk_id === verk.id).sort((a, b) => a.radnr - b.radnr);
  const slodir = useSlodir(skjol.map((x) => x.slod));
  const flokkar = [...new Set(verk.hus.map((h) => h.flokkur))];
  const [nytt, setNytt] = useState(false), [f, setF] = useState({ flokkur: flokkar[0] ?? "Húsið", heiti: "", gildi: "" });
  const [bord, setBord] = useState(""), [hledur, setHledur] = useState(false);
  const skra = useRef<HTMLInputElement>(null);
  const tenglar = [...(verk.bord_id ? [{ heiti: "Teikningin í TurboPaint", slod: `/kjarni/turbopaint?bord=${verk.bord_id}&ham=husgerd` }] : []), ...verk.tenglar];

  const upp = async (skrar: FileList | null) => {
    if (!skrar?.length) return;
    setHledur(true);
    let ok = 0;
    const fell: string[] = [];
    for (const x of Array.from(skrar)) {
      try {
        const slod = await hladaUpp(lykill, verk.id, x);
        if (await baeta("skjol", { verk_id: verk.id, tegund: x.type.startsWith("image/") ? "mynd" : "skjal", heiti: x.name.replace(/\.[a-z0-9]+$/i, "").slice(0, 200), slod, mime: x.type, radnr: 1000 + skjol.length + ok })) ok++;
        else fell.push(x.name);
      } catch (e) {
        fell.push(`${x.name} (${(e as Error).message})`);
      }
    }
    setHledur(false);
    if (skra.current) skra.current.value = "";
    if (fell.length) segja(`${ok} af ${ok + fell.length} skjölum komin inn. Þetta fór ekki inn: ${fell.join(", ")}`, true);
    else segja(ok === 1 ? "Skjalið er komið inn" : `${ok} skjöl komin inn`);
  };

  return (
    <>
      <Kafli titill={verk.stadur || "Húsið"} hnappur={<button type="button" className={`${s.takki} ${s.litill}`} aria-expanded={nytt} onClick={() => setNytt(!nytt)}><Plus size={16} aria-hidden="true" />Bæta við</button>}>
        {verk.lysing ? <p className={s.kortEfni}>{verk.lysing}</p> : null}
        {nytt ? (
          <div className={s.kortEfni}>
            <form className={s.form} onSubmit={async (e) => { e.preventDefault(); if (await breyta("verk", verk.id, { hus: [...verk.hus, { flokkur: f.flokkur.trim() || "Húsið", heiti: f.heiti.trim(), gildi: f.gildi.trim() }] })) { setF({ ...f, heiti: "", gildi: "" }); setNytt(false); } }}>
              <div className={s.reitir}>
                <Reitur heiti="Flokkur">{(id) => <><input id={id} list="apexc-husfl" value={f.flokkur} onChange={(e) => setF({ ...f, flokkur: e.target.value })} /><datalist id="apexc-husfl">{flokkar.map((x) => <option key={x} value={x} />)}</datalist></>}</Reitur>
                <Reitur heiti="Hvað">{(id) => <input id={id} required value={f.heiti} onChange={(e) => setF({ ...f, heiti: e.target.value })} />}</Reitur>
                <Reitur heiti="Gildi">{(id) => <input id={id} required value={f.gildi} onChange={(e) => setF({ ...f, gildi: e.target.value })} />}</Reitur>
              </div>
              <div className={s.rod}><button type="submit" className={`${s.takki} ${s.blar}`}>Vista</button><button type="button" className={`${s.takki} ${s.ber}`} onClick={() => setNytt(false)}>Hætta við</button></div>
            </form>
          </div>
        ) : null}
        {flokkar.map((x) => (
          <div key={x}>
            <div className={s.flokkur}>{x}</div>
            <dl className={s.stadreyndir}>{verk.hus.filter((h) => h.flokkur === x).map((h, i) => <div key={h.heiti + i}><dt>{h.heiti}</dt><dd>{h.gildi}</dd>{h.heimild ? <dd className={`${s.mjukt} ${s.smatt}`} style={{ fontWeight: 400 }}>{h.heimild}</dd> : null}</div>)}</dl>
          </div>
        ))}
        {!verk.hus.length ? <p className={s.tomt}>Engar upplýsingar um húsið enn</p> : null}
      </Kafli>

      {verk.hindranir.length ? (
        <Kafli titill="Getur stöðvað verkið">
          <ul className={s.listi}>
            {verk.hindranir.map((h, i) => (
              <li key={h.heiti} className={h.lokid ? s.lokid : undefined}>
                <label className={s.hak} style={{ flex: "1 1 260px", alignItems: "flex-start" }}>
                  <input type="checkbox" checked={!!h.lokid} onChange={(e) => breyta("verk", verk.id, { hindranir: verk.hindranir.map((y, j) => (j === i ? { ...y, lokid: e.target.checked } : y)) })} />
                  <span><span className={s.sterkt}>{h.heiti}</span><br /><span className={s.mjukt}>{h.texti}</span></span>
                </label>
                <span className={`${s.merkimidi} ${s.mBlatt}`}>{h.hver}</span>
              </li>
            ))}
          </ul>
        </Kafli>
      ) : null}

      <Kafli titill="Teikningar, myndir og skjöl" hnappur={<><input ref={skra} type="file" multiple accept={LEYFD_SKJOL} className={s.fela} tabIndex={-1} aria-hidden="true" onChange={(e) => upp(e.target.files)} /><button type="button" className={`${s.takki} ${s.litill}`} disabled={hledur} onClick={() => skra.current?.click()}><Upload size={16} aria-hidden="true" />{hledur ? "Hleð upp …" : "Bæta við skjali"}</button></>}>
        {skjol.length ? <div className={s.myndir}>{skjol.map((x) => <SkjalSpjald key={x.id} x={x} slod={slodir[x.slod]} />)}</div> : <p className={s.tomt}>Engin skjöl enn. PDF, PNG, JPG eða WebP, mest 25 MB hvert.</p>}
      </Kafli>

      <Kafli titill="Tenglar">
        {tenglar.length ? <ul className={s.listi}>{tenglar.map((t) => <li key={t.slod}><a className={s.snertlina} href={t.slod} target="_blank" rel="noreferrer">{t.heiti} <ExternalLink size={13} aria-hidden="true" /></a></li>)}</ul> : null}
        <form className={`${s.kortEfni} ${s.linuform}`} onSubmit={async (e) => { e.preventDefault(); const id = bordId(bord); if (!id) return segja("Þetta er ekki hlekkur á TurboPaint-borð", true); if (await breyta("verk", verk.id, { bord_id: id })) { setBord(""); segja("Teikningin er tengd. Ýttu á „Uppfæra úr teikningu“ í Verkliðum til að sækja magnið."); } }}>
          <input aria-label="Hlekkur á TurboPaint-borð" placeholder={verk.bord_id ? "Skipta um teikningu: hlekkur á TurboPaint-borð" : "Hlekkur á TurboPaint-borð"} value={bord} onChange={(e) => setBord(e.target.value)} />
          <button type="submit" className={s.takki} disabled={!bord.trim()}>Tengja</button>
        </form>
      </Kafli>

      <Kafli titill="Um verkið">
        <div className={`${s.kortEfni} ${s.reitir}`}>
          <Reitur heiti="Heiti verks">{(id) => <Texti id={id} gildi={verk.heiti} vista={(t) => (t ? breyta("verk", verk.id, { heiti: t.slice(0, 200) }) : false)} />}</Reitur>
          <Reitur heiti="Staður">{(id) => <Texti id={id} gildi={verk.stadur} vista={(t) => breyta("verk", verk.id, { stadur: t })} />}</Reitur>
        </div>
        <div className={`${s.kortEfni} ${s.rod}`}>
          <button type="button" className={`${s.takki} ${s.litill}`} onClick={() => { if (window.confirm(`Taka verkið „${verk.heiti}“ af listanum? Birgjar og verð haldast.`)) void breyta("verk", verk.id, { eytt: true }); }}><Trash2 size={16} aria-hidden="true" />Taka verkið af listanum</button>
        </div>
      </Kafli>
    </>
  );
}

function SkjalSpjald({ x, slod }: { x: Skjal; slod?: string }) {
  const { breyta } = useApexc();
  const mynd = x.mime.startsWith("image/");
  return (
    <div className={s.skjalid}>
      <a className={s.mynd} href={slod} target="_blank" rel="noreferrer">
        {mynd && slod ? <img src={slod} alt="" loading="lazy" /> : <span className={s.skjalamynd}><FileText size={34} aria-hidden="true" /></span>}
        <span>{x.heiti}</span>
      </a>
      <button type="button" className={`${s.takki} ${s.litill} ${s.ber}`} aria-label={`Taka út: ${x.heiti}`} onClick={() => { if (window.confirm(`Taka „${x.heiti}“ af listanum?`)) void breyta("skjol", x.id, { eytt: true }); }}><Trash2 size={16} aria-hidden="true" /></button>
    </div>
  );
}
