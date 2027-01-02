"use client";

// Málin sem notandinn slær inn: sama form, sami listi og sama vistun á grunnmyndinni í Húsinu og í Þrívíddinni.
import { Check, Ruler, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useApexc } from "../samhengi";
import s from "../apexc.module.css";
import type { Eigidmal, Ferningur, Husbreyting, Husgrunnur, Husstada, Mallina, Rumpunktur } from "./gerdir";
import h3 from "./hus3d.module.css";
import { endarMals, faerslur, festaLinu, gengurUpp, leidretta, leidrettaMal, linaNu, LOFT, malHussins, malSemRaskast, medFestu, MEST, takaUtMal, umhverfi, type Endi, type Umhverfi } from "./leidretting";
import { andhverfa, bilMilli, eins, erMal, lesaMal, samaLina, stendurEnn, valNu, veggirNu } from "./rumfraedi";
import { VORUR } from "./vorur";

/** Mál sem er opið til leiðréttingar: línan, og eigið mál hafi það verið skráð. */
export interface Opidmal { a: Rumpunktur; b: Rumpunktur; m: number; heiti?: string; tegund?: Mallina["tegund"]; herb?: string; val?: Mallina["val"]; eigid?: { id: string; q: Eigidmal } }

/** Sentimetrar með einum aukastaf þegar hann skiptir máli: 84 eða 84,5. */
export const cmTexti = (n: number) => String(Math.round(n * 1000) / 10).replace(".", ",");
export const nyttId = (f: string) => f + Math.random().toString(36).slice(2, 10);
export const thekkt = (t: string) => Object.hasOwn(VORUR, t);
const staerdVoru = (t: string) => (thekkt(t) ? VORUR[t] : undefined)!;
const ATTIR = ["norður", "norðaustur", "austur", "suðaustur", "suður", "suðvestur", "vestur", "norðvestur"];
const OPHEITI = { gluggi: "Glugginn", hurd: "Hurðin", renni: "Rennihurðin", op: "Opið" } as const;
const BREYTT = "Húsið breyttist á meðan. Opnaðu málið aftur.", EKKERT_SAMBAND = "Náði ekki sambandi, ekkert var vistað. Reyndu aftur.";
const rasktexti = (l: ReturnType<typeof malSemRaskast>) => l.map((q) => `${q.texti || "Mál"} ${cmTexti(q.m)} → ${cmTexti(q.nu)}`).join(", ");

