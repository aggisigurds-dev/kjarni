// Húsgerð — hamurinn „Hús og breytingar" (Agnar 25.12.2026: „Vantar þar líka helst lofthæðina og svona hálfgert 3d af
// húsinu. Erum að fara innrétta þar … smíða milliloft og breyta brunaveggjum í ei90" · „frekar bara sér ham í turboprint").
//
// Reiknikjarninn: engin viðmótskóði, engin three.js. Hlutirnir eru venjulegir hlutir á borðinu (kassi, lína, rými) sem
// bera reitinn `husgerd`, svo vistun, afturköllun, afritun og samstilling milli tækja fylgja með. Ekkert af þessu fer í
// úttektarteikningu Slökkvitækis: „Vista í úttekt" skrifar aðeins tákn og veggi, og veggur hér er EKKI `veggur: true`.
//
// SALARHÆÐ ER EKKI LOFTHÆÐ. Aðaluppdrættir og skráningartafla gefa salarhæð (gólf að efri brún þaks eða næsta gólfs). Frí
// hæð er það sem stendur eftir þegar þakið er dregið frá, og undir bitum er hún enn minni. Allar tölur notanda eru í metrum.

import { innan, localCorners, shoelaceArea } from "./room-polygon";
import type { HerbergiReitur, HlutReitur, Utlit } from "./innretting";
import type { BoardObject, LineObject, RectObject } from "./types";

export type EiFlokkur = 0 | 30 | 60 | 90 | 120;
export const EI_FLOKKAR: EiFlokkur[] = [0, 30, 60, 90, 120];
/** Er fyrir í húsinu · bætist við · verður tekið niður. */
export type Stada = "til" | "nytt" | "burt";
/** Brunaálag hólfsins, MJ/m²: undir 800 · 800–1.600 · yfir 1.600. */
export type Alag = "lagt" | "medal" | "hatt";

/** Húsið sjálft: kassi utan um útveggina. Mænirinn liggur eftir miðju lengri hliðarinnar. */
export interface HusReitur {
  gerd: "hus";
  /** Salarhæð við langvegg (gólf að efri brún þaks). */
  vegghaed: number;
  /** Salarhæð í mæni. Jafnt og `vegghaed` = flatt þak. */
  maenir: number;
  /** Þykkt þaksins: það sem dregst frá salarhæðinni á milli bita. */
  thak: number;
  /** Frí hæð UNDIR bitum. Vantar = engir bitar niður úr þakinu. `sula` = hæðin við innri súluröð, `fra` metra frá vegg. */
  bitar?: { vidVegg: number; iMaeni: number; sula?: { fra: number; haed: number } | null } | null;
  /** Bil milli bita í metrum (aðeins fyrir þrívíddina). */
  bitabil?: number;
  /** Útlit hússins á raunmyndinni (innretting.ts). */
  utlit?: Utlit;
}
export interface VeggReitur {
  gerd: "veggur";
  nu: EiFlokkur;
  verdur: EiFlokkur;
  /** Neðri brún (sjálfgefið gólf, 0). */
  fra?: number;
  /** Efri brún. null / vantar = upp í þak. */
  upp?: number | null;
}
export interface OpReitur {
  gerd: "op";
  haed: number;
  /** Vantar = er fyrir. */
  stada?: Stada;
}
export type BilTegund = "folksbill" | "jeppi" | "breyttur" | "sendibill";
/** Bíll í réttri stærð: kassi á borðinu. `stefna` = hvert framendinn snýr, gráður réttsælis frá „til hægri". */
export interface BillReitur {
  gerd: "bill";
  tegund: BilTegund;
  stefna: 0 | 90 | 180 | 270;
}
export interface LoftReitur {
  gerd: "loft";
  /** Milliloft er opinn pallur inni í rýminu; „haed" er næsta hæð hússins (annað brunahólf ofan á). */
  hlutverk: "milliloft" | "haed";
  /** Efri brún gólfsins. */
  golf: number;
  thykkt: number;
  stada: Stada;
}
/** Rýmið sem á að breyta — eitt brunahólf. */
export interface HolfReitur {
  gerd: "holf";
  alag: Alag;
}
export type HusHlutur = HusReitur | VeggReitur | OpReitur | LoftReitur | HolfReitur | BillReitur | HlutReitur | HerbergiReitur;
export type HusGerd = "hus" | "holf" | "milliloft" | "haed" | "veggur" | "op";

/* ── Reglur (byggingarreglugerð 112/2012, lesin 25.12.2026) ────────────────────────────────────────────────────── */

/** 6.8.2 gr. og rg. 581/1995 4. gr.: lofthæð vinnurýma, frá fullfrágengnu gólfi að lofti. */
export const LAGMARKS_LOFTHAED = 2.5;
/** 9.3.2 gr.: opinn millipallur stærri en þetta í notkunarflokki 1 (eða yfir helmingi hæðarinnar undir) telst sérstök hæð;
 * í öðrum notkunarflokkum eru mörkin 100 m². */
export const PALLUR_ER_HAED_M2 = 200;

/** Meginbrunahólf í einnar til tveggja hæða húsi: 9.6.11 gr. tafla 9.06 (EI), 9.6.12 gr. tafla 9.07 (stærð, með reyklosun og
 * brunaviðvörun en án úðakerfis) og 9.9.3 gr. tafla 9.11 (R, „meðal" áhætta). Burðarvirki sem heldur EI-vegg má ekki hafa
 * lægri kröfu en veggurinn, svo R fylgir EI (9.9.2 gr.). */
