"use client";

import { useEffect, useId, useState } from "react";
import { athygli, flokka, KERFI, LENGD, MYNSTUR, sameina, TEGUNDIR, upptalning, type Lina, type Sena, type Skrad, type Taeki, type Takkaval, type Tegund } from "./bunadur";
import { herbergisheiti } from "./herbergi";
import s from "./ljos.module.css";
import { Rofi } from "./Stjornbord";

const LINA = "1px solid var(--lina)";
const TAKKI = { minHeight: 48, padding: "0 18px", borderRadius: 24, border: LINA, background: "var(--flotur)", color: "var(--texti)", fontSize: 15, fontWeight: 700, cursor: "pointer" } as const;
const ADAL = { ...TAKKI, background: "var(--gult)", border: "1px solid var(--kveikt)" } as const;
const REITUR = { width: "100%", boxSizing: "border-box", minHeight: 48, borderRadius: 12, border: "1px solid var(--jadar)", background: "var(--flotur)", color: "var(--texti)", padding: "0 12px", fontSize: 16, fontFamily: "inherit" } as const;
const MERKI = { display: "flex", flexDirection: "column", gap: 6, fontSize: 14, color: "var(--daufur)", minWidth: 0 } as const;
type Velja = (t: Takkaval, sena: string) => Promise<void>;
type Innstunga = (id: string, on: boolean) => void;
type Vista = (x: Skrad & { nytt?: boolean }) => Promise<void>;