/** Húsið með málum notandans, og vistun sem hægt er að afturkalla. */
export function useMalin() {
  const { verk, breyta, segja, endurlesa } = useApexc();
  // Endurlestur skilar sama húsi sem nýjum hlut. Borið saman eftir innihaldi svo sjónarhornið standi.
  const husTexti = useMemo(() => JSON.stringify(verk.hus3d), [verk.hus3d]), grunnur = useMemo(() => JSON.parse(husTexti) as Husgrunnur, [husTexti]);
  const stada: Husstada = useMemo(() => medFestu(grunnur, verk.hus3d_stada ?? {}, staerdVoru), [grunnur, verk.hus3d_stada]);
  // Húsið með veggjunum þar sem notandinn mældi þá. Endurreiknað aðeins þegar færsla breytist, ekki við hvert hak.
  const faert = JSON.stringify(Object.entries(faerslur(stada)).sort()), hus = useMemo(() => leidretta(grunnur, Object.fromEntries(JSON.parse(faert))), [grunnur, faert]);
  const valTexti = JSON.stringify(valNu(hus, stada)), val = useMemo(() => JSON.parse(valTexti) as Record<string, string>, [valTexti]);
  const veggir = useMemo(() => veggirNu(hus, "idag", val), [hus, val]);
  const u = useMemo(() => umhverfi(grunnur, stada, staerdVoru, hus), [grunnur, stada, hus]);
  /** Mál notandans, með endana þar sem þeir eru núna. */
  const eigin = useMemo(() => Object.fromEntries(Object.entries(stada.mal ?? {}).filter(([, q]) => erMal(q)).sort((a, b) => String(a[1].skrad).localeCompare(String(b[1].skrad))).map(([id, q]) => [id, { ...q, ...linaNu(u, q) }])), [stada, u]);
  /** Lengdir hússins sem eru ekki þegar leiðréttar. */
  const lengdir = useMemo(() => { const e = Object.values(eigin); return malHussins(hus, veggir).filter((q) => !e.some((x) => samaLina(x, q))); }, [hus, veggir, eigin]);
  /** Það sem var vistað og það sem tekur það til baka. */
  const [saga, synaSogu] = useState<{ b: Husbreyting; til: Husbreyting }[]>([]), sagan = useRef(saga), rod = useRef<Promise<unknown>>(Promise.resolve());
  const setSaga = useCallback((f: (x: typeof saga) => typeof saga) => { sagan.current = f(sagan.current); synaSogu(sagan.current); }, []);

  /** Húsið eins og það stendur í grunninum núna. Leiðrétting færir líka húsgögn, og reiknuð af gömlum skjá skrifaði hún yfir það sem annað tæki færði. */
  const ferskt = useCallback(async (): Promise<Umhverfi | null> => {
    const v = (await endurlesa())?.verk.find((x) => x.id === verk.id);
    return v?.hus3d ? umhverfi(v.hus3d, medFestu(v.hus3d, v.hus3d_stada ?? {}, staerdVoru), staerdVoru) : null;
  }, [endurlesa, verk.id]);
  /** Ein breyting á stöðunni. Breytingin til baka geymist svo hægt sé að afturkalla. Svarið er false þegar hún vistaðist ekki. */
  const vista = useCallback(async (b: Husbreyting, af: Husstada = stada): Promise<boolean> => {
    const skref = { b, til: andhverfa(af, b) };
    setSaga((x) => [...x.slice(-39), skref]);
    const ok = await breyta("verk", verk.id, { hus3d_breyting: b });
    if (!ok) setSaga((x) => x.filter((y) => y !== skref));
    return ok;
  }, [stada, breyta, verk.id, setSaga]);
  /** Eitt í einu: það næsta les stöðuna eins og það fyrra skildi við hana. */
  const iRod = <R,>(f: () => Promise<R>): Promise<R> => { const p = rod.current.then(f, f); rod.current = p; return p; };
  /** Tekur síðustu breytingu til baka. Hafi annað tæki breytt því sama síðan stendur það. */
  const afturkalla = () => iRod(async () => {
    const skref = sagan.current.at(-1);
    if (!skref) return;
    setSaga((y) => y.slice(0, -1));
    const x = await ferskt();
    if (!x) { setSaga((y) => [...y, skref]); return segja(EKKERT_SAMBAND, true); }
    if (!stendurEnn(x.stada, skref.b)) return segja("Þessu var breytt á öðru tæki síðan. Það stendur.", true);
    if (!gengurUpp(x, skref.til)) return segja("Þetta er ekki hægt að afturkalla: húsið gengi þá ekki upp.", true);
    const rask = malSemRaskast(x, skref.til);
    if (!(await breyta("verk", verk.id, { hus3d_breyting: skref.til }))) setSaga((x) => [...x, skref]);
    else if (rask.length) segja(`Afturkallað. Þessi mál stemma ekki lengur: ${rasktexti(rask)}`, true);
  });
  /** Hak sem ræður því hvað sést. Það geymist með verkinu og fer ekki í „Afturkalla“. */
  const syn = (k: string, sjalf: boolean) => { const g = stada.val?.[`syna.${k}`]; return g ? g === "ja" : sjalf; };
  const syna = (k: string, a: boolean, sjalf: boolean) => { if (syn(k, sjalf) !== a) void breyta("verk", verk.id, { hus3d_breyting: { val: { [`syna.${k}`]: a === sjalf ? null : a ? "ja" : "nei" } } }); };
  const takaUt = (id: string) => iRod(async (): Promise<boolean> => {
    const x = await ferskt();
    if (!x) { segja(EKKERT_SAMBAND, true); return false; }
    if (!x.stada.mal?.[id]) return true; // þegar farið, t.d. tvísmellt
    const b = takaUtMal(x, id);
    if (!b) { segja("Þetta mál er ekki hægt að taka út eitt og sér: húsið gengi þá ekki upp. Taktu fyrst út mál sem þú settir inn á eftir því.", true); return false; }
    const rask = malSemRaskast(x, b, id);
    if (!(await vista(b, x.stada))) return false;
    if (rask.length) segja(`Málið er tekið út. Þessi mál stemma ekki lengur: ${rasktexti(rask)}`, true);
    else segja(Object.keys(x.stada.mal?.[id]?.faerdi ?? {}).length ? "Málið er tekið út og það sem það færði fór til baka" : "Málið er tekið út");
    return true;
  });
  return { grunnur, stada, hus, val, veggir, eigin, lengdir, u, saga, ferskt, vista, afturkalla, syn, syna, takaUt };
}
export type Malin = ReturnType<typeof useMalin>;

