// Innrétting verkstæðis í hamnum „Hús og breytingar" (Agnar 25.12.2026: „svo það sé mögulega hægt að fá svona myndir af
// öðrum dekkjaverkstæðum"): skrá yfir vélar, rekka og herbergi, og reglan sem raðar þeim sjálf upp eftir hurðum, veggjum og
// lofthæð. Hrein föll, engin three.js. Hlutirnir eru kassar á borðinu eins og bílarnir, svo þá má færa, snúa og eyða.

import {
  BILAR, bilMilli, butarLinu, flotur, haedYfir, hornABordi, inn, innkeyrslur, eftirHlid, hlidarHuss, skorunVidKassa,
  type BilTegund, type Hlid, type Husid, type OpObj,
} from "./husgerd";
import { innan } from "./room-polygon";

export type Stefna = 0 | 90 | 180 | 270;
export type HlutTegund =
  | "lyfta" | "skaeralyfta" | "hjolastilling" | "umfelgunarvel" | "jafnvaegisvel" | "rekkar" | "dekkjastafli" | "vinnubord" | "verkfaeraskapur"
  | "loftpressa" | "oliuvagn" | "lyftari" | "brettarekki" | "hillur" | "slokkvitaeki";

export interface HlutReitur {
  gerd: "hlutur";
  tegund: HlutTegund;
  /** Í hvaða átt framhliðin snýr á borðinu: 0 = hægri, 90 = niður. */
  stefna: Stefna;
  /** Bíll á lyftunni. null eða vantar = tóm lyfta. */
  bill?: BilTegund | null;
}
export interface HerbergiReitur {
  gerd: "herbergi";
  hlutverk: "afgreidsla" | "kaffistofa";
  /** Í hvaða átt framhlið hússins er frá herberginu. */
  stefna: Stefna;
  /** Breidd glerveggjar að götu í metrum (afgreiðsla). Vantar = breidd herbergis að frádregnum 1 m. */
  gler?: number;
}
export interface Utlit {
  /** Einkennislitur fyrirtækisins: súlur, rönd, skilti og veggur í afgreiðslu. */
  litur?: string;
  skilti?: string;
  undirskilti?: string;
  klaedning?: "stal" | "hvit" | "dokk";
}
export const LITIR = ["#b0101e", "#1d4e9e", "#0f766e", "#d97706", "#1f2937"];

/** Stærð á gólfi í metrum: b = þvert á framhliðina, d = dýptin. `haed` ræður hvort hluturinn kemst fyrir. */
export const HLUTIR: Record<HlutTegund, { heiti: string; b: number; d: number; haed: number; litur: string; teygjanlegt?: boolean; fyrirBil?: boolean }> = {
  lyfta: { heiti: "Bílalyfta", b: 3.9, d: 4.8, haed: 4.1, litur: "#2563eb", fyrirBil: true },
  skaeralyfta: { heiti: "Skæralyfta", b: 2.9, d: 4.6, haed: 3.1, litur: "#b91c1c", fyrirBil: true },
  hjolastilling: { heiti: "Hjólastilling", b: 4.4, d: 8.8, haed: 2.6, litur: "#b91c1c", fyrirBil: true },
  umfelgunarvel: { heiti: "Umfelgunarvél", b: 1.15, d: 1.4, haed: 2, litur: "#b91c1c" },
  jafnvaegisvel: { heiti: "Jafnvægisvél", b: 1.25, d: 0.95, haed: 1.7, litur: "#1d4e9e" },
  rekkar: { heiti: "Dekkjarekkar", b: 1.84, d: 0.7, haed: 1.9, litur: "#3f4654", teygjanlegt: true },
  dekkjastafli: { heiti: "Dekkjastafli", b: 0.7, d: 0.7, haed: 1.1, litur: "#292524" },
  vinnubord: { heiti: "Vinnuborð", b: 2.05, d: 0.86, haed: 2, litur: "#a16207" },
  verkfaeraskapur: { heiti: "Verkfæraskápur", b: 0.9, d: 0.5, haed: 1, litur: "#b91c1c" },
  loftpressa: { heiti: "Loftpressa", b: 1.05, d: 0.5, haed: 0.9, litur: "#1d4e9e" },
  oliuvagn: { heiti: "Olíuvagn", b: 0.65, d: 0.8, haed: 1.4, litur: "#57534e" },
  lyftari: { heiti: "Lyftari", b: 1.2, d: 3.35, haed: 2.2, litur: "#d97706" },
  brettarekki: { heiti: "Brettarekki", b: 2.85, d: 1.1, haed: 2.6, litur: "#1d4e9e", teygjanlegt: true },
  hillur: { heiti: "Hillur", b: 1.08, d: 0.55, haed: 1.9, litur: "#57534e", teygjanlegt: true },
  slokkvitaeki: { heiti: "Slökkvitæki", b: 0.35, d: 0.35, haed: 1, litur: "#dc2626" },
};
export const HERBERGI: Record<HerbergiReitur["hlutverk"], { heiti: string; litur: string; fylling: string }> = {
  afgreidsla: { heiti: "Afgreiðsla", litur: "#9a3412", fylling: "#fed7aa99" },
  kaffistofa: { heiti: "Kaffistofa", litur: "#a16207", fylling: "#fde68a99" },
};
/** Dekk í einum rekka (1,84 m) á einni hæð: tvær hillur með átta dekkjum. */
export const DEKK_I_REKKA = 16;