/** Nýtt tæki, breyting á handskráðu tæki, eða viðbót við tæki sem stöðin þekkir (nafn og tegund koma þá þaðan). */
function Skraning({ lina: opnud, herbergi, vista, loka, formOpid }: { lina?: Lina; herbergi: string[]; vista: Vista; loka: () => void; formOpid: (opid: boolean) => void }) {
  useEffect(() => { formOpid(true); return () => formOpid(false); }, [formOpid]);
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
    <form style={{ display: "flex", flexDirection: "column", gap: 12 }} onSubmit={async (e) => {
      e.preventDefault();
      setVistar(true);
      setVilla("");
      // Aðeins það sem er annað en stöðin segir er geymt, svo breyting í IKEA-appinu skili sér áfram.
      const annad = (k: "herbergi" | "rafhlodugerd") => (g[k].trim() === (stod?.[k] ?? "").trim() ? "" : g[k]);
      try { await vista({ ...g, herbergi: annad("herbergi"), rafhlodugerd: annad("rafhlodugerd"), id, nytt: !lina }); loka(); } catch (x) { setVilla(x instanceof Error ? x.message : "Náði ekki að vista"); setVistar(false); }
    }}>
      {!stod && (
        <>
          <label style={MERKI}>Nafn<input style={REITUR} required maxLength={LENGD.nafn} value={g.nafn} onChange={setja("nafn")} autoFocus /></label>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(0,2fr)", gap: 10 }}>
            <label style={MERKI}>Tegund
              <select style={REITUR} value={g.tegund} onChange={setja("tegund")}>{Object.entries(TEGUNDIR).map(([k, [eitt]]) => <option key={k} value={k}>{eitt}</option>)}</select>
            </label>
            <label style={MERKI}>Kerfi
              <select style={REITUR} value={g.kerfi} onChange={setja("kerfi")}>{[...new Set([...KERFI, g.kerfi])].map((k) => <option key={k}>{k}</option>)}</select>
            </label>
          </div>
        </>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(0,2fr)", gap: 10 }}>
        <label style={MERKI}>Herbergi<input style={REITUR} list={listi} maxLength={LENGD.herbergi} value={g.herbergi} onChange={setja("herbergi")} /></label>
        <label style={MERKI}>Rafhlaða<input style={REITUR} placeholder="2 × AAA" maxLength={LENGD.rafhlodugerd} value={g.rafhlodugerd} onChange={setja("rafhlodugerd")} /></label>
      </div>
      <datalist id={listi}>{herbergi.map((h) => <option key={h} value={h} />)}</datalist>
      <label style={MERKI}>Athugasemd
        <textarea style={{ ...REITUR, padding: 12, minHeight: 76, resize: "vertical" }} maxLength={LENGD.athugasemd} value={g.athugasemd} onChange={setja("athugasemd")} />
      </label>
      {villa && <p role="alert" style={{ margin: 0, color: "var(--villa)", fontSize: 14 }}>{villa}</p>}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" disabled={vistar} style={{ ...ADAL, flex: 1, opacity: vistar ? 0.7 : 1 }}>{vistar ? "Vista…" : "Vista"}</button>
        <button type="button" style={TAKKI} onClick={loka}>Hætta við</button>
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
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {hnappar.map((n) => (
        <fieldset key={n} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <legend style={{ padding: 0, marginBottom: 6, fontSize: 14, fontWeight: 700 }}>{hnappar.length > 1 ? `Takki ${n}` : "Takkinn"}</legend>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
            {takkar.filter((t) => t.n === n).map((t) => {
              const lykill = t.takki + t.mynstur, [ein, onnur] = t.senur, gildi = onnur ? "margar" : ein ? `i:${ein.id}` : "";
              // Það sem gildir á stöðinni sést alltaf, líka sena sem ekki er hægt að velja hér.
              const aukalega = gildi && !senur.some((s) => s.id === gildi);
              return (
                <label key={lykill} style={{ ...MERKI, fontSize: 13.5 }}>{MYNSTUR[t.mynstur]}
                  <select style={{ ...REITUR, minHeight: 44, padding: "0 8px", opacity: vistar === lykill ? 0.6 : 1 }} disabled={Boolean(vistar)} value={gildi} onChange={async (e) => {
                    setVistar(lykill);
                    setVilla("");
                    try { await velja(t, e.target.value); } catch (x) { setVilla(x instanceof Error ? x.message : "Náði ekki að vista"); }
                    setVistar("");
                  }}>
                    <option value="">Ekkert</option>
                    {aukalega && <option value={gildi} disabled>{t.senur.map((s) => s.nafn).join(" og ")}</option>}
                    {senur.map((s) => <option key={s.id} value={s.id}>{s.nafn}</option>)}
                  </select>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      {villa && <p role="alert" style={{ margin: 0, color: "var(--villa)", fontSize: 14 }}>{villa}</p>}
    </div>
  );
}

function Rod({ l, herbergi, vista, eyda, formOpid, senur, velja, innstunga }: { l: Lina; innstunga: Innstunga; senur: Sena[]; velja: Velja; formOpid: (opid: boolean) => void; herbergi: string[]; vista: Vista; eyda: (id: string) => Promise<void> }) {
  const [opid, setOpid] = useState(false);
  const [breytir, setBreytir] = useState(false);
  const [villa, setVilla] = useState("");
  const adGera = athygli(l);
  const upplysingar = [
    ["Gerð", [l.kerfi, l.gerd].filter(Boolean).join(" ")],
    ["Rafhlaða", l.rafhlodugerd],
    ["Stýrir", l.stjornar && (upptalning(l.stjornar) || (l.senur || l.takkar ? "" : "Engu, hún er ekki tengd við neitt ljós"))],
    ["Ræsir", l.takkar ? "" : l.senur?.join("\n")],
    ["Athugasemd", l.athugasemd],
  ].filter(([, v]) => v);
  // Viðbót við tæki sem stöðin þekkir er hægt að hreinsa með því að tæma reitina. Annað má taka af skrá.
  const maEyda = l.handskrad || !l.sest;
  return (
    <li style={{ borderTop: LINA }}>
      <div style={{ display: "flex", alignItems: "center" }}>
      <button aria-expanded={opid} onClick={() => { setOpid(!opid); setBreytir(false); setVilla(""); }}
        style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0, minHeight: 56, padding: "8px 16px", border: 0, background: "transparent", color: "var(--texti)", textAlign: "left", font: "inherit", cursor: "pointer" }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 16, fontWeight: 700, overflowWrap: "anywhere" }}>{l.nafn}</span>
          <span style={{ display: "block", fontSize: 14, color: adGera ? "var(--gulurtexti)" : "var(--daufur)" }}>{adGera || [l.herbergi && herbergisheiti(l.herbergi), l.gerd ?? l.kerfi].filter(Boolean).join(", ")}</span>
        </span>
        {l.rafhlada !== undefined && <span aria-label={`Rafhlaða ${l.rafhlada} prósent`} style={{ fontSize: 14, fontWeight: 700, color: l.rafhlada <= 10 ? "var(--gulurtexti)" : "var(--daufur)", whiteSpace: "nowrap" }}>{l.rafhlada}%</span>}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" style={{ stroke: "var(--daufur)", flexShrink: 0, transform: opid ? "rotate(180deg)" : undefined }}><path d="M5 9l7 7 7-7" /></svg>
      </button>
      {l.kveikt !== undefined && <span style={{ paddingRight: 16 }}><Rofi on={l.kveikt && l.naest !== false} ovirkt={l.naest === false} heiti={`${l.kveikt ? "Slökkva" : "Kveikja"}, ${l.nafn}`} smella={() => innstunga(l.id, !l.kveikt)} /></span>}
      </div>
      {opid && (
        <div style={{ padding: "4px 16px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
          {breytir ? <Skraning lina={l} herbergi={herbergi} vista={vista} formOpid={formOpid} loka={() => setBreytir(false)} /> : (
            <>
              <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "auto minmax(0,1fr)", gap: "6px 14px", fontSize: 14, lineHeight: 1.45 }}>
                {[...(adGera && l.herbergi ? [["Herbergi", herbergisheiti(l.herbergi)]] : []), ...upplysingar].map(([k, v]) => (
                  <div key={k as string} style={{ display: "contents" }}><dt style={{ color: "var(--daufur)" }}>{k}</dt><dd style={{ margin: 0, overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{v}</dd></div>
                ))}
              </dl>
              {l.takkar && <Takkaskipan takkar={l.takkar} senur={senur} velja={velja} />}
              {villa && <p role="alert" style={{ margin: 0, color: "var(--villa)", fontSize: 14 }}>{villa}</p>}
              <div style={{ display: "flex", gap: 8 }}>
                  {l.sest && <button style={{ ...TAKKI, flex: 1 }} onClick={() => setBreytir(true)}>{l.handskrad || l.athugasemd ? "Breyta" : "Bæta við upplýsingum"}</button>}
                  {maEyda && (
                    <button style={{ ...TAKKI, color: "var(--villa)" }} onClick={async () => {
                      if (!confirm(`Taka „${l.nafn}“ af skrá?`)) return;
                      setVilla("");
                      try { await eyda(l.id); } catch (x) { setVilla(x instanceof Error ? x.message : "Náði ekki að eyða"); }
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

/** Flipinn Búnaður: það sem stöðvarnar þekkja og það sem er handskráð, í einum þéttum lista. */
export function Bunadarflipi({ taeki, skrad, olaesileg, formOpid, senur, velja, innstunga, herbergiLjosa, vista, eyda }: { taeki: Taeki[]; skrad: Skrad[]; olaesileg: boolean; formOpid: (opid: boolean) => void; senur: Sena[]; velja: Velja; innstunga: Innstunga; herbergiLjosa: (string | undefined)[]; vista: Vista; eyda: (id: string) => Promise<void> }) {
  const [nytt, setNytt] = useState(false);
  const linur = sameina(taeki, skrad);
  const herbergi = [...new Set([...herbergiLjosa, ...linur.map((l) => l.herbergi)].map((h) => h?.trim()).filter((h): h is string => Boolean(h)))].sort((a, b) => a.localeCompare(b, "is"));
  return (
    <section aria-label="Búnaður" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {olaesileg && <p role="alert" style={{ margin: 0, color: "var(--villa)", fontSize: 14 }}>Búnaðarskráin í heimatölvunni er ólæsileg, svo ekkert vistast fyrr en hún er löguð.</p>}
      {nytt ? (
        <div className={s.mjott} style={{ padding: 16, borderRadius: 20, background: "var(--flotur)", border: LINA }}><Skraning herbergi={herbergi} vista={vista} formOpid={formOpid} loka={() => setNytt(false)} /></div>
      ) : (
        <button className={s.mjott} style={TAKKI} onClick={() => setNytt(true)}>Skrá nýtt tæki</button>
      )}
      <div className={s.flokkar}>
      {flokka(linur).map((f) => (
        <div key={f.tegund}>
          <h2 style={{ margin: "0 0 8px", fontSize: 16, fontWeight: 700 }}>{TEGUNDIR[f.tegund][1]} <span style={{ color: "var(--daufur)", fontWeight: 400 }}>{f.linur.length}</span></h2>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, borderRadius: 20, background: "var(--flotur)", border: LINA, borderTop: 0, overflow: "hidden" }}>
            {f.linur.map((l) => <Rod key={l.id} l={l} herbergi={herbergi} vista={vista} eyda={eyda} formOpid={formOpid} senur={senur} velja={velja} innstunga={innstunga} />)}
          </ul>
        </div>
      ))}
      </div>
      <p style={{ margin: 0, fontSize: 13, color: "var(--daufur)" }}>Fjarstýringar og innstungur koma sjálfar frá stöðvunum. Það sem þú skráir er geymt í heimatölvunni og sést í öllum tengdum símum.</p>
    </section>
  );
}
