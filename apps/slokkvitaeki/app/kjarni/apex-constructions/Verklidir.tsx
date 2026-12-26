"use client";

import { ChevronDown, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Kafli, Reitur, TalaReitur, Texti } from "./hlutar";
import { lesaBord, munurTeikningar, nyttATeikningu, teknirUt, type Munur, type NyLina } from "./lib/gagnalag";
import type { Eining, LidStada, Uppskrift, UppskriftLina } from "./lib/gerdir";
import { beraSamanValkosti, type LidurUt } from "./lib/reikna";
import { EININGAR, kr, krUm, magnTexti, tala } from "./lib/tolur";
import { useApexc } from "./samhengi";
import s from "./apexc.module.css";

export default function Verklidir() {
  const { n, verk, lidir, breyta, baeta, segja, hluti, lykill } = useApexc();
  const hlutar = useMemo(() => [...new Set(n.lidir.map((l) => l.lidur.hluti))], [n.lidir]);
  const [opnir, setOpnir] = useState<Set<string>>(() => new Set([hluti && hlutar.includes(hluti) ? hluti : hlutar[0]]));
  const [opinn, setOpinn] = useState<string | null>(null);
  const [munur, setMunur] = useState<{ breytt: Munur[]; nytt: { lina: NyLina; velt: boolean; adur: boolean }[] } | null>(null);
  const [vinnur, setVinnur] = useState(false);
  const [nyr, setNyr] = useState(false);

  const saekja = async () => {
    setVinnur(true);
    try {
      const [{ maelingar }, ut] = await Promise.all([lesaBord(verk.bord_id!), teknirUt(lykill, verk.id)]);
      const breytt = munurTeikningar(lidir, maelingar);
      const nytt = nyttATeikningu(verk.id, maelingar, new Set(lidir.flatMap((l) => (l.lykill ? [l.lykill] : [])))).map((lina) => {
        const adur = !!lina.lykill && ut.has(lina.lykill);
        return { lina, velt: !adur, adur };
      });
      setMunur(breytt.length || nytt.length ? { breytt, nytt } : null);
      if (!breytt.length && !nytt.length) segja(maelingar.length ? "Magnið er eins og á teikningunni" : "Teikningin gefur ekkert magn. Er hún í hamnum „Hús og breytingar“?", !maelingar.length);
    } catch (e) {
      segja((e as Error).message, true);
    }
    setVinnur(false);
  };
  const uppfaera = async () => {
    setVinnur(true);
    const fell: string[] = [], nyir = munur!.nytt.filter((x) => x.velt), alls = munur!.breytt.length + nyir.length;
    for (const m of munur!.breytt) if (!(await breyta("lidir", m.lidur.id, { magn_teikning: m.nu }))) fell.push(m.lidur.heiti);
    for (const { lina } of nyir) if (!(await baeta("lidir", lina))) fell.push(lina.heiti);
    setVinnur(false);
    setMunur(null);
    setOpnir((o) => new Set([...o, ...nyir.map((x) => x.lina.hluti)]));
    if (fell.length) segja(`${alls - fell.length} af ${alls} liðum uppfærðir. Þetta vistaðist ekki: ${fell.join(", ")}. Reyndu „Uppfæra úr teikningu“ aftur.`, true);
    else segja(`${alls} ${alls === 1 ? "liður uppfærður" : "liðir uppfærðir"} úr teikningunni`);
  };

  return (
    <>
      <div className={s.rod}>
        <p className={s.mjukt} style={{ flex: "1 1 220px" }}>Ýttu á lið til að sjá efnið, breyta magni eða skipta um útfærslu.</p>
        {verk.bord_id ? <button type="button" className={s.takki} disabled={vinnur} onClick={saekja}><RefreshCw size={17} aria-hidden="true" />{vinnur ? "Les teikninguna …" : "Uppfæra úr teikningu"}</button> : null}
        <button type="button" className={s.takki} onClick={() => setNyr((x) => !x)} aria-expanded={nyr}><Plus size={17} aria-hidden="true" />Nýr liður</button>
      </div>

      {munur ? (
        <Kafli titill="Teikningin hefur breyst">
          <ul className={s.listi}>
            {munur.breytt.map((m) => (
              <li key={m.lidur.id}>
                <span className={s.sterkt}>{m.lidur.hluti}: {m.lidur.heiti}</span>
                <span>{m.adur == null ? "ekkert" : magnTexti(m.adur, m.lidur.eining)} → {magnTexti(m.nu, m.lidur.eining)}</span>
                {m.lidur.magn_hand != null ? <span className={s.merkimidi}>þín tala ræður áfram</span> : null}
              </li>
            ))}
            {munur.nytt.map((x, i) => (
              <li key={`n${i}`}>
                <label className={s.hak} style={{ flex: "1 1 220px" }}>
                  <input type="checkbox" checked={x.velt} onChange={(e) => setMunur({ ...munur, nytt: munur.nytt.map((y, j) => (j === i ? { ...y, velt: e.target.checked } : y)) })} />
                  <span className={s.sterkt}>{x.lina.hluti}: {x.lina.heiti}</span>
                </label>
                <span>{x.lina.magn_teikning != null ? magnTexti(x.lina.magn_teikning, x.lina.eining) : ""}</span>
                <span className={`${s.merkimidi} ${x.adur ? "" : s.mGraent}`}>{x.adur ? "þú tókst þetta út" : "nýtt á teikningunni"}</span>
              </li>
            ))}
          </ul>
          <div className={`${s.kortEfni} ${s.rod}`}>
            <button type="button" className={`${s.takki} ${s.blar}`} disabled={vinnur || !(munur.breytt.length + munur.nytt.filter((x) => x.velt).length)} onClick={uppfaera}>{vinnur ? "Vista …" : "Taka þetta inn"}</button>
            <button type="button" className={s.takki} onClick={() => setMunur(null)}>Hætta við</button>
          </div>
        </Kafli>
      ) : null}
      {nyr ? <NyrLidur hlutar={hlutar} buid={(id, h) => { setNyr(false); setOpnir((o) => new Set(o).add(h)); setOpinn(id); }} haetta={() => setNyr(false)} /> : null}

      {hlutar.map((h) => {
        const rodir = n.lidir.filter((l) => l.lidur.hluti === h), alls = rodir.reduce((a, l) => a + (l.alls ?? 0), 0), opid = opnir.has(h);
        return (
          <section key={h} className={s.kort}>
            <button type="button" className={s.kaflahaus} aria-expanded={opid} onClick={() => setOpnir((o) => { const x = new Set(o); if (!x.delete(h)) x.add(h); return x; })}>
              <h2>{h}</h2>
              <span className={s.sterkt}>{alls ? krUm(alls) : ""}</span>
              <ChevronDown size={20} aria-hidden="true" />
            </button>
            {opid ? rodir.map((l) => (
              <div key={l.lidur.id}>
                <LidurRod l={l} opinn={opinn === l.lidur.id} opna={() => setOpinn(opinn === l.lidur.id ? null : l.lidur.id)} />
                {opinn === l.lidur.id ? <LidurOpinn l={l} /> : null}
              </div>
            )) : null}
          </section>
        );
      })}
    </>
  );
}