export type Kassi = { x: number; y: number; width: number; height: number };
export interface Tillaga {
  heiti: string;
  kassi: Kassi;
  husgerd: HlutReitur | HerbergiReitur;
}
export interface Uppstilling {
  hlutir: Tillaga[];
  /** Ný op sem uppstillingin þarf (inngangur viðskiptavina). Borðhnit. */
  op: { heiti: string; lina: [number, number, number, number]; haed: number }[];
  /** Það sem komst ekki fyrir, á mannamáli. */
  athugasemdir: string[];
}

/** Fjöldi eininga í röð sem teygist (rekkar, hillur). */
export function einingar(o: { width: number; height: number; husgerd: HlutReitur }, ppm: number): number {
  const m = HLUTIR[o.husgerd.tegund];
  return m.teygjanlegt ? Math.max(1, Math.floor((o.husgerd.stefna % 180 ? o.width : o.height) / ppm / m.b + 0.02)) : 1;
}
/** Hæðir rekka: tvær þar sem 3,9 m eru frjálsir. */
export function rekkahaedir(h: Husid, horn: number[], ppm: number): 1 | 2 {
  return haedYfir(h, horn, ppm) >= 3.9 ? 2 : 1;
}
export function kassaHorn(k: Kassi): number[] {
  return [k.x, k.y, k.x + k.width, k.y, k.x + k.width, k.y + k.height, k.x, k.y + k.height];
}
/** Slökkvigildi 0,065 × m² (gr. 9.4.5–6 og 165.BR1) í 13A tækjum, aldrei færri en tvö á hæð. */
export function fjoldiSlokkvitaekja(m2: number): number {
  return Math.max(2, Math.ceil((0.065 * m2) / 13 - 0.001));
}

const stefnaAf = (x: number, y: number): Stefna => (Math.abs(x) > Math.abs(y) ? (x > 0 ? 0 : 180) : y > 0 ? 90 : 270);
const skarast = (a: Kassi, b: Kassi, bil = 0) => a.x < b.x + b.width + bil && b.x < a.x + a.width + bil && a.y < b.y + b.height + bil && b.y < a.y + a.height + bil;

/** Raðar upp dekkjaverkstæði í rýminu eftir reglunum sem reyndust vel (verkferli Arnolds): lyftur nær hurð, hjólastilling út í
 * enda, afgreiðsla við inngang að götu, kaffistofa sem sér hurðirnar, rekkar meðfram veggjum og í opnu rými. */
