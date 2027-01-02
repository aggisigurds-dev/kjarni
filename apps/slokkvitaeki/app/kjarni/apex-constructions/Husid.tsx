"use client";

import { Box, ChevronLeft, ChevronRight, ExternalLink, FileText, Plus, Trash2, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Kafli, Reitur, Texti } from "./hlutar";
import { bordId, hladaUpp, LEYFD_SKJOL } from "./lib/gagnalag";
import { flokkaSkjol } from "./lib/skjol";
import { useSlodir } from "./slodir";
import { useApexc } from "./samhengi";
import s from "./apexc.module.css";

export default function Husid() {
  const { verk, allt, breyta, baeta, fara, lykill, segja } = useApexc();
  const skjol = allt.skjol.filter((x) => x.verk_id === verk.id), erMynd = (x: { mime: string }) => x.mime.startsWith("image/"), safn = flokkaSkjol(skjol.filter(erMynd)), blod = flokkaSkjol(skjol.filter((x) => !erMynd(x))), myndir = safn.flatMap((f) => f.skjol);
  const slodir = useSlodir(skjol.map((x) => x.slod));
  const flokkar = [...new Set(verk.hus.map((h) => h.flokkur))];
  const [nytt, setNytt] = useState(false), [f, setF] = useState({ flokkur: flokkar[0] ?? "Húsið", heiti: "", gildi: "" });
  const [bord, setBord] = useState(""), [hledur, setHledur] = useState(false);
  const [opin, setOpin] = useState<string | null>(null), [allar, setAllar] = useState<string[]>([]);
  const skra = useRef<HTMLInputElement>(null);
  const takaUt = (x: { id: string; heiti: string }) => { if (!window.confirm(`Taka „${x.heiti}“ af listanum?`)) return; setOpin(null); void breyta("skjol", x.id, { eytt: true }); };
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
    <div className={`${s.husid} ${safn.length ? "" : s.anMynda}`}>
      <Kafli titill="Teikningar, þrívídd og myndir" hnappur={<>
        {verk.hus3d ? <button type="button" className={`${s.takki} ${s.litill} ${s.blar}`} onClick={() => fara("thrividd")}><Box size={16} aria-hidden="true" />Opna í þrívídd</button> : null}
        <input ref={skra} type="file" multiple accept={LEYFD_SKJOL} className={s.fela} tabIndex={-1} aria-hidden="true" onChange={(e) => upp(e.target.files)} />
        <button type="button" className={`${s.takki} ${s.litill}`} disabled={hledur} onClick={() => skra.current?.click()}><Upload size={16} aria-hidden="true" />{hledur ? "Hleð upp …" : "Bæta við skjali"}</button>
      </>}>
        {safn.map((f) => (
          <section key={f.flokkur} aria-label={f.flokkur}>
            <h3 className={s.flokkur}>{f.flokkur} <span className={s.mjukt}>{f.skjol.length}</span></h3>
            <div className={`${s.myndir} ${allar.includes(f.flokkur) ? s.allar : ""}`}>
              {f.skjol.map((x) => (
                <button key={x.id} type="button" className={`${s.mynd} ${x.tegund === "teikning" ? s.teikning : ""}`} onClick={() => setOpin(x.id)}>
                  {slodir[x.slod] ? <img src={slodir[x.slod]} alt="" loading="lazy" decoding="async" /> : <span className={s.skjalamynd} />}
                  <span>{x.stutt}</span>
                </button>
              ))}
            </div>
            {f.skjol.length > 4 && !allar.includes(f.flokkur) ? <p className={s.synaAllar}><button type="button" className={`${s.takki} ${s.litill}`} onClick={() => setAllar([...allar, f.flokkur])}>Sýna allt ({f.skjol.length})</button></p> : null}
          </section>
        ))}
        {!safn.length ? <p className={s.tomt}>Engar myndir enn. PDF, PNG, JPG eða WebP, mest 25 MB hvert.</p> : null}
      </Kafli>
      {opin && myndir.some((x) => x.id === opin) ? <Skodari myndir={myndir} slodir={slodir} opin={opin} velja={setOpin} takaUt={takaUt} /> : null}

      <div className={s.stafli}>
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

      {blod.length ? (
        <Kafli titill="Skjöl">
          {blod.map((f) => (
            <div key={f.flokkur}>
              {blod.length > 1 || f.flokkur !== "Skjöl" ? <div className={s.flokkur}>{f.flokkur}</div> : null}
              <ul className={s.skjalalisti}>
                {f.skjol.map((x) => (
                  <li key={x.id}>
                    <a href={slodir[x.slod]} target="_blank" rel="noreferrer"><FileText size={19} aria-hidden="true" />{x.stutt}</a>
                    <button type="button" className={`${s.takki} ${s.litill} ${s.ber}`} aria-label={`Taka út: ${x.heiti}`} onClick={() => takaUt(x)}><Trash2 size={16} aria-hidden="true" /></button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Kafli>
      ) : null}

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
      </div>
    </div>
  );
}

/** Ein mynd í einu, í fullri stærð gluggans. Ýtt á mynd stækkar hana þar sem ýtt var, og örvar eða strok fletta. */
function Skodari({ myndir, slodir, opin, velja, takaUt }: { myndir: ReturnType<typeof flokkaSkjol>[number]["skjol"]; slodir: Record<string, string>; opin: string; velja: (id: string | null) => void; takaUt: (x: { id: string; heiti: string }) => void }) {
  const d = useRef<HTMLDialogElement>(null), flotur = useRef<HTMLDivElement>(null), fra = useRef<number | null>(null);
  const [stor, setStor] = useState<{ x: number; y: number } | null>(null), [brast, setBrast] = useState("");
  const i = myndir.findIndex((x) => x.id === opin), x = myndir[i], slod = slodir[x.slod];
  const fletta = (n: number) => { setStor(null); velja(myndir[(i + n + myndir.length) % myndir.length].id); };
  useEffect(() => { d.current?.showModal(); }, []);
  useEffect(() => {
    const f = flotur.current;
    if (stor && f) f.scrollTo(stor.x * f.scrollWidth - f.clientWidth / 2, stor.y * f.scrollHeight - f.clientHeight / 2);
  }, [stor]);
  return (
    <dialog ref={d} className={s.skodari} aria-label={x.heiti} onClose={() => velja(null)} onKeyDown={(e) => { if (e.key === "ArrowRight") fletta(1); else if (e.key === "ArrowLeft") fletta(-1); }}>
      <div className={s.skodarahaus}>
        <strong>{x.stutt}</strong><span>{i + 1} af {myndir.length}</span>
        <a href={slod} target="_blank" rel="noreferrer" aria-label="Opna myndina í nýjum flipa"><ExternalLink size={20} aria-hidden="true" /></a>
        <button type="button" aria-label={`Taka út: ${x.heiti}`} onClick={() => takaUt(x)}><Trash2 size={20} aria-hidden="true" /></button>
        <button type="button" aria-label="Loka" autoFocus onClick={() => d.current?.close()}><X size={24} aria-hidden="true" /></button>
      </div>
      <div ref={flotur} className={`${s.skodaraflotur} ${stor ? s.stor : ""}`}
        onTouchStart={(e) => { fra.current = !stor && e.touches.length === 1 ? e.touches[0].clientX : null; }}
        onTouchEnd={(e) => { const m = fra.current === null ? 0 : e.changedTouches[0].clientX - fra.current; fra.current = null; if (Math.abs(m) > 60) fletta(m < 0 ? 1 : -1); }}>
        {slod && brast !== slod ? <img key={x.id} src={slod} alt={x.heiti} onError={() => setBrast(slod)} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setStor(stor ? null : { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }); }} /> : <p role="status">Myndin er ekki komin. Athugaðu netsambandið og opnaðu hana aftur.</p>}
      </div>
      {myndir.length > 1 ? <>
        <button type="button" className={s.fyrri} aria-label="Fyrri mynd" onClick={() => fletta(-1)}><ChevronLeft size={30} aria-hidden="true" /></button>
        <button type="button" className={s.naesta} aria-label="Næsta mynd" onClick={() => fletta(1)}><ChevronRight size={30} aria-hidden="true" /></button>
      </> : null}
    </dialog>
  );
}
