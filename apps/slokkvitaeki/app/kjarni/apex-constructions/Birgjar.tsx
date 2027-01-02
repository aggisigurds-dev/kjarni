"use client";

import { ChevronDown, ExternalLink, Pencil, Plus, ShoppingCart } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Kafli, Reitur, TalaReitur, Texti } from "./hlutar";
import type { VerdRod } from "./lib/gagnalag";
import type { Birgir, Efni, Eining, Uppruni } from "./lib/gerdir";
import { dagur, EININGAR, kr, krEin, krUm, lesaTolu, magnTexti, pakkaTexti, tala } from "./lib/tolur";
import { rada, serverdUtrunnid } from "./lib/verd";
import { lenSlodar } from "./lib/vorulestur";
import { efniNotad, myndEfnis, STAKAR, tveirDalkar } from "./lib/vorur";
import { Mynd, Myndagluggi, useMyndir, type Myndslod } from "./Mynd";
import { useApexc } from "./samhengi";
import { TakaUt } from "./Stadfesta";
import s from "./apexc.module.css";

const UPPRUNI: Record<Uppruni, string> = { vefverd: "vefverð", reikningur: "af reikningi", tilbod: "tilboð", handvirkt: "slegið inn" };

const OLL = "*";

export default function Birgjar() {
  const { allt, n, hluti } = useApexc();
  const [nyr, setNyr] = useState(false), [val, setVal] = useState(""), [nyttEfni, setNyttEfni] = useState(false);
  const [leit, setLeit] = useState(""), [glugginn, setGlugginn] = useState<string | null>(null);
  const thorf = useMemo(() => new Map(n.efni.map((e) => [e.efni.id, e])), [n.efni]);
  const q = leit.trim().toLowerCase();
  const flokkar = useMemo(() => [...new Set(allt.efni.map((e) => e.flokkur))].sort((a, b) => a.localeCompare(b, "is")).map((f) => [f, allt.efni.filter((e) => e.flokkur === f).length] as const), [allt.efni]);
  // Tómt val = efni í verkinu, og leitin nær þá til allra. Valinn flokkur þrengir leitina.
  const v = val === OLL || flokkar.some(([f]) => f === val) ? val : "";
  const synd = allt.efni.filter((e) => (v === OLL || (v ? e.flokkur === v : q || thorf.has(e.id) || e.id === hluti)) && (!q || `${e.heiti} ${e.flokkur} ${allt.verd.filter((r) => r.efni_id === e.id).map((r) => `${r.heiti} ${r.vnr ?? ""}`).join(" ")}`.toLowerCase().includes(q)));
  synd.sort((a, b) => Number(b.id === hluti) - Number(a.id === hluti) || Number(thorf.get(a.id)?.alls != null) - Number(thorf.get(b.id)?.alls != null) || a.flokkur.localeCompare(b.flokkur, "is"));

  const myndir = new Map(synd.map((e) => [e.id, myndEfnis(e, allt.verd.filter((r) => r.efni_id === e.id), thorf.get(e.id)?.valid?.v.id)])), birt = useMyndir([...myndir.values()]);
  return (
    <div className={s.birgjasida}>
      <Kafli titill="Verð hlið við hlið" hnappur={<button type="button" className={`${s.takki} ${s.litill}`} aria-expanded={nyttEfni} onClick={() => setNyttEfni(!nyttEfni)}><Plus size={16} aria-hidden="true" />Nýtt efni</button>}>
        <div className={s.kortEfni}>
          <div className={s.rod}>
            <input type="search" aria-label="Leita að efni" placeholder="Leita að efni eða vörunúmeri" value={leit} onChange={(e) => setLeit(e.target.value)} style={{ flex: "1 1 220px", width: "auto" }} />
            <select aria-label="Hvaða efni á að sýna" value={v} onChange={(e) => setVal(e.target.value)} style={{ flex: "0 1 260px", width: "auto" }}>
              <option value="">Efni í verkinu ({thorf.size})</option>
              <option value={OLL}>Öll efni ({allt.efni.length})</option>
              <optgroup label="Einn flokkur">{flokkar.map(([f, fj]) => <option key={f} value={f}>{f} ({fj})</option>)}</optgroup>
            </select>
          </div>
          <p className={`${s.mjukt} ${s.smatt}`}>Öll verð eru sýnd án VSK. Ýttu á efni til að bera birgjana saman og breyta verði.</p>
          {nyttEfni ? <NyttEfni buid={() => setNyttEfni(false)} vistad={() => { setVal(OLL); setLeit(""); }} /> : null}
        </div>
        {synd.length ? <div className={`${s.dalkar} ${synd.length > 1 ? s.tveir : ""}`}>{tveirDalkar(synd, () => 1).map((d, i) => d.length ? <div key={i}>{d.map((e) => <EfniVerd key={e.id} e={e} magn={thorf.get(e.id)?.magn ?? 0} synt={e.id === hluti} src={birt(myndir.get(e.id))} mynd={() => setGlugginn(e.id)} />)}</div> : null)}</div> : <p className={s.tomt}>Ekkert efni fannst</p>}
      </Kafli>
      <Kafli titill="Birgjar" hnappur={<button type="button" className={`${s.takki} ${s.litill}`} aria-expanded={nyr} onClick={() => setNyr(!nyr)}><Plus size={16} aria-hidden="true" />Nýr birgir</button>}>
        {nyr ? <div className={s.kortEfni}><NyrBirgir buid={() => setNyr(false)} /></div> : null}
        <div className={s.birgjar}>{allt.birgjar.map((b) => <BirgirSpjald key={b.id} b={b} />)}</div>
      </Kafli>
      {glugginn ? <Myndagluggi efniId={glugginn} src={birt(myndir.get(glugginn))} url={allt.verd.find((r) => r.efni_id === glugginn && r.url)?.url ?? null} loka={() => setGlugginn(null)} /> : null}
    </div>
  );
}