export function radaUpp(h: Husid, ppm: number): Uppstilling | null {
  const hus = h.hus, rymi = h.holf ?? h.hus;
  if (!hus || !rymi || !(ppm > 0)) return null;
  const mork = hornABordi(rymi), P = ppm;
  const inniIRymi = (x: number, y: number) => innan(mork, { x, y });
  const hurdir = innkeyrslur(h, ppm).filter((i) => {
    const s = i.hlid;
    return inniIRymi(s.x + s.ex * i.midja + s.nx * 2 * P, s.y + s.ey * i.midja + s.ny * 2 * P);
  });
  const ut: Uppstilling = { hlutir: [], op: [], athugasemdir: [] };
  if (!hurdir.length) {
    ut.athugasemdir.push("Engin innkeyrsluhurð er á rýminu. Settu hana fyrst.");
    return ut;
  }
  // Framhliðin er sú hlið sem flestir hurðarmetrar eru á
  const hlidar = new Map<string, { s: Hlid; m: number }>();
  for (const i of hurdir) {
    const k = `${i.hlid.nx},${i.hlid.ny}`, q = hlidar.get(k) ?? { s: i.hlid, m: 0 };
    q.m += i.breidd;
    hlidar.set(k, q);
  }
  const s = [...hlidar.values()].sort((a, b) => b.m - a.m)[0].s;
  /** Kassi í ramma framhliðarinnar (metrar: e eftir henni, d inn í húsið) → borðhnit. */
  const kassi = (e0: number, d0: number, e1: number, d1: number): Kassi => {
    const x0 = s.x + (s.ex * e0 + s.nx * d0) * P, y0 = s.y + (s.ey * e0 + s.ny * d0) * P, x1 = s.x + (s.ex * e1 + s.nx * d1) * P, y1 = s.y + (s.ey * e1 + s.ny * d1) * P;
    return { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0) };
  };
  const UT = stefnaAf(-s.nx, -s.ny);
  const allurInni = (k: Kassi) => skorunVidKassa(mork, k) >= 0.997 * k.width * k.height;
  const dypt = (e: number) => {
    for (let d = 0.5; d < 80; d += 0.05) if (!inniIRymi(s.x + (s.ex * e + s.nx * d) * P, s.y + (s.ey * e + s.ny * d) * P)) return d;
    return 80;
  };

  // ── Það sem er frátekið: svæðin framan við hurðir, svo það sem þegar er komið á borðið ──
  const fratekid: { k: Kassi; bil: number }[] = [];
  const opin = h.op.filter((o) => (o.husgerd.stada ?? "til") !== "burt");
  const einnigInnkeyrsla = new Set(hurdir.filter((i) => i.hlid.nx === s.nx && i.hlid.ny === s.ny).map((i) => i.op.id));
  const aFramhlid = (o: OpObj) => {
    const b = butarLinu(o)[0];
    return !!b && Math.abs(inn(s, (b.ax + b.bx) / 2, (b.ay + b.by) / 2)) < 0.6 * P && Math.abs((b.bx - b.ax) * s.nx + (b.by - b.ay) * s.ny) < 0.2 * P;
  };
  for (const o of opin) {
    const b = butarLinu(o)[0];
    if (!b || einnigInnkeyrsla.has(o.id)) continue;
    const L = Math.hypot(b.bx - b.ax, b.by - b.ay) / P, langs = Math.abs(b.bx - b.ax) >= Math.abs(b.by - b.ay);
    const dj = (L >= 2.2 ? 3 : 1.3) * P, a = 0.15 * P;
    const x0 = Math.min(b.ax, b.bx), x1 = Math.max(b.ax, b.bx), y0 = Math.min(b.ay, b.by), y1 = Math.max(b.ay, b.by);
    fratekid.push({ k: langs ? { x: x0 - a, y: y0 - dj, width: x1 - x0 + 2 * a, height: y1 - y0 + 2 * dj } : { x: x0 - dj, y: y0 - a, width: x1 - x0 + 2 * dj, height: y1 - y0 + 2 * a }, bil: 0 });
  }
  const laust = (k: Kassi, bil = 0) => allurInni(k) && !fratekid.some((f) => skarast(k, f.k, Math.max(bil, f.bil) * P - 0.01));
  const setja = (tegund: HlutTegund, k: Kassi, stefna: Stefna, bill?: BilTegund, bil = 0) => {
    ut.hlutir.push({ heiti: HLUTIR[tegund].heiti, kassi: k, husgerd: { gerd: "hlutur", tegund, stefna, ...(bill ? { bill } : {}) } });
    fratekid.push({ k, bil });
  };

  // ── Bílastæðin innan við hverja hurð ──
  const stadi = hurdir.filter((i) => einnigInnkeyrsla.has(i.op.id)).map((i) => ({ i, e: i.midja / P, br: i.breidd, D: dypt(i.midja / P) })).sort((a, b) => a.e - b.e);
  const eMin = stadi[0].e - stadi[0].br / 2, eMax = stadi[stadi.length - 1].e + stadi[stadi.length - 1].br / 2;
  // Inngangur: breiðasta gönguhurðin á framhliðinni innan rýmisins
  const gongu = opin.filter((o) => aFramhlid(o) && !einnigInnkeyrsla.has(o.id)).map((o) => {
    const b = butarLinu(o)[0], a = eftirHlid(s, b.ax, b.ay) / P, c = eftirHlid(s, b.bx, b.by) / P;
    return { o, a: Math.min(a, c), b: Math.max(a, c) };
  }).filter((g) => inniIRymi(s.x + (s.ex * (g.a + g.b) / 2 + s.nx) * P, s.y + (s.ey * (g.a + g.b) / 2 + s.ny) * P));
  const inngangur = [...gongu].sort((p, q) => q.b - q.a - (p.b - p.a))[0] ?? null;
  /** Lausir bútar framhliðarinnar milli innkeyrsluhurða, í metrum. */
  const butar: { a: number; b: number }[] = [];
  {
    let fra: number | null = null;
    const L = s.lengd / P;
    for (let e = 0.1; e <= L; e += 0.05) {
      const opid = !inniIRymi(s.x + (s.ex * e + s.nx * 0.6) * P, s.y + (s.ey * e + s.ny * 0.6) * P) || stadi.some((q) => e > q.e - q.br / 2 - 0.2 && e < q.e + q.br / 2 + 0.2);
      if (!opid && fra == null) fra = e;
      if ((opid || e + 0.05 > L) && fra != null) {
        butar.push({ a: fra, b: e });
        fra = null;
      }
    }
  }

  // ── Afgreiðsla að götunni ──
  let hvorum = 1; // hvorum megin við hurðirnar afgreiðslan er: 1 = hærra e
  {
    const kemur = inngangur ? butar.find((b) => inngangur.a >= b.a - 0.1 && inngangur.b <= b.b + 0.1) : [...butar].sort((p, q) => q.b - q.a - (p.b - p.a))[0];
    const W = kemur ? kemur.b - kemur.a : 0;
    if (kemur && W >= 3.2) {
      let a = kemur.a, b = kemur.b;
      if (W > 7) {
        const m = inngangur ? (inngangur.a + inngangur.b) / 2 : b > eMax ? a + 3.3 : b - 3.3;
        a = Math.max(kemur.a, Math.min(kemur.b - 6.6, m - 3.3));
        if (a - kemur.a < 2.2 && a - kemur.a > 0 && kemur.a < eMin && !inngangur) a = kemur.a;
        if (kemur.b - a - 6.6 < 2.2 && kemur.b > eMax && !inngangur) a = kemur.b - 6.6;
        b = a + 6.6;
      }
      let dj = Math.min(7, Math.max(4, 45 / (b - a)));
      // Gönguhurðir í framhliðinni eiga ekki við hér; hurðir í hliðarveggjum halda sínu svæði
      const hinar = fratekid.filter((f) => !gongu.some((g) => skarast(f.k, kassi(g.a, -0.5, g.b, 0.3))));
      while (dj > 3.4 && (hinar.some((f) => skarast(kassi(a, 0.05, b, dj), f.k)) || !allurInni(kassi(a + 0.02, 0.15, b - 0.02, dj)))) dj -= 0.1;
      if (dj > 3.4 && haedYfir(h, kassaHorn(kassi(a, 0.1, b, dj)), ppm) >= 2.5) {
        const k = kassi(a, 0.05, b, dj);
        ut.hlutir.push({ heiti: HERBERGI.afgreidsla.heiti, kassi: k, husgerd: { gerd: "herbergi", hlutverk: "afgreidsla", stefna: UT } });
        fratekid.push({ k, bil: 0.05 });
        if (!inngangur) {
          const m = (a + b) / 2, p = (e: number): [number, number] => [s.x + s.ex * e * P, s.y + s.ey * e * P];
          ut.op.push({ heiti: "Inngangur", lina: [...p(m - 0.9), ...p(m + 0.9)], haed: 2.2 });
        }
        hvorum = (a + b) / 2 > (eMin + eMax) / 2 ? 1 : -1;
      }
    }
    if (!ut.hlutir.length) ut.athugasemdir.push("Afgreiðsla komst ekki fyrir við framhliðina: hún þarf 3,2 m breiðan vegg án innkeyrsluhurðar.");
  }

  // ── Veggir rýmisins og reitir meðfram þeim ──
  const n = mork.length / 2;
  const brunir = Array.from({ length: n }, (_, k) => {
    const ax = mork[2 * k], ay = mork[2 * k + 1], bx = mork[(2 * k + 2) % (2 * n)], by = mork[(2 * k + 3) % (2 * n)], L = Math.hypot(bx - ax, by - ay) || 1;
    const ux = (bx - ax) / L, uy = (by - ay) / L;
    const v = inniIRymi((ax + bx) / 2 - uy * 0.2 * P, (ay + by) / 2 + ux * 0.2 * P) ? 1 : -1;
    return { ax, ay, ux, uy, vx: -uy * v, vy: ux * v, L: L / P, fram: Math.abs(-uy * v - s.nx) < 0.01 && Math.abs(ux * v - s.ny) < 0.01 && Math.abs(inn(s, ax, ay)) < 0.6 * P };
  }).filter((b) => Math.abs(b.ux * b.uy) < 0.01); // skáveggir fá ekki rekka
  const vidVegg = (b: (typeof brunir)[number], t0: number, br: number, dj: number, fra = 0.18): Kassi => {
    const p = (t: number, d: number) => [b.ax + (b.ux * t + b.vx * d) * P, b.ay + (b.uy * t + b.vy * d) * P];
    const [x0, y0] = p(t0, fra), [x1, y1] = p(t0 + br, fra + dj);
    return { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0) };
  };
  const bak = brunir.filter((b) => !b.fram).sort((p, q) => Math.abs(q.vx * s.nx + q.vy * s.ny) - Math.abs(p.vx * s.nx + p.vy * s.ny) || q.L - p.L);

  // ── Lyfturnar ──
  const LYFTUDYPT = 3.7;
  const rod = hvorum > 0 ? stadi : [...stadi].reverse(); // fyrst sú sem er fjærst afgreiðslunni
  const hStill = rod.length >= 3 && rod[0].D >= 9.3 && rod[0].br >= 3 ? rod[0] : null;
  const ivid = rod.filter((q) => q !== hStill && q.br >= 5.6);
  const tvaer = rod.length >= 3 ? ivid[Math.floor(ivid.length / 2)] ?? null : null;
  const bilaval: BilTegund[] = ["folksbill", "jeppi", "breyttur", "jeppi", "folksbill"];
  let nr = 0;
  /** Bílar sem þegar standa á borðinu halda sér: lyftan fer undir þá og fær ekki annan bíl. */
  const bilarVid = (q: { e: number; br: number }) => h.bilar.filter((b) => skarast(b, kassi(q.e - q.br / 2 - 0.3, 0, q.e + q.br / 2 + 0.3, 7)));
  const midjaBils = (b: Kassi) => ({ e: eftirHlid(s, b.x + b.width / 2, b.y + b.height / 2) / P, d: inn(s, b.x + b.width / 2, b.y + b.height / 2) / P });
  const naesti = (q: { i: { breidd: number; friHaed: number } }): BilTegund => {
    for (let k = 0; k < bilaval.length; k++) {
      const t = bilaval[(nr + k) % bilaval.length];
      if (BILAR[t].breidd + 0.6 <= q.i.breidd && BILAR[t].haed + 0.2 <= q.i.friHaed) {
        nr += k + 1;
        return t;
      }
    }
    return "folksbill";
  };
  const velar: { e: number; D: number }[] = [];
  let laegst = false;
  for (const q of rod) {
    const fyrir = bilarVid(q), m = HLUTIR;
    if (q === hStill) {
      const k = kassi(q.e - m.hjolastilling.b / 2, 0.35, q.e + m.hjolastilling.b / 2, 0.35 + m.hjolastilling.d);
      if (allurInni(k) && haedYfir(h, kassaHorn(k), ppm) >= m.hjolastilling.haed) {
        setja("hjolastilling", k, UT, fyrir.length ? undefined : naesti(q), 0.2);
        continue;
      }
    }
    const stodur = q === tvaer ? [-q.br / 4 - 0.16, q.br / 4 + 0.16].map((v, j) => (fyrir.length === 2 ? midjaBils([...fyrir].sort((a, b) => midjaBils(a).e - midjaBils(b).e)[j]).e : q.e + v)) : [fyrir.length === 1 ? midjaBils(fyrir[0]).e : q.e];
    for (const e of stodur) {
      const d = fyrir.length ? midjaBils([...fyrir].sort((a, b) => Math.abs(midjaBils(a).e - e) - Math.abs(midjaBils(b).e - e))[0]).d : LYFTUDYPT;
      const g = (t: "lyfta" | "skaeralyfta") => kassi(e - m[t].b / 2, d - m[t].d / 2, e + m[t].b / 2, d + m[t].d / 2);
      const t = q === tvaer || haedYfir(h, kassaHorn(g("lyfta")), ppm) < m.lyfta.haed ? "skaeralyfta" : "lyfta";
      const k = g(t);
      if (!allurInni(k) || haedYfir(h, kassaHorn(k), ppm) < m[t].haed) {
        laegst = true;
        continue;
      }
      setja(t, k, UT, fyrir.length ? undefined : naesti(q), 0);
      velar.push({ e, D: q.D });
    }
  }
  if (laegst) ut.athugasemdir.push("Lyfta komst ekki fyrir við allar hurðir: lofthæð eða dýpt vantar.");

  // ── Umfelgun og jafnvægi aftan við hverja lyftu ──
  let velarVantar = false;
  for (const v of velar) {
    const u = HLUTIR.umfelgunarvel, j = HLUTIR.jafnvaegisvel;
    const d = v.D - 0.8 - 1.25 - u.d / 2 >= LYFTUDYPT + 2.5 + 0.6 + u.d / 2 ? Math.min(7.95, v.D - 0.8 - 1.25 - u.d / 2) : v.D - 0.15 - u.d / 2;
    const ku = kassi(v.e - 0.86 - u.b / 2, d - u.d / 2, v.e - 0.86 + u.b / 2, d + u.d / 2), kj = kassi(v.e + 0.86 - j.b / 2, d - j.d / 2, v.e + 0.86 + j.b / 2, d + j.d / 2);
    if (d - u.d / 2 < LYFTUDYPT + 2.4 || !laust(ku) || !laust(kj)) {
      velarVantar = true;
      continue;
    }
    setja("umfelgunarvel", ku, UT);
    setja("jafnvaegisvel", kj, UT);
  }
  if (velarVantar) ut.athugasemdir.push("Umfelgunarvélar komust ekki aftan við allar lyftur: plássið þar er of lítið.");

  // ── Veggirnir: vinnuborð og skápur, slökkvitæki, svo rekkar í það sem eftir er ──
  // ── Kaffistofa við framhliðina svo hún sjái hurðirnar: helst hinum megin við þær, annars við næsta vegg ──
  for (const q of stadi) fratekid.push({ k: kassi(q.e - q.br / 2 - 0.2, 0, q.e + q.br / 2 + 0.2, 6), bil: 0 }); // innkeyrslan sjálf er alltaf auð
  {
    const B = 2.4, D = 3, H = 2.5;
    const vid = hvorum > 0 ? [eMin - 0.4 - B, eMax + 0.4] : [eMax + 0.4, eMin - 0.4 - B];
    const fram = [...vid, ...butar.flatMap((b) => [b.a + 0.1, b.b - B - 0.1])].map((e) => ({ k: kassi(e, 0.1, e + B, 0.1 + D), st: UT }));
    const vidVeggi = bak.flatMap((b) => Array.from({ length: Math.max(0, Math.floor((b.L - D) / 0.25)) }, (_, i) => ({ k: vidVegg(b, i * 0.25, D, B, 0.1), st: stefnaAf(b.vx, b.vy) })))
      .sort((p, q) => midjaBils(p.k).d - midjaBils(q.k).d);
    const v = [...fram, ...vidVeggi].find((q) => laust(q.k, 0.05) && haedYfir(h, kassaHorn(q.k), ppm) >= H);
    if (v) {
      ut.hlutir.push({ heiti: HERBERGI.kaffistofa.heiti, kassi: v.k, husgerd: { gerd: "herbergi", hlutverk: "kaffistofa", stefna: v.st } });
      fratekid.push({ k: v.k, bil: 0.2 });
    } else ut.athugasemdir.push("Kaffistofa komst hvergi fyrir.");
  }

  {
    // Vinnuborðið aftan við miðja lyfturöðina
    const m = (eMin + eMax) / 2, br = HLUTIR.vinnubord.b + 0.1 + HLUTIR.verkfaeraskapur.b;
    let best: { b: (typeof brunir)[number]; t: number; f: number } | null = null;
    for (const b of bak) for (let t = 0.3; t + br < b.L - 0.3; t += 0.2) {
      const k = vidVegg(b, t, br, 0.9), f = Math.abs(midjaBils(k).e - m) + Math.max(0, midjaBils(k).d - 12);
      if ((!best || f < best.f) && laust(k, 0.7)) best = { b, t, f };
    }
    if (best) {
      const st = stefnaAf(best.b.vx, best.b.vy);
      setja("vinnubord", vidVegg(best.b, best.t, HLUTIR.vinnubord.b, HLUTIR.vinnubord.d), st);
      setja("verkfaeraskapur", vidVegg(best.b, best.t + HLUTIR.vinnubord.b + 0.1, HLUTIR.verkfaeraskapur.b, HLUTIR.verkfaeraskapur.d), st);
    }
  }
  {
    // Slökkvitæki: við gönguhurðir fyrst, svo þar sem lengst er í næsta
    const fj = fjoldiSlokkvitaekja(flotur(rymi, ppm)), komin: [number, number][] = [], stadir: { k: Kassi; b: (typeof brunir)[number]; vidHurd: number }[] = [];
    const gm = opin.map((o) => butarLinu(o)[0]).filter((b) => b && Math.hypot(b.bx - b.ax, b.by - b.ay) < 2.2 * P);
    for (const b of brunir) for (let t = 0.2; t < b.L - 0.5; t += 0.25) {
      const k = vidVegg(b, t, 0.35, 0.35, 0.12);
      if (!laust(k, 0.02)) continue;
      const x = k.x + k.width / 2, y = k.y + k.height / 2;
      stadir.push({ k, b, vidHurd: Math.min(99, ...gm.map((g) => Math.hypot((g.ax + g.bx) / 2 - x, (g.ay + g.by) / 2 - y) / P)) });
    }
    for (let i = 0; i < fj && stadir.length; i++) {
      const eink = (q: (typeof stadir)[number]) => {
        const x = q.k.x + q.k.width / 2, y = q.k.y + q.k.height / 2;
        return Math.min(18, ...komin.map(([a, c]) => Math.hypot(a - x, c - y) / P)) - Math.min(6, q.vidHurd) * 0.6;
      };
      const v = stadir.reduce((p, q) => (eink(q) > eink(p) + 1e-6 ? q : p));
      komin.push([v.k.x + v.k.width / 2, v.k.y + v.k.height / 2]);
      setja("slokkvitaeki", v.k, stefnaAf(v.b.vx, v.b.vy));
    }
  }
  const R = HLUTIR.rekkar;
  /** Rekki þarf 1,2 m gang framan við sig en má standa þétt við næsta rekka í sömu röð. */
  const rekkiLaus = (k: Kassi, gangur: Kassi) => laust(k) && !fratekid.some((f) => f.bil >= 0 && skarast(gangur, f.k)) && allurInni(k);
  const rekkarod = (st: Stefna, reitir: Kassi[]) => {
    const x = Math.min(...reitir.map((k) => k.x)), y = Math.min(...reitir.map((k) => k.y));
    setja("rekkar", { x, y, width: Math.max(...reitir.map((k) => k.x + k.width)) - x, height: Math.max(...reitir.map((k) => k.y + k.height)) - y }, st);
  };
  for (const b of bak.concat(brunir.filter((q) => q.fram))) {
    let i = 0;
    const st = stefnaAf(b.vx, b.vy);
    for (let t = 0.25; t + R.b <= b.L - 0.2; ) {
      const rodin: Kassi[] = [];
      while (t + R.b <= b.L - 0.2) {
        const k = vidVegg(b, t, R.b, R.d), g = vidVegg(b, t, R.b, 1.1, 0.18 + R.d);
        if (!rekkiLaus(k, g) || (b.fram && midjaBils(k).e > eMin - 1 && midjaBils(k).e < eMax + 1)) break;
        rodin.push(k);
        t += R.b;
      }
      if (rodin.length) rekkarod(st, rodin);
      else t += 0.1;
      if (++i > 4000) break;
    }
  }
  {
    // Tvöfaldar raðir í opnu rými utan við bílana, í þá átt sem rúmar fleiri rekka
    const vinnusvaedi = kassi(eMin - 0.6, 0, eMax + 0.6, Math.min(9.6, Math.max(...stadi.map((q) => q.D))));
    const xs = mork.filter((_, i) => i % 2 === 0), ys = mork.filter((_, i) => i % 2 === 1), X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys);
    const TB = 2 * R.d + 0.04, GANGUR = 1.25;
    const leit = (langsX: boolean) => {
      let best: Kassi[][] = [], fjoldi = 0;
      const A0 = langsX ? X0 : Y0, A1 = langsX ? X1 : Y1, B0 = langsX ? Y0 : X0, B1 = langsX ? Y1 : X1;
      for (let o = 0; o < TB + GANGUR; o += 0.25) {
        const radir: Kassi[][] = [];
        for (let b = B0 + (0.5 + o) * P; b + TB * P < B1; b += (TB + GANGUR) * P) {
          let rodin: Kassi[] = [];
          for (let a = A0 + 0.3 * P; a + R.b * P < A1; ) {
            const k = langsX ? { x: a, y: b, width: R.b * P, height: TB * P } : { x: b, y: a, width: TB * P, height: R.b * P };
            if (!skarast(k, vinnusvaedi) && laust(k, GANGUR)) {
              rodin.push(k);
              a += R.b * P;
              if (rodin.length === 7) {
                radir.push(rodin);
                rodin = [];
                a += GANGUR * P;
              }
            } else {
              if (rodin.length > 1) radir.push(rodin);
              rodin = [];
              a += 0.2 * P;
            }
          }
          if (rodin.length > 1) radir.push(rodin);
        }
        const f = radir.reduce((q, r) => q + r.length, 0);
        if (f > fjoldi) {
          fjoldi = f;
          best = radir;
        }
      }
      return { best, fjoldi };
    };
    const a = leit(true), b = leit(false), v = a.fjoldi >= b.fjoldi ? { ...a, langsX: true } : { ...b, langsX: false };
    for (const r of v.best) for (const hlid of [0, 1]) {
      const reitir = r.map((k) => (v.langsX ? { x: k.x, y: k.y + hlid * (R.d + 0.04) * P, width: k.width, height: R.d * P } : { x: k.x + hlid * (R.d + 0.04) * P, y: k.y, width: R.d * P, height: k.height }));
      rekkarod(v.langsX ? (hlid ? 90 : 270) : hlid ? 0 : 180, reitir);
    }
  }
  return ut;
}

