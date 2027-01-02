// Reiknivélin: verkliðir × uppskriftir → efnisþörf → innkaup í heilum pakkningum → kostnaður.
//
// Pakkningar eru rúnnaðar EINU SINNI, á samanlagðri þörf alls verksins, því þannig er keypt. Kostnaði efnisins er svo skipt
// á liðina eftir því hve mikið hver notar, svo summa liðanna er alltaf jöfn heildinni.
//
// Ekkert er giskað inn í töluna: efni án verðs, stundir án staðfestingar og liðir sem bíða hönnuðar standa utan hennar og
// eru taldir upp í `vantar`.
import type { Birgir, Efni, Lidur, Uppskrift, UppskriftLina, Verd, Verk } from "./gerdir";
import { rada, valid, type Tilbod } from "./verd";

export interface Gogn {
  verk: Verk;
  lidir: Lidur[];
  uppskriftir: Uppskrift[];
  efni: Efni[];
  birgjar: Birgir[];
  verd: Verd[];
}

export function magnLidar(l: Lidur): number | null {
  return l.magn_hand ?? l.magn_teikning;
}

/** Er liðurinn vara sem var sett beint á listann? Uppskrift ræður sé hún til. */
export const erVara = (l: Lidur): boolean => !l.uppskrift_id && !!l.efni_id;
/** Efnið í einni einingu liðar. Vara beint á listann er eins og uppskrift með einni línu: magn 1, engin rýrnun, engin vinna. */
export function linurLidar(l: Lidur, uppskrift: Uppskrift | null | undefined): UppskriftLina[] {
  return uppskrift?.linur ?? (erVara(l) ? [{ efni_id: l.efni_id!, magn: 1, rymun: 0 }] : []);
}

export interface EfnisThorf {
  efni: Efni;
  /** Nettó magn og magn með rýrnun. */
  netto: number;
  magn: number;
  tilbod: Tilbod[];
  valid: Tilbod | null;
  fastvalid: boolean;
  alls: number | null;
  vsk: number | null;
  /** Hvaða liðir nota efnið og hve mikið (með rýrnun). */
  notkun: { lidur: Lidur; magn: number }[];
}

export interface LidurUt {
  lidur: Lidur;
  /** null = engin útfærsla valin, eða liðurinn er vara beint á listann. */
  uppskrift: Uppskrift | null;
  magn: number | null;
  efni: { efni: Efni; magn: number; alls: number | null }[];
  efniskostnadur: number;
  klst: number | null;
  vinna: number;
  fost: number;
  /** null = ekkert í liðnum hefur verð enn. */
  alls: number | null;
  /** Hvað vantar svo talan sé heil. */
  vantar: string[];
}

export interface Nidurstada {
  lidir: LidurUt[];
  efni: EfnisThorf[];
  hlutar: { hluti: string; efni: number; vinna: number; fost: number; alls: number; vantar: number }[];
  efniskostnadur: number;
  vinna: number;
  klst: number;
  fost: number;
  /** Líklegt, án VSK. */
  alls: number;
  vsk: number;
  medVsk: number;
  laegra: number;
  haerra: number;
  vantar: { lidur: string; hvad: string }[];
  /** Vinna samkvæmt óstaðfestum tillögum. Stendur UTAN heildarinnar þar til hún er staðfest. */
  tillaga: { klst: number; upphaed: number; uppskriftir: string[] };
}

const VINNA_VSK = 24;