function BirgirSpjald({ b }: { b: Birgir }) {
  const { breyta, n, allt, segja } = useApexc();
  const med = n.efni.filter((e) => e.tilbod.some((t) => t.v.birgir_id === b.id && t.alls != null)).length;
  const keypt = n.efni.filter((e) => e.valid?.v.birgir_id === b.id).reduce((a, e) => a + (e.alls ?? 0), 0);
  const vorur = allt.verd.filter((v) => v.birgir_id === b.id && allt.efni.some((e) => e.id === v.efni_id)).length;
  const vefur = (t: string) => {
    if (!t) return breyta("birgjar", b.id, { vefur: null });
    const slod = /^https?:\/\//i.test(t) ? t : `https://${t}`;
    if (lenSlodar(slod)?.includes(".")) return breyta("birgjar", b.id, { vefur: slod });
    segja("Þetta er ekki vefslóð. Dæmi: www.verslun.is", true);
    return false;
  };
  return (
    <div className={s.birgir}>
      <div className={s.rod}><h3>{b.heiti}</h3>{b.vefur ? <a className={`${s.enda} ${s.smatt} ${s.snertlina}`} href={b.vefur} target="_blank" rel="noreferrer">Vefur</a> : null}</div>
      <p className={`${s.mjukt} ${s.smatt}`}>Verð í {med} af {n.efni.length} efnum{keypt ? `, valinn fyrir ${krUm(keypt)}` : ""}</p>
      <div className={s.rod}><span>Afsláttur af listaverði</span><TalaReitur merki={`Afsláttur hjá ${b.heiti}`} gildi={b.afslattur} eining="%" mest={100} mjor vista={(t) => breyta("birgjar", b.id, { afslattur: t ?? 0 })} /></div>
      <details>
        <summary>Breyta birgja</summary>
        <div className={s.kortEfni} style={{ padding: "8px 0 0" }}>
          <Reitur heiti="Heiti">{(id) => <Texti id={id} mest={200} gildi={b.heiti} vista={(t) => (t ? breyta("birgjar", b.id, { heiti: t }) : false)} />}</Reitur>
          <Reitur heiti="Vefur">{(id) => <Texti id={id} gildi={b.vefur ?? ""} vista={vefur} />}</Reitur>
          <Reitur heiti="Tengiliður">{(id) => <Texti id={id} gildi={b.tengilidur ?? ""} vista={(t) => breyta("birgjar", b.id, { tengilidur: t || null })} />}</Reitur>
          <Reitur heiti="Sími">{(id) => <Texti id={id} gildi={b.simi ?? ""} vista={(t) => breyta("birgjar", b.id, { simi: t || null })} />}</Reitur>
          <Reitur heiti="Netfang">{(id) => <Texti id={id} gildi={b.netfang ?? ""} vista={(t) => breyta("birgjar", b.id, { netfang: t || null })} />}</Reitur>
          <Reitur heiti="Athugasemd">{(id) => <Texti id={id} gildi={b.ath ?? ""} vista={(t) => breyta("birgjar", b.id, { ath: t || null })} />}</Reitur>
          {vorur === 0 ? <div><TakaUt spurning={`Taka ${b.heiti} af listanum?`} heiti="Taka birgja út" gera={() => breyta("birgjar", b.id, { eytt: true })} /></div> : null}
        </div>
      </details>
    </div>
  );
}