export const ALAG_REGLUR: Record<Alag, { heiti: string; stutt: string; ei: EiFlokkur; r: EiFlokkur; hamark: number }> = {
  lagt: { heiti: "undir 800 MJ/m²", stutt: "undir 800", ei: 90, r: 90, hamark: 2000 },
  medal: { heiti: "800–1.600 MJ/m²", stutt: "800–1.600", ei: 90, r: 90, hamark: 1000 },
  hatt: { heiti: "yfir 1.600 MJ/m²", stutt: "yfir 1.600", ei: 120, r: 120, hamark: 1000 },
};

/** Dæmigerð mál í metrum án spegla, námunduð upp. Breyttur jeppi er á 38–44 tommu dekkjum. */
export const BILAR: Record<BilTegund, { heiti: string; lengd: number; breidd: number; haed: number }> = {
  folksbill: { heiti: "Fólksbíll", lengd: 4.6, breidd: 1.85, haed: 1.5 },
  jeppi: { heiti: "Jeppi", lengd: 5, breidd: 2, haed: 2 },
  breyttur: { heiti: "Breyttur jeppi", lengd: 5.3, breidd: 2.4, haed: 2.4 },
  sendibill: { heiti: "Sendibíll", lengd: 6, breidd: 2.05, haed: 2.75 },
};
/** Ný innkeyrsluhurð: jeppi á stórum dekkjum og hár sendibíll komast inn. */
export const INNKEYRSLA = { breidd: 4, haed: 3.5 };
/** Vinnuviðmið hamsins (ekki reglugerð): rými beggja vegna bíls í hurð, yfir honum, og á milli bíla sem unnið er við. */
export const BIL_I_HURD = 0.3, BIL_YFIR = 0.2, VINNUBIL = 1;

/** Sömu litir og í brunaveggjablaðinu sem Agnar vinnur með: EI 60 appelsínugult, EI 90 rautt. */
export const EI_LITIR: Record<EiFlokkur, string> = { 0: "#78716c", 30: "#eab308", 60: "#ea7d00", 90: "#cc1420", 120: "#6b0f1a" };
export function eiHeiti(f: EiFlokkur): string {
  return f ? `EI ${f}` : "enginn";
}

/** Útlit og heiti hlutar á borðinu eftir gerð. */
export const HUS_UTLIT: Record<HusGerd, { heiti: string; stroke: string; fill: string }> = {
  hus: { heiti: "Húsið", stroke: "#1c1917", fill: "transparent" },
  holf: { heiti: "Verkstæðið", stroke: "#1d4ed8", fill: "#1d4ed826" },
  milliloft: { heiti: "Milliloft", stroke: "#0f766e", fill: "#0f766e33" },
  haed: { heiti: "2. hæð", stroke: "#57534e", fill: "#57534e26" },
  veggur: { heiti: "Brunaveggur", stroke: EI_LITIR[90], fill: "transparent" },
  op: { heiti: "Hurðarop", stroke: "#0284c7", fill: "transparent" },
};

/* ── Að finna hlutina ──────────────────────────────────────────────────────────────────────────────────────────── */

type Med<O, R> = O & { husgerd: R };
export type HusObj = Med<RectObject, HusReitur>;
export type HolfObj = Med<RectObject, HolfReitur>;
export type LoftObj = Med<RectObject, LoftReitur>;
export type VeggObj = Med<LineObject, VeggReitur>;
export type OpObj = Med<LineObject, OpReitur>;
export type BillObj = Med<RectObject, BillReitur>;
export type HlutObj = Med<RectObject, HlutReitur>;
export type HerbergiObj = Med<RectObject, HerbergiReitur>;

export interface Husid {
  hus: HusObj | null;
  holf: HolfObj | null;
  loft: LoftObj[];
  veggir: VeggObj[];
  op: OpObj[];
  bilar: BillObj[];
  /** Innréttingin: vélar, rekkar og herbergi (innretting.ts). */
  hlutir: HlutObj[];
  herbergi: HerbergiObj[];
}

/** Hlutir hamsins á borðinu. Faldir hlutir teljast ekki. Séu tveir kassar merktir „hús" ræður sá fyrsti. */
export function lesaHusid(objects: BoardObject[]): Husid {
  const ut: Husid = { hus: null, holf: null, loft: [], veggir: [], op: [], bilar: [], hlutir: [], herbergi: [] };
  for (const o of objects) {
    const g = o.husgerd;
    if (!g || o.hidden) continue;
    if (o.type === "rect") {
      if (g.gerd === "hus") ut.hus ??= o as HusObj;
      else if (g.gerd === "holf") ut.holf ??= o as HolfObj;
      else if (g.gerd === "loft") ut.loft.push(o as LoftObj);
      else if (g.gerd === "bill") ut.bilar.push(o as BillObj);
      else if (g.gerd === "hlutur") ut.hlutir.push(o as HlutObj);
      else if (g.gerd === "herbergi") ut.herbergi.push(o as HerbergiObj);
    } else if (o.type === "line" || o.type === "polyline") {
      if (g.gerd === "veggur") ut.veggir.push(o as VeggObj);
      else if (g.gerd === "op") ut.op.push(o as OpObj);
    }
  }
  return ut;
}

/* ── Hæðir ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

export interface Bil {
  min: number;
  max: number;
}
type Kassi = { x: number; y: number; width: number; height: number };

/** Þversnið hússins: `u` = metrar frá nær langvegg, 0 við vegg og `half` í mæni. */
export function thversnid(hus: Kassi, ppm: number) {
  const langsX = hus.width >= hus.height;
  const breidd = (langsX ? hus.height : hus.width) / ppm;
  const half = breidd / 2;
  const s = (x: number, y: number) => (langsX ? y - hus.y : x - hus.x) / ppm;
  return { langsX, breidd, half, s, u: (x: number, y: number) => uAf(s(x, y), breidd) };
}
function uAf(s: number, breidd: number): number {
  return Math.max(0, Math.min(s, breidd - s));
}