function LidurRod({ l, opinn, opna }: { l: LidurUt; opinn: boolean; opna: () => void }) {
  const { lidur, uppskrift } = l;
  const verdVantar = l.vantar.some((v) => v.startsWith("verð"));
  return (
    <button type="button" className={s.lidur} aria-expanded={opinn} onClick={opna}>
      <span className={s.rod} style={{ gap: "3px 8px" }}>
        <span className={s.sterkt}>{lidur.heiti}</span>
        {lidur.stada === "bidur" ? <span className={`${s.merkimidi} ${s.mBlatt}`}>{lidur.ath || "bíður"}</span> : null}
        {lidur.stada === "slokktur" ? <span className={s.merkimidi}>ekki með</span> : null}
        {lidur.stada === "virkur" && uppskrift && !uppskrift.stadfest && lidur.fost_upphaed == null ? <span className={`${s.merkimidi} ${s.mGult}`}>óstaðfest útfærsla</span> : null}
      </span>
      <span className={`${s.haegri} ${s.magn}`}>{l.magn != null ? magnTexti(l.magn, lidur.eining) : ""}{lidur.magn_hand != null ? " ✎" : ""}</span>
      <span className={`${s.haegri} ${s.sterkt}`}>{lidur.stada !== "virkur" ? "" : l.alls != null ? krUm(l.alls) : l.magn === 0 ? <span className={s.mjukt}>ekkert magn</span> : <span className={s.gult}>vantar verð</span>}</span>
      <ChevronDown size={18} aria-hidden="true" />
      {lidur.stada === "virkur" ? (
        <span className={s.efnisrod}>
          {lidur.fost_upphaed != null ? `Fast verð${lidur.fost_heimild ? `, ${lidur.fost_heimild}` : ""}` : uppskrift ? <>{uppskrift.heiti}{l.efni.length > 1 ? `: ${l.efni.map((e) => `${e.efni.heiti.toLowerCase()} ${magnTexti(e.magn, e.efni.eining)}`).join(" · ")}` : ""}</> : "Engin útfærsla valin"}
          {verdVantar && l.alls != null ? <span className={s.gult}> · hluta vantar verð</span> : null}
        </span>
      ) : null}
    </button>
  );
}

