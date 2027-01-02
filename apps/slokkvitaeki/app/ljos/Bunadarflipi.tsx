"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { athygli, flokka, KERFI, LENGD, MYNSTUR, sameina, TEGUNDIR, upptalning, type Lina, type Sena, type Skrad, type Taeki, type Takkaval, type Tegund } from "./bunadur";
import { herbergisheiti } from "./herbergi";
import { LENGD_NAFNS } from "./stemning";
import { Rofi } from "./Stjornbord";
import { Takn } from "./Takn";
import b from "./bunadur.module.css";
import s from "./ljos.module.css";

type Velja = (t: Takkaval, sena: string) => Promise<void>;
type Innstunga = (id: string, on: boolean) => void;
type Vista = (x: Skrad & { nytt?: boolean }) => Promise<void>;
type Nefna = (id: string, nafn: string) => Promise<void>;
/** Tækið sem á að opna. Nýr hlutur í hvert sinn, svo sama tækið opnist líka tvisvar í röð. */
export type Opna = { id: string };
const Villa = ({ texti }: { texti: string }) => (texti ? <p role="alert" className={s.villa}>{texti}</p> : null);
const skilabod = (x: unknown, annars: string) => (x instanceof Error ? x.message : annars);

/** Nýtt tæki, breyting á handskráðu tæki, eða viðbót við tæki sem stöðin þekkir (nafn og tegund koma þá þaðan). */
function Skraning({ lina: opnud, herbergi, vista, nefna, loka }: { lina?: Lina; herbergi: string[]; vista: Vista; nefna?: Nefna; loka: () => void }) {
  // Formið heldur sig við tækið eins og það var þegar opnað var, þó listinn uppfærist á meðan.
  const [{ lina, id }] = useState(() => ({ lina: opnud, id: opnud?.id ?? `m:${crypto.randomUUID()}` }));
  const stod = lina?.fraStod;
  const [g, setG] = useState({
    nafn: lina?.nafn ?? "", tegund: lina?.tegund ?? ("fjarstyring" as Tegund), kerfi: lina?.kerfi ?? "IKEA",
    herbergi: lina?.herbergi ?? "", rafhlodugerd: lina?.rafhlodugerd ?? "", athugasemd: lina?.athugasemd ?? "",
  });
  const [vistar, setVistar] = useState(false);
  const [villa, setVilla] = useState("");
  const listi = useId();
  const setja = (k: keyof typeof g) => (e: { target: { value: string } }) => setG({ ...g, [k]: e.target.value });
  return (
    <form className={b.form} onSubmit={async (e) => {
      e.preventDefault();
      setVistar(true);
      setVilla("");
      // Aðeins það sem er annað en stöðin segir er geymt, svo breyting í IKEA-appinu skili sér áfram.
      const annad = (k: "herbergi" | "rafhlodugerd") => (g[k].trim() === (stod?.[k] ?? "").trim() ? "" : g[k]);
      try {
        if (stod && nefna && g.nafn.trim() !== stod.nafn) await nefna(id, g.nafn.trim());
        await vista({ ...g, herbergi: annad("herbergi"), rafhlodugerd: annad("rafhlodugerd"), nafn: stod ? stod.nafn : g.nafn, id, nytt: !lina });
        loka();
      } catch (x) { setVilla(skilabod(x, "Náði ekki að vista")); setVistar(false); }
    }}>
      {(!stod || nefna) && <label className={s.merki}>Nafn<input className={s.reitur} required={!stod} maxLength={stod ? LENGD_NAFNS : LENGD.nafn} value={g.nafn} onChange={setja("nafn")} autoFocus /></label>}
      {!stod && (
        <>
          <div className={b.tvo}>
            <label className={s.merki}>Tegund
              <select className={s.reitur} value={g.tegund} onChange={setja("tegund")}>{Object.entries(TEGUNDIR).map(([k, [eitt]]) => <option key={k} value={k}>{eitt}</option>)}</select>
            </label>
            <label className={s.merki}>Kerfi
              <select className={s.reitur} value={g.kerfi} onChange={setja("kerfi")}>{[...new Set([...KERFI, g.kerfi])].map((k) => <option key={k}>{k}</option>)}</select>
            </label>
          </div>
        </>
      )}
      <div className={b.tvo}>
        <label className={s.merki}>Herbergi<input className={s.reitur} list={listi} maxLength={LENGD.herbergi} value={g.herbergi} onChange={setja("herbergi")} /></label>
        <label className={s.merki}>Rafhlaða<input className={s.reitur} placeholder="2 × AAA" maxLength={LENGD.rafhlodugerd} value={g.rafhlodugerd} onChange={setja("rafhlodugerd")} /></label>
      </div>
      <datalist id={listi}>{herbergi.map((h) => <option key={h} value={h} />)}</datalist>
      <label className={s.merki}>Athugasemd<textarea className={s.reitur} maxLength={LENGD.athugasemd} value={g.athugasemd} onChange={setja("athugasemd")} /></label>
      <Villa texti={villa} />
      <div className={s.takkarod}>
        <button type="submit" className={s.adal} disabled={vistar}>{vistar ? "Vista…" : "Vista"}</button>
        <button type="button" className={s.takki} onClick={loka}>Hætta við</button>
      </div>
    </form>
  );
}

