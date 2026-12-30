"use client";

/* Fundarblað á sniði verkfundar ÞG (18.12.2026). Agnar fékk fundargerð 86 (15.12.2026) með framvindukorti ÞG, þar sem „10.0 Brunaþéttingar“
 * stóð í 57 %, og bað um að stöðuskýrslan gæti búið til svona blað: „geturðu útfært töfluna okkar þannig að hún getur búið til svona report“.
 *   /kjarni/skraning/skyrsla?fundarblad=1
 * Blaðið er sama talning og stöðuskýrslan (klárað af áætluðum stökum verkum, per hluta deildar), sett upp eins og blað ÞG: hæðakort með
 * Norður / Miðja / Suður, eitt blokk á svæði (6H-S1 …) með Raun, Áætl., Frávik, línum og athugasemd þessa fundar og þess síðasta.
 *   10.3 Brunaþéttingar með raflögnum = flokkurinn Rafmagn. 10.1 og 10.2 (göng og herbergi) eru í EINNI línu: Ajour skráir ekki hvort gat er í
 *   gangi eða herbergi, svo þar verður ekki skipt án þess að búa til gögn.
 * Allt sem ÞG ákveður (aðaláætlun, áætluð framvinda skv. verkáætlun, tölur þeirra til samanburðar, athugasemdir) er breytanlegt og vistast með
 * skýrslunni (skr_skyrslur.gogn.fundarblad); sjálfgefin gildi eru þau úr fundargerð 86. Skráningum er ekki breytt.
 */

import { useMemo } from "react";
import Skjalasnid from "@/app/lib/skjalasnid/Skjalasnid";

/** Talning eins hluta: kl = klárað upp að áætlun, m = áætlað (stök verk), opid = skráð í Ajour en ekki klárað. */
export type FbR = { kl: number; m: number; opid: number };
/** Svæði = hæð + deild. an = allt nema rafmagn (loft, stál, plast, milliloft), raf = rafmagn; hvort um sig með þrjá hluta (N, C, S). */
export type FbSvaedi = { id: string; haed: string; deild: string; an: FbR[]; raf: FbR[] };
/** null = reitur sem notandinn tæmdi (þá kemur sjálfgefna gildið úr fundargerð 86 ekki aftur): lykill sem vantar = sjálfgefið. */
export type FbSv = { timabil?: string; aaetl?: number | null; thg?: number | null; ath?: string; ath_fyrri?: string };
export type FundarGogn = { nr?: number; dags?: string; fyrri_dags?: string; fela_samanburd?: boolean; svaedi?: Record<string, FbSv> };

/** Það sem stóð í fundargerð 86 (verkfundur 15.12.2026, „10.0 Brunaþéttingar“): aðaláætlun og virkir dagar skv. v.3, áætluð framvinda, raun ÞG
 *  og athugasemd þess fundar. Notað þar til annað er slegið inn. */
export const FUNDUR_FYRRI = { nr: 86, dags: "2026-12-15" };
export const SVAEDI_FYRRI: Record<string, { timabil: string; aaetl: number; thg: number; ath_fyrri: string }> = {
  "6H-S1": { timabil: "8.10.25 – 10.6.26 · 176 virkir d.", aaetl: 100, thg: 87, ath_fyrri: "Óbreytt frá síðasta fundi. Ekki verður farið í brunaþéttingar fyrr en leyfi verður gefið frá rafvirkja." },
  "6H-S2": { timabil: "11.6.25 – 19.5.26 · 245 virkir d.", aaetl: 100, thg: 93, ath_fyrri: "Óbreytt frá síðustu fundargerð." },
  "6H-S4": { timabil: "18.3.26 – 27.10.26 · 160 virkir d.", aaetl: 100, thg: 65, ath_fyrri: "Óbreytt - hægt verður að hefja vinnu á hæðinni í vikunni." },
  "6H-S5": { timabil: "6.5.26 – 8.12.26 · 155 virkir d.", aaetl: 100, thg: 63, ath_fyrri: "Óbreytt frá síðasta verkfundi." },
  "5H-S1": { timabil: "20.1.26 – 15.9.26 · 171 virkir d.", aaetl: 100, thg: 65, ath_fyrri: "Óbreytt frá síðasta verkfundi." },
  "5H-S2": { timabil: "30.9.25 – 23.7.26 · 213 virkir d.", aaetl: 100, thg: 77, ath_fyrri: "Óbreytt frá síðasta fundi" },
  "5H-S4": { timabil: "20.7.26 – 2.2.27 · 142 virkir d.", aaetl: 75, thg: 61, ath_fyrri: "Búið er að afhenda pípurum neðri hæða 4.h í S1" },
  "5H-S5": { timabil: "16.9.26 – 16.3.27 · 130 virkir d.", aaetl: 50, thg: 28, ath_fyrri: "Óbreytt frá síðasta verkfundi." },
};