/** Reitur fyrir eitt mál í sentimetrum. Vistast þegar farið er úr honum eða ýtt á Enter, og Esc hættir við. */
export function Malreitur({ heiti, falid, m, min = 0, max = 30, setja }: { heiti: string; falid?: boolean; m: number; min?: number; max?: number; setja: (m: number) => void }) {
  const [t, setT] = useState<string | null>(null), nu = cmTexti(m), lesid = t === null ? m : t.trim() === "0" && !min ? 0 : lesaMal(t), ogilt = lesid === null || lesid < min || lesid > max;
  const ljuka = () => { if (t !== null && !ogilt && cmTexti(lesid) !== nu) setja(lesid); setT(null); };
  return (
    <label className={h3.malreitur}>
      {falid ? null : <span>{heiti}</span>}
      <span><input inputMode="decimal" autoComplete="off" aria-label={`${heiti}, sentimetrar`} aria-invalid={ogilt} value={t ?? nu} onFocus={(e) => e.target.select()} onChange={(e) => setT(e.target.value)} onBlur={ljuka}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } else if (e.key === "Escape") { e.stopPropagation(); setT(null); } }} />cm</span>
    </label>
  );
}

const lykillEnda = (e: Endi) => e.endi + e.lyklar[0];
/** Mál er opið: hér er rétta talan slegin inn og valið hvað færist svo húsið stemmi við hana. `snert` segir hvort búið er að slá eitthvað inn. */
export function Malform({ malin, maelt, lysa, loka, vistad, snert }: { malin: Malin; maelt: Opidmal; lysa: (k: Ferningur[]) => void; loka: () => void; vistad?: () => void; snert?: RefObject<boolean> }) {
  const { hus, stada, u, vista } = malin, { segja } = useApexc();
  /** Mál sem húsið átti sjálft: þar færast veggir, hurðir og gluggar, aldrei húsgögn. */
  const afHusi = !!maelt.tegund || !!maelt.eigid?.q.afHusi;
  const heiti = maelt.tegund === "op" || maelt.tegund === "butur" ? `${hus.herbergi.find((h) => h.id === maelt.herb)?.heiti ?? "Húsið"}: ${maelt.heiti!.toLowerCase()}` : maelt.heiti ?? "";
  // Auðkennið verður til þegar formið opnast: sé svarið týnt á leiðinni og reynt aftur er þetta áfram sama málið.
  const [id] = useState(() => maelt.eigid?.id ?? nyttId("m")), upphaf = cmTexti(maelt.eigid?.q.m ?? maelt.m);
  const [t, setT] = useState(upphaf), [texti, setTexti] = useState(heiti), [vistar, setVistar] = useState(false), [valinn, setValinn] = useState<string | null | undefined>(), [svar, setSvar] = useState<{ texti: string; samt?: boolean } | null>(null);
  const iGangi = useRef(false);
  const umhv = useMemo(() => (afHusi ? { ...u, innbu: {} } : u), [afHusi, u]);
  /** Línan eins og hún var þegar formið opnaðist, og á hverju hún situr. */
  const [lina] = useState(() => maelt.eigid && stada.mal?.[id] ? stada.mal[id] : festaLinu(umhv, maelt)), [opnud] = useState(() => linaNu(umhv, lina));
  const endar = useMemo(() => (maelt.val ? [] : endarMals({ a: maelt.a, b: maelt.b, fest: lina.fest }, umhv)), [maelt, lina, umhv]);
  const endi = valinn === null ? null : endar.find((e) => lykillEnda(e) === valinn) ?? endar[0] ?? null;
  const slegid = lesaMal(t), lesid = slegid !== null && maelt.val && (slegid < maelt.val.min || slegid > maelt.val.max) ? null : slegid;
  useEffect(() => { lysa(endi?.kassar ?? []); }, [endi, lysa]);
  useEffect(() => () => lysa([]), [lysa]);
  useEffect(() => { if (snert) snert.current = t !== upphaf || texti !== heiti; }, [snert, t, upphaf, texti, heiti]);
  /** Stendur línan enn eins og þegar formið opnaðist? Annars lokast það og sagt er frá. */
  const haldaEdaLoka = useCallback((x: Umhverfi): boolean => {
    const nu = x.stada.mal?.[id];
    if ((maelt.eigid ? nu?.m === maelt.eigid.q.m : !nu) && eins(linaNu(afHusi ? { ...x, innbu: {} } : x, maelt.eigid && nu ? nu : lina), opnud)) return true;
    if (nu || !maelt.eigid) segja(nu && !maelt.eigid ? "Málið er vistað" : BREYTT); // mál sem var tekið út segir til sín sjálft
    loka();
    return false;
  }, [afHusi, lina, opnud, maelt, id, loka, segja]);
  // Breytist húsið undir opnu formi (annað tæki, afturköllun) á það sem stendur hér ekki lengur við.
  useEffect(() => {
    if (!iGangi.current) haldaEdaLoka(u);
  }, [u, haldaEdaLoka]);

  const endaheiti = (e: Endi) => {
    const fram = e.endi === "a" ? maelt.a[e.as * 2] < maelt.b[e.as * 2] : maelt.b[e.as * 2] < maelt.a[e.as * 2], att = ATTIR[Math.round(((((e.as ? (fram ? 0 : 180) : fram ? 270 : 90) - hus.nordur) % 360) + 360) / 45) % 8];
    if (e.hvad === "hlutur") return VORUR[u.innbu[e.lyklar[0]].t].heiti;
    if (e.hvad === "op") return endar.filter((x) => x.op === e.op).length > 1 ? `${OPHEITI[e.op!]} í ${att}` : OPHEITI[e.op!];
    if (e.hvad === "kantur") return `Kanturinn í ${att}`;
    return e.hvad === "utveggur" ? `Útveggurinn í ${att}` : e.handan ? `Veggurinn, ${e.handan} hinum megin` : `Veggurinn í ${att}`;
  };
  /** Vistar málið og færir það sem valið var. Svarið segir hvers vegna það var ekki gert. */
  const reyna = async (m: number): Promise<{ texti: string; samt?: boolean } | null> => {
    if (Math.abs(m - maelt.m) > MEST) return { texti: `Myndin segir ${cmTexti(maelt.m)} cm og þú slóst inn ${cmTexti(m)}. Talan er í sentimetrum.` };
    const x = await malin.ferskt();
    if (!x) return { texti: EKKERT_SAMBAND };
    if (!haldaEdaLoka(x)) return null;
    const b = maelt.val ? { val: { [maelt.val.id]: String(m) } } : leidrettaMal(x, maelt, m, endi, { id, texti: texti.trim(), skrad: new Date().toISOString(), afHusi });
    if (!b) return { texti: "Þetta gengur ekki upp: þá lendir hurð, gluggi eða annar veggur í veginum. Veldu annað sem færist, eða „Ekkert, aðeins talan“." };
    const rask = svar?.samt ? [] : malSemRaskast(x, b, id);
    if (rask.length) return { samt: true, texti: `Þá breytist líka mál sem þú hefur staðfest: ${rasktexti(rask)}.` };
    if (!(await vista(b, x.stada))) return null;
    segja(!maelt.val && !endi ? "Málið er vistað" : endi?.hvad === "hlutur" ? "Hluturinn er færður" : endi?.op || endi?.hvad === "kantur" ? "Opið er fært" : "Veggurinn er færður");
    vistad?.();
    loka();
    return null;
  };
  const senda = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lesid === null || iGangi.current) return;
    iGangi.current = true;
    setVistar(true);
    try { setSvar(await reyna(lesid)); }
    catch { setSvar({ texti: "Þetta vistaðist ekki. Reyndu aftur, eða endurhladdu síðuna." }); }
    finally { iGangi.current = false; setVistar(false); }
  };
  const taka = async () => {
    if (iGangi.current) return;
    iGangi.current = true;
    setVistar(true);
    try { if (await malin.takaUt(id)) loka(); } finally { iGangi.current = false; setVistar(false); }
  };
  return (
    <form className={`${h3.valinn} ${h3.nyttmal}`} aria-label="Nýtt mál" onKeyDown={(e) => { if (e.key === "Escape" && !iGangi.current) loka(); }} onSubmit={senda}>
      <div className={h3.malhaus}>
        <div><strong>{afHusi || maelt.val ? heiti : "Hvað mældist?"}</strong><span>Myndin segir {cmTexti(maelt.m)} cm</span></div>
        <label className={h3.malreitur}><span><input inputMode="decimal" autoComplete="off" aria-label="Rétt mál, sentimetrar" aria-invalid={lesid === null} value={t} autoFocus={typeof matchMedia === "function" && matchMedia("(pointer: fine)").matches} onFocus={(e) => e.target.select()} onChange={(e) => { setT(e.target.value); setSvar(null); }} />cm</span></label>
      </div>
      {maelt.val || afHusi ? null : <input className={h3.malheiti} maxLength={60} aria-label="Heiti málsins, má sleppa" placeholder="Heiti, má sleppa" value={texti} onChange={(e) => setTexti(e.target.value)} />}
      {endar.length ? (
        <fieldset className={h3.faerist}>
          <legend>Hvað á að færast?</legend>
          {[...endar, null].map((x) => <label key={x ? lykillEnda(x) : "ekkert"}><input type="radio" name="h3-endi" checked={x ? !!endi && lykillEnda(endi) === lykillEnda(x) : !endi} onChange={() => { setValinn(x && lykillEnda(x)); setSvar(null); }} />{x ? endaheiti(x) : "Ekkert, aðeins talan"}</label>)}
        </fieldset>
      ) : null}
      {svar ? <p role="alert" className={h3.adgat}>{svar.texti}</p> : null}
      <div className={h3.hnappar}><button type="submit" className={h3.buid} disabled={lesid === null || vistar}><Check size={17} aria-hidden="true" />{svar?.samt ? "Færa samt" : "Vista mál"}</button>{maelt.eigid ? <button type="button" disabled={vistar} onClick={() => void taka()}><Trash2 size={16} aria-hidden="true" />Taka út</button> : null}<button type="button" disabled={vistar} onClick={loka}>Hætta við</button></div>
    </form>
  );
}

