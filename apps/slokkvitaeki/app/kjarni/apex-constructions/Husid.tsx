"use client";

import { Check, ChevronLeft, ChevronRight, ExternalLink, FileText, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Grunnmynd from "./Grunnmynd";
import { Kafli, Reitur, Texti } from "./hlutar";
import { erHus } from "./hus3d/rumfraedi";
import { bordId, hladaUpp, LEYFD_SKJOL } from "./lib/gagnalag";
import type { Hindrun, Skjal, Stadreynd } from "./lib/gerdir";
import { flokkaSkjol, flokkurSkjals, heitiSkjals } from "./lib/skjol";
import { lesaSlod } from "./lib/slod";
import h from "./husid.module.css";
import { useSlodir } from "./slodir";
import { useApexc } from "./samhengi";
import s from "./apexc.module.css";

export default function Husid() {
  const { verk, allt, breyta, baeta, lykill, segja } = useApexc();
  const skjol = allt.skjol.filter((x) => x.verk_id === verk.id), erMynd = (x: { mime: string }) => x.mime.startsWith("image/"), safn = flokkaSkjol(skjol.filter(erMynd)), blod = flokkaSkjol(skjol.filter((x) => !erMynd(x))), myndir = safn.flatMap((f) => f.skjol);
  const slodir = useSlodir(skjol.map((x) => x.slod));
  const flokkar = [...new Set(verk.hus.map((h) => h.flokkur))];
  /** Það sem er opið til breytinga: „hus:2", „hindrun:ny", „skjal:<id>" … Eitt í einu. */
  const [breytir, setBreytir] = useState<string | null>(null), haetta = () => setBreytir(null);
  const [bord, setBord] = useState(""), [hledur, setHledur] = useState(false);
  const [opin, setOpin] = useState<string | null>(null), [allar, setAllar] = useState<string[]>([]);
  const skra = useRef<HTMLInputElement>(null);
  const takaUt = (x: { id: string; heiti: string }) => { if (!window.confirm(`Taka „${x.heiti}“ af listanum?`)) return; setOpin(null); void breyta("skjol", x.id, { eytt: true }); };
  /** Setur röð í listann, skiptir um hana eða tekur hana út (null). Hindranir, tenglar og upplýsingar eru listar á verkinu sjálfu. */
  const vistaRod = async <K extends "hus" | "hindranir" | "tenglar">(k: K, i: number, rod: (typeof verk)[K][number] | null, bod: string) => {
    const l = [...verk[k]] as (typeof verk)[K][number][];
    if (rod) l[i < 0 ? l.length : i] = rod; else l.splice(i, 1);
    if (!(await breyta("verk", verk.id, { [k]: l } as Partial<typeof verk>))) return false;
    haetta();
    segja(bod);
    return true;
  };
  const baetaVid = (k: string, heiti = "Bæta við") => <button type="button" className={`${s.takki} ${s.litill}`} aria-expanded={breytir === `${k}:ny`} onClick={() => setBreytir(breytir === `${k}:ny` ? null : `${k}:ny`)}><Plus size={16} aria-hidden="true" />{heiti}</button>;
  const penni = (k: string, heiti: string) => <button type="button" className={h.penni} aria-label={`Breyta: ${heiti}`} onClick={() => setBreytir(k)}><Pencil size={16} aria-hidden="true" /></button>;
  const stadreynd = (i: number) => {
    const x = verk.hus[i] as Stadreynd | undefined;
    return <Breytiform key={`hus${i}`} nafn={x ? `Breyta: ${x.heiti}` : "Ný upplýsing"} haetta={haetta} taka={x && (() => vistaRod("hus", i, null, `„${x.heiti}“ er tekið út`))}
      svid={[{ k: "heiti", heiti: "Hvað", skylda: true }, { k: "gildi", heiti: "Gildi", skylda: true }, { k: "flokkur", heiti: "Flokkur", tillogur: flokkar }, ...(x?.heimild ? [{ k: "heimild", heiti: "Hvaðan er talan?" }] : [])]}
      gildi={{ heiti: x?.heiti ?? "", gildi: x?.gildi ?? "", flokkur: x?.flokkur ?? flokkar[0] ?? "Húsið", heimild: x?.heimild ?? "" }}
      vista={(g) => vistaRod("hus", x ? i : -1, { ...x, flokkur: g.flokkur || "Húsið", heiti: g.heiti, gildi: g.gildi, heimild: g.heimild || undefined }, "Vistað")} />;
  };
  const hindrun = (i: number) => {
    const x = verk.hindranir[i] as Hindrun | undefined;
    return <Breytiform key={`hindrun${i}`} nafn={x ? `Breyta: ${x.heiti}` : "Ný hindrun"} haetta={haetta} taka={x && (() => vistaRod("hindranir", i, null, `„${x.heiti}“ er tekið út`))}
      svid={[{ k: "heiti", heiti: "Hvað getur stöðvað verkið?", skylda: true }, { k: "hver", heiti: "Hver sér um það?" }, { k: "texti", heiti: "Nánar", langt: true }]}
      gildi={{ heiti: x?.heiti ?? "", hver: x?.hver ?? "", texti: x?.texti ?? "" }}
      vista={(g) => vistaRod("hindranir", x ? i : -1, { ...x, heiti: g.heiti, hver: g.hver, texti: g.texti }, "Vistað")} />;
  };
  const tengill = (i: number) => {
    const x = verk.tenglar[i] as (typeof verk.tenglar)[number] | undefined;
    return <Breytiform key={`tengill${i}`} nafn={x ? `Breyta: ${x.heiti}` : "Nýr tengill"} haetta={haetta} taka={x && (() => vistaRod("tenglar", i, null, `„${x.heiti}“ er tekið út`))}
      svid={[{ k: "slod", heiti: "Hlekkur", skylda: true, slod: true }, { k: "heiti", heiti: "Heiti, má sleppa" }]}
      gildi={{ heiti: x?.heiti ?? "", slod: x?.slod ?? "" }}
      vista={async (g) => { const slod = lesaSlod(g.slod); return slod ? vistaRod("tenglar", x ? i : -1, { heiti: g.heiti || slod.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60), slod }, "Vistað") : "Þetta er ekki hlekkur. Hann byrjar á https://"; }} />;
  };
  const skjalform = (x: Skjal) => {
    const q = flokkurSkjals(x);
    return <Breytiform key={x.id} nafn={`Breyta: ${x.heiti}`} haetta={haetta} svid={[{ k: "heiti", heiti: "Heiti", skylda: true }, { k: "flokkur", heiti: "Flokkur", tillogur: [...new Set([...safn, ...blod].map((y) => y.flokkur))] }]} gildi={q}
      vista={async (g) => { const ok = await breyta("skjol", x.id, { heiti: heitiSkjals(x.tegund, g.flokkur, g.heiti) }); if (ok) haetta(); return ok; }} />;
  };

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
    <div className={h.sida}>
    {erHus(verk.hus3d) ? <Grunnmynd /> : null}
    <div className={`${s.husid} ${safn.length ? "" : s.anMynda}`}>
      <Kafli titill="Teikningar, þrívídd og myndir" hnappur={<>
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
      {opin && myndir.some((x) => x.id === opin) ? <Skodari myndir={myndir} slodir={slodir} opin={opin} velja={setOpin} takaUt={takaUt} endurnefna={(x, heiti) => void breyta("skjol", x.id, { heiti: heitiSkjals(x.tegund, flokkurSkjals(x).flokkur, heiti) })} /> : null}

      <div className={s.stafli}>
      <Kafli titill={verk.stadur || "Húsið"} hnappur={baetaVid("hus")}>
        {verk.lysing ? <p className={s.kortEfni}>{verk.lysing}</p> : null}
        {breytir === "hus:ny" ? stadreynd(-1) : null}
        {flokkar.map((x) => (
          <div key={x}>
            <div className={s.flokkur}>{x}</div>
            <dl className={s.stadreyndir}>{verk.hus.map((q, i) => (q.flokkur !== x ? null : breytir === `hus:${i}` ? <div key={i} className={h.heil}>{stadreynd(i)}</div> : (
              <div key={i} className={h.rod}><dt>{q.heiti}</dt><dd>{q.gildi}</dd>{q.heimild ? <dd className={`${s.mjukt} ${s.smatt}`} style={{ fontWeight: 400 }}>{q.heimild}</dd> : null}{penni(`hus:${i}`, q.heiti)}</div>
            )))}</dl>
          </div>
        ))}
        {!verk.hus.length && breytir !== "hus:ny" ? <p className={s.tomt}>Engar upplýsingar um húsið enn</p> : null}
      </Kafli>

      <Kafli titill="Getur stöðvað verkið" hnappur={baetaVid("hindrun")}>
        {breytir === "hindrun:ny" ? hindrun(-1) : null}
        {verk.hindranir.length ? (
          <ul className={s.listi}>
            {verk.hindranir.map((q, i) => breytir === `hindrun:${i}` ? <li key={i} className={h.opin}>{hindrun(i)}</li> : (
              <li key={i} className={`${h.rod} ${q.lokid ? s.lokid : ""}`}>
                <label className={s.hak} style={{ flex: "1 1 260px", alignItems: "flex-start" }}>
                  <input type="checkbox" checked={!!q.lokid} onChange={(e) => breyta("verk", verk.id, { hindranir: verk.hindranir.map((y, j) => (j === i ? { ...y, lokid: e.target.checked } : y)) })} />
                  <span><span className={s.sterkt}>{q.heiti}</span>{q.texti ? <><br /><span className={s.mjukt}>{q.texti}</span></> : null}</span>
                </label>
                {q.hver ? <span className={`${s.merkimidi} ${s.mBlatt}`}>{q.hver}</span> : null}
                {penni(`hindrun:${i}`, q.heiti)}
              </li>
            ))}
          </ul>
        ) : breytir !== "hindrun:ny" ? <p className={s.tomt}>Ekkert skráð</p> : null}
      </Kafli>

      {blod.length ? (
        <Kafli titill="Skjöl">
          {blod.map((f) => (
            <div key={f.flokkur}>
              {blod.length > 1 || f.flokkur !== "Skjöl" ? <div className={s.flokkur}>{f.flokkur}</div> : null}
              <ul className={s.skjalalisti}>
                {f.skjol.map((x) => breytir === `skjal:${x.id}` ? <li key={x.id} className={h.opin}>{skjalform(x)}</li> : (
                  <li key={x.id}>
                    <a href={slodir[x.slod]} target="_blank" rel="noreferrer"><FileText size={19} aria-hidden="true" />{x.stutt}</a>
                    <button type="button" className={`${s.takki} ${s.litill} ${s.ber}`} aria-label={`Breyta: ${x.heiti}`} onClick={() => setBreytir(`skjal:${x.id}`)}><Pencil size={16} aria-hidden="true" /></button>
                    <button type="button" className={`${s.takki} ${s.litill} ${s.ber}`} aria-label={`Taka út: ${x.heiti}`} onClick={() => takaUt(x)}><Trash2 size={16} aria-hidden="true" /></button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Kafli>
      ) : null}

      <Kafli titill="Tenglar" hnappur={baetaVid("tengill")}>
        {breytir === "tengill:ny" ? tengill(-1) : null}
        {verk.bord_id || verk.tenglar.length ? (
          <ul className={s.listi}>
            {verk.bord_id ? (
              <li className={h.rod}>
                <a className={s.snertlina} href={`/kjarni/turbopaint?bord=${encodeURIComponent(verk.bord_id)}&ham=husgerd`} target="_blank" rel="noreferrer">Teikningin í TurboPaint <ExternalLink size={13} aria-hidden="true" /></a>
                <button type="button" className={h.penni} aria-label="Aftengja teikninguna" onClick={() => { if (window.confirm("Aftengja teikninguna? Borðið sjálft og magnið sem er komið standa óbreytt.")) void breyta("verk", verk.id, { bord_id: null }); }}><X size={17} aria-hidden="true" /></button>
              </li>
            ) : null}
            {verk.tenglar.map((q, i) => breytir === `tengill:${i}` ? <li key={i} className={h.opin}>{tengill(i)}</li> : <li key={i} className={h.rod}>{lesaSlod(q.slod) ? <a className={s.snertlina} href={lesaSlod(q.slod)!} target="_blank" rel="noreferrer">{q.heiti} <ExternalLink size={13} aria-hidden="true" /></a> : <span className={s.snertlina}>{q.heiti}</span>}{penni(`tengill:${i}`, q.heiti)}</li>)}
          </ul>
        ) : null}
        <form className={`${s.kortEfni} ${s.linuform}`} onSubmit={async (e) => { e.preventDefault(); const id = bordId(bord); if (!id) return segja("Þetta er ekki hlekkur á TurboPaint-borð", true); if (await breyta("verk", verk.id, { bord_id: id })) { setBord(""); segja("Teikningin er tengd. Ýttu á „Uppfæra úr teikningu“ í Verkliðum til að sækja magnið."); } }}>
          <input aria-label="Hlekkur á TurboPaint-borð" placeholder={verk.bord_id ? "Skipta um teikningu: hlekkur á TurboPaint-borð" : "Hlekkur á TurboPaint-borð"} value={bord} onChange={(e) => setBord(e.target.value)} />
          <button type="submit" className={s.takki} disabled={!bord.trim()}>Tengja</button>
        </form>
      </Kafli>

      <Kafli titill="Um verkið">
        <div className={`${s.kortEfni} ${s.reitir}`}>
          <Reitur heiti="Heiti verks">{(id) => <Texti id={id} gildi={verk.heiti} vista={(t) => (t ? breyta("verk", verk.id, { heiti: t.slice(0, 200) }) : false)} />}</Reitur>
          <Reitur heiti="Staður">{(id) => <Texti id={id} gildi={verk.stadur} vista={(t) => breyta("verk", verk.id, { stadur: t })} />}</Reitur>
          <div className={h.heil}><Reitur heiti="Lýsing">{(id) => <Langtexti id={id} gildi={verk.lysing ?? ""} vista={(t) => breyta("verk", verk.id, { lysing: t || null })} />}</Reitur></div>
        </div>
        <div className={`${s.kortEfni} ${s.rod}`}>
          <button type="button" className={`${s.takki} ${s.litill}`} onClick={() => { if (window.confirm(`Taka verkið „${verk.heiti}“ af listanum? Birgjar og verð haldast.`)) void breyta("verk", verk.id, { eytt: true }); }}><Trash2 size={16} aria-hidden="true" />Taka verkið af listanum</button>
        </div>
      </Kafli>
      </div>
    </div>
    </div>
  );
}

interface Svid { k: string; heiti: string; skylda?: boolean; langt?: boolean; slod?: boolean; tillogur?: string[] }
/** Eitt form fyrir allt sem má bæta við eða breyta á síðunni. Skili `vista` texta segir hann hvað þarf að laga. */
function Breytiform({ nafn, svid, gildi, vista, taka, haetta }: { nafn: string; svid: Svid[]; gildi: Record<string, string>; vista: (g: Record<string, string>) => Promise<boolean | string>; taka?: () => Promise<boolean>; haetta: () => void }) {
  const [g, setG] = useState(gildi), [villa, setVilla] = useState(""), [vistar, setVistar] = useState(false), listi = useId(), fyrsti = useRef<HTMLInputElement>(null);
  useEffect(() => { fyrsti.current?.focus(); }, []);
  const gera = async (f: () => Promise<boolean | string>) => {
    setVistar(true);
    const svar = await f();
    setVistar(false);
    setVilla(typeof svar === "string" ? svar : "");
  };
  return (
    <form className={h.form} aria-label={nafn} onKeyDown={(e) => { if (e.key === "Escape") haetta(); }} onSubmit={(e) => { e.preventDefault(); if (!vistar) void gera(() => vista(Object.fromEntries(Object.entries(g).map(([k, t]) => [k, t.trim()])))); }}>
      <div className={h.reitir}>
        {svid.map((x, i): ReactNode => (
          <div key={x.k} className={x.langt ? h.heil : undefined}><Reitur heiti={x.heiti}>{(id) => x.langt
            ? <textarea id={id} rows={3} value={g[x.k]} onChange={(e) => setG({ ...g, [x.k]: e.target.value })} />
            : <><input id={id} ref={i ? undefined : fyrsti} required={x.skylda} maxLength={x.slod ? 1000 : 300} inputMode={x.slod ? "url" : undefined} autoCapitalize={x.slod ? "none" : undefined} list={x.tillogur ? `${listi}${x.k}` : undefined} value={g[x.k]} onChange={(e) => { setG({ ...g, [x.k]: e.target.value }); setVilla(""); }} />{x.tillogur ? <datalist id={`${listi}${x.k}`}>{x.tillogur.map((q) => <option key={q} value={q} />)}</datalist> : null}</>}</Reitur></div>
        ))}
      </div>
      {villa ? <p role="alert" className={s.rautt}>{villa}</p> : null}
      <div className={s.rod}>
        <button type="submit" className={`${s.takki} ${s.blar}`} disabled={vistar}><Check size={17} aria-hidden="true" />Vista</button>
        <button type="button" className={`${s.takki} ${s.ber}`} onClick={haetta}>Hætta við</button>
        {taka ? <button type="button" className={`${s.takki} ${s.enda}`} disabled={vistar} onClick={() => void gera(taka)}><Trash2 size={16} aria-hidden="true" />Taka út</button> : null}
      </div>
    </form>
  );
}
/** Fleiri en ein lína. Vistast þegar farið er úr reitnum. */
function Langtexti({ id, gildi, vista }: { id: string; gildi: string; vista: (t: string) => unknown }) {
  const [t, setT] = useState(gildi), ny = useRef(t);
  useEffect(() => { ny.current = gildi; setT(gildi); }, [gildi]);
  const ljuka = useRef(() => {});
  useEffect(() => { ljuka.current = () => { const x = ny.current.trim(); if (x !== gildi) void vista(x); }; });
  useEffect(() => () => ljuka.current(), []); // farið af síðunni með óvistaðan texta
  return <textarea id={id} rows={3} maxLength={2000} value={t} onChange={(e) => { ny.current = e.target.value; setT(e.target.value); }} onBlur={() => ljuka.current()} />;
}

/** Ein mynd í einu, í fullri stærð gluggans. Ýtt á mynd stækkar hana þar sem ýtt var, og örvar eða strok fletta. */
function Skodari({ myndir, slodir, opin, velja, takaUt, endurnefna }: { myndir: ReturnType<typeof flokkaSkjol>[number]["skjol"]; slodir: Record<string, string>; opin: string; velja: (id: string | null) => void; takaUt: (x: { id: string; heiti: string }) => void; endurnefna: (x: Skjal, heiti: string) => void }) {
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
    <dialog ref={d} className={s.skodari} aria-label={x.heiti} onClose={() => velja(null)} onKeyDown={(e) => { if (e.target instanceof HTMLInputElement) return; if (e.key === "ArrowRight") fletta(1); else if (e.key === "ArrowLeft") fletta(-1); }}>
      <div className={s.skodarahaus}>
        <label className={h.myndheiti}><span className={s.fela}>Heiti myndar</span><Texti key={x.id} gildi={x.stutt} vista={(t) => (t ? endurnefna(x, t) : false)} /><Pencil size={15} aria-hidden="true" /></label><span>{i + 1} af {myndir.length}</span>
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