const HLUTAR = ["Norður", "Miðja", "Suður"];
const num = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const pros = (a: number, b: number): number | null => (b > 0 ? Math.round((100 * a) / b) : null);
const dmy = (d: string) => (d ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : "");
const pTexti = (p: number | null) => (p == null ? "–" : `${p}%`);
const fravik = (p: number | null, a: number | null | undefined) => (p == null || a == null ? null : p - a);
const fTexti = (f: number | null) => (f == null ? "–" : `${f > 0 ? "+" : f < 0 ? "−" : ""}${Math.abs(f)}%`);
/** Litur eftir prósentu: rautt (0) um gult að grænu (100), eins og skalinn á kortum ÞG. */
const litur = (p: number | null) => (p == null ? "#e2e8f0" : `hsl(${Math.round(Math.max(0, Math.min(100, p)) * 1.15)} 58% 68%)`);
const samtals = (r: FbR[]): FbR => r.reduce((a, x) => ({ kl: a.kl + x.kl, m: a.m + x.m, opid: a.opid + x.opid }), { kl: 0, m: 0, opid: 0 });
const lagga = (a: FbR[], b: FbR[]): FbR[] => a.map((x, i) => ({ kl: x.kl + b[i].kl, m: x.m + b[i].m, opid: x.opid + b[i].opid }));

/** Næsti þriðjudagur (verkfundir eru vikulega á þriðjudögum), í dag meðtalinn. */
function naestiFundur(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + ((2 - d.getUTCDay() + 7) % 7));
  return d.toISOString().slice(0, 10);
}

/** Texti sem sést í prentun; reiturinn sjálfur er falinn þar (sama aðferð og .sk-prent í stöðuskýrslunni). */
function Reitur({ gildi, placeholder, onChange, breidd, tegund = "text" }: { gildi: string | number | undefined; placeholder?: string; onChange: (v: string) => void; breidd?: number; tegund?: "text" | "number" }) {
  return (
    <>
      <input className="fb-in" type={tegund} inputMode={tegund === "number" ? "numeric" : undefined} value={gildi ?? ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} style={breidd ? { width: breidd } : undefined} />
      <span className="fb-prent">{gildi === undefined || gildi === "" ? placeholder || "" : gildi}</span>
    </>
  );
}