/** Öll málin í lista: þau sem notandinn setti inn, lengdir hússins eftir herbergjum og lofthæðin. */
export function Malalisti({ malin: { hus, eigin, lengdir, vista, takaUt }, opna, byrja, ovirkt, nota, dalkar }: { malin: Malin; opna: (q: Opidmal) => void; byrja?: () => void; ovirkt?: boolean; nota?: string; dalkar?: string }) {
  return <>
    {byrja ? (
      <div className={h3.malbyrjun}>
        <p>Ýttu á mál, sláðu inn það sem þú mældir og veldu hvað færist. Húsið lagast eftir því.</p>
        <button type="button" className={`${s.takki} ${s.blar}`} disabled={ovirkt} onClick={byrja}><Ruler size={17} aria-hidden="true" />Draga línu og setja inn mál</button>
      </div>
    ) : null}
    {Object.keys(eigin).length ? <>
      <h3 className={h3.listatitill}>Þín mál</h3>
      <ul className={h3.malalisti}>
        {Object.entries(eigin).map(([id, q], i) => {
          const mynd = bilMilli(q.a, q.b), heiti = q.texti || `Mál ${i + 1}`;
          return (
            <li key={id}>
              <button type="button" disabled={ovirkt} onClick={() => opna({ a: q.a, b: q.b, m: mynd, heiti: q.texti, eigid: { id, q } })}><span><strong>{heiti}</strong>{Math.abs(mynd - q.m) >= 0.005 ? <small>Myndin segir {cmTexti(mynd)} cm</small> : null}</span><b>{cmTexti(q.m)} cm</b></button>
              <button type="button" aria-label={`Taka út: ${heiti}`} onClick={() => void takaUt(id)}><X size={18} aria-hidden="true" /></button>
            </li>
          );
        })}
      </ul>
    </> : null}
    <h3 className={h3.listatitill}>Mál hússins</h3>
    <div className={dalkar}>{[...hus.herbergi, { id: undefined, heiti: "Annað" }].map((h) => ({ h, l: lengdir.filter((q) => q.herb === h.id) })).filter(({ l }) => l.length).map(({ h, l }) => (
      <details key={h.id ?? "annad"} className={h3.herbergismal} open={!!dalkar && typeof matchMedia === "function" && matchMedia("(min-width:901px)").matches}>
        <summary><span>{h.heiti}</span><span>{l.filter((q) => q.tegund === "lengd").map((q) => cmTexti(q.m)).join(" × ")}</span></summary>
        <ul className={h3.malalisti}>{l.map((q) => <li key={q.a.concat(q.b).join()}><button type="button" disabled={ovirkt} onClick={() => opna(q)}><span><strong>{q.heiti}</strong></span><b>{cmTexti(q.m)} cm</b></button></li>)}</ul>
      </details>
    ))}</div>
    <div className={h3.lofthaed}>
      <Malreitur heiti={hus.loft ? "Lofthæð við útvegg" : "Lofthæð"} m={hus.lofthaed} min={LOFT[0]} max={hus.loft ? hus.loft.haed - 0.05 : LOFT[1]} setja={(m) => void vista({ val: { "haed.veggur": String(m) } })} />
      {hus.loft ? <Malreitur heiti="Lofthæð undir mæni" m={hus.loft.haed} min={hus.lofthaed + 0.05} max={LOFT[1]} setja={(m) => void vista({ val: { "haed.maenir": String(m) } })} /> : null}
    </div>
    {nota ? <p className={h3.skyring}>{nota}</p> : null}
  </>;
}