/** Neðri brún þaks á milli bita, `u` metra frá langvegg. */
export function undirThaki(r: HusReitur, u: number, half: number): number {
  const k = half > 0 ? Math.min(1, Math.max(0, u / half)) : 0;
  return r.vegghaed + (r.maenir - r.vegghaed) * k - r.thak;
}

/** Neðri brún bita, `u` metra frá langvegg. null = engir bitar. */
export function undirBita(r: HusReitur, u: number, half: number): number | null {
  const b = r.bitar;
  if (!b) return null;
  const p: [number, number][] = [[0, b.vidVegg]];
  if (b.sula && b.sula.fra > 0 && b.sula.fra < half) p.push([b.sula.fra, b.sula.haed]);
  p.push([half, b.iMaeni]);
  const v = Math.min(half, Math.max(0, u));
  for (let i = 1; i < p.length; i++) {
    const [u0, h0] = p[i - 1], [u1, h1] = p[i];
    if (v <= u1 || i === p.length - 1) return u1 > u0 ? h0 + ((h1 - h0) * (v - u0)) / (u1 - u0) : h1;
  }
  return b.iMaeni;
}

/** Bil fallsins f(u) yfir svæði sem nær frá s0 til s1 þvert á húsið (metrar frá öðrum langveggnum). */
function bilYfir(f: (u: number) => number, s0: number, s1: number, breidd: number, brot: number[]): Bil {
  const a = Math.max(0, Math.min(s0, s1)), b = Math.min(breidd, Math.max(s0, s1));
  const stadir = [a, b];
  for (const k of [breidd / 2, ...brot, ...brot.map((x) => breidd - x)]) if (k > a && k < b) stadir.push(k);
  const h = stadir.map((s) => f(uAf(s, breidd)));
  return { min: Math.min(...h), max: Math.max(...h) };
}

export interface FriHaed {
  /** Á milli bita: gólf að þakklæðningu. */
  milliBita: Bil;
  /** Undir bitum. null = engir bitar skráðir. */
  undirBitum: Bil | null;
}

/** Frí hæð yfir svæði (kassi utan um það), mæld frá gólfi í hæðinni `golf`. */
export function friHaed(hus: HusObj, svaedi: Kassi, ppm: number, golf = 0): FriHaed {
  const r = hus.husgerd;
  const t = thversnid(hus, ppm);
  const s0 = t.s(svaedi.x, svaedi.y), s1 = t.s(svaedi.x + svaedi.width, svaedi.y + svaedi.height);
  const brot = r.bitar?.sula ? [r.bitar.sula.fra] : [];
  const m = bilYfir((u) => undirThaki(r, u, t.half) - golf, s0, s1, t.breidd, []);
  const b = r.bitar ? bilYfir((u) => (undirBita(r, u, t.half) ?? 0) - golf, s0, s1, t.breidd, brot) : null;
  return { milliBita: m, undirBitum: b };
}

