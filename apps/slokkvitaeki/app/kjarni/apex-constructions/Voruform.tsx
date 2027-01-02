"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { Reitur } from "./hlutar";
import { hladaUpp, lesaHlekk, type Allt, type Tafla, type Toflur } from "./lib/gagnalag";
import type { Eining } from "./lib/gerdir";
import type { Breyting } from "./lib/geymir";
import { erVara, magnLidar, type EfnisThorf } from "./lib/reikna";
import { EININGAR, kr, lesaTolu, tala } from "./lib/tolur";
import { gildandiVerd } from "./lib/verd";
import { ANNAD, anVsk, einfaldurLidur, finnaBirgi, fyrirmynd, medVsk, myndEfnis, samaHeiti, samaVerd, slodUrTexta, STAKAR, stakurLidur } from "./lib/vorur";
import { lenSlodar, samaLen, verslunSlodar, type Vorulestur } from "./lib/vorulestur";
import { minnka, Mynd, Myndahnappar, useLima, useMyndir } from "./Mynd";
import { useApexc } from "./samhengi";
import s from "./apexc.module.css";

const TOMT = { url: "", heiti: "", fjoldi: "1", eining: "stk" as string, verd: "", verslun: "", flokkur: "", ath: "", pakkning: "" };
type Reitir = typeof TOMT;
type Lykill = keyof Reitir;

/** Allt sem búið er að slá inn. Lifir í minni síðunnar svo ekkert tapist þótt skipt sé um flipa eða vistun bregðist. */
interface Drog {
  f: Reitir;
  /** Gildin þegar formið opnaðist: aðeins það sem breyttist er vistað. */
  upphaf: Reitir;
  medVsk: boolean;
  /** Það sem hlekkurinn fyllti út. Standi reiturinn enn óbreyttur má nýr hlekkur skipta því út. */
  sjalf: Partial<Record<Lykill, string>>;
  /** Hlekkurinn sem var síðast lesinn, og svarið. */
  lesid: string;
  svar: Vorulestur | null;
  les: boolean;
  bodskapur: string;
  /** Mynd sem notandinn valdi, og slóðin þegar hún er komin upp. */
  valin: { b: Blob; src: string; slod: string | null } | null;
  /** „Taka mynd af" */
  af: boolean;
  /** Auðkenni nýju raðanna, ákveðin fyrirfram: önnur tilraun til að vista heldur þá áfram í stað þess að búa til tvítak. */
  nyr: { birgir: string; efni: string; verd: string; lidur: string };
  /** Það sem er komið í grunninn, tafla:auðkenni → innihald. */
  vistad: Record<string, string>;
  /** Liður sem var þegar á listanum: fjöldinn sem stóð áður en bætt var við, og talan sem síðast var reynt að vista. */
  mark: { id: string; grunn: number; reynt: number | null } | null;
  /** „Hætta við": lestur sem er enn á leiðinni má ekki vekja þetta aftur. */
  haett: boolean;
  /** Hlekkurinn sem búið er að spyrja um pakkninguna á. */
  spurt?: string;
  verdId: string | null;
}
const DROG = new Map<string, Drog>();
const nyttDrog = (f: Partial<Reitir> = {}, a: Partial<Drog> = {}): Drog => {
  const id = () => crypto.randomUUID(), r = { ...TOMT, ...f };
  return { f: r, upphaf: { ...r }, medVsk: true, sjalf: {}, lesid: slodUrTexta(r.url) ?? "", svar: null, les: false, bodskapur: "", valin: null, af: false, nyr: { birgir: id(), efni: id(), verd: id(), lidur: id() }, vistad: {}, mark: null, haett: false, verdId: null, ...a };
};
/** Stendur hálfklárað form í þessu verki? */
export const drogTil = (verkId: string) => DROG.has(`${verkId}:+`);
/** Stendur eitthvað óvistað í einhverju formi, líka í lokuðu? */
export const ovistudDrog = () => DROG.size > 0;