function Haedarkort({ haed, svaedi }: { haed: string; svaedi: FbSvaedi[] }) {
  const d = (id: string) => svaedi.find((s) => s.id === `${haed}-${id}`);
  const dalkar: (string | null)[] = ["S1", "S2", null, "S4", "S5"];
  return (
    <div className="fb-kort">
      <h3 className="sn-h3">{haed.replace("H", ". hæð")}</h3>
      <div className="fb-rist">
        <div className="fb-rist-r fb-rist-hr">
          <span />
          {dalkar.map((c, i) => <span key={i} className="fb-rist-h">{c || ""}</span>)}
        </div>
        {HLUTAR.map((h, hi) => (
          <div className="fb-rist-r" key={h}>
            <span className="fb-rist-l">{h}</span>
            {dalkar.map((c, i) => {
              if (!c) return <span key={i} className="fb-tomt" aria-hidden="true" />;
              const s = d(c), p = s ? pros(s.an[hi].kl + s.raf[hi].kl, s.an[hi].m + s.raf[hi].m) : null;
              return <span key={i} className="fb-reitur" style={{ background: litur(p) }} title={s ? `${s.id} · ${h}: ${num(s.an[hi].kl + s.raf[hi].kl)} af ${num(s.an[hi].m + s.raf[hi].m)}` : ""}>{pTexti(p)}</span>;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Fundarblad({ svaedi, gogn, onBreyta, onVista, onTilBaka, ovistad, villa, golf, alag, tolurTil }: {
  svaedi: FbSvaedi[]; gogn: FundarGogn | undefined; onBreyta: (g: FundarGogn) => void; onVista: () => void; onTilBaka: () => void;
  ovistad: boolean; villa: string; golf: { kl: number; m: number } | null; alag: number; tolurTil: string;
}) {
  const g = gogn || {};
  const nr = g.nr ?? FUNDUR_FYRRI.nr + 1, dags = g.dags ?? naestiFundur(), fyrriDags = g.fyrri_dags ?? FUNDUR_FYRRI.dags;
  const sv = (id: string) => {
    const f = SVAEDI_FYRRI[id], b = g.svaedi?.[id];
    return {
      timabil: b && "timabil" in b ? b.timabil ?? "" : f?.timabil ?? "",
      aaetl: b && "aaetl" in b ? b.aaetl ?? null : f?.aaetl ?? null,
      thg: b && "thg" in b ? b.thg ?? null : f?.thg ?? null,
      ath: b?.ath ?? "",
      ath_fyrri: b && "ath_fyrri" in b ? b.ath_fyrri ?? "" : f?.ath_fyrri ?? "",
    };
  };
  const setSv = (id: string, b: FbSv) => onBreyta({ ...g, svaedi: { ...(g.svaedi || {}), [id]: { ...(g.svaedi?.[id] || {}), ...b } } });
  const tala = (v: string): number | null => { if (v.trim() === "") return null; const n = Number(v.replace(",", ".")); return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : null; };
  const synaSamanburd = !g.fela_samanburd;

  const blokkir = useMemo(() => svaedi.map((s) => {
    const alls = lagga(s.an, s.raf), t = samtals(alls), an = samtals(s.an), raf = samtals(s.raf);
    return { s, alls, t, an, raf, p: pros(t.kl, t.m) };
  }), [svaedi]);
  const heild = blokkir.reduce((a, b) => ({ kl: a.kl + b.t.kl, m: a.m + b.t.m, opid: a.opid + b.t.opid }), { kl: 0, m: 0, opid: 0 });
  const pHeild = pros(heild.kl, heild.m);
  const aaetlHeild = (() => { let v = 0, w = 0; for (const b of blokkir) { const a = sv(b.s.id).aaetl; if (a != null && b.t.m > 0) { v += a * b.t.m; w += b.t.m; } } return w ? Math.round(v / w) : null; })();
  const linur = blokkir.flatMap((b) => [pros(b.an.kl, b.an.m), pros(b.raf.kl, b.raf.m)]);
  const eftirAaetlun = blokkir.filter((b) => { const a = sv(b.s.id).aaetl; return a != null && b.p != null && b.p < a; }).length;
  const aldur = tolurTil ? Math.floor((Date.now() - Date.parse(`${tolurTil}T12:00:00Z`)) / 86400000) : null;

  // Prentunin fer í Skjalasnið (app/lib/skjalasnid): haus sniðsins ber sömu orð og .fb-haus á skjánum, sem er falinn í prentun.
  // sn-hopur er umgjörð sem er aðeins til í prentun (kort); á skjá hleypir hún efninu óbreyttu í gegn.
  return (
    <div className="fb">
      <Skjalasnid snid="a4-langs" yfirskrift="Fundarblað" titill={<>Framvinda verkþátta · {dmy(dags)}</>} pilla={dmy(dags)} haegri={<><b>NLSH · Meðferðarkjarni 5. og 6. hæð</b><span>Brunahólf ehf.</span></>}>
      <div className="fb-stika fb-skjar">
        <button type="button" onClick={onTilBaka}>← Stöðuskýrslan</button>
        <span>{ovistad ? "Óvistaðar breytingar" : "Vistað"}</span>
        <button type="button" onClick={onVista} disabled={!ovistad}>Vista</button>
        <label>Fundur nr. <input type="number" value={nr} onChange={(e) => onBreyta({ ...g, nr: Number(e.target.value) || undefined })} style={{ width: 64 }} /></label>
        <label>Dags. <input type="date" value={dags} onChange={(e) => onBreyta({ ...g, dags: e.target.value || undefined })} /></label>
        <label>Síðasti fundur <input type="date" value={fyrriDags} onChange={(e) => onBreyta({ ...g, fyrri_dags: e.target.value || undefined })} /></label>
        <label><input type="checkbox" checked={synaSamanburd} onChange={(e) => onBreyta({ ...g, fela_samanburd: !e.target.checked })} /> Sýna tölur ÞG til samanburðar</label>
        <button type="button" onClick={() => window.print()}>Prenta / PDF</button>
        {villa && <em>Villa: {villa}</em>}
      </div>

      {aldur != null && aldur > 4 && (
        <div className="fb-vidv fb-skjar" role="note">Nýjasta klárað verk í þessum gögnum er frá {dmy(tolurTil)} ({aldur} dögum). Stöðuskýrslan les skráningar sem eru fluttar inn úr Ajour, svo blaðið er ekki nýrra en síðasti innflutningur. Flytja þarf NLSH inn aftur áður en blaðið fer á fund.</div>
      )}

      <header className="fb-haus">
        <h1>Framvinda verkþátta · {dmy(dags)}</h1>
        <span>NLSH · Meðferðarkjarni 5. og 6. hæð · Brunahólf ehf.</span>
      </header>

      <div className="sn-hopur sn-kort fb-yfir">
      <div className="fb-titill">
        <div className="sn-kh">
          <h2>10.0 Brunaþéttingar</h2>
          <small>{blokkir.length} svæði · {linur.length} verkliðir · á eftir áætlun á {eftirAaetlun} af {blokkir.length} svæðum{tolurTil ? ` · staða skráninga til ${dmy(tolurTil)}` : ""}</small>
        </div>
        <div className="fb-stor">
          <b style={{ color: pHeild != null && pHeild >= 95 ? "#15803d" : pHeild != null && pHeild >= 75 ? "#a16207" : "#b91c1c" }}>{pTexti(pHeild)}</b>
          <small>áætlað {aaetlHeild == null ? "–" : `${aaetlHeild}%`} · frávik {fTexti(fravik(pHeild, aaetlHeild))}</small>
        </div>
      </div>
      <div className="fb-strik" aria-hidden="true">
        <i style={{ width: `${pHeild ?? 0}%`, background: litur(pHeild) }} />
        {aaetlHeild != null && <u style={{ left: `${aaetlHeild}%` }} />}
      </div>

      <div className="fb-kortin">
        <Haedarkort haed="6H" svaedi={svaedi} />
        <Haedarkort haed="5H" svaedi={svaedi} />
      </div>
      <div className="fb-skyring">
        <span className="fb-kvardi" aria-hidden="true" />
        <span>0% – 100% · tölur á korti = raunframvinda hluta deildar (Norður / Miðja / Suður) · deildir frá vinstri: S1, S2, (miðja hússins), S4, S5</span>
      </div>

      </div>

      <div className="sn-hopur sn-kort fb-svaedin">
      <h2 className="fb-h2 sn-kh">Staða og athugasemdir eftir svæðum</h2>
      {blokkir.map(({ s, alls, an, raf, p }) => {
        const v = sv(s.id), f = fravik(p, v.aaetl), pa = pros(an.kl, an.m), pr = pros(raf.kl, raf.m);
        return (
          <section className="fb-sv" key={s.id}>
            <div className="fb-sv-haus">
              <b className="fb-id">{s.id}</b>
              <span className="fb-tim">Aðaláætlun <Reitur gildi={v.timabil || undefined} placeholder="dagsetningar" onChange={(x) => setSv(s.id, { timabil: x })} breidd={210} /></span>
              <span>Raun <b className="fb-p" style={{ background: litur(p) }}>{pTexti(p)}</b></span>
              <span>Áætl. <Reitur gildi={v.aaetl ?? undefined} placeholder="–" tegund="number" breidd={54} onChange={(x) => setSv(s.id, { aaetl: tala(x) })} />{v.aaetl != null && <i className="fb-pr">%</i>}</span>
              <span>Frávik <b className={`fb-fr${f != null && f < 0 ? " ne" : ""}`}>{fTexti(f)}</b></span>
              {synaSamanburd && <span className="fb-thg">ÞG skráði <Reitur gildi={v.thg ?? undefined} placeholder="–" tegund="number" breidd={54} onChange={(x) => setSv(s.id, { thg: tala(x) })} />{v.thg != null && <i className="fb-pr">%</i>}{v.thg != null && p != null && <i className="fb-mism"> (okkar {p - v.thg > 0 ? "+" : p - v.thg < 0 ? "−" : ""}{Math.abs(p - v.thg)})</i>}</span>}
            </div>
            <div className="fb-sv-lik">
              <table className="fb-t sn-tafla">
                <thead><tr><th>Nr.</th><th>Verkliður</th>{HLUTAR.map((h) => <th key={h} className="n">{h}</th>)}<th className="n">Alls</th></tr></thead>
                <tbody>
                  <tr className="fb-hv"><td /><td>Framvinda eftir svæðum</td>{alls.map((r, i) => <td key={i} className="n" style={{ background: litur(pros(r.kl, r.m)) }}><b>{pTexti(pros(r.kl, r.m))}</b></td>)}<td className="n" style={{ background: litur(p) }}><b>{pTexti(p)}</b></td></tr>
                  <tr><td>10.1–10.2</td><td><span className="fb-nrs">10.1–10.2 </span>Brunaþétting í göngum og herbergjum</td>{s.an.map((r, i) => <td key={i} className="n"><b>{pTexti(pros(r.kl, r.m))}</b><small>{num(r.kl)}/{num(r.m)}{r.opid ? ` · ${num(r.opid)} opin` : ""}</small></td>)}<td className="n"><b>{pTexti(pa)}</b><small>{num(an.kl)}/{num(an.m)}{an.opid ? ` · ${num(an.opid)} opin` : ""}</small></td></tr>
                  <tr><td>10.3</td><td><span className="fb-nrs">10.3 </span>Brunaþéttingar með raflögnum</td>{s.raf.map((r, i) => <td key={i} className="n"><b>{pTexti(pros(r.kl, r.m))}</b><small>{num(r.kl)}/{num(r.m)}{r.opid ? ` · ${num(r.opid)} opin` : ""}</small></td>)}<td className="n"><b>{pTexti(pr)}</b><small>{num(raf.kl)}/{num(raf.m)}{raf.opid ? ` · ${num(raf.opid)} opin` : ""}</small></td></tr>
                </tbody>
              </table>
              <div className="fb-ath">
                <div>
                  <h4>Athugasemdir – fundur {dmy(dags)}</h4>
                  <textarea className="fb-in" rows={3} value={v.ath} placeholder="Athugasemd þessa fundar" onChange={(e) => setSv(s.id, { ath: e.target.value })} />
                  <p className="fb-prent">{v.ath || "Engin athugasemd."}</p>
                </div>
                <div>
                  <h4>Athugasemdir síðasta fundar ({dmy(fyrriDags)})</h4>
                  <textarea className="fb-in" rows={3} value={v.ath_fyrri} placeholder="Athugasemd síðasta fundar" onChange={(e) => setSv(s.id, { ath_fyrri: e.target.value })} />
                  <p className="fb-prent">{v.ath_fyrri || "–"}</p>
                </div>
              </div>
            </div>
          </section>
        );
      })}
      </div>

      <p className="fb-nedan">
        Raun = klárað af áætluðum stökum verkum í Ajour, sama talning og í stöðuskýrslunni; áætlunin ber {alag} % álag. Undir prósentunni stendur klárað/áætlað; „opin“ eru færslur sem eru skráðar í Ajour en ekki merktar kláraðar.
        10.3 er flokkurinn Rafmagn. 10.1 og 10.2 (göng og herbergi) eru í einni línu af því að Ajour skráir ekki hvort gat er í gangi eða herbergi.
        Áætl. er framvinda skv. verkáætlun ÞG (v.3) á svæðinu. Gólf 5. hæðar (milliloft sem unnin eru neðan frá á 4. hæð{golf ? `, ${num(golf.kl)} af ${num(golf.m)} lokið` : ""}) er ekki með.
        {tolurTil ? ` Staða skráninga í Ajour til og með ${dmy(tolurTil)}.` : ""}
      </p>
      </Skjalasnid>
    </div>
  );
}