/* ── Fletir ────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** Horn hlutar í borðhnitum (snúningur um efra vinstra hornið, eins og Konva). */
export function hornABordi(o: Pick<RectObject, "x" | "y" | "width" | "height" | "horn"> & { rotation?: number }): number[] {
  const a = ((o.rotation || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const l = localCorners(o);
  return l.map((v, i) => (i % 2 ? o.y + s * l[i - 1] + c * v : o.x + c * v - s * l[i + 1]));
}

/** Flatarmál (borðdílar²) þess hluta marghyrningsins sem er innan kassans (Sutherland–Hodgman). */
export function skorunVidKassa(horn: number[], k: Kassi): number {
  let p: [number, number][] = [];
  for (let i = 0; i + 1 < horn.length; i += 2) p.push([horn[i], horn[i + 1]]);
  const brunir: [0 | 1, number, 1 | -1][] = [[0, k.x, 1], [0, k.x + k.width, -1], [1, k.y, 1], [1, k.y + k.height, -1]];
  for (const [as, gildi, att] of brunir) {
    const inni = (q: [number, number]) => (q[as] - gildi) * att >= 0;
    const ut: [number, number][] = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      const ia = inni(a), ib = inni(b);
      if (ia) ut.push(a);
      if (ia !== ib) {
        const t = (gildi - a[as]) / (b[as] - a[as]);
        ut.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    p = ut;
    if (p.length < 3) return 0;
  }
  return shoelaceArea(p.flat());
}

export function flotur(o: Pick<RectObject, "width" | "height" | "horn">, ppm: number): number {
  return shoelaceArea(localCorners(o)) / (ppm * ppm);
}

export interface LoftMal {
  id: string;
  heiti: string;
  m2: number;
  golf: number;
  /** Frí hæð undir loftinu. */
  undir: number;
  /** Frí hæð ofan á því. null = ekkert hús skilgreint. */
  yfir: FriHaed | null;
  /** Minnsta fría hæðin ofan á (undir bita séu þeir skráðir). */
  yfirMinnst: number | null;
  undirNaegir: boolean;
  yfirNaegir: boolean;
}

export function loftMal(o: LoftObj, hus: HusObj | null, ppm: number): LoftMal {
  const r = o.husgerd;
  const yfir = hus ? friHaed(hus, o, ppm, r.golf) : null;
  const yfirMinnst = yfir ? (yfir.undirBitum ?? yfir.milliBita).min : null;
  const undir = r.golf - r.thykkt;
  return {
    id: o.id,
    heiti: o.name,
    m2: flotur(o, ppm),
    golf: r.golf,
    undir,
    yfir,
    yfirMinnst,
    undirNaegir: undir >= LAGMARKS_LOFTHAED - 0.005,
    yfirNaegir: yfirMinnst == null || yfirMinnst >= LAGMARKS_LOFTHAED - 0.005,
  };
}

/* ── Brunaveggir ───────────────────────────────────────────────────────────────────────────────────────────────── */

export interface Butur {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}
/** Bútar línunnar í borðhnitum. */
export function butarLinu(o: LineObject): Butur[] {
  const ut: Butur[] = [];
  const p = o.points;
  for (let i = 2; i + 1 < p.length; i += 2) {
    const b = { ax: o.x + p[i - 2], ay: o.y + p[i - 1], bx: o.x + p[i], by: o.y + p[i + 1] };
    if (Math.hypot(b.bx - b.ax, b.by - b.ay) > 0.01) ut.push(b);
  }
  return ut;
}

/** Efri brún veggjar á 0–1 eftir bútnum, í metrum frá gólfi: þakið, eða `upp` sé það lægra. */
export function toppurVeggjar(b: Butur, r: VeggReitur, hus: HusObj | null, ppm: number): (t: number) => number {
  if (!hus) return () => r.upp ?? 3;
  const th = thversnid(hus, ppm);
  return (t) => {
    const u = th.u(b.ax + (b.bx - b.ax) * t, b.ay + (b.by - b.ay) * t);
    const thak = undirThaki(hus.husgerd, u, th.half);
    return r.upp != null ? Math.min(r.upp, thak) : thak;
  };
}

/** Staðir eftir bútnum (0–1) þar sem efri brúnin brotnar: endar og mænir. */
export function brotVeggjar(b: Butur, hus: HusObj | null, ppm: number): number[] {
  const ut = [0, 1];
  if (hus) {
    const th = thversnid(hus, ppm);
    const s0 = th.s(b.ax, b.ay), s1 = th.s(b.bx, b.by);
    const t = (th.half - s0) / (s1 - s0);
    if (Number.isFinite(t) && t > 0.001 && t < 0.999) ut.push(t);
  }
  return ut.sort((a, c) => a - c);
}

export interface VeggMal {
  id: string;
  heiti: string;
  nu: EiFlokkur;
  verdur: EiFlokkur;
  lengd: number;
  m2: number;
}

export function veggMal(o: VeggObj, hus: HusObj | null, ppm: number): VeggMal {
  const r = o.husgerd;
  const nedri = r.fra ?? 0;
  let lengd = 0, m2 = 0;
  for (const b of butarLinu(o)) {
    const L = Math.hypot(b.bx - b.ax, b.by - b.ay) / ppm;
    const topp = toppurVeggjar(b, r, hus, ppm);
    const brot = brotVeggjar(b, hus, ppm);
    lengd += L;
    for (let i = 1; i < brot.length; i++) {
      // Á milli brota er efri brúnin bein nema `upp` skeri þakið: 16 bil duga þá í < 0,1 %.
      const n = r.upp == null ? 1 : 16;
      const d = (brot[i] - brot[i - 1]) / n;
      for (let j = 0; j < n; j++) {
        const h0 = Math.max(0, topp(brot[i - 1] + d * j) - nedri), h1 = Math.max(0, topp(brot[i - 1] + d * (j + 1)) - nedri);
        m2 += ((h0 + h1) / 2) * d * L;
      }
    }
  }
  return { id: o.id, heiti: o.name, nu: r.nu, verdur: r.verdur, lengd, m2 };
}

export interface EiHopur {
  nu: EiFlokkur;
  verdur: EiFlokkur;
  lengd: number;
  m2: number;
  veggir: VeggMal[];
  /** Hurðir og hlerar í þessum veggjum: sama brunamótstaða og veggurinn (9.6.13 gr.). */
  op: number;
}

/** Fjarlægð punkts frá bút (borðdílar). */
function fjarlaegd(px: number, py: number, b: Butur): number {
  const dx = b.bx - b.ax, dy = b.by - b.ay;
  const t = Math.max(0, Math.min(1, ((px - b.ax) * dx + (py - b.ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - b.ax - dx * t, py - b.ay - dy * t);
}
/** Veggurinn sem opið er í: miðja ops innan 0,6 m frá honum og næst honum. */
export function veggurOps(op: OpObj, veggir: VeggObj[], ppm: number): VeggObj | null {
  const b = butarLinu(op)[0];
  if (!b) return null;
  const mx = (b.ax + b.bx) / 2, my = (b.ay + b.by) / 2;
  let best: VeggObj | null = null, d0 = 0.6 * ppm;
  for (const v of veggir) {
    for (const s of butarLinu(v)) {
      const d = fjarlaegd(mx, my, s);
      if (d < d0) {
        d0 = d;
        best = v;
      }
    }
  }
  return best;
}

/** Brunaveggirnir flokkaðir eftir breytingu — mest vinna fyrst, óbreyttir síðast. */
export function eiSamantekt(h: Husid, ppm: number): EiHopur[] {
  const hopar = new Map<string, EiHopur>();
  const lykill = (v: { nu: EiFlokkur; verdur: EiFlokkur }) => `${v.nu}-${v.verdur}`;
  for (const v of h.veggir) {
    if (!v.husgerd.nu && !v.husgerd.verdur) continue; // venjulegur veggur, aðeins í þrívídd
    const m = veggMal(v, h.hus, ppm);
    const g = hopar.get(lykill(m)) ?? { nu: m.nu, verdur: m.verdur, lengd: 0, m2: 0, veggir: [], op: 0 };
    g.lengd += m.lengd;
    g.m2 += m.m2;
    g.veggir.push(m);
    hopar.set(lykill(m), g);
  }
  for (const o of h.op) {
    const v = veggurOps(o, h.veggir, ppm);
    const g = v ? hopar.get(lykill(v.husgerd)) : null;
    if (g) g.op++;
  }
  return [...hopar.values()].sort((a, b) => Number(a.nu === a.verdur) - Number(b.nu === b.verdur) || b.m2 - a.m2);
}

/* ── Brunahólfið ───────────────────────────────────────────────────────────────────────────────────────────────── */

export interface HolfMal {
  /** Gólfflötur afmörkunarinnar. */
  golf: number;
  /** Milliloft innan hennar (eftir breytingu: það sem er fyrir og nýtt, ekki það sem fer). */
  loft: number;
  /** Gólf og pallar saman. Taflan telur „allar hæðir hólfsins"; pallur undir mörkum 9.3.2 gr. telst ekki hæð, svo talan er
   * varfærin og brunahönnuður sker úr. */
  samtals: number;
  hamark: number;
  /** Hvað er eftir að hámarki (neikvætt = yfir). */
  eftir: number;
  /** Gólf næstu hæðar yfir hólfinu — skilur að tvö brunahólf og þarf sömu mótstöðu og veggirnir. */
  haedYfir: number;
  /** Milliloftin saman eru sérstök hæð í skilningi reglugerðarinnar (> 200 m² eða meira en helmingur gólfsins undir). */
  loftErHaed: boolean;
}

export function holfMal(h: Husid, ppm: number): HolfMal | null {
  if (!h.holf) return null;
  const horn = hornABordi(h.holf);
  const golf = flotur(h.holf, ppm);
  let loft = 0, haedYfir = 0, staersta = 0;
  for (const l of h.loft) {
    if (l.husgerd.stada === "burt") continue;
    const m2 = skorunVidKassa(horn, l) / (ppm * ppm);
    if (l.husgerd.hlutverk === "haed") haedYfir += m2;
    else {
      loft += m2;
      staersta = Math.max(staersta, m2);
    }
  }
  const hamark = ALAG_REGLUR[h.holf.husgerd.alag].hamark;
  const samtals = golf + loft;
  return { golf, loft, samtals, hamark, eftir: hamark - samtals, haedYfir, loftErHaed: staersta > PALLUR_ER_HAED_M2 || loft > golf / 2 };
}

/* ── Innkeyrsluhurðir og bílar (Agnar 25.12.2026: „nokkrar fleiri innkeyrsluhurðir, sem bíll og jeppi kemst inn og getur
 * verið pláss fyrir nokkra bíla inni") ─────────────────────────────────────────────────────────────────────────── */

export interface Hlid {
  /** Byrjun hliðarinnar, stefnan eftir henni og stefnan inn í húsið (borðhnit, einingarvigrar). */
  x: number;
  y: number;
  ex: number;
  ey: number;
  nx: number;
  ny: number;
  lengd: number;
  langveggur: boolean;
}
export function hlidarHuss(h: Kassi): Hlid[] {
  const l = h.width >= h.height;
  return [
    { x: h.x, y: h.y + h.height, ex: 1, ey: 0, nx: 0, ny: -1, lengd: h.width, langveggur: l },
    { x: h.x, y: h.y, ex: 1, ey: 0, nx: 0, ny: 1, lengd: h.width, langveggur: l },
    { x: h.x, y: h.y, ex: 0, ey: 1, nx: 1, ny: 0, lengd: h.height, langveggur: !l },
    { x: h.x + h.width, y: h.y, ex: 0, ey: 1, nx: -1, ny: 0, lengd: h.height, langveggur: !l },
  ];
}
export const eftirHlid = (s: Hlid, x: number, y: number) => (x - s.x) * s.ex + (y - s.y) * s.ey;
export const inn = (s: Hlid, x: number, y: number) => (x - s.x) * s.nx + (y - s.y) * s.ny;

export interface Innkeyrsla {
  op: OpObj;
  breidd: number;
  haed: number;
  stada: Stada;
  /** Frí hæð í hurðinni og fyrstu 3 m innan við hana: pallur yfir innkeyrslunni lækkar hana. */
  friHaed: number;
  /** Loftið sem lækkar hana, sé það til. */
  undir: LoftObj | null;
  hlid: Hlid;
  /** Miðja opsins eftir hliðinni (borðdílar). */
  midja: number;
}

/** Hurðir á útvegg sem bíll kemst um: 2,2 m eða breiðari. `eftir` = staðan eftir breytingu. */
export function innkeyrslur(h: Husid, ppm: number, eftir = true): Innkeyrsla[] {
  if (!h.hus) return [];
  const ut: Innkeyrsla[] = [];
  for (const op of h.op) {
    const stada = op.husgerd.stada ?? "til";
    const b = butarLinu(op)[0];
    if (!b || stada === (eftir ? "burt" : "nytt")) continue;
    const breidd = Math.hypot(b.bx - b.ax, b.by - b.ay) / ppm;
    if (breidd < 2.2) continue;
    const mx = (b.ax + b.bx) / 2, my = (b.ay + b.by) / 2;
    const hlid = hlidarHuss(h.hus).find((s) => {
      const e = eftirHlid(s, mx, my), samsida = Math.abs((b.bx - b.ax) * s.nx + (b.by - b.ay) * s.ny) < 0.2 * breidd * ppm;
      return samsida && Math.abs(inn(s, mx, my)) < 0.6 * ppm && e > 0 && e < s.lengd;
    });
    if (!hlid) continue;
    const midja = eftirHlid(hlid, mx, my);
    const braut = hornStadar(hlid, midja, breidd * ppm, 0, 3 * ppm);
    let friH = op.husgerd.haed, undir: LoftObj | null = null;
    for (const l of h.loft) {
      if (l.husgerd.stada === (eftir ? "burt" : "nytt") || skorunVidKassa(braut, l) < 0.2 * ppm * ppm) continue;
      const u = l.husgerd.golf - l.husgerd.thykkt;
      if (u < friH) {
        friH = u;
        undir = l;
      }
    }
    ut.push({ op, breidd, haed: op.husgerd.haed, stada, friHaed: friH, undir, hlid, midja });
  }
  return ut;
}

/** Rétthyrningur innan við hliðina: miðja eftir henni, breidd meðfram, og dýpt frá d0 til d1 inn í húsið. */
export function hornStadar(s: Hlid, midja: number, breidd: number, d0: number, d1: number): number[] {
  const p = (e: number, d: number) => [s.x + s.ex * e + s.nx * d, s.y + s.ey * e + s.ny * d];
  const a = midja - breidd / 2, b = midja + breidd / 2;
  return [...p(a, d0), ...p(b, d0), ...p(b, d1), ...p(a, d1)];
}

export function bilKemstInn(t: BilTegund, i: Innkeyrsla): boolean {
  const m = BILAR[t];
  return i.breidd >= m.breidd + 2 * BIL_I_HURD - 0.005 && i.friHaed >= m.haed + BIL_YFIR - 0.005;
}

/** Næsti lausi staður fyrir nýja innkeyrsluhurð á útvegg rýmisins: mitt í bili á milli burðarsúlna þar sem ekkert op er
 * fyrir (án `bitabil`: mitt í lausum veggbút). Langveggur á undan gafli. null = hvergi pláss. */
export function stadurInnkeyrslu(h: Husid, ppm: number, breidd = INNKEYRSLA.breidd): [number, number, number, number] | null {
  const hus = h.hus;
  if (!hus) return null;
  const horn = hornABordi(h.holf ?? hus), n = horn.length / 2;
  const laust: { s: Hlid; a: number; b: number }[] = [];
  for (const s of [...hlidarHuss(hus)].sort((p, q) => Number(q.langveggur) - Number(p.langveggur))) {
    const op = h.op.flatMap(butarLinu)
      .filter((b) => Math.abs(inn(s, (b.ax + b.bx) / 2, (b.ay + b.by) / 2)) < 0.6 * ppm)
      .map((b) => [eftirHlid(s, b.ax, b.ay), eftirHlid(s, b.bx, b.by)].sort((x, y) => x - y));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, p = [horn[2 * i], horn[2 * i + 1]], q = [horn[2 * j], horn[2 * j + 1]];
      if (Math.abs(inn(s, p[0], p[1])) > 0.6 * ppm || Math.abs(inn(s, q[0], q[1])) > 0.6 * ppm) continue;
      const [a, b] = [eftirHlid(s, p[0], p[1]), eftirHlid(s, q[0], q[1])].sort((x, y) => x - y);
      const bil = hus.husgerd.bitabil;
      if (s.langveggur && bil && bil > 1) {
        const fj = Math.max(1, Math.round(s.lengd / ppm / bil)), sk = s.lengd / fj;
        for (let k = 0; k < fj; k++) {
          const x0 = k * sk, x1 = x0 + sk;
          if (x0 > a - 0.4 * ppm && x1 < b + 0.4 * ppm && !op.some(([o0, o1]) => o1 > x0 && o0 < x1)) laust.push({ s, a: x0, b: x1 });
        }
      } else {
        let fra = a;
        for (const [o0, o1] of [...op.filter(([o0, o1]) => o1 > a && o0 < b).sort((x, y) => x[0] - y[0]), [b, b]]) {
          if (o0 > fra) laust.push({ s, a: fra, b: o0 });
          fra = Math.max(fra, o1);
        }
      }
    }
  }
  const nog = laust.find((l) => l.b - l.a >= (breidd + 0.8) * ppm);
  if (!nog) return null;
  const m = (nog.a + nog.b) / 2, [x0, y0, x1, y1] = hornStadar(nog.s, m, breidd * ppm, 0, 0);
  return [x0, y0, x1, y1];
}

/** Minnsta bil milli tveggja marghyrninga (borðdílar); 0 = þeir skarast. */
export function bilMilli(a: number[], b: number[]): number {
  const brunir = (p: number[]): Butur[] => Array.from({ length: p.length / 2 }, (_, i) => ({ ax: p[2 * i], ay: p[2 * i + 1], bx: p[(2 * i + 2) % p.length], by: p[(2 * i + 3) % p.length] }));
  if (innan(a, { x: b[0], y: b[1] }) || innan(b, { x: a[0], y: a[1] })) return 0;
  let d = Infinity;
  const kross = (p: Butur, x: number, y: number) => (p.bx - p.ax) * (y - p.ay) - (p.by - p.ay) * (x - p.ax);
  for (const p of brunir(a)) for (const q of brunir(b)) {
    if (kross(p, q.ax, q.ay) * kross(p, q.bx, q.by) < 0 && kross(q, p.ax, p.ay) * kross(q, p.bx, p.by) < 0) return 0;
    d = Math.min(d, fjarlaegd(p.ax, p.ay, q), fjarlaegd(q.ax, q.ay, p));
  }
  return d;
}

export interface BilMal {
  id: string;
  heiti: string;
  /** Allur bíllinn er innan rýmisins. */
  inni: boolean;
  /** Lægsta fría hæð yfir honum. */
  friHaed: number;
  haedNaegir: boolean;
  /** Bil í næsta bíl í metrum; null = enginn annar. */
  naesti: number | null;
  /** Fjöldi innkeyrsluhurða sem hann kemst um. */
  hurdir: number;
}

export function haedYfir(h: Husid, horn: number[], ppm: number): number {
  const xs = horn.filter((_, i) => i % 2 === 0), ys = horn.filter((_, i) => i % 2 === 1);
  const k = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
  const f = h.hus ? friHaed(h.hus, k, ppm) : null;
  const loft = h.loft.filter((l) => l.husgerd.stada !== "burt" && skorunVidKassa(horn, l) > 0.05 * ppm * ppm).map((l) => l.husgerd.golf - l.husgerd.thykkt);
  return Math.min(f ? (f.undirBitum ?? f.milliBita).min : Infinity, ...loft);
}

const oll = (horn: number[], p: number[]) => p.every((_, i) => i % 2 === 1 || innan(horn, { x: p[i], y: p[i + 1] }));

export function bilMal(o: BillObj, h: Husid, ppm: number, inn = innkeyrslur(h, ppm)): BilMal {
  const horn = hornABordi(o), t = BILAR[o.husgerd.tegund];
  const adrir = h.bilar.filter((b) => b.id !== o.id).map((b) => bilMilli(horn, hornABordi(b)) / ppm);
  const fri = haedYfir(h, horn, ppm);
  const rymi = h.holf ?? h.hus;
  return {
    id: o.id,
    heiti: o.name,
    inni: !rymi || oll(hornABordi(rymi), horn),
    friHaed: fri,
    haedNaegir: fri >= t.haed + BIL_YFIR - 0.005,
    naesti: adrir.length ? Math.min(...adrir) : null,
    hurdir: inn.filter((i) => bilKemstInn(o.husgerd.tegund, i)).length,
  };
}

/** Næsti lausi staður fyrir bíl: beint inn af innkeyrsluhurð sem hann kemst um (1,2 m frá vegg), svo í röðinni innan við.
 * null = hvergi pláss með vinnubili í næsta bíl. */
export function stadurBils(h: Husid, ppm: number, tegund: BilTegund): { x: number; y: number; width: number; height: number; stefna: BillReitur["stefna"] } | null {
  const t = BILAR[tegund], rymi = h.holf ?? h.hus;
  if (!rymi) return null;
  const mork = hornABordi(rymi), adrir = h.bilar.map(hornABordi);
  const inni = innkeyrslur(h, ppm).filter((i) => bilKemstInn(tegund, i)).sort((a, b) => a.midja - b.midja);
  for (const rod of [0, 1]) {
    for (const i of inni) {
      const d0 = (1.2 + rod * (t.lengd + VINNUBIL)) * ppm;
      const p = hornStadar(i.hlid, i.midja, t.breidd * ppm, d0, d0 + t.lengd * ppm);
      if (!oll(mork, p) || haedYfir(h, p, ppm) < t.haed + BIL_YFIR || adrir.some((a) => bilMilli(a, p) < (VINNUBIL - 0.01) * ppm)) continue;
      const xs = p.filter((_, k) => k % 2 === 0), ys = p.filter((_, k) => k % 2 === 1);
      const x = Math.min(...xs), y = Math.min(...ys);
      const { nx, ny } = i.hlid;
      return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y, stefna: nx > 0 ? 0 : ny > 0 ? 90 : nx < 0 ? 180 : 270 };
    }
  }
  return null;
}

/* ── Tölur á íslensku ──────────────────────────────────────────────────────────────────────────────────────────── */

/** „5,35" — aukastafir fastir. */
export function tala(n: number, aukastafir = 2): string {
  const [h, b] = Math.abs(n).toFixed(aukastafir).split(".");
  const heil = h.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${n < 0 && Number(n.toFixed(aukastafir)) !== 0 ? "−" : ""}${heil}${b ? "," + b : ""}`;
}
/** „4,7–6,2 m" (eða ein tala sé bilið minna en 5 cm). */
export function bilTexti(b: Bil, aukastafir = 1): string {
  return b.max - b.min < 0.05 ? `${tala(b.min, aukastafir)} m` : `${tala(b.min, aukastafir)}–${tala(b.max, aukastafir)} m`;
}
/** Les „5,7" eða „5.7"; null ef það er ekki tala. */
export function lesaTolu(s: string): number | null {
  const n = Number(String(s).trim().replace(",", "."));
  return String(s).trim() && Number.isFinite(n) ? n : null;
}

/** Staðurinn innan marghyrnings sem er lengst frá öllum hliðum: þar stendur nafnið á rúmgóðum stað þótt rýmið sé L- eða
 * T-laga (þungamiðjan lendir þá við vegg eða utan rýmisins). */
export function rymstiStadur(horn: number[]): { x: number; y: number } {
  const n = horn.length / 2;
  const xs = horn.filter((_, i) => i % 2 === 0), ys = horn.filter((_, i) => i % 2 === 1);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let best = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, mest = -1;
  const S = 48;
  for (let i = 0; i < S; i++) {
    for (let j = 0; j < S; j++) {
      const p = { x: x0 + ((i + 0.5) / S) * (x1 - x0), y: y0 + ((j + 0.5) / S) * (y1 - y0) };
      if (!innan(horn, p)) continue;
      let d = Infinity;
      for (let k = 0; k < n && d > mest; k++) {
        const ax = horn[2 * k], ay = horn[2 * k + 1], bx = horn[(2 * k + 2) % (2 * n)], by = horn[(2 * k + 3) % (2 * n)];
        const l2 = (bx - ax) ** 2 + (by - ay) ** 2;
        const t = l2 ? Math.max(0, Math.min(1, ((p.x - ax) * (bx - ax) + (p.y - ay) * (by - ay)) / l2)) : 0;
        d = Math.min(d, Math.hypot(p.x - ax - t * (bx - ax), p.y - ay - t * (by - ay)));
      }
      if (d > mest) {
        mest = d;
        best = p;
      }
    }
  }
  return best;
}

export interface Haedarmal {
  /** Staður á borðinu. */
  x: number;
  y: number;
  haed: number;
  undirBita: boolean;
}
/** Lofthæðarmálin sem þrívíddin sýnir: við langvegg, við innri súluröð og í mæni, þvert yfir húsið þar sem flest þeirra
 * lenda innan rýmisins (alls hússins sé ekkert rými afmarkað) og sem fjærst hurðum og eldri pöllum. */
export function haedarmal(h: Husid, ppm: number): Haedarmal[] {
  const hus = h.hus;
  if (!hus) return [];
  const horn = hornABordi(h.holf ?? hus);
  const t = thversnid(hus, ppm);
  const r = hus.husgerd, sula = r.bitar?.sula;
  const inn = Math.min(0.4, t.half / 4);
  const stadir = [inn, ...(sula && sula.fra > 1 && sula.fra < t.half - 1 ? [sula.fra] : []), t.half - inn];
  const vid = (l: number) => {
    const ut: Haedarmal[] = [];
    for (const hlid of [0, 1]) {
      for (const u of stadir) {
        const s = (hlid ? t.breidd - u : u) * ppm;
        const p = t.langsX ? { x: l, y: hus.y + s } : { x: hus.x + s, y: l };
        // Undir næstu hæð er lofthæðin allt önnur (og stendur á hæðinni sjálfri): þar á þakmálið ekki við.
        if (h.loft.some((q) => q.husgerd.hlutverk === "haed" && p.x >= q.x && p.x <= q.x + q.width && p.y >= q.y && p.y <= q.y + q.height)) continue;
        // Mænirinn er einn: sé hann innan rýmisins báðum megin dugar annað málið.
        if (!innan(horn, p) || ut.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 2 * ppm)) continue;
        const nafn = u === inn ? 0 : u === t.half - inn ? t.half : u;
        const b = undirBita(r, nafn, t.half);
        ut.push({ ...p, haed: b ?? undirThaki(r, nafn, t.half), undirBita: b != null });
      }
    }
    return ut;
  };
  const langs = horn.filter((_, i) => i % 2 === (t.langsX ? 0 : 1));
  const l0 = Math.min(...langs), l1 = Math.max(...langs);
  // Bil eftir lengdinni sem hurðir og eldri pallar taka: málin standa utan við þau
  const fyrir = [
    ...h.op.flatMap((o) => butarLinu(o).map((b) => (t.langsX ? [b.ax, b.bx] : [b.ay, b.by]))),
    ...h.loft.filter((l) => l.husgerd.hlutverk === "milliloft" && l.husgerd.stada !== "nytt").map((l) => (t.langsX ? [l.x, l.x + l.width] : [l.y, l.y + l.height])),
  ].map((b) => [Math.min(...b), Math.max(...b)]);
  let best: Haedarmal[] = [], mest = -1;
  for (let i = 0; i < 80; i++) {
    const l = l0 + ((i + 0.5) / 80) * (l1 - l0);
    const mal = vid(l);
    const laust = Math.min(4, l - l0, l1 - l, ...fyrir.map(([a, b]) => Math.max(a - l, l - b, 0))) / ppm;
    const einkunn = mal.length * 100 + Math.min(4, laust);
    if (einkunn > mest + 1e-6) {
      mest = einkunn;
      best = mal;
    }
  }
  return best;
}

/** Textinn sem stendur á hlutnum á borðinu. */
export function merkiHlutar(o: BoardObject, hus: HusObj | null, ppm: number | null): string {
  const g = o.husgerd;
  if (!g || !ppm) return "";
  if (g.gerd === "loft" && o.type === "rect") {
    const m = loftMal(o as LoftObj, hus, ppm);
    if (g.hlutverk === "haed") return `${o.name}\nhæð undir ${tala(m.undir)} m`;
    const yfir = m.yfir ? `\nofan á ${bilTexti(m.yfir.undirBitum ?? m.yfir.milliBita)}` : "";
    const stada = g.stada === "burt" ? " · fer" : g.stada === "nytt" ? " · nýtt" : "";
    return `${o.name}${stada}\n${tala(m.m2, 0)} m² · undir ${tala(m.undir)} m${yfir}`;
  }
  if (g.gerd === "bill") return o.name.replace(" ", "\n");
  // Smáhlutir bera ekki nafn: það lægi yfir næsta hlut. Litur og heiti í spjaldinu duga.
  if (g.gerd === "hlutur" && o.type === "rect") return Math.max(o.width, o.height) < (g.tegund === "rekkar" ? 5 : 2) * ppm ? "" : o.name;
  if (g.gerd === "herbergi" && o.type === "rect") return `${o.name}\n${tala(flotur(o, ppm), 0)} m²`;
  if (g.gerd === "holf" && o.type === "rect") return `${o.name}\n${tala(flotur(o, ppm), 0)} m²`;
  if (g.gerd === "op" && (o.type === "line" || o.type === "polyline")) {
    const b = butarLinu(o)[0];
    return b ? `${g.stada === "burt" ? "lokast " : ""}${tala(Math.hypot(b.bx - b.ax, b.by - b.ay) / ppm, 1)} × ${tala(g.haed)} m` : "";
  }
  if (g.gerd === "veggur" && (g.nu || g.verdur)) return g.nu === g.verdur ? eiHeiti(g.nu) : `${eiHeiti(g.nu)} → ${g.verdur || "enginn"}`;
  return "";
}