export interface InnrettingMal {
  lyftur: number;
  bilar: number;
  rekkar: number;
  dekk: number;
  afgreidsla: number;
  kaffistofa: number;
}
/** Tölurnar sem standa í spjaldinu. */
export function innrettingMal(h: Husid, ppm: number): InnrettingMal {
  const ut: InnrettingMal = { lyftur: 0, bilar: h.bilar.length, rekkar: 0, dekk: 0, afgreidsla: 0, kaffistofa: 0 };
  for (const o of h.hlutir) {
    const g = o.husgerd;
    if (HLUTIR[g.tegund].fyrirBil) ut.lyftur++;
    if (g.bill) ut.bilar++;
    if (g.tegund === "rekkar") {
      const f = einingar(o, ppm);
      ut.rekkar += f;
      ut.dekk += f * DEKK_I_REKKA * rekkahaedir(h, hornABordi(o), ppm);
    }
  }
  for (const o of h.herbergi) ut[o.husgerd.hlutverk] += flotur(o, ppm);
  return ut;
}

/** Hlutir sem rekast hver á annan eða standa út úr rýminu: nöfnin, svo hægt sé að segja frá þeim. */
export function arekstrar(h: Husid, ppm: number): { a: string; b: string | null }[] {
  const ut: { a: string; b: string | null }[] = [], rymi = h.holf ?? h.hus;
  const allir = [...h.hlutir, ...h.herbergi].map((o) => ({ o, horn: hornABordi(o) }));
  const mork = rymi ? hornABordi(rymi) : null;
  allir.forEach(({ o, horn }, i) => {
    const xs = horn.filter((_, k) => k % 2 === 0), ys = horn.filter((_, k) => k % 2 === 1), k = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
    if (mork && skorunVidKassa(mork, k) < 0.97 * k.width * k.height) ut.push({ a: o.name, b: null });
    for (const q of allir.slice(i + 1)) {
      const minni = horn.map((v, m) => v + (m % 2 ? (v < k.y + k.height / 2 ? 1 : -1) : v < k.x + k.width / 2 ? 1 : -1) * 0.04 * ppm);
      if (bilMilli(minni, q.horn) === 0) ut.push({ a: o.name, b: q.o.name });
    }
  });
  return ut;
}