export function reikna(g: Gogn, idag: string): Nidurstada {
  const birgjar = new Map(g.birgjar.map((b) => [b.id, b])), uppskriftir = new Map(g.uppskriftir.map((u) => [u.id, u])), efnaskra = new Map(g.efni.map((e) => [e.id, e]));
  const verdAf = new Map<string, Verd[]>();
  for (const v of g.verd) verdAf.set(v.efni_id, [...(verdAf.get(v.efni_id) ?? []), v]);

  // 1. Efnisþörf alls verksins
  const virkir = g.lidir.filter((l) => l.stada === "virkur");
  const thorf = new Map<string, EfnisThorf>();
  for (const l of virkir) {
    const m = magnLidar(l);
    if (l.fost_upphaed != null || m == null || m <= 0) continue;
    for (const r of linurLidar(l, l.uppskrift_id ? uppskriftir.get(l.uppskrift_id) : null)) {
      const efni = efnaskra.get(r.efni_id);
      if (!efni || !(r.magn > 0)) continue;
      const netto = m * r.magn, magn = netto * (1 + Math.max(0, r.rymun) / 100);
      const t = thorf.get(efni.id) ?? { efni, netto: 0, magn: 0, tilbod: [], valid: null, fastvalid: false, alls: null, vsk: null, notkun: [] };
      t.netto += netto;
      t.magn += magn;
      const fyrri = t.notkun.find((n) => n.lidur.id === l.id);
      if (fyrri) fyrri.magn += magn;
      else t.notkun.push({ lidur: l, magn });
      thorf.set(efni.id, t);
    }
  }

  // 2. Innkaupin
  for (const t of thorf.values()) {
    t.tilbod = rada(verdAf.get(t.efni.id) ?? [], birgjar, t.magn, idag);
    const fast = g.verk.val_birgja[t.efni.id];
    t.valid = valid(t.tilbod, fast);
    t.fastvalid = !!fast && t.valid?.v.id === fast;
    t.alls = t.valid?.alls ?? null;
    t.vsk = t.valid ? t.valid.v.vsk : null;
  }

  // 3. Kostnaður á hvern lið
  const taxti = g.verk.taxti;
  const lidir = g.lidir.map((l): LidurUt => {
    const magn = magnLidar(l), uppskrift = l.uppskrift_id ? uppskriftir.get(l.uppskrift_id) ?? null : null;
    const ut: LidurUt = { lidur: l, uppskrift, magn, efni: [], efniskostnadur: 0, klst: null, vinna: 0, fost: 0, alls: null, vantar: [] };
    if (l.stada !== "virkur") return ut;
    if (l.fost_upphaed != null) {
      ut.fost = l.fost_upphaed;
      ut.alls = l.fost_upphaed;
      return ut;
    }
    if (magn == null) ut.vantar.push("magn");
    if (!uppskrift && !(erVara(l) && efnaskra.has(l.efni_id!))) {
      ut.vantar.push("verð");
      return ut;
    }
    if (magn == null || magn <= 0) return ut;
    let eitthvad = false;
    for (const r of new Set(linurLidar(l, uppskrift).map((x) => x.efni_id))) {
      const t = thorf.get(r), n = t?.notkun.find((x) => x.lidur.id === l.id);
      if (!t || !n) continue;
      const alls = t.alls != null && t.magn > 0 ? (t.alls * n.magn) / t.magn : null;
      ut.efni.push({ efni: t.efni, magn: n.magn, alls });
      if (alls == null) ut.vantar.push(`verð á ${t.efni.heiti.toLowerCase()}`);
      else {
        ut.efniskostnadur += alls;
        eitthvad = true;
      }
    }
    if (uppskrift?.klst != null) {
      ut.klst = uppskrift.klst * magn;
      if (taxti == null && ut.klst > 0) ut.vantar.push("taxta");
      else {
        ut.vinna = ut.klst * (taxti ?? 0);
        eitthvad = eitthvad || ut.vinna > 0;
      }
    } else if (uppskrift?.klst_tillaga != null) ut.vantar.push("staðfestar vinnustundir");
    if (!eitthvad && !ut.vantar.length) ut.vantar.push("verð"); // tóm útfærsla
    ut.alls = eitthvad ? ut.efniskostnadur + ut.vinna : null;
    return ut;
  });

  // 4. Samtölur
  const efni = [...thorf.values()].sort((a, b) => a.efni.flokkur.localeCompare(b.efni.flokkur, "is") || (b.alls ?? 0) - (a.alls ?? 0));
  const hlutar: Nidurstada["hlutar"] = [];
  for (const u of lidir) {
    if (u.lidur.stada === "slokktur") continue;
    let h = hlutar.find((x) => x.hluti === u.lidur.hluti);
    if (!h) hlutar.push((h = { hluti: u.lidur.hluti, efni: 0, vinna: 0, fost: 0, alls: 0, vantar: 0 }));
    h.efni += u.efniskostnadur;
    h.vinna += u.vinna;
    h.fost += u.fost;
    h.alls += u.alls ?? 0;
    h.vantar += u.vantar.length + (u.lidur.stada === "bidur" ? 1 : 0);
  }
  const efniskostnadur = efni.reduce((s, t) => s + (t.alls ?? 0), 0);
  const vinna = lidir.reduce((s, u) => s + u.vinna, 0), klst = lidir.reduce((s, u) => s + (u.klst ?? 0), 0), fost = lidir.reduce((s, u) => s + u.fost, 0);
  const alls = efniskostnadur + vinna + fost;
  const vsk = efni.reduce((s, t) => s + ((t.alls ?? 0) * (t.vsk ?? 0)) / 100, 0) + ((vinna + fost) * VINNA_VSK) / 100;
  const vantar: Nidurstada["vantar"] = [];
  for (const u of lidir) {
    if (u.lidur.stada === "bidur") vantar.push({ lidur: u.lidur.heiti, hvad: u.lidur.ath || "bíður hönnuðar" });
    for (const v of u.vantar) vantar.push({ lidur: u.lidur.heiti, hvad: `vantar ${v}` });
  }
  const tillaga: Nidurstada["tillaga"] = { klst: 0, upphaed: 0, uppskriftir: [] };
  for (const { lidur, uppskrift, magn } of lidir) {
    if (lidur.stada !== "virkur" || lidur.fost_upphaed != null || !uppskrift || !magn || uppskrift.klst != null || uppskrift.klst_tillaga == null) continue;
    tillaga.klst += uppskrift.klst_tillaga * magn;
    if (!tillaga.uppskriftir.includes(uppskrift.id)) tillaga.uppskriftir.push(uppskrift.id);
  }
  tillaga.upphaed = tillaga.klst * (taxti ?? 0);
  return {
    lidir, efni, hlutar, efniskostnadur, vinna, klst, fost, alls, vsk, medVsk: alls + vsk,
    laegra: alls * (1 - Math.max(0, g.verk.oviss_nidur) / 100),
    haerra: alls * (1 + Math.max(0, g.verk.oviss_upp) / 100),
    vantar, tillaga,
  };
}