/** Fjöldi verða sem sést áður en beðið er um öll. */
const FYRST = 4;

function EfniVerd({ e, magn, synt, src, mynd }: { e: Efni; magn: number; synt: boolean; src: Myndslod; mynd: () => void }) {
  const { allt, idag, n, verk, lidir, baeta, segja } = useApexc();
  const [breytir, setBreytir] = useState(false), [setur, setSetur] = useState(false);
  const aListann = async () => {
    setSetur(true);
    if (await baeta("lidir", { verk_id: verk.id, hluti: STAKAR, heiti: e.heiti, eining: e.eining, radnr: Math.max(0, ...lidir.map((l) => l.radnr)) + 1, magn_hand: 1, efni_id: e.id })) segja(`Komið á efnislistann: ${e.heiti}`);
    setSetur(false);
  };
  // Komið úr „Setja verð“ á efni án verðs: reiturinn er þá opinn strax
  const [breyti, setBreyti] = useState<string | null>(() => {
    if (!synt) return null;
    const v = allt.verd.filter((x) => x.efni_id === e.id);
    return !v.length ? "nytt" : v.length === 1 && v[0].listaverd == null && v[0].serverd == null ? v[0].id : null;
  }), [opid, setOpid] = useState(synt), [oll, setOll] = useState(false);
  const birgjar = useMemo(() => new Map(allt.birgjar.map((b) => [b.id, b])), [allt.birgjar]);
  const tilbod = useMemo(() => rada(allt.verd.filter((v) => v.efni_id === e.id), birgjar, magn || 1e-9, idag), [allt.verd, birgjar, magn, idag, e.id]);
  const valid = n.efni.find((x) => x.efni.id === e.id)?.valid?.v.id;
  const best = tilbod.find((t) => t.v.id === valid) ?? tilbod.find((t) => t.alls != null), medVerd = tilbod.filter((t) => t.alls != null).length;
  const birt = oll || tilbod.length <= FYRST + 1 ? tilbod : tilbod.filter((t, i) => i < FYRST || t.v.id === valid);
  useEffect(() => { if (synt) document.getElementById(`efni-${e.id}`)?.scrollIntoView({ block: "center" }); }, [synt, e.id]);
  return (
    <div id={`efni-${e.id}`} className={synt ? s.synt : undefined}>
      <div className={`${s.vorurod} ${s.anTeljara} ${opid ? s.opin : ""}`}>
        <button type="button" className={s.smamynd} aria-label={src === null ? `Setja mynd af ${e.heiti}` : `Mynd af ${e.heiti}`} onClick={mynd}><Mynd src={src} /></button>
        <button type="button" className={s.vorunafn} aria-expanded={opid} onClick={() => setOpid(!opid)}><span className={s.sterkt}>{e.heiti}</span><span className={s.mjukt}>{magn ? `þarf ${magnTexti(magn, e.eining)}` : "ekki í verkinu"}{e.ath ? ` · ${e.ath}` : ""}</span></button>
        <span className={s.vorubud}>{best ? <span>{best.birgir?.heiti}{medVerd > 1 ? <span className={s.mjukt}> · {medVerd} verð</span> : null}</span> : null}</span>
        <span className={`${s.vorualls} ${s.sterkt}`}>{best?.einingarverd != null ? <>{krEin(best.einingarverd)}<span className={`${s.mjukt} ${s.smatt}`}>/{EININGAR[e.eining]}</span></> : <span className={s.gult}>vantar verð</span>}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </div>
      {!opid ? null : <>
      <div className={`${s.rod} ${s.adgerdir}`}>
        {magn ? null : <button type="button" className={`${s.takki} ${s.litill} ${s.blar}`} disabled={setur} onClick={() => void aListann()}><ShoppingCart size={16} aria-hidden="true" />{setur ? "Vista …" : "Setja á efnislistann"}</button>}
        <button type="button" className={`${s.takki} ${s.litill}`} aria-expanded={breytir} onClick={() => setBreytir(!breytir)}><Pencil size={16} aria-hidden="true" />Breyta efni</button>
      </div>
      {breytir ? <EfniReitir e={e} /> : null}
      {tilbod.length ? (
        <table className={`${s.tafla} ${s.stafla}`}>
          <thead><tr><th scope="col">Birgir og vara</th><th scope="col" className={s.haegri}>Á {EININGAR[e.eining]}</th><th scope="col" className={s.haegri}>Pakkning</th><th scope="col">Uppruni</th><th scope="col"><span className={s.fela}>Aðgerð</span></th></tr></thead>
          <tbody>
            {birt.map((t) => (
              <tr key={t.v.id} className={t.v.id === valid ? s.valin : undefined}>
                <td><span className={s.sterkt}>{t.birgir?.heiti}</span>{t.gildandi?.adferd === "serverd" ? <span className={`${s.merkimidi} ${s.mGraent}`} style={{ marginLeft: 8 }}>sérverð</span> : null}<br /><span className={`${s.mjukt} ${s.smatt}`}>{t.v.heiti}{t.v.vnr ? `, vnr. ${t.v.vnr}` : ""}</span></td>
                <td className={`${s.haegri} ${s.sterkt}`} data-h={`Á ${EININGAR[e.eining]}`}>{t.einingarverd != null ? krEin(t.einingarverd) : <span className={s.gult}>vantar verð</span>}</td>
                <td className={s.haegri}>{t.gildandi ? kr(t.gildandi.verd) : ""}<br /><span className={`${s.mjukt} ${s.smatt}`}>{pakkaTexti(1, t.v.pakkning_heiti)}</span></td>
                <td className={`${s.smatt} ${s.breitt}`}>
                  {t.v.url ? <a className={s.snertlina} href={t.v.url} target="_blank" rel="noreferrer">{UPPRUNI[t.v.uppruni]} <ExternalLink size={12} aria-hidden="true" /></a> : UPPRUNI[t.v.uppruni]}{t.v.dags ? ` ${dagur(t.v.dags)}` : ""}
                  {serverdUtrunnid(t.v, idag) ? <span className={s.gult}> · sérverð rann út {dagur(t.v.serverd_til)}</span> : null}
                  {t.v.ath ? <><br /><span className={s.mjukt}>{t.v.ath}</span></> : null}
                </td>
                <td className={s.haegri}><button type="button" className={`${s.takki} ${s.litill}`} onClick={() => setBreyti(breyti === t.v.id ? null : t.v.id)} aria-label={`Breyta verði hjá ${t.birgir?.heiti}`}>Breyta</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <div className={s.kortEfni}>
        {breyti ? <VerdForm key={breyti} e={e} v={allt.verd.find((v) => v.id === breyti)} buid={() => setBreyti(null)} /> : <div className={s.rod}><button type="button" className={`${s.takki} ${s.litill}`} onClick={() => setBreyti("nytt")}><Plus size={16} aria-hidden="true" />Bæta við verði</button>{birt.length < tilbod.length ? <button type="button" className={`${s.takki} ${s.litill}`} onClick={() => setOll(true)}>Sýna öll {tilbod.length} verðin</button> : null}</div>}
      </div>
      </>}
    </div>
  );
}

/** Heiti, flokkur og skýring efnis. Hver reitur vistast þegar farið er úr honum. */
function EfniReitir({ e }: { e: Efni }) {
  const { allt, breyta, segja } = useApexc();
  const flokkar = [...new Set(allt.efni.map((x) => x.flokkur))], notad = efniNotad(e.id, allt.lidir.filter((l) => allt.verk.some((v) => v.id === l.verk_id)), allt.uppskriftir);
  return (
    <div className={s.opid}>
      <div className={s.reitir}>
        <Reitur heiti="Heiti">{(id) => <Texti id={id} mest={200} gildi={e.heiti} vista={(t) => (t ? breyta("efni", e.id, { heiti: t }) : false)} />}</Reitur>
        <Reitur heiti="Flokkur">{(id) => <Texti id={id} gildi={e.flokkur} tillogur={flokkar} vista={(t) => (t ? breyta("efni", e.id, { flokkur: t }) : false)} />}</Reitur>
        <Reitur heiti="Skýring">{(id) => <Texti id={id} gildi={e.ath ?? ""} vista={(t) => breyta("efni", e.id, { ath: t || null })} />}</Reitur>
      </div>
      {notad ? <p className={`${s.mjukt} ${s.smatt}`}>Efnið er notað í verklið eða útfærslu og verður því ekki tekið út hér.</p> : <div><TakaUt spurning={`Taka „${e.heiti}“ og verðin á því út?`} heiti="Taka efnið út" gera={() => breyta("efni", e.id, { eytt: true }).then((ok) => ok && segja(`Tekið út: ${e.heiti}`))} /></div>}
    </div>
  );
}

function VerdForm({ e, v, buid }: { e: Efni; v?: VerdRod; buid: () => void }) {
  const { allt, baeta, breyta, idag, segja } = useApexc();
  const t0 = (n: number | null | undefined) => (n == null ? "" : tala(n, 2));
  const [f, setF] = useState({ birgir: v?.birgir_id ?? allt.birgjar[0]?.id ?? "", heiti: v?.heiti ?? e.heiti, vnr: v?.vnr ?? "", pakkning: tala(v?.pakkning ?? 1, 4), pakkaheiti: v?.pakkning_heiti ?? "stk", lista: t0(v?.listaverd), ser: t0(v?.serverd), til: v?.serverd_til ?? "", vsk: t0(v?.vsk ?? 24), url: v?.url ?? "", ath: v?.ath ?? "" });
  const [medVsk, setMedVsk] = useState(false), [vinnur, setVinnur] = useState(false), [villa, setVilla] = useState("");
  const set = (k: keyof typeof f) => (x: { target: { value: string } }) => setF({ ...f, [k]: x.target.value });
  const skipta = (med: boolean) => {
    const vsk = 1 + (lesaTolu(f.vsk) ?? 24) / 100, um = (t: string) => { const n = lesaTolu(t); return n == null ? t : tala(med ? n * vsk : n / vsk, 2); };
    setF({ ...f, lista: um(f.lista), ser: um(f.ser) });
    setMedVsk(med);
  };
  const vista = async () => {
    // Pakkning sem var ekki breytt er send óbreytt: birta talan er námunduð og má ekki rata í reikninginn.
    const vsk = lesaTolu(f.vsk), pakkning = v && f.pakkning === tala(v.pakkning, 4) ? v.pakkning : lesaTolu(f.pakkning), lista = lesaTolu(f.lista), ser = lesaTolu(f.ser);
    if (!f.birgir) return setVilla("Veldu birgi");
    if (!pakkning || pakkning <= 0) return setVilla(`Hve margir ${EININGAR[e.eining]} eru í einni pakkningu?`);
    if (vsk == null || vsk < 0 || vsk > 100) return setVilla("VSK-þrepið er ekki rétt");
    if ((f.lista.trim() && !lista) || (f.ser.trim() && !ser)) return setVilla("Verðið er ekki tala");
    const an = (n: number | null) => (n == null ? null : Math.round((medVsk ? n / (1 + vsk / 100) : n) * 100) / 100);
    if (ser && f.til && f.til < idag && (an(ser) !== (v?.serverd ?? null) || f.til !== (v?.serverd_til ?? ""))) return setVilla(`Sérverðið rann út ${dagur(f.til)}. Veldu nýja dagsetningu eða hafðu hana auða.`);
    const url = f.url.trim();
    if (url && !/^https?:\/\//.test(url)) return setVilla("Hlekkurinn þarf að byrja á https://");
    const nytt = { listaverd: an(lista), serverd: an(ser) };
    const breytt = !v || nytt.listaverd !== v.listaverd || nytt.serverd !== (v.serverd ?? null);
    const rod = { birgir_id: f.birgir, heiti: f.heiti.trim() || e.heiti, vnr: f.vnr.trim() || null, pakkning, pakkning_heiti: f.pakkaheiti.trim() || "stk", ...nytt, serverd_til: f.til || null, vsk, url: url || null, ath: f.ath.trim() || null, ...(breytt ? { dags: idag, uppruni: (nytt.serverd != null ? "tilbod" : "handvirkt") as Uppruni } : {}) };
    setVinnur(true);
    const ok = v ? await breyta("verd", v.id, rod) : await baeta("verd", { efni_id: e.id, ...rod });
    setVinnur(false);
    if (ok) { segja("Verðið er vistað"); buid(); }
  };
  const vsktexti = medVsk ? "með VSK" : "án VSK";
  const R = (k: keyof typeof f, heiti: string, a: Record<string, unknown> = {}): ReactNode => <Reitur heiti={heiti}>{(id) => <input id={id} value={f[k]} onChange={set(k)} {...a} />}</Reitur>;
  const birgirReitur = <Reitur heiti="Birgir">{(id) => <select id={id} value={f.birgir} onChange={set("birgir")}>{allt.birgjar.map((b) => <option key={b.id} value={b.id}>{b.heiti}</option>)}</select>}</Reitur>;
  const pakkningReitir = <>{R("pakkning", `${EININGAR[e.eining]} í pakkningu`, { inputMode: "decimal" })}{R("pakkaheiti", "Heiti pakkningar")}</>;
  return (
    <form className={s.form} onSubmit={(x) => { x.preventDefault(); void vista(); }}>
      <div className={s.rod}>
        <h3>{v ? "Breyta verði" : `Nýtt verð á ${e.heiti.toLowerCase()}`}</h3>
        <select aria-label="Verðin eru slegin inn" className={s.enda} style={{ width: "auto" }} value={medVsk ? "1" : "0"} onChange={(x) => skipta(x.target.value === "1")}><option value="0">Slá inn án VSK</option><option value="1">Slá inn með VSK</option></select>
      </div>
      <div className={s.reitir}>
        {v ? null : birgirReitur}
        {v ? null : R("heiti", "Vara")}
        {R("lista", `Verð, ${vsktexti}`, { inputMode: "decimal", autoFocus: true })}
        {R("ser", `Sérverð, ${vsktexti}`, { inputMode: "decimal" })}
        {R("til", "Sérverð gildir til", { type: "date" })}
        {v ? null : pakkningReitir}
      </div>
      <details className={s.uppskrift}>
        <summary>Meira um vöruna</summary>
        <div className={`${s.kortEfni} ${s.reitir}`}>
          {v ? birgirReitur : null}
          {v ? R("heiti", "Vara") : null}
          {v ? pakkningReitir : null}
          {R("vnr", "Vörunúmer")}
          {R("vsk", "VSK %", { inputMode: "decimal" })}
          {R("url", "Hlekkur", { inputMode: "url" })}
          {R("ath", "Athugasemd")}
        </div>
      </details>
      <p className={`${s.mjukt} ${s.smatt}`}>Sé sérverð í gildi ræður það. Þá leggst afsláttur birgjans ekki ofan á.</p>
      {v?.saga?.length ? <p className={`${s.mjukt} ${s.smatt}`}>Áður: {v.saga.slice(-4).reverse().map((h) => `${kr(h.serverd ?? h.listaverd ?? 0)} (${dagur(h.dags ?? h.til)})`).join(" · ")}</p> : null}
      {villa ? <p role="alert" className={s.rautt}>{villa}</p> : null}
      <div className={s.rod}>
        <button type="submit" className={`${s.takki} ${s.blar}`} disabled={vinnur}>{vinnur ? "Vista …" : "Vista verð"}</button>
        <button type="button" className={`${s.takki} ${s.ber}`} onClick={buid}>Hætta við</button>
        {v ? <TakaUt spurning="Taka þetta verð af listanum?" heiti="Taka verð út" gera={() => breyta("verd", v.id, { eytt: true }).then((ok) => ok && buid())} /> : null}
      </div>
    </form>
  );
}

function NyrBirgir({ buid }: { buid: () => void }) {
  const { baeta } = useApexc();
  const [heiti, setHeiti] = useState(""), [afsl, setAfsl] = useState<number | null>(null), [simi, setSimi] = useState("");
  return (
    <form className={s.form} onSubmit={async (e) => { e.preventDefault(); if (await baeta("birgjar", { heiti: heiti.trim(), afslattur: afsl ?? 0, simi: simi.trim() || null })) buid(); }}>
      <div className={s.reitir}>
        <Reitur heiti="Heiti birgja">{(id) => <input id={id} required maxLength={200} value={heiti} onChange={(e) => setHeiti(e.target.value)} />}</Reitur>
        <Reitur heiti="Afsláttur af listaverði">{(id) => <TalaReitur id={id} merki="Afsláttur" gildi={afsl} eining="%" mest={100} vista={setAfsl} />}</Reitur>
        <Reitur heiti="Sími">{(id) => <input id={id} inputMode="tel" value={simi} onChange={(e) => setSimi(e.target.value)} />}</Reitur>
      </div>
      <div className={s.rod}><button type="submit" className={`${s.takki} ${s.blar}`} disabled={!heiti.trim()}>Bæta við birgi</button><button type="button" className={`${s.takki} ${s.ber}`} onClick={buid}>Hætta við</button></div>
    </form>
  );
}

function NyttEfni({ buid, vistad }: { buid: () => void; vistad: () => void }) {
  const { baeta, allt } = useApexc();
  const flokkar = [...new Set(allt.efni.map((e) => e.flokkur))];
  const [heiti, setHeiti] = useState(""), [eining, setEining] = useState<Eining>("stk"), [flokkur, setFlokkur] = useState(flokkar[0] ?? "Annað");
  return (
    <form className={s.form} onSubmit={async (e) => { e.preventDefault(); if (await baeta("efni", { heiti: heiti.trim(), eining, flokkur: flokkur.trim() || "Annað" })) { vistad(); buid(); } }}>
      <div className={s.reitir}>
        <Reitur heiti="Heiti efnis">{(id) => <input id={id} required maxLength={200} value={heiti} onChange={(e) => setHeiti(e.target.value)} />}</Reitur>
        <Reitur heiti="Eining">{(id) => <select id={id} value={eining} onChange={(e) => setEining(e.target.value as Eining)}>{Object.entries(EININGAR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</Reitur>
        <Reitur heiti="Flokkur">{(id) => <><input id={id} list="apexc-flokkar" value={flokkur} onChange={(e) => setFlokkur(e.target.value)} /><datalist id="apexc-flokkar">{flokkar.map((f) => <option key={f} value={f} />)}</datalist></>}</Reitur>
      </div>
      <div className={s.rod}><button type="submit" className={`${s.takki} ${s.blar}`} disabled={!heiti.trim()}>Bæta við efni</button><button type="button" className={`${s.takki} ${s.ber}`} onClick={buid}>Hætta við</button></div>
    </form>
  );
}