/** Hvað hver hnappur á flýtitakka gerir. Vistast á stöðinni sjálfri, svo hann virkar þó slökkt sé á tölvunni. */
export function Takkaskipan({ takkar, senur, velja }: { takkar: Takkaval[]; senur: Sena[]; velja: Velja }) {
  const [vistar, setVistar] = useState("");
  const [villa, setVilla] = useState("");
  const hnappar = [...new Set(takkar.map((t) => t.n))];
  return (
    <>
      {hnappar.map((n) => (
        <fieldset key={n} className={b.hnappur}>
          <legend>{hnappar.length > 1 ? `Takki ${n}` : "Takkinn"}</legend>
          {takkar.filter((t) => t.n === n).map((t) => {
            const lykill = t.takki + t.mynstur, [ein, onnur] = t.senur, gildi = onnur ? "margar" : ein ? `i:${ein.id}` : "";
            // Það sem gildir á stöðinni sést alltaf, líka sena sem ekki er hægt að velja hér.
            const aukalega = gildi && !senur.some((x) => x.id === gildi);
            return (
              <label key={lykill} className={s.merki}>{MYNSTUR[t.mynstur]}
                <select className={s.reitur} disabled={Boolean(vistar)} value={gildi} onChange={async (e) => {
                  setVistar(lykill);
                  setVilla("");
                  try { await velja(t, e.target.value); } catch (x) { setVilla(skilabod(x, "Náði ekki að vista")); }
                  setVistar("");
                }}>
                  <option value="">Ekkert</option>
                  {aukalega && <option value={gildi} disabled>{t.senur.map((x) => x.nafn).join(" og ")}</option>}
                  {senur.map((x) => <option key={x.id} value={x.id}>{x.nafn}</option>)}
                </select>
              </label>
            );
          })}
        </fieldset>
      ))}
      <Villa texti={villa} />
    </>
  );
}