function LidurOpinn({ l }: { l: LidurUt }) {
  const { gogn, idag, breyta, allt, verk, fara } = useApexc();
  const { lidur, uppskrift } = l;
  const val = useMemo(() => (lidur.valkostir.length > 1 ? beraSamanValkosti(gogn, lidur.id, idag) : []), [gogn, idag, lidur]);
  // Vanti einhvern kostinn staðfestar stundir er aðeins efnið borið saman og það sagt, annars virðist hann ódýrari en hann er.
  const anVinnu = val.some((v) => v.ut.klst == null && v.uppskrift.klst_tillaga != null);
  const baeta = (b: Partial<typeof lidur> & { eytt?: boolean }) => breyta("lidir", lidur.id, b);
  const hentar = allt.uppskriftir.filter((u) => u.eining === lidur.eining || u.id === lidur.uppskrift_id);
  return (
    <div className={s.opid}>
      {val.length ? (
        <div role="group" aria-label="Útfærsla" className={s.valkostir}>
          {val.map((v) => (
            <button key={v.uppskrift.id} type="button" className={s.valkostur} aria-pressed={v.uppskrift.id === lidur.uppskrift_id && lidur.fost_upphaed == null} onClick={() => baeta({ uppskrift_id: v.uppskrift.id, fost_upphaed: null })}>
              <span>{v.uppskrift.heiti}</span>
              <b>{v.ut.alls == null ? <span className={s.gult}>vantar verð</span> : krUm(anVinnu ? v.ut.efniskostnadur : v.ut.alls)}{anVinnu && v.ut.alls != null ? <span className={`${s.mjukt} ${s.smatt}`}> efnið eitt</span> : null}</b>
              {v.ut.alls != null && v.ut.vantar.some((x) => x.startsWith("verð")) ? <span className={`${s.gult} ${s.smatt}`}>hluta vantar verð</span> : null}
            </button>
          ))}
        </div>
      ) : null}

      {l.efni.length ? (
        <div>
          <table className={`${s.tafla} ${s.thett}`}>
            <thead><tr><th scope="col">Efni</th><th scope="col" className={s.haegri}>Magn</th><th scope="col" className={s.haegri}>Verð án VSK</th></tr></thead>
            <tbody>
              {l.efni.map((e) => (
                <tr key={e.efni.id}>
                  <td className={s.sterkt}>{e.efni.heiti}</td>
                  <td className={s.haegri}>{magnTexti(e.magn, e.efni.eining)}</td>
                  <td className={s.haegri}>{e.alls != null ? kr(e.alls) : <button type="button" className={`${s.takki} ${s.litill}`} onClick={() => fara("birgjar", e.efni.id)}>Setja verð</button>}</td>
                </tr>
              ))}
              {l.klst != null ? <tr><td className={s.sterkt}>Vinna</td><td className={s.haegri}>{tala(l.klst, 1)} klst</td><td className={s.haegri}>{verk.taxti != null ? kr(l.vinna) : "taxta vantar"}</td></tr> : null}
            </tbody>
          </table>
        </div>
      ) : null}
      {uppskrift?.ath && lidur.fost_upphaed == null ? <p className={uppskrift.stadfest ? s.mjukt : s.gult}>{uppskrift.ath}</p> : null}

      <div className={s.reitir}>
        <Reitur heiti="Magn">{(id) => <TalaReitur id={id} merki={`Magn í ${lidur.heiti}`} gildi={lidur.magn_hand} autt={lidur.magn_teikning != null ? `${tala(lidur.magn_teikning, 2)} af teikningu` : "vantar"} eining={EININGAR[lidur.eining]} vista={(t) => baeta({ magn_hand: t })} />}</Reitur>
        <Reitur heiti="Staða">
          {(id) => (
            <select id={id} value={lidur.stada} onChange={(e) => baeta({ stada: e.target.value as LidStada })}>
              <option value="virkur">Með í tölunni</option><option value="bidur">Bíður</option><option value="slokktur">Ekki með</option>
            </select>
          )}
        </Reitur>
        <Reitur heiti="Útfærsla">
          {(id) => (
            <select id={id} value={lidur.uppskrift_id ?? ""} onChange={(e) => baeta({ uppskrift_id: e.target.value || null })}>
              <option value="">Engin</option>
              {hentar.map((u) => <option key={u.id} value={u.id}>{u.heiti}</option>)}
            </select>
          )}
        </Reitur>
        <Reitur heiti="Fast verð án VSK (tilboð)">{(id) => <TalaReitur id={id} merki={`Fast verð í ${lidur.heiti}, án VSK`} gildi={lidur.fost_upphaed} autt="ekkert" eining="kr" vista={(t) => baeta({ fost_upphaed: t, ...(t != null && lidur.stada === "bidur" ? { stada: "virkur" as const } : {}) })} />}</Reitur>
        {lidur.fost_upphaed != null ? <Reitur heiti="Frá hverjum er verðið">{(id) => <Texti id={id} gildi={lidur.fost_heimild ?? ""} vista={(t) => baeta({ fost_heimild: t || null })} />}</Reitur> : null}
        <Reitur heiti="Athugasemd">{(id) => <Texti id={id} gildi={lidur.ath ?? ""} vista={(t) => baeta({ ath: t || null })} />}</Reitur>
      </div>
      {uppskrift && lidur.fost_upphaed == null ? <UppskriftKafli u={uppskrift} /> : null}
      <div className={s.rod}>
        <button type="button" className={`${s.takki} ${s.litill} ${s.enda}`} onClick={() => { if (window.confirm(`Taka „${lidur.heiti}“ af listanum?`)) void baeta({ eytt: true }); }}><Trash2 size={16} aria-hidden="true" />Taka út</button>
      </div>
    </div>
  );
}