/** Næsti lausi staður fyrir einn hlut: meðfram vegg fyrir það sem á heima þar, annars á opnu gólfi. null = hvergi pláss. */
export function stadurHlutar(h: Husid, ppm: number, tegund: HlutTegund): { kassi: Kassi; stefna: Stefna } | null {
  const rymi = h.holf ?? h.hus;
  if (!rymi || !(ppm > 0)) return null;
  const m = HLUTIR[tegund], mork = hornABordi(rymi), P = ppm;
  const upptekid = [...h.hlutir, ...h.herbergi, ...h.bilar].map((o) => {
    const q = hornABordi(o), xs = q.filter((_, i) => i % 2 === 0), ys = q.filter((_, i) => i % 2 === 1);
    return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
  });
  // Framan við hurðir er alltaf autt
  for (const o of h.op) {
    const b = butarLinu(o)[0];
    if (!b || (o.husgerd.stada ?? "til") === "burt") continue;
    const dj = (Math.hypot(b.bx - b.ax, b.by - b.ay) / P >= 2.2 && !m.fyrirBil ? 5 : 0.9) * P, l = Math.abs(b.bx - b.ax) >= Math.abs(b.by - b.ay), x = Math.min(b.ax, b.bx), y = Math.min(b.ay, b.by), w = Math.abs(b.bx - b.ax), hh = Math.abs(b.by - b.ay);
    upptekid.push(l ? { x, y: y - dj, width: w, height: hh + 2 * dj } : { x: x - dj, y, width: w + 2 * dj, height: hh });
  }
  const laust = (k: Kassi, bil: number) => skorunVidKassa(mork, k) >= 0.997 * k.width * k.height && !upptekid.some((u) => skarast(k, u, bil * P)) && haedYfir(h, kassaHorn(k), P) >= m.haed;
  const stor = m.fyrirBil || tegund === "umfelgunarvel" || tegund === "jafnvaegisvel" || tegund === "lyftari" || tegund === "dekkjastafli";
  if (!stor) {
    const n = mork.length / 2;
    for (let i = 0; i < n; i++) {
      const ax = mork[2 * i], ay = mork[2 * i + 1], bx = mork[(2 * i + 2) % (2 * n)], by = mork[(2 * i + 3) % (2 * n)], L = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / L, uy = (by - ay) / L;
      if (Math.abs(ux * uy) > 0.01) continue;
      const v = innan(mork, { x: (ax + bx) / 2 - uy * 0.2 * P, y: (ay + by) / 2 + ux * 0.2 * P }) ? 1 : -1, vx = -uy * v, vy = ux * v;
      for (let t = 0.2; t + m.b < L / P - 0.1; t += 0.25) {
        const x0 = ax + (ux * t + vx * 0.18) * P, y0 = ay + (uy * t + vy * 0.18) * P, x1 = ax + (ux * (t + m.b) + vx * (0.18 + m.d)) * P, y1 = ay + (uy * (t + m.b) + vy * (0.18 + m.d)) * P;
        const k = { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0) };
        if (laust(k, 0.02)) return { kassi: k, stefna: stefnaAf(vx, vy) };
      }
    }
  }
  const fram = innkeyrslur(h, ppm)[0]?.hlid, stefna: Stefna = fram ? stefnaAf(-fram.nx, -fram.ny) : 90, langs = stefna % 180 === 0, w = (langs ? m.d : m.b) * P, d = (langs ? m.b : m.d) * P;
  const xs = mork.filter((_, i) => i % 2 === 0), ys = mork.filter((_, i) => i % 2 === 1);
  let best: Kassi | null = null, naest = Infinity;
  for (let x = Math.min(...xs); x + w <= Math.max(...xs); x += 0.4 * P) for (let y = Math.min(...ys); y + d <= Math.max(...ys); y += 0.4 * P) {
    const k = { x, y, width: w, height: d }, f = fram ? Math.abs(inn(fram, x + w / 2, y + d / 2)) : 0;
    if (f < naest && laust(k, 0.4)) {
      naest = f;
      best = k;
    }
  }
  return best ? { kassi: best, stefna } : null;
}