/** Það sem heildin nær ekki yfir, eitt atriði á línu. Yfirlitið telur og nefnir þennan lista og ekkert annað. */
export type Ovist =
  | { gerd: "efni"; efni: Efni; hlutar: string[] }
  | { gerd: "lidur"; lidur: Lidur; hvad: string }
  | { gerd: "taxti"; klst: number; hlutar: string[] };
export function ekkiITolu(n: Nidurstada): Ovist[] {
  const ut: Ovist[] = n.efni.filter((e) => e.alls == null).map((e) => ({ gerd: "efni", efni: e.efni, hlutar: [...new Set(e.notkun.map((x) => x.lidur.hluti))] }));
  const antaxta = n.lidir.filter((l) => l.vantar.includes("taxta"));
  if (antaxta.length) ut.push({ gerd: "taxti", klst: antaxta.reduce((s, l) => s + (l.klst ?? 0), 0), hlutar: [...new Set(antaxta.map((l) => l.lidur.hluti))] });
  for (const l of n.lidir) {
    if (l.lidur.stada === "bidur") ut.push({ gerd: "lidur", lidur: l.lidur, hvad: l.lidur.ath || "bíður" });
    else {
      const v = ["magn", "verð"].filter((x) => l.vantar.includes(x));
      if (v.length) ut.push({ gerd: "lidur", lidur: l.lidur, hvad: `vantar ${v.join(" og ")}` });
    }
  }
  return ut;
}

/** Hvað kostar liðurinn með hverjum valkosti (parket eða flísar)? Allt verkið er reiknað upp á nýtt svo pakkningar séu réttar. */
export function beraSamanValkosti(g: Gogn, lidurId: string, idag: string): { uppskrift: Uppskrift; ut: LidurUt }[] {
  const l = g.lidir.find((x) => x.id === lidurId);
  if (!l) return [];
  const ut: { uppskrift: Uppskrift; ut: LidurUt }[] = [];
  for (const id of l.valkostir) {
    const uppskrift = g.uppskriftir.find((u) => u.id === id);
    if (!uppskrift) continue;
    const r = reikna({ ...g, lidir: g.lidir.map((x) => (x.id === lidurId ? { ...x, uppskrift_id: id, fost_upphaed: null, stada: "virkur" } : x)) }, idag);
    ut.push({ uppskrift, ut: r.lidir.find((x) => x.lidur.id === lidurId)! });
  }
  return ut;
}