function UppskriftKafli({ u }: { u: Uppskrift }) {
  const { breyta, allt, verk, segja } = useApexc();
  const [nytt, setNytt] = useState("");
  // Uppskriftin er sameiginleg öllum verkum í skúffunni, ekki aðeins þessu
  const nota = allt.lidir.filter((l) => l.uppskrift_id === u.id && allt.verk.some((v) => v.id === l.verk_id)), annars = nota.length - 1, onnur = new Set(nota.filter((l) => l.verk_id !== verk.id).map((l) => l.verk_id)).size;
  const linur = (f: (x: UppskriftLina[]) => UppskriftLina[]) => breyta("uppskriftir", u.id, { linur: f(u.linur) });
  const heiti = (id: string) => allt.efni.find((e) => e.id === id);
  return (
    <details className={s.uppskrift}>
      <summary>Vinnustundir og efni á {EININGAR[u.eining]}</summary>
      <div className={s.kortEfni}>
        {annars > 0 ? <p className={s.mjukt}>Breyting hér nær líka til {annars === 1 ? "eins annars liðar" : `${annars} annarra liða`} sem {annars === 1 ? "notar" : "nota"} sömu útfærslu{onnur ? `, þar af í ${onnur === 1 ? "öðru verki" : `${onnur} öðrum verkum`}` : ""}.</p> : null}
        <div className={s.rod}>
          <span className={s.sterkt}>Vinna</span>
          <TalaReitur merki={`Vinnustundir á ${EININGAR[u.eining]}`} gildi={u.klst} autt="ekki með" eining={`klst/${EININGAR[u.eining]}`} vista={(t) => breyta("uppskriftir", u.id, { klst: t, klst_heimild: t == null ? "Tillaga, óstaðfest" : "Slegið inn" })} mjor />
          {u.klst == null && u.klst_tillaga != null ? <button type="button" className={`${s.takki} ${s.litill}`} onClick={() => breyta("uppskriftir", u.id, { klst: u.klst_tillaga, klst_heimild: "Tillaga, samþykkt" })}>Nota tillögu: {tala(u.klst_tillaga, 2)} klst</button> : null}
        </div>
        <table className={`${s.tafla} ${s.stafla}`}>
          <thead><tr><th scope="col">Efni</th><th scope="col">Magn á {EININGAR[u.eining]}</th><th scope="col">Rýrnun</th><th scope="col"><span className={s.fela}>Aðgerð</span></th></tr></thead>
          <tbody>
            {u.linur.map((r, i) => {
              const e = heiti(r.efni_id);
              return (
                <tr key={r.efni_id + i}>
                  <td>{e?.heiti ?? r.efni_id}</td>
                  <td><TalaReitur merki={`Magn af ${e?.heiti} á einingu`} gildi={r.magn} aukastafir={3} eining={EININGAR[e?.eining ?? ""]} mjor vista={(t) => {
                    if (!t) { segja("Magnið þarf að vera stærra en 0. Ýttu á tunnuna til að taka efnið út.", true); return false; }
                    return linur((x) => x.map((y, j) => (j === i ? { ...y, magn: t } : y)));
                  }} /></td>
                  <td><TalaReitur merki={`Rýrnun á ${e?.heiti}`} gildi={r.rymun} eining="%" mjor vista={(t) => linur((x) => x.map((y, j) => (j === i ? { ...y, rymun: t ?? 0 } : y)))} /></td>
                  <td><button type="button" className={`${s.takki} ${s.litill} ${s.ber}`} aria-label={`Taka ${e?.heiti} úr útfærslunni`} onClick={() => linur((x) => x.filter((_, j) => j !== i))}><Trash2 size={16} aria-hidden="true" /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className={s.rod}>
          <select aria-label="Bæta efni við útfærsluna" value={nytt} style={{ maxWidth: 260 }} onChange={(e) => { const id = e.target.value; setNytt(""); if (id) void linur((x) => [...x, { efni_id: id, magn: 1, rymun: 10 }]); }}>
            <option value="">Bæta við efni …</option>
            {allt.efni.filter((e) => !u.linur.some((r) => r.efni_id === e.id)).map((e) => <option key={e.id} value={e.id}>{e.heiti}</option>)}
          </select>
          <label className={s.hak}><input type="checkbox" checked={u.stadfest} onChange={(e) => breyta("uppskriftir", u.id, { stadfest: e.target.checked })} />Útfærslan er staðfest</label>
        </div>
        {u.heimild ? <p className={`${s.mjukt} ${s.smatt}`}>{u.heimild}</p> : null}
      </div>
    </details>
  );
}

function NyrLidur({ hlutar, buid, haetta }: { hlutar: string[]; buid: (id: string, hluti: string) => void; haetta: () => void }) {
  const { baeta, verk, lidir } = useApexc();
  const [heiti, setHeiti] = useState(""), [hluti, setHluti] = useState(hlutar[0] ?? "Annað"), [eining, setEining] = useState<Eining>("heild");
  return (
    <form
      className={s.form}
      onSubmit={async (e) => {
        e.preventDefault();
        const h = hluti.trim() || "Annað";
        const sidasti = Math.max(0, ...lidir.filter((l) => l.hluti === h).map((l) => l.radnr)) || Math.max(0, ...lidir.map((l) => l.radnr));
        const r = await baeta("lidir", { verk_id: verk.id, heiti: heiti.trim(), hluti: h, eining, radnr: sidasti + 1, magn_hand: eining === "heild" ? 1 : null });
        if (r) buid(r.id, h);
      }}
    >
      <h3>Nýr verkliður</h3>
      <div className={s.reitir}>
        <Reitur heiti="Heiti">{(id) => <input id={id} required maxLength={200} value={heiti} onChange={(e) => setHeiti(e.target.value)} />}</Reitur>
        <Reitur heiti="Verkþáttur">{(id) => <><input id={id} list="apexc-hlutar" value={hluti} onChange={(e) => setHluti(e.target.value)} /><datalist id="apexc-hlutar">{hlutar.map((h) => <option key={h} value={h} />)}</datalist></>}</Reitur>
        <Reitur heiti="Eining">{(id) => <select id={id} value={eining} onChange={(e) => setEining(e.target.value as Eining)}>{Object.entries(EININGAR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</Reitur>
      </div>
      <div className={s.rod}><button type="submit" className={`${s.takki} ${s.blar}`} disabled={!heiti.trim()}>Bæta við</button><button type="button" className={`${s.takki} ${s.ber}`} onClick={haetta}>Hætta við</button></div>
    </form>
  );
}
