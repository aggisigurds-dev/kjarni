/** Brú í Slökkvitæki-appið (24.12.2026). TurboPaint á enga innskráningu og má ekki lesa fyrirtaeki/uttaeki sjálft. Appið
 * opnar TurboPaint (nýr flipi eða innfelld síða) og svarar hér um nafn staðar og tækjalista með réttindum þess sem er
 * innskráður þar. Hinn endinn: js/patches/566-turbopaint-bru.js í slokkvitaeki. Aðeins lestur, ekkert aðgangstákn.
 *
 * Er TurboPaint opnað eitt og sér (bókamerki) er enginn til að spyrja: þá kastar brúin BruVantar og viðmótið SEGIR að
 * tækjalistinn vanti — aldrei „0 tæki". */

import type { UttektTaeki } from "./uttekt";

export const APPID = "https://slokkvitaeki.netlify.app";
export const BRU_VANTAR = "Tækjalistinn og nöfnin fylgja þegar TurboPaint er opnað úr Slökkvitæki-appinu.";

export class BruVantar extends Error {
  constructor(texti = BRU_VANTAR) {
    super(texti);
    this.name = "BruVantar";
  }
}

export type StadurUrAppi = { id: number; nafn: string | null; heimilisfang: string | null; status: string | null };
export type SvarStadar = { stadur: StadurUrAppi | null; taeki: UttektTaeki[] };

const BID = 8000;
let nr = 0;

/** Glugginn sem opnaði TurboPaint: ramminn utan um innfellda síðu, annars flipinn sem opnaði þennan. */
export function appGluggi(): Window | null {
  if (typeof window === "undefined") return null;
  if (window.parent && window.parent !== window) return window.parent;
  const o = window.opener as Window | null;
  return o && !o.closed ? o : null;
}

export function spyrjaAppid<T>(hvad: string, gogn: Record<string, unknown> = {}, bid = BID): Promise<T> {
  const app = appGluggi();
  if (!app) return Promise.reject(new BruVantar());
  const id = `tp-${Date.now().toString(36)}-${++nr}`;
  return new Promise<T>((ok, nei) => {
    const loka = () => {
      clearTimeout(t);
      window.removeEventListener("message", svar);
    };
    const svar = (e: MessageEvent) => {
      if (e.origin !== APPID || e.source !== app) return;
      const d = e.data as { type?: string; id?: string; ok?: boolean; gogn?: T; villa?: string } | null;
      if (!d || d.type !== "tp-svar" || d.id !== id) return;
      loka();
      if (d.ok) ok(d.gogn as T);
      else nei(new Error(d.villa || "Appið gat ekki svarað"));
    };
    const t = setTimeout(() => {
      loka();
      nei(new BruVantar("Slökkvitæki-appið svaraði ekki. Hafðu flipann þess opinn og reyndu aftur."));
    }, bid);
    window.addEventListener("message", svar);
    app.postMessage({ type: "tp-spurn", id, hvad, ...gogn }, APPID);
  });
}

/** Síðasti listi hvers staðar í þessum flipa: loki notandinn appinu á meðan hann teiknar gildir listinn sem kom við opnun. */
const sidast = new Map<number, SvarStadar>();

/** Nafn staðar og tæki. `null` = óþekkt (enginn til að spyrja og ekkert geymt) — EKKI það sama og „engin tæki". */
export async function saekjaStadUrAppi(cid: number): Promise<{ svar: SvarStadar | null; villa: string | null }> {
  try {
    const svar = await spyrjaAppid<SvarStadar>("stadur", { cid });
    sidast.set(cid, svar);
    return { svar, villa: null };
  } catch (err) {
    return { svar: sidast.get(cid) ?? null, villa: err instanceof Error ? err.message : BRU_VANTAR };
  }
}

/** Blað sem safnið afhendir ekki þjóni Kjarna (Hafnarfjörður lokar á erlenda netþjóna): appið sækir það um sitt eigið fall,
 * sem á spegil af þeim blöðum. Aðeins skjöl skjalasafnanna — fallið í appinu ræður hvaða hýslar eru leyfðir. */
export async function saekjaSkjalUrAppi(url: string): Promise<{ blob: Blob; nafn: string }> {
  const r = await spyrjaAppid<{ baeti: ArrayBuffer; tegund: string }>("skjal", { url }, 45000);
  let nafn = "teikning";
  try {
    nafn = decodeURIComponent(new URL(url).pathname.split("/").pop() || nafn);
  } catch {
    /* heitið er aðeins merkimiði */
  }
  return { blob: new Blob([r.baeti], { type: r.tegund }), nafn };
}

export const leitaIAppi = (mynstur: string, numer: number | null) => spyrjaAppid<StadurUrAppi[]>("leit", { mynstur, numer });

export const taekiMargraStada = (cids: number[]) =>
  spyrjaAppid<(UttektTaeki & { fyrirtaeki_id: number })[]>("taeki", { cids }, 15000);
