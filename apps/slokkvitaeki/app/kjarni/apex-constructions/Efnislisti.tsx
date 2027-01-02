"use client";

import { ChevronDown, Copy, Download, ExternalLink, ImagePlus, ListChecks, Minus, Pencil, Pin, Plus, Printer, Trash2 } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { Kafli, TalaReitur } from "./hlutar";
import { lesaHlekk } from "./lib/gagnalag";
import type { Lidur } from "./lib/gerdir";
import { linurLidar, type EfnisThorf } from "./lib/reikna";
import { dagur, EININGAR, kr, krEin, krUm, magnTexti, pakkaTexti, tala } from "./lib/tolur";
import { einfaldurLidur, medVsk, myndEfnis, tveirDalkar } from "./lib/vorur";
import { Mynd, Myndagluggi, useMyndir, type Myndslod } from "./Mynd";
import { useApexc } from "./samhengi";
import Skjalasnid from "@/app/lib/skjalasnid/Skjalasnid";
import Voruform, { drogTil } from "./Voruform";
import s from "./apexc.module.css";

/** Efnisþörfin án verða og án birgja: það sem er sent til að biðja um tilboð. */
function linur(efni: EfnisThorf[]) {
  return efni.map((e) => ({ flokkur: e.efni.flokkur, heiti: e.efni.heiti, ath: e.efni.ath ?? "", magn: magnTexti(e.magn, e.efni.eining), pakkar: e.valid ? pakkaTexti(e.valid.pakkar, e.valid.v.pakkning_heiti) : "" }));
}
/** Búðir sem gáfu enga mynd í þessari heimsókn: ekki boðið aftur fyrr en síðan er opnuð á ný. */
const anMyndar = new Set<string>();