/** Hve mörg tákn komu inn í einu þegar `a` varð að `b`. */
function innskot(a: string, b: string): number {
  let i = 0, j = 0;
  while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
  while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return b.length - i - j;
}
const bida = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Ný vara á listann, eða sama formið til að breyta vöru sem er á honum (`e`). */
export default function Voruform({ e, buid, haetta, limir = true }: { e?: EfnisThorf; buid: (efniId: string, afram: boolean) => void; haetta: () => void; limir?: boolean }) {
  const samhengi = useApexc();
  const nuna = useRef(samhengi);
  useEffect(() => { nuna.current = samhengi; });
  const { allt, verk, idag, lykill, segja } = samhengi;
  const k = `${verk.id}:${e?.efni.id ?? "+"}`;
  const einfaldur = e ? einfaldurLidur(e, allt.uppskriftir) : null;
  const [d] = useState<Drog>(() => {
    const til = DROG.get(k);
    if (til || !e) return til ?? nyttDrog();
    const v = (e.valid ?? e.tilbod[0])?.v, b = v && allt.birgjar.find((x) => x.id === v.birgir_id), serverd = v && gildandiVerd(v, b, idag)?.adferd === "serverd", n = serverd ? v.serverd : v?.listaverd;
    return nyttDrog({
      url: v?.url ?? "", heiti: e.efni.heiti, fjoldi: einfaldur ? tala(magnLidar(einfaldur) ?? 0, 2) : "", eining: e.efni.eining, verd: n != null ? tala(medVsk(n, v!.vsk), 2) : "",
      verslun: b?.heiti ?? "", flokkur: e.efni.flokkur, ath: e.efni.ath ?? "", pakkning: v && v.pakkning !== 1 ? tala(v.pakkning, 4) : "",
    }, { verdId: v?.id ?? null });
  });
  const [, teikna] = useReducer((x: number) => x + 1, 0);
  const [vinnur, setVinnur] = useState<"" | "les" | "vista">(""), [villa, setVilla] = useState<{ um: Lykill | ""; texti: string } | null>(null);
  const iGangi = useRef(false), lestur = useRef<Promise<void> | null>(null), form = useRef<HTMLFormElement>(null);
  const { f } = d;
  // Reitirnir eru læstir á meðan vistað er, svo bendillinn fer í réttan reit þegar þeir opnast aftur
  const fokus = useRef<Lykill | null>(null);
  useEffect(() => {
    const r = fokus.current && !vinnur ? form.current?.querySelector<HTMLElement>(`[data-r=${fokus.current}]`) : null;
    if (!r) return;
    fokus.current = null;
    r.closest("details")?.setAttribute("open", "");
    r.focus();
  });
  /** Það sem var límt á meðan vistað var bíður þar til formið opnast aftur. */
  const limt = useRef<Blob | string | null>(null);
  useEffect(() => {
    const x = limt.current;
    if (x === null || vinnur) return;
    limt.current = null;
    if (typeof x === "string") lesa(x); else void velja(x);
  });
  const breytt = (x: Lykill) => f[x].trim() !== d.upphaf[x].trim();
  const ovistad = (Object.keys(f) as Lykill[]).some(breytt) || !!d.valin || d.af;
  const geyma = () => { if (!d.haett) DROG.set(k, d); teikna(); };
  const set = (x: Lykill, v: string) => { f[x] = v; setVilla(null); geyma(); };
  useEffect(() => {
    if (!e) { if (window.matchMedia("(pointer:fine)").matches) form.current?.querySelector("input")?.focus(); }
    else if (window.matchMedia("(min-width:1500px)").matches) form.current?.scrollIntoView({ block: "nearest" }); // dálkarnir jafnast þegar formið opnast
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verd = allt.verd.find((v) => v.id === d.verdId), vsk = verd?.vsk ?? 24;
  const til = e ? e.efni : allt.efni.find((x) => samaHeiti(x.heiti, f.heiti) && x.id !== d.nyr.efni);
  const eining = (e ? f.eining : til?.eining ?? f.eining) as Eining, ein = EININGAR[eining];
  const iUppskrift = !!e && allt.uppskriftir.some((u) => u.linur.some((r) => r.efni_id === e.efni.id));
  const slod = slodUrTexta(f.url), birgir = finnaBirgi(allt.birgjar, f.verslun, slod);
  const gomul = til ? myndEfnis(til, allt.verd.filter((v) => v.efni_id === til.id), d.verdId ?? undefined) : null, birt = useMyndir([gomul]);
  // Vara sem er til er keypt í þeirri pakkningu sem er skráð: verðið á við hana nema önnur sé slegin inn
  const notad = (id: string) => samhengi.n.efni.find((x) => x.efni.id === id)?.valid?.v.id ?? verk.val_birgja[id];
  const fyrir = !e && til ? fyrirmynd(allt.verd, til.id, { birgir: birgir?.id, url: slod, valid: notad(til.id) }) : null, erft = fyrir?.pakkning ?? 1;
  const iPokkum = (id: string) => allt.uppskriftir.some((u) => u.linur.some((r) => r.efni_id === id)) || allt.verd.some((v) => v.efni_id === id && v.pakkning !== 1);
  const pakkningOpin = eining !== "stk" || !!d.upphaf.pakkning || erft !== 1 || (!!til && iPokkum(til.id)), pakkningar = lesaTolu(f.pakkning) ?? erft;
  const pakkaheiti = pakkningar === 1 ? ein : fyrir?.pakkning === pakkningar ? `pakkningu (${fyrir.pakkning_heiti})` : "pakkningu";
  const src = d.valin?.src ?? (!d.af && til?.mynd ? birt(til.mynd) : d.svar?.mynd ?? (d.af ? null : birt(gomul)));

  /* ── Hlekkurinn lesinn ── */
  const lesa = (texti: string, aftur = false) => {
    const u = slodUrTexta(texti);
    if (!u || (u === d.lesid && !aftur)) return;
    f.url = u;
    Object.assign(d, { lesid: u, les: true, bodskapur: "", svar: null });
    setVilla(null);
    geyma();
    lestur.current = lesaHlekk(lykill, u).then((r) => {
      if (d.lesid !== u) return; // nýrri hlekkur er kominn í reitinn
      if (slodUrTexta(f.url) !== u) { Object.assign(d, { les: false, lesid: "" }); return geyma(); } // hlekkurinn var þurrkaður út eða honum breytt
      const fylla = (x: Lykill, v: string | null) => {
        if (f[x].trim() && f[x] !== d.sjalf[x]) return; // það sem notandinn sló inn stendur
        f[x] = v ?? "";
        if (v) d.sjalf[x] = v; else delete d.sjalf[x];
      };
      const bud = r?.verslun ?? verslunSlodar(u);
      fylla("heiti", r?.heiti ?? null);
      fylla("verd", r?.verd == null ? null : tala(d.medVsk ? r.verd : anVsk(r.verd, vsk), 2));
      fylla("verslun", finnaBirgi(nuna.current.allt.birgjar, "", u)?.heiti ?? bud);
      const vantar = [r?.heiti ? "" : "heitið", r?.verd != null ? "" : "verðið", r?.mynd ? "" : "myndina"].filter(Boolean);
      d.bodskapur = !r ? "Náði ekki sambandi við búðina. Reyndu aftur eða fylltu út sjálfur." : vantar.length === 3 ? "Búðin leyfir ekki lestur. Límdu eða veldu mynd." : vantar.length ? `Fann ekki ${vantar.join(" og ")} á síðunni.` : `Lesið af vef ${bud}.`;
      d.les = false;
      d.svar = r;
      if (r?.mynd) d.af = false;
      geyma();
    });
  };
  const velja = async (b: Blob) => {
    try {
      const m = await minnka(b);
      if (d.valin) URL.revokeObjectURL(d.valin.src);
      d.valin = { b: m, src: URL.createObjectURL(m), slod: null };
      d.af = false;
      geyma();
    } catch (x) {
      segja((x as Error).message, true);
    }
  };
  const takaMynd = () => {
    if (d.valin) URL.revokeObjectURL(d.valin.src);
    d.valin = null;
    d.af = true;
    if (d.svar) d.svar = { ...d.svar, mynd: null };
    geyma();
  };
  useLima(limir, { mynd: (b) => { if (iGangi.current) limt.current = b; else void velja(b); }, texti: (t) => { if (iGangi.current) limt.current = t; else lesa(t); } });

  const skiptaVsk = (med: boolean) => {
    const um = (t: string) => { const n = lesaTolu(t); return n == null ? t : tala(med ? medVsk(n, vsk) : anVsk(n, vsk), 2); };
    const sjalft = f.verd === d.sjalf.verd, obreytt = f.verd === d.upphaf.verd;
    f.verd = um(f.verd);
    if (sjalft) d.sjalf.verd = f.verd;
    if (obreytt) d.upphaf.verd = f.verd;
    d.medVsk = med;
    geyma();
  };

  /* ── Vistunin: birgir, efni, verð, liður ── */
  /** Býr röðina til eða uppfærir hana. Það sem er þegar komið inn er ekki sent aftur. */
  const setja = async <T extends Tafla>(t: T, id: string, rod: Breyting<T>): Promise<boolean> => {
    if (!Object.keys(rod).length) return true;
    const lyk = `${t}:${id}`, j = JSON.stringify(rod);
    if (d.vistad[lyk] === j) return true;
    const erTil = () => (nuna.current.allt[t] as { id: string }[]).some((x) => x.id === id);
    let ok: boolean;
    if (erTil()) ok = await nuna.current.breyta(t, id, rod);
    else if (!(ok = !!(await nuna.current.baeta(t, { id, ...rod } as Partial<Toflur[T]>)))) {
      // Svarið gæti hafa týnst þótt röðin hafi vistast. Grunnurinn er lesinn aftur eftir hverja villu: er hún komin?
      for (let i = 0; i < 12 && !erTil(); i++) await bida(150);
      if (erTil()) ok = await nuna.current.breyta(t, id, rod);
    }
    if (ok) d.vistad[lyk] = j;
    return ok;
  };
  const vista = async (afram: boolean) => {
    if (iGangi.current) return;
    iGangi.current = true;
    try {
      if (d.les) { setVinnur("les"); await lestur.current; }
      const nei = (um: Lykill, texti: string) => { fokus.current = um; setVilla({ um, texti }); };
      const t = (x: Lykill, autt: number | null) => (f[x].trim() ? lesaTolu(f[x]) ?? NaN : autt);
      const heiti = f.heiti.trim(), fjoldi = t("fjoldi", e ? (einfaldur ? NaN : null) : 1), upphaed = t("verd", null), url = f.url.trim() ? (breytt("url") ? slodUrTexta(f.url) : f.url.trim()) : null, fl = lesaTolu(f.pakkning);
      const nuEfni = e?.efni ?? nuna.current.allt.efni.find((x) => samaHeiti(x.heiti, heiti) && x.id !== d.nyr.efni), nuEining = (e ? f.eining : nuEfni?.eining ?? f.eining) as Eining;
      if (!heiti) return nei("heiti", "Hvað heitir varan?");
      if (f.url.trim() && !url) return nei("url", "Hlekkurinn er ekki heill. Afritaðu hann aftur eða hafðu reitinn auðan.");
      if (fjoldi != null && !(fjoldi > 0)) return nei("fjoldi", "Fjöldinn þarf að vera tala, stærri en 0.");
      if (upphaed != null && !(upphaed > 0)) return nei("verd", "Verðið er ekki tala.");
      const notadNu = nuEfni ? notad(nuEfni.id) : undefined, fyrir = !e && nuEfni ? fyrirmynd(nuna.current.allt.verd, nuEfni.id, { birgir: finnaBirgi(nuna.current.allt.birgjar, f.verslun, url)?.id, url, valid: notadNu }) : null, erft = fyrir?.pakkning ?? 1;
      const medPakkningu = !!f.pakkning.trim();
      if (medPakkningu && !(fl! > 0)) return nei("pakkning", `Hve margir ${EININGAR[nuEining]} eru í einni pakkningu?`);
      // Búðin verðleggur pakkann. Sé ekki vitað hvað er mikið í honum yrði kostnaðurinn margfaldur
      const afVef = !!url && upphaed != null && (e ? breytt("verd") || breytt("url") : true), kunnug = (e ? d.upphaf.url.trim() : fyrir?.url) === url;
      if (afVef && !medPakkningu && erft === 1 && !kunnug && (nuEining !== "stk" || (!!nuEfni && iPokkum(nuEfni.id)))) return nei("pakkning", `Hve margir ${EININGAR[nuEining]} fást fyrir þetta verð? Skrifaðu 1 ef verðið er á hvern ${EININGAR[nuEining]}.`);
      if (e && medPakkningu && breytt("url") && !!url && breytt("verd") && !breytt("pakkning") && d.spurt !== url) { d.spurt = url; return nei("pakkning", `Fást ${f.pakkning.trim()} ${EININGAR[nuEining]} líka fyrir nýja verðið? Leiðréttu töluna, eða vistaðu aftur sé hún rétt.`); }
      setVinnur("vista");
      setVilla(null);
      const C = () => nuna.current, { verk: V, idag: I } = C();

      if (d.valin && !d.valin.slod) {
        try { d.valin.slod = await hladaUpp(C().lykill, V.id, d.valin.b); } catch (x) { return setVilla({ um: "", texti: `Myndin fór ekki inn: ${(x as Error).message}. Ýttu aftur á hnappinn, ekkert tapaðist.` }); }
      }
      const brast = () => { limt.current = null; setVilla({ um: "", texti: "Þetta vistaðist ekki allt. Ýttu aftur á hnappinn, ekkert tapaðist." }); }; // það sem var límt á meðan má ekki fara ofan í vöruna sem eftir er að vista
      const lesin = d.svar?.mynd ?? null, efniId = nuEfni?.id ?? d.nyr.efni;
      const gamalt = C().allt.verd.find((v) => v.id === d.verdId);
      const verdBreytt = e ? breytt("verd") || (!gamalt && upphaed != null) : upphaed != null;
      const threp = gamalt?.vsk ?? 24, an = upphaed == null ? null : d.medVsk ? anVsk(upphaed, threp) : Math.round(upphaed * 100) / 100;
      const pakkning = !medPakkningu ? erft : gamalt && !breytt("pakkning") ? gamalt.pakkning : fl!;
      const pakkaheiti = fyrir && Math.abs(fyrir.pakkning - pakkning) < 1e-9 ? fyrir.pakkning_heiti : nuEining === "stk" ? (pakkning === 1 ? "stk" : `pakki ${tala(pakkning, 2)} stk`) : pakkning === 1 ? EININGAR[nuEining] : `pakki ${tala(pakkning, 2)} ${EININGAR[nuEining]}`;
      const uppruni = { dags: I, uppruni: (url && d.svar?.verd != null && upphaed != null && Math.abs((d.medVsk ? upphaed : medVsk(upphaed, threp)) - d.svar.verd) < 1 ? "vefverd" : "handvirkt") as "vefverd" | "handvirkt" };

      // 1. Birgir, aðeins sé eitthvað til að skrá á hann
      let birgirId = gamalt?.birgir_id ?? "";
      const skraVerd = e ? verdBreytt || breytt("url") || breytt("verslun") || breytt("pakkning") || (!!lesin && !d.af) : !!(an || url || f.verslun.trim());
      if (skraVerd && (!e || !gamalt || breytt("verslun"))) {
        const b = finnaBirgi(C().allt.birgjar, f.verslun, url) ?? (f.verslun.trim() || url ? null : C().allt.birgjar.find((x) => samaHeiti(x.heiti, ANNAD)));
        const nafn = f.verslun.trim() || (url && verslunSlodar(url)) || ANNAD;
        if ((!b || b.id === d.nyr.birgir) && !(await setja("birgjar", d.nyr.birgir, { heiti: nafn.slice(0, 200), vefur: url && (!gamalt || breytt("url")) ? new URL(url).origin : null }))) return brast();
        birgirId = b?.id ?? d.nyr.birgir;
      }

      // 2. Efnið
      const mynd = d.valin ? { mynd: d.valin.slod } : {};
      if (e) {
        const b: Breyting<"efni"> = { ...(breytt("heiti") ? { heiti } : {}), ...(breytt("eining") ? { eining: nuEining } : {}), ...(breytt("flokkur") ? { flokkur: f.flokkur.trim() || ANNAD } : {}), ...(breytt("ath") ? { ath: f.ath.trim() || null } : {}), ...(d.af && e.efni.mynd ? { mynd: null } : {}), ...mynd };
        if (Object.keys(b).length && !(await setja("efni", efniId, b))) return brast();
        if (breytt("heiti") || breytt("eining"))
          for (const l of C().allt.lidir.filter((x) => erVara(x) && x.efni_id === efniId)) if (!(await setja("lidir", l.id, { ...(samaHeiti(l.heiti, d.upphaf.heiti) ? { heiti } : {}), eining: nuEining }))) return brast();
        // „stk" á verðinu fylgir einingunni, annars stendur „6 m, 6 stk" á listanum
        if (breytt("eining")) for (const v of C().allt.verd.filter((x) => x.efni_id === efniId && x.pakkning === 1 && x.pakkning_heiti === EININGAR[d.upphaf.eining as Eining])) if (!(await setja("verd", v.id, { pakkning_heiti: EININGAR[nuEining] }))) return brast();
        if (d.af) for (const v of C().allt.verd.filter((x) => x.efni_id === efniId && x.mynd)) if (!(await C().breyta("verd", v.id, { mynd: null }))) return brast();
      } else if (nuEfni) {
        const b: Breyting<"efni"> = { ...(f.flokkur.trim() ? { flokkur: f.flokkur.trim() } : {}), ...(f.ath.trim() ? { ath: f.ath.trim() } : {}), ...mynd };
        if (Object.keys(b).length && !(await setja("efni", efniId, b))) return brast();
      } else if (!(await setja("efni", efniId, { heiti, eining: nuEining, flokkur: f.flokkur.trim() || ANNAD, ath: f.ath.trim() || null, ...mynd }))) return brast();

      // 3. Verðið
      let verdId = gamalt?.id ?? d.nyr.verd;
      if (skraVerd) {
        const ny = { efni_id: efniId, birgir_id: birgirId, heiti: heiti.slice(0, 300), pakkning, pakkning_heiti: pakkaheiti, listaverd: an, url, mynd: lesin, ...uppruni };
        if (e && gamalt) {
          const fyrri = C().allt.birgjar.find((x) => x.id === gamalt.birgir_id), ser = gildandiVerd(gamalt, fyrri, I)?.adferd === "serverd", flutt = birgirId !== gamalt.birgir_id;
          // Sérverð, vörunúmer og hlekkur fyrri verslunar eiga ekki við hjá þeirri nýju
          const ny = flutt ? { birgir_id: birgirId, serverd: null, serverd_til: null, vnr: null, ...(samaLen(lenSlodar(gamalt.url), lenSlodar(fyrri?.vefur)) ? { url: null } : {}) } : {};
          if (!(await setja("verd", gamalt.id, { ...ny, ...(breytt("url") ? { url } : {}), ...(breytt("pakkning") ? { pakkning, pakkning_heiti: pakkaheiti } : {}), ...(lesin ? { mynd: lesin } : {}), ...(verdBreytt || flutt ? { ...(ser && !flutt ? { serverd: an } : { listaverd: an }), ...uppruni } : {}) }))) return brast();
        } else {
          // Sama vara hjá sömu verslun: verðið er uppfært í stað þess að standa tvisvar
          const sama = e ? undefined : samaVerd(C().allt.verd.filter((v) => v.id !== d.nyr.verd), efniId, birgirId, pakkning, url, notadNu);
          verdId = sama?.id ?? d.nyr.verd;
          if (!(await setja("verd", verdId, sama ? { ...(an ? { listaverd: an, ...uppruni } : {}), ...(url ? { url } : {}), ...(lesin ? { mynd: lesin } : {}) } : ny))) return brast();
        }
        // Verslunin sem var slegin inn ræður, þótt önnur sé ódýrari
        if (!e && an && C().verk.val_birgja[efniId] !== verdId && C().allt.verd.some((v) => v.efni_id === efniId && v.id !== verdId && (v.listaverd ?? v.serverd) != null)
          && !(await C().breyta("verk", V.id, { val_birgja: { ...C().verk.val_birgja, [efniId]: verdId } }))) return brast();
      }

      // 4. Liðurinn
      let nuMagn: number | null = null;
      if (e) {
        if (einfaldur && fjoldi != null && breytt("fjoldi") && !(await setja("lidir", einfaldur.id, { magn_hand: fjoldi }))) return brast();
      } else {
        const stakur = (a: Allt) => stakurLidur(a.lidir.filter((l) => l.verk_id === V.id && l.id !== d.nyr.lidur), efniId);
        // Lagt er við það sem stendur í grunninum núna: annað tæki gæti hafa breytt fjöldanum, eða fyrri tilraun vistast þótt svarið týndist
        const nuverandi = stakur(C().allt) ? await C().endurlesa() : C().allt;
        if (!nuverandi) return brast(); // á gamalli tölu yrði fjöldinn rangur
        const sami = stakur(nuverandi), stendur = sami ? magnLidar(sami) ?? 0 : 0;
        if (!sami) d.mark = null;
        else if (d.mark?.id !== sami.id || d.mark.reynt !== stendur) d.mark = { id: sami.id, grunn: stendur, reynt: null };
        if (d.mark) d.mark.reynt = nuMagn = Math.round((d.mark.grunn + fjoldi!) * 100) / 100;
        const radnr = C().lidir.find((l) => l.id === d.nyr.lidur)?.radnr ?? Math.max(0, ...C().lidir.map((l) => l.radnr)) + 1;
        if (!(await (d.mark ? setja("lidir", d.mark.id, { magn_hand: nuMagn }) : setja("lidir", d.nyr.lidur, { verk_id: V.id, hluti: STAKAR, heiti: nuEfni?.heiti ?? heiti, eining: nuEining, radnr, magn_hand: fjoldi, efni_id: efniId })))) return brast();
      }
      segja(e ? "Breytingin er vistuð" : nuMagn != null ? `${nuEfni?.heiti ?? heiti}: nú ${tala(nuMagn, 2)} ${EININGAR[nuEining]} á listanum` : `Komið á listann: ${heiti}`);
      haettaVid();
      if (afram) Object.assign(d, nyttDrog());
      teikna();
      if (afram) fokus.current = "url";
      buid(efniId, afram);
    } finally {
      iGangi.current = false;
      setVinnur("");
    }
  };
  const haettaVid = () => { if (d.valin) URL.revokeObjectURL(d.valin.src); d.haett = true; DROG.delete(k); };

  const R = (x: Lykill, heiti: string, a: Record<string, unknown> = {}, undir?: ReactNode): ReactNode => (
    <Reitur heiti={heiti}>{(id) => <><input id={id} data-r={x} value={f[x]} aria-invalid={villa?.um === x || undefined} onChange={(v) => set(x, v.target.value)} {...a} />{undir}</>}</Reitur>
  );
  const vefverd = d.svar?.verd, slegid = lesaTolu(f.verd);
  const munar = vefverd != null && slegid != null && Math.abs((d.medVsk ? slegid : medVsk(slegid, vsk)) - vefverd) >= 1;
  const flokkar = [...new Set(allt.efni.map((x) => x.flokkur))].sort((a, b) => a.localeCompare(b, "is"));
  const nyVerslun = f.verslun.trim() && !birgir;
  // Hvað reiknast í raun af verðinu sem stendur í reitnum: sérverð sem er í gildi, eða afsláttur verslunarinnar
  const flyst = !!e && !!verd && breytt("verslun") && (birgir?.id ?? "") !== verd.birgir_id;
  const stendur = e ? (flyst ? undefined : verd) : til && birgir ? samaVerd(allt.verd, til.id, birgir.id, pakkningar, slod, notad(til.id)) : undefined;
  const ser = stendur && gildandiVerd(stendur, birgir ?? undefined, idag)?.adferd === "serverd" ? stendur.serverd! : null, afslattur = birgir?.afslattur ?? 0;
  const reiknast = ser != null ? (e ? "" : `Sérverðið ${kr(ser)} án VSK gildir áfram hjá ${birgir!.heiti}.`)
    : slegid && afslattur > 0 ? `${tala(afslattur, 1)}% afsláttur hjá ${birgir!.heiti} dregst af: ${kr((d.medVsk ? anVsk(slegid, vsk) : slegid) * (1 - afslattur / 100))} án VSK.` : "";
  const pakkningarreitur = R("pakkning", `Hve margir ${ein} í pakkningu`, { inputMode: "decimal", placeholder: tala(erft, 4) }, erft !== 1 ? <p className={`${s.mjukt} ${s.smatt}`}>Varan er skráð svona. Sláðu inn aðra tölu sé pakkningin önnur.</p> : null);
  return (
    <form ref={form} className={`${s.form} ${s.voruform}`} noValidate data-ovistad={ovistad || undefined} onSubmit={(x) => { x.preventDefault(); void vista(false); }}>
      <h3>{e ? "Breyta vöru" : "Bæta við vöru"}</h3>
      <fieldset className={s.reitasvid} disabled={!!vinnur}>
      <div className={s.hlekkur}>
        {R("url", "Hlekkur á vöruna", {
          inputMode: "url", autoComplete: "off", placeholder: "Límdu hlekkinn hér, þá fyllist hitt út",
          // Sum lyklaborð í síma líma án þess að láta vita: mörg tákn í einu eru líming
          onChange: (v: React.ChangeEvent<HTMLInputElement>) => { const nu = v.target.value, limt = innskot(f.url, nu) > 8 || (v.nativeEvent as InputEvent).inputType === "insertFromPaste"; set("url", nu); if (limt) lesa(nu); },
          onBlur: () => lesa(f.url),
          onKeyDown: (v: React.KeyboardEvent) => { if (v.key === "Enter" && slodUrTexta(f.url) && slodUrTexta(f.url) !== d.lesid) { v.preventDefault(); lesa(f.url); } },
        })}
        {slod && !d.les && d.lesid === slod ? <button type="button" className={s.takki} onClick={() => lesa(f.url, true)}><RefreshCw size={16} aria-hidden="true" />Lesa aftur</button> : null}
      </div>
      <p role="status" className={`${s.lestur} ${s.smatt} ${d.les ? s.lesid : s.mjukt}`}>{d.les ? "Les vöruna …" : d.bodskapur}</p>
      <div className={s.vorureitir}>
        <div className={s.formmynd}>
          <div className={s.stormynd}><Mynd src={src} stor /></div>
          <div className={s.rod}><Myndahnappar valin={(b) => void velja(b)} taka={takaMynd} hefur={!!src && (!!e || !!d.valin || !!d.svar?.mynd)} upptekinn={!!vinnur} villa={(t) => segja(t, true)} /></div>
        </div>
        <div className={s.reitir}>
          <div className={s.heil}>{R("heiti", "Heiti", { maxLength: 200, list: "apexc-vorur", autoComplete: "off", required: true }, !e && til ? <p className={`${s.mjukt} ${s.smatt}`}>Þessi vara er til og er notuð áfram.</p> : null)}<datalist id="apexc-vorur">{e ? null : allt.efni.map((x) => <option key={x.id} value={x.heiti} />)}</datalist></div>
          {!e || einfaldur ? R("fjoldi", "Fjöldi", { inputMode: "decimal" }) : null}
          <Reitur heiti="Eining">{(id) => (
            <select id={id} value={eining} disabled={e ? iUppskrift : !!til} onChange={(v) => set("eining", v.target.value)}>{Object.entries(EININGAR).map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>
          )}</Reitur>
          <div className={s.heil}>
            <Reitur heiti={`Verð á ${pakkaheiti}`}>{(id) => (
              <div className={s.verdreitur}>
                <input id={id} data-r="verd" inputMode="decimal" value={f.verd} aria-invalid={villa?.um === "verd" || undefined} onChange={(v) => set("verd", v.target.value)} />
                <select aria-label="Er VSK í verðinu" value={d.medVsk ? "1" : "0"} onChange={(v) => skiptaVsk(v.target.value === "1")}><option value="1">kr með VSK</option><option value="0">kr án VSK</option></select>
              </div>
            )}</Reitur>
            {munar ? <p className={`${s.rod} ${s.smatt}`}>Búðin segir {kr(vefverd)} með VSK.<button type="button" className={`${s.takki} ${s.litill}`} onClick={() => { f.verd = tala(d.medVsk ? vefverd : anVsk(vefverd, vsk), 2); d.sjalf.verd = f.verd; geyma(); }}>Nota það verð</button></p> : null}
            {reiknast ? <p className={`${s.mjukt} ${s.smatt} ${s.reiknast}`}>{reiknast}</p> : null}
          </div>
          {pakkningOpin ? <div className={s.heil}>{pakkningarreitur}</div> : null}
          <div className={s.heil}>{R("verslun", "Verslun", { maxLength: 200, list: "apexc-verslanir", autoComplete: "off" }, <p className={`${s.mjukt} ${s.smatt}`}>{flyst ? "Verðið færist á þessa verslun. Breyttu því sé það annað þar." : nyVerslun ? "Ný verslun, hún bætist við birgjana." : f.verslun.trim() && birgir && !samaHeiti(birgir.heiti, f.verslun) ? `Skráist á ${birgir.heiti}.` : ""}</p>)}<datalist id="apexc-verslanir">{allt.birgjar.map((b) => <option key={b.id} value={b.heiti} />)}</datalist></div>
        </div>
      </div>
      <details className={s.uppskrift}>
        <summary>Meira</summary>
        <div className={`${s.kortEfni} ${s.reitir}`}>
          {R("flokkur", "Flokkur", { list: "apexc-voruflokkar", autoComplete: "off", placeholder: til && !e ? til.flokkur : ANNAD })}<datalist id="apexc-voruflokkar">{flokkar.map((x) => <option key={x} value={x} />)}</datalist>
          {pakkningOpin ? null : pakkningarreitur}
          {R("ath", "Athugasemd, fylgir listanum")}
        </div>
      </details>
      </fieldset>
      {villa ? <p role="alert" className={s.rautt}>{villa.texti}</p> : null}
      <div className={s.rod}>
        <button type="submit" className={`${s.takki} ${s.blar}`} disabled={!!vinnur}>{vinnur === "les" ? "Les vöruna …" : vinnur ? "Vista …" : e ? "Vista" : "Bæta á listann"}</button>
        {e ? null : <button type="button" className={s.takki} disabled={!!vinnur} onClick={() => void vista(true)}>Bæta við og taka næstu</button>}
        <button type="button" className={`${s.takki} ${s.ber}`} disabled={!!vinnur} onClick={() => { haettaVid(); haetta(); }}>Hætta við</button>
      </div>
    </form>
  );
}