function Rod({ l, opna, hringrofi, nefna, herbergi, vista, eyda, senur, velja, innstunga }: { l: Lina; opna?: Opna; hringrofi?: ReactNode; nefna?: Nefna; innstunga: Innstunga; senur: Sena[]; velja: Velja; herbergi: string[]; vista: Vista; eyda: (id: string) => Promise<void> }) {
  const [opid, setOpid] = useState(false);
  const [breytir, setBreytir] = useState(false);
  const [villa, setVilla] = useState("");
  const lina = useRef<HTMLLIElement>(null);
  // Ýtt var á rofann á teikningunni: línan hans opnast efst í listanum.
  useEffect(() => { if (opna?.id !== l.id) return; setOpid(true); setBreytir(false); lina.current?.scrollIntoView({ block: "center" }); }, [opna, l.id]);
  const adGera = athygli(l);
  const upplysingar = [
    ["Herbergi", adGera && l.herbergi && herbergisheiti(l.herbergi)],
    ["Gerð", l.gerd?.startsWith(l.kerfi) ? l.gerd : [l.kerfi, l.gerd].filter(Boolean).join(" ")],
    ["Rafhlaða", l.rafhlodugerd],
    ["Stýrir", l.stjornar && (upptalning(l.stjornar) || (l.senur || l.takkar ? "" : "Engu, hún er ekki tengd við neitt ljós"))],
    ["Ræsir", l.takkar ? "" : l.senur?.join("\n")],
    ["Athugasemd", l.athugasemd],
  ].filter(([, v]) => v) as [string, string][];
  // Viðbót við tæki sem stöðin þekkir er hægt að hreinsa með því að tæma reitina. Annað má taka af skrá.
  const maEyda = l.handskrad || !l.sest;
  return (
    <li ref={lina}>
      <div className={b.rod}>
        <button type="button" aria-expanded={opid} onClick={() => { setOpid(!opid); setBreytir(false); setVilla(""); }}>
          <span><b>{l.nafn}</b><small data-athygli={Boolean(adGera)}>{adGera || [l.herbergi && herbergisheiti(l.herbergi), l.gerd ?? l.kerfi].filter(Boolean).join(", ")}</small></span>
          {l.rafhlada !== undefined && <span aria-label={`Rafhlaða ${l.rafhlada} prósent`} className={b.rafhlada} data-athygli={l.rafhlada <= 10}>{l.rafhlada}%</span>}
          <Takn n="or" />
        </button>
        {l.kveikt !== undefined && <Rofi on={l.kveikt && l.naest !== false} ovirkt={l.naest === false} heiti={l.nafn} smella={() => innstunga(l.id, !l.kveikt)} />}
      </div>
      {opid && (
        <div className={b.nanar}>
          {breytir ? <Skraning lina={l} herbergi={herbergi} vista={vista} nefna={nefna} loka={() => setBreytir(false)} /> : (
            <>
              <dl>{upplysingar.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              {l.hringrofi && hringrofi}
              {l.takkar && <Takkaskipan takkar={l.takkar} senur={senur} velja={velja} />}
              <Villa texti={villa} />
              <div className={s.takkarod}>
                {l.sest && <button type="button" className={s.takki} onClick={() => setBreytir(true)}>{l.handskrad || l.athugasemd ? "Breyta" : nefna ? "Breyta nafni og upplýsingum" : "Bæta við upplýsingum"}</button>}
                {maEyda && (
                  <button type="button" className={s.takki} onClick={async () => {
                    if (!confirm(`Taka „${l.nafn}“ af skrá?`)) return;
                    setVilla("");
                    try { await eyda(l.id); } catch (x) { setVilla(skilabod(x, "Náði ekki að eyða")); }
                  }}>Taka af skrá</button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </li>
  );
}

/** Það sem stöðvarnar þekkja og það sem er handskráð, í einum þéttum lista. */
export function Bunadarflipi({ taeki, skrad, olaesileg, senur, velja, innstunga, herbergiLjosa, vista, eyda, opna, hringrofi, nefna }: { opna?: Opna; /** stillingar Hue-rofans */ hringrofi?: ReactNode; /** vantar ef brúin kann ekki að geyma nöfn */ nefna?: Nefna; taeki: Taeki[]; skrad: Skrad[]; olaesileg: boolean; senur: Sena[]; velja: Velja; innstunga: Innstunga; herbergiLjosa: (string | undefined)[]; vista: Vista; eyda: (id: string) => Promise<void> }) {
  const [nytt, setNytt] = useState(false);
  const linur = sameina(taeki, skrad);
  const herbergi = [...new Set([...herbergiLjosa, ...linur.map((l) => l.herbergi)].map((h) => h?.trim()).filter((h): h is string => Boolean(h)))].sort((x, y) => x.localeCompare(y, "is"));
  return (
    <div className={b.listinn}>
      {olaesileg && <p role="alert" className={s.villa}>Búnaðarskráin í heimatölvunni er ólæsileg, svo ekkert vistast fyrr en hún er löguð.</p>}
      {flokka(linur).map((f) => (
        <div key={f.tegund}>
          <h3>{TEGUNDIR[f.tegund][1]}</h3>
          <ul>{f.linur.map((l) => <Rod key={l.id} l={l} opna={opna} hringrofi={hringrofi} nefna={nefna} herbergi={herbergi} vista={vista} eyda={eyda} senur={senur} velja={velja} innstunga={innstunga} />)}</ul>
        </div>
      ))}
      {nytt ? <div><h3>Nýtt tæki</h3><Skraning herbergi={herbergi} vista={vista} loka={() => setNytt(false)} /></div> : <button type="button" className={s.takki} onClick={() => setNytt(true)}>Skrá nýtt tæki</button>}
    </div>
  );
}