export default function Efnislisti() {
  const { n, verk, allt, segja, fara, idag, hluti, breyta, lykill } = useApexc();
  const [opid, setOpid] = useState<string | null>(hluti === "+" ? null : hluti), [nyjast, setNyjast] = useState<string | null>(hluti === "+" ? null : hluti);
  const [form, setForm] = useState<string | null>(() => (hluti === "+" || drogTil(verk.id) ? "+" : null));
  const [glugginn, setGlugginn] = useState<string | null>(null), [saekir, setSaekir] = useState("");
  // Röðin helst á meðan fjölda er breytt, annars hoppar varan undan fingrinum. Ný vara fer aftast í sinn flokk.
  const [rodun] = useState(() => new Map<string, number>());
  const efni = useMemo(() => {
    for (const e of n.efni) if (!rodun.has(e.efni.id)) rodun.set(e.efni.id, rodun.size);
    return [...n.efni].sort((a, b) => a.efni.flokkur.localeCompare(b.efni.flokkur, "is") || rodun.get(a.efni.id)! - rodun.get(b.efni.id)!);
  }, [n.efni, rodun]);
  const flokkar = [...new Set(efni.map((e) => e.efni.flokkur))];
  const perBirgi = new Map<string, number>();
  for (const e of efni) if (e.valid?.birgir && e.alls != null) perBirgi.set(e.valid.birgir.heiti, (perBirgi.get(e.valid.birgir.heiti) ?? 0) + e.alls);
  const medVskAlls = efni.reduce((a, e) => a + (e.alls ?? 0) * (1 + (e.vsk ?? 0) / 100), 0), anVerds = efni.filter((e) => e.alls == null).length;
  const myndir = new Map(efni.map((e) => [e.efni.id, myndEfnis(e.efni, e.tilbod.map((t) => t.v), e.valid?.v.id)]));
  const birt = useMyndir([...myndir.values(), ...efni.flatMap((e) => e.tilbod.map((t) => t.v.mynd))]);
  useEffect(() => { if (nyjast) document.getElementById(`vara-${nyjast}`)?.scrollIntoView({ block: "center" }); }, [nyjast]);

  const afrita = async () => {
    const l = linur(efni);
    const texti = [`Efnislisti: ${verk.heiti}`, dagur(idag), ...flokkar.flatMap((f) => ["", f, ...l.filter((x) => x.flokkur === f).map((x) => `- ${x.heiti}${x.ath ? ` (${x.ath})` : ""}: ${x.magn}${x.pakkar ? `, ${x.pakkar}` : ""}`)]), "", "Óska eftir verði í hvern lið, án VSK, og upplýsingum um afhendingu."].join("\n");
    try { await navigator.clipboard.writeText(texti); segja("Listinn er afritaður, án verða og birgja"); } catch { segja("Tókst ekki að afrita listann", true); }
  };
  const saekja = () => {
    // Heiti sem byrjar eins og formúla er texti í töflureikni
    const q = (t: string) => `"${(/^[=+\-@\t\r]/.test(t) ? "'" : "") + t.replace(/"/g, '""')}"`;
    const csv = "\ufeff" + [["Flokkur", "Efni", "Skýring", "Magn", "Pakkningar", "Verð án VSK"], ...linur(efni).map((x) => [x.flokkur, x.heiti, x.ath, x.magn, x.pakkar, ""])].map((r) => r.map(q).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `Efnislisti ${verk.heiti}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  /** Vörur sem eiga hlekk en enga mynd. Myndin er lesin úr hlekknum, engu öðru er breytt. */
  const vantarMynd = efni.flatMap((e) => (myndir.get(e.efni.id) ? [] : e.tilbod.filter((t) => t.v.url?.startsWith("https://") && !anMyndar.has(t.v.id)).slice(0, 1).map((t) => t.v)));
  const saekjaMyndir = async () => {
    let komnar = 0;
    for (const [i, v] of vantarMynd.entries()) {
      setSaekir(`Sæki myndir, ${i + 1} af ${vantarMynd.length} …`);
      const r = await lesaHlekk(lykill, v.url!);
      if (r?.mynd && (await breyta("verd", v.id, { mynd: r.mynd }))) komnar++;
      else anMyndar.add(v.id);
    }
    setSaekir("");
    segja(komnar === vantarMynd.length ? "Myndirnar eru komnar" : `${komnar} af ${vantarMynd.length} myndum komnar. Hinar búðirnar leyfa ekki lestur, ýttu á „Mynd“ til að setja inn sjálfur.`);
  };

  const hopur = (f: string) => {
    const l = efni.filter((e) => e.efni.flokkur === f), alls = l.reduce((a, e) => a + (e.alls ?? 0), 0);
    return (
      <div key={f}>
        <div className={`${s.flokkur} sn-flokkur`}>{f}<span className={s.verdid}>{alls ? krUm(alls) : ""}</span></div>
        {l.map((e) => (
          <Fragment key={e.efni.id}>
            {/* Línan á blaðinu: heiti, magn og pakkningar. Aldrei verð, birgir eða mynd. */}
            <div className={`${s.vara} ${s.bladlina}`}><span><span className={s.sterkt}>{e.efni.heiti}</span><br /><span className={s.mjukt}>{magnTexti(e.magn, e.efni.eining)}{e.valid ? ` · ${pakkaTexti(e.valid.pakkar, e.valid.v.pakkning_heiti)}` : ""}</span></span></div>
            <Vara e={e} src={birt(myndir.get(e.efni.id))} birt={birt} ny={nyjast === e.efni.id} opid={opid === e.efni.id} breyti={form === e.efni.id} limir={!glugginn}
              opna={() => { setOpid(opid === e.efni.id ? null : e.efni.id); if (form === e.efni.id) setForm(null); }} breyta={(x) => setForm(x ? e.efni.id : null)} mynd={() => setGlugginn(e.efni.id)} />
          </Fragment>
        ))}
      </div>
    );
  };
  // Flokkurinn með opna forminu nær yfir báða dálka, annars stæði hinn dálkurinn hálftómur við hliðina
  const iFormi = flokkar.findIndex((f) => efni.some((e) => e.efni.flokkur === f && e.efni.id === form)), skipting = iFormi < 0 ? [flokkar] : [flokkar.slice(0, iFormi), flokkar.slice(iFormi, iFormi + 1), flokkar.slice(iFormi + 1)];
  const dalkar = skipting.filter((x) => x.length).map((x) => tveirDalkar(x, (f) => 1 + efni.filter((e) => e.efni.flokkur === f).length * 2));
  const valin = glugginn ? n.efni.find((e) => e.efni.id === glugginn) : undefined;
  return (
    <Skjalasnid snid="a4" yfirskrift="Efnislisti" titill={verk.heiti}>
    <div className={`${s.stafli} ${efni.length ? s.efnissida : ""}`}>
      <div className={s.stafli}>
        {form === "+" && !vantarMynd.length && !saekir ? null : <div className={`${s.rod} ${s.ekkiPrenta}`}>
          {form === "+" ? null : <button type="button" className={`${s.takki} ${s.blar} ${s.storhnappur}`} onClick={() => setForm("+")}><Plus size={21} aria-hidden="true" />Bæta við vöru</button>}
          {vantarMynd.length || saekir ? <button type="button" className={s.takki} disabled={!!saekir} onClick={() => void saekjaMyndir()}><ImagePlus size={17} aria-hidden="true" />{saekir || `Sækja myndir af vefnum (${vantarMynd.length})`}</button> : null}
        </div>}
        {form === "+" ? <div className={s.ekkiPrenta}><Voruform key="+" limir={!glugginn} haetta={() => setForm(null)} buid={(id, afram) => { if (!afram) { setForm(null); setNyjast(id); } }} /></div> : null}
        {efni.length ? (
          <Kafli titill="Efni sem þarf að kaupa" hnappur={<span className={`${s.samtala} ${s.verdid}`}><b>{krUm(n.efniskostnadur)}</b> án VSK<span className={s.mjukt}>{krUm(medVskAlls)} með VSK</span>{anVerds ? <span className={s.gult}>{anVerds} án verðs</span> : null}</span>}>
            <div className={`${s.dalkar} ${flokkar.length > 1 ? s.tveir : ""}`}>
              {dalkar.map(([fyrri, seinni]) => <Fragment key={fyrri[0]}>
                <div className={seinni.length ? undefined : s.badir}>{fyrri.map(hopur)}</div>
                {seinni.length ? <div className={s.seinni}>{seinni.map(hopur)}</div> : null}
              </Fragment>)}
            </div>
          </Kafli>
        ) : form === "+" ? null : <p className={`${s.kort} ${s.tomt}`}>Listinn er tómur. Bættu við fyrstu vörunni, eða veldu útfærslu á liðunum í Verkliðum.</p>}
      </div>
      {efni.length ? (
        <div className={`${s.stafli} ${s.ekkiPrenta}`}>
          <section className={`${s.kort} ${s.kortEfni}`}>
            <h3>Biðja um tilboð</h3>
            <p className={s.mjukt}>Listinn fer út án verða og án þess að nefna aðra birgja. Þú sendir hann sjálfur.</p>
            <div className={s.rod}>
              <button type="button" className={`${s.takki} ${s.blar}`} onClick={afrita}><Copy size={17} aria-hidden="true" />Afrita lista</button>
              <button type="button" className={s.takki} onClick={saekja}><Download size={17} aria-hidden="true" />Excel</button>
              <button type="button" className={s.takki} onClick={() => window.print()}><Printer size={17} aria-hidden="true" />Prenta eða PDF</button>
            </div>
          </section>
          {perBirgi.size ? (
            <Kafli titill="Hvar er keypt" hnappur={<button type="button" className={`${s.takki} ${s.litill}`} onClick={() => fara("birgjar")}>Birgjar og verð</button>}>
              <ul className={s.listi}>{[...perBirgi].sort((a, b) => b[1] - a[1]).map(([b, x]) => <li key={b}><span className={s.sterkt}>{b}</span><span className={s.enda}>{krUm(x)}</span></li>)}</ul>
            </Kafli>
          ) : null}
        </div>
      ) : null}
      {valin ? <Myndagluggi efniId={valin.efni.id} src={birt(myndir.get(valin.efni.id))} url={hlekkur(valin)} loka={() => setGlugginn(null)} /> : null}
    </div>
    </Skjalasnid>
  );
}

const hlekkur = (e: EfnisThorf) => e.valid?.v.url ?? e.tilbod.find((t) => t.v.url)?.v.url ?? null;
const innsla = (t: string, l: Lidur) => `${t}, ${l.heiti}`;

/** − fjöldi + Tölunni má líka breyta beint. Fer aldrei niður í núll: þá hyrfi varan án þess að nokkur sæi hvert hún fór. */
function Teljari({ l, heiti }: { l: Lidur; heiti: string }) {
  const { breyta, segja } = useApexc();
  const nu = l.magn_hand ?? l.magn_teikning ?? 0, setja = (x: number) => void breyta("lidir", l.id, { magn_hand: Math.round(x * 100) / 100 });
  return (
    <span className={s.teljari} role="group" aria-label={`Fjöldi, ${heiti}`}>
      <button type="button" aria-label={`Einum færra af ${heiti}`} disabled={nu <= 1} onClick={() => setja(nu - 1)}><Minus size={18} aria-hidden="true" /></button>
      <TalaReitur merki={`Fjöldi af ${heiti}`} gildi={nu} vista={(t) => {
        if (t) return breyta("lidir", l.id, { magn_hand: t });
        if (t == null && l.magn_teikning != null) return breyta("lidir", l.id, { magn_hand: null });
        segja("Fjöldinn þarf að vera stærri en 0. Opnaðu vöruna og ýttu á „Taka út“ til að losna við hana.", true);
        return false;
      }} />
      <button type="button" aria-label={`Einum fleiri af ${heiti}`} onClick={() => setja(nu + 1)}><Plus size={18} aria-hidden="true" /></button>
      <i>{EININGAR[l.eining]}</i>
    </span>
  );
}

function Vara({ e, src, birt, opid, ny, breyti, limir, opna, breyta: breytaVoru, mynd }: { e: EfnisThorf; src: Myndslod; birt: (m: string | null | undefined) => Myndslod; opid: boolean; ny: boolean; breyti: boolean; limir: boolean; opna: () => void; breyta: (x: boolean) => void; mynd: () => void }) {
  const { allt } = useApexc();
  const l = einfaldurLidur(e, allt.uppskriftir), t = e.valid ?? e.tilbod[0], g = t?.gildandi;
  const magn = magnTexti(e.magn, e.efni.eining), pakkar = e.valid ? pakkaTexti(e.valid.pakkar, e.valid.v.pakkning_heiti) : "";
  // Það sem teljarinn eða magnið sýnir er ekki endurtekið
  const undir = [l && Math.abs(e.magn - (l.magn_hand ?? l.magn_teikning ?? 0)) > 1e-6 ? `${magn} með rýrnun` : "", pakkar && pakkar !== magn ? pakkar : "", e.efni.ath ?? ""].filter(Boolean).join(" · ");
  return (
    <div id={`vara-${e.efni.id}`} className={`${s.ekkiPrenta} ${ny ? s.synt : ""}`}>
      <div className={`${s.vorurod} ${opid ? s.opin : ""}`}>
        <button type="button" className={s.smamynd} aria-label={src === null ? `Setja mynd af ${e.efni.heiti}` : `Mynd af ${e.efni.heiti}`} onClick={mynd}><Mynd src={src} /></button>
        <button type="button" className={s.vorunafn} aria-expanded={opid} onClick={opna}><span className={s.sterkt}>{e.efni.heiti}</span>{undir ? <span className={s.mjukt}>{undir}</span> : null}</button>
        <span className={s.vorubud}>{t ? <><span>{t.birgir?.heiti}{e.fastvalid ? <Pin size={14} aria-label="fastvalið" style={{ marginLeft: 5, verticalAlign: -2 }} /> : null}</span>{g ? <span className={s.mjukt}>{kr(g.verd)} <span className={s.heilt}>· {kr(medVsk(g.verd, t.v.vsk))} með VSK</span></span> : null}</> : null}</span>
        {l ? <Teljari l={l} heiti={e.efni.heiti} /> : <span className={s.vorumagn}>{magn}</span>}
        <span className={`${s.vorualls} ${s.sterkt}`}>{e.alls != null ? krUm(e.alls) : <span className={s.gult}>vantar verð</span>}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </div>
      {opid ? breyti ? <div className={s.opid}><Voruform key={e.efni.id} e={e} limir={limir} buid={() => breytaVoru(false)} haetta={() => breytaVoru(false)} /></div> : <Opin e={e} birt={birt} breytaVoru={() => breytaVoru(true)} /> : null}
    </div>
  );
}

function Opin({ e, birt, breytaVoru }: { e: EfnisThorf; birt: (m: string | null | undefined) => Myndslod; breytaVoru: () => void }) {
  const { verk, allt, breyta, fara, segja } = useApexc();
  const [ut, setUt] = useState<string | null>(null);
  const einn = einfaldurLidur(e, allt.uppskriftir), slod = hlekkur(e), odyrast = e.tilbod[0]?.alls ?? null;
  const festa = (id: string | null) => {
    const v = { ...verk.val_birgja };
    if (id) v[e.efni.id] = id; else delete v[e.efni.id];
    void breyta("verk", verk.id, { val_birgja: v });
  };
  /** Annað efni, og vinna, sem fer með liðnum út. */
  const fleira = (l: Lidur) => {
    const u = allt.uppskriftir.find((x) => x.id === l.uppskrift_id);
    return [...[...new Set(linurLidar(l, u).map((r) => r.efni_id))].filter((id) => id !== e.efni.id).flatMap((id) => allt.efni.find((x) => x.id === id)?.heiti.toLowerCase() ?? []), ...(u?.klst ? ["vinna"] : [])];
  };
  const uthnappur = (l: Lidur) => <button type="button" className={`${s.takki} ${e.notkun.length > 1 ? s.litill : ""}`} aria-expanded={ut === l.id} aria-label={e.notkun.length > 1 ? innsla("Taka út", l) : undefined} onClick={() => setUt(ut === l.id ? null : l.id)}><Trash2 size={16} aria-hidden="true" />Taka út</button>;
  const spurning = (l: Lidur) => {
    const med = fleira(l);
    return ut !== l.id ? null : (
      <div className={s.stadfesta} role="group" aria-label="Staðfesta">
        <p>{med.length ? <><b>„{l.heiti}“ fer allur út.</b> Í honum er líka {med.length > 1 ? `${med.slice(0, -1).join(", ")} og ${med.at(-1)}` : med[0]}.</> : <b>Taka „{e.efni.heiti}“ af listanum?</b>}</p>
        <div className={s.rod}>
          <button type="button" className={`${s.takki} ${s.raudur}`} onClick={() => void breyta("lidir", l.id, { eytt: true }).then((ok) => ok && segja(`Tekið út: ${med.length ? l.heiti : e.efni.heiti}`))}>{med.length ? "Taka allan liðinn út" : "Taka út"}</button>
          {med.length ? <button type="button" className={s.takki} onClick={() => fara("lidir", l.id)}>Opna liðinn í Verkliðum</button> : null}
          <button type="button" className={`${s.takki} ${s.ber}`} autoFocus onClick={() => setUt(null)}>Hætta við</button>
        </div>
      </div>
    );
  };
  return (
    <div className={s.opid}>
      <div className={s.rod}>
        <button type="button" className={`${s.takki} ${s.blar}`} onClick={breytaVoru}><Pencil size={16} aria-hidden="true" />Breyta vöru</button>
        {slod ? <a className={s.takki} href={slod} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" />Opna í verslun</a> : null}
        {e.notkun.length === 1 ? uthnappur(e.notkun[0].lidur) : null}
      </div>
      {e.notkun.length === 1 ? spurning(e.notkun[0].lidur) : null}

      {einn ? null : (
        <div>
          <h3>Notað í</h3>
          <ul className={`${s.listi} ${s.notkun}`}>
            {e.notkun.map(({ lidur: l, magn }) => (
              <li key={l.id}>
                <span className={s.notkunarheiti}><span className={s.sterkt}>{l.heiti}</span><span className={`${s.mjukt} ${s.smatt}`}>{l.hluti} · {magnTexti(magn, e.efni.eining)} af þessu efni</span></span>
                <TalaReitur mjor merki={innsla("Magn", l)} gildi={l.magn_hand} autt={l.magn_teikning != null ? tala(l.magn_teikning, 2) : "vantar"} eining={EININGAR[l.eining]} vista={(t) => {
                  if (t === 0) { segja("Magnið þarf að vera stærra en 0. Ýttu á „Taka út“ til að losna við liðinn.", true); return false; }
                  return breyta("lidir", l.id, { magn_hand: t });
                }} />
                <button type="button" className={`${s.takki} ${s.litill}`} aria-label={innsla("Opna í Verkliðum", l)} onClick={() => fara("lidir", l.id)}><ListChecks size={16} aria-hidden="true" />Í Verkliðum</button>
                {e.notkun.length > 1 ? uthnappur(l) : null}
                {e.notkun.length > 1 ? spurning(l) : null}
              </li>
            ))}
          </ul>
        </div>
      )}

      {e.tilbod.length ? (
        <table className={`${s.tafla} ${s.stafla}`}>
          <thead><tr><th scope="col">Birgir og vara</th><th scope="col" className={s.haegri}>Á {magnTexti(1, e.efni.eining).slice(2)}, án VSK</th><th scope="col" className={s.haegri}>Allt magnið</th><th scope="col"><span className={s.fela}>Val</span></th></tr></thead>
          <tbody>
            {e.tilbod.map((t) => (
              <tr key={t.v.id} className={t === e.valid ? s.valin : undefined}>
                <td><span className={s.medmynd}>{t.v.mynd ? <span className={s.smamynd}><Mynd src={birt(t.v.mynd)} /></span> : null}<span><span className={s.sterkt}>{t.birgir?.heiti}</span><br /><span className={`${s.mjukt} ${s.smatt}`}>{t.v.heiti}</span></span></span></td>
                <td className={s.haegri} data-h="Einingarverð">{t.einingarverd != null ? krEin(t.einingarverd) : "vantar"}</td>
                <td className={s.haegri}>{t.alls != null ? kr(t.alls) : ""}{t.alls != null && odyrast != null && t.alls > odyrast + 1 ? <><br /><span className={`${s.mjukt} ${s.smatt}`}>+{krUm(t.alls - odyrast)}</span></> : null}</td>
                <td className={s.haegri}>
                  {e.fastvalid && t === e.valid ? <button type="button" className={`${s.takki} ${s.litill}`} onClick={() => festa(null)}>Losa</button> : t.alls != null ? <button type="button" className={`${s.takki} ${s.litill}`} onClick={() => festa(t.v.id)}>{t === e.valid ? "Festa" : "Velja"}</button> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <div className={s.rod}><button type="button" className={`${s.takki} ${s.litill}`} onClick={() => fara("birgjar", e.efni.id)}>Bera saman og breyta verðum</button></div>
    </div>
  );
}