export interface HusMal {
  lengd: number;
  breidd: number;
  vegghaed: number;
  hurdir: number;
}
/** „Byrja án teikningar": einfalt hús með bílahurðum á langhlið, í metrum frá efra vinstra horni. Laust er skilið eftir hægra
 * megin fyrir afgreiðslu og vinstra megin fyrir kaffistofu, sé húsið nógu langt. `komast` er fjöldi hurða sem rúmast. */
export function husAnTeikningar(m: HusMal): { hurdir: { x0: number; x1: number; haed: number }[]; maenir: number; komast: number } {
  const b = 4, bil = 1.2, haed = Math.max(2.4, Math.min(3.5, m.vegghaed - 0.8));
  const komast = Math.max(1, Math.min(m.hurdir, Math.floor((m.lengd - 1.2 + bil) / (b + bil))));
  const br = komast * b + (komast - 1) * bil, laust = m.lengd - br, afgr = laust >= 5.4 ? Math.min(7.2, laust - 1) : 0;
  const x = Math.max(0.6, Math.min(3.6, (laust - afgr) / (afgr ? 1 : 2)));
  return { komast, maenir: Math.round((m.vegghaed + Math.min(2, m.breidd * 0.05)) * 10) / 10, hurdir: Array.from({ length: komast }, (_, i) => ({ x0: x + i * (b + bil), x1: x + i * (b + bil) + b, haed })) };
}
