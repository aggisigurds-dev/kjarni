// Senan á bak við raunmyndina í hamnum „Hús og breytingar": borðið (hús, rými, hurðir, innrétting) verður að lista af
// kössum, veggjum, þakflötum, þrívíddarhlutum og ljósum. Hrein föll, engin three.js, svo þau prófist í node, og sama lýsing
// fer óbreytt í Blender þegar ljósmyndagæði þarf (scripts/raunsaeismynd hjá Arnold).
// Einingin er METRI: x til hægri eftir borðinu, z niður eftir því, y upp; núllið er miðja hússins á gólfi.

import { bilMilli, butarLinu, hornABordi, innkeyrslur, undirBita, undirThaki, type BilTegund, type HerbergiObj, type HlutObj, type Husid, type OpObj } from "./husgerd";
import { einingar, HLUTIR, rekkahaedir, type Utlit } from "./innretting";
import { innan } from "./room-polygon";

export type Efni =
  | "malbik" | "golf" | "parket" | "motta" | "veggur" | "klaedning" | "sokkull" | "thak" | "loft" | "litur" | "hvitt" | "dokkt" | "gra" | "ljosgra" | "stal" | "vidur"
  | "gler" | "gult" | "ljos" | "raudt" | "blatt" | "hurd" | "steypa" | "rekki";
/** Hvenær hluturinn sést: „lok" = þakið og það sem hangir í því (falið í yfirliti), „hatt"/„lagt" = veggur í fullri hæð eða
 * skorinn svo sjáist inn, eftir því hvort hann snýr að myndavélinni. */
export type Hluti = "alltaf" | "lok" | "hatt" | "lagt";
export interface Vigur {
  x: number;
  z: number;
}
export interface Kassi3 {
  efni: Efni;
  x: number;
  y: number;
  z: number;
  /** Breidd (x), hæð (y) og dýpt (z) áður en snúið er. */
  b: number;
  h: number;
  d: number;
  sn: number;
  hluti: Hluti;
  /** Veggurinn sem kassinn fylgir (fyrir „hatt"/„lagt"). */
  veggur?: number;
}
export interface Net {
  efni: Efni;
  hluti: Hluti;
  veggur?: number;
  /** Þríhyrningar: 9 tölur hver. `uv` í metrum. */
  punktar: number[];
  uv: number[];
}
export interface Likan {
  nafn: string;
  x: number;
  y: number;
  z: number;
  sn: number;
  hluti: Hluti;
  litur?: string;
  skali?: [number, number, number];
  veggur?: number;
}
export interface Skilti {
  texti: string;
  undir?: string;
  gerd: "litur" | "stafir" | "numer" | "ljost";
  x: number;
  y: number;
  z: number;
  b: number;
  h: number;
  sn: number;
  hluti: Hluti;
  veggur?: number;
  /** Stafir á dökkri klæðningu: hvítir, annars sjást þeir ekki. */
  ljosir?: boolean;
}
export type SjonarhornId = "yfirlit" | "framhlid" | "salur" | "afgreidsla";
export interface Sjonarhorn {
  id: SjonarhornId;
  heiti: string;
  auga: [number, number, number];
  mark: [number, number, number];
  fov: number;
  /** Punktar sem eiga allir að vera í mynd: vélin færir myndavélina þar til svo er. */
  passa?: [number, number, number][];
  /** Sama fyrir uppréttan skjá (síma), þar sem öll framhliðin yrði örmjó rönd. */
  passaMjo?: [number, number, number][];
  /** Þakið er á og veggirnir í fullri hæð. */
  lok: boolean;
}
export interface Sena {
  kassar: Kassi3[];
  net: Net[];
  likon: Likan[];
  skilti: Skilti[];
  ljos: { x: number; y: number; z: number; afl: number }[];
  /** Stefna hvers veggjar út úr rýminu: snúi hún að myndavélinni er veggurinn skorinn. */
  veggir: { nx: number; nz: number; x: number; z: number }[];
  sjonarhorn: Sjonarhorn[];
  /** Rýmið sem sólin og skuggarnir þurfa að ná yfir. */
  mork: { x0: number; x1: number; z0: number; z1: number; haed: number };
  /** Hvert framhliðin snýr. */
  fram: Vigur;
  litur: string;
}

/** Bíllitir: hver bíll fær sinn eftir röð. */
const LAKK = ["#a9161f", "#2f6db5", "#c96a1b", "#d9dcdf", "#1b1e23", "#5d6b78", "#e8e6df", "#254a35"];
export const LYFT = { lyfta: 1.55, skaeralyfta: 0.95, hjolastilling: 0.62 } as const;
const VT = 0.24; // þykkt útveggjar
const LAGT = 1.05; // hæð skorins veggjar

const horn2 = (stefna: number) => ((90 - stefna) * Math.PI) / 180;

/* ── Trapisur: marghyrningur (eða það sem er utan hans) skorinn í lárétta borða ───────────────────────────────── */

export interface Trapisa {
  z0: number;
  z1: number;
  /** Vinstri og hægri brún við z0 og z1. */
  a0: number;
  b0: number;
  a1: number;
  b1: number;
}
/** Sker flötinn innan (`inni`) eða utan marghyrningsins, innan kassans, í trapisur með samsíða láréttum brúnum. `brot` eru
 * z-gildi sem mega ekki lenda inni í trapisu (mænir hússins). */
export function trapisur(marg: Vigur[], k: { x0: number; x1: number; z0: number; z1: number }, brot: number[], inni: boolean): Trapisa[] {
  const n = marg.length, zs = [k.z0, k.z1, ...brot, ...marg.map((p) => p.z)].filter((z) => z >= k.z0 - 1e-9 && z <= k.z1 + 1e-9).sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > 1e-4);
  const ut: Trapisa[] = [], klem = (x: number) => Math.min(k.x1, Math.max(k.x0, x));
  for (let i = 1; i < zs.length; i++) {
    const z0 = zs[i - 1], z1 = zs[i], m = (z0 + z1) / 2;
    const br: { m: number; a: number; b: number }[] = [];
    for (let j = 0; j < n; j++) {
      const p = marg[j], q = marg[(j + 1) % n];
      if (p.z > m === q.z > m) continue;
      const x = (z: number) => p.x + ((q.x - p.x) * (z - p.z)) / (q.z - p.z);
      br.push({ m: x(m), a: klem(x(z0)), b: klem(x(z1)) });
    }
    br.sort((p, q) => p.m - q.m);
    const l = inni ? br : [{ m: 0, a: k.x0, b: k.x0 }, ...br, { m: 0, a: k.x1, b: k.x1 }];
    for (let j = 0; j + 1 < l.length; j += 2) {
      const t = { z0, z1, a0: l[j].a, b0: l[j + 1].a, a1: l[j].b, b1: l[j + 1].b };
      if (t.b0 - t.a0 > 1e-4 || t.b1 - t.a1 > 1e-4) ut.push(t);
    }
  }
  return ut;
}

/* ── Veggur með opum ──────────────────────────────────────────────────────────────────────────────────────────── */

export interface Gat {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}
/** Veggur frá a til b (metrar) með götum og hallandi toppi, sem þríhyrningar: ytri hlið, innri hlið og kantar hver í sínu
 * neti. `ut` er einingarvigur út úr rýminu. */
export function veggnet(a: Vigur, b: Vigur, thykkt: number, ut: Vigur, topp: (u: number) => number, got: Gat[], brot: number[] = []): { ytra: Omit<Net, "efni" | "hluti">; innra: Omit<Net, "efni" | "hluti">; kantar: Omit<Net, "efni" | "hluti"> } {
  const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, ex = (b.x - a.x) / L, ez = (b.z - a.z) / L, t = thykkt / 2;
  const net = () => ({ punktar: [] as number[], uv: [] as number[] });
  const ytra = net(), innra = net(), kantar = net();
  const p = (u: number, v: number, s: number): [number, number, number] => [a.x + ex * u + ut.x * t * s, v, a.z + ez * u + ut.z * t * s];
  const fern = (n: ReturnType<typeof net>, q: [number, number, number][], uv: [number, number][], stefna: [number, number, number]) => {
    const [A, B, C] = q, x = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], y = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const nv = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    const rod = nv[0] * stefna[0] + nv[1] * stefna[1] + nv[2] * stefna[2] >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const i of rod) {
      n.punktar.push(...q[i]);
      n.uv.push(...uv[i]);
    }
  };
  const us = [0, L, ...brot, ...got.flatMap((g) => [g.u0, g.u1])].filter((u) => u >= 0 && u <= L).sort((x, y) => x - y).filter((u, i, l) => !i || u - l[i - 1] > 1e-3);
  for (let i = 1; i < us.length; i++) {
    const u0 = us[i - 1], u1 = us[i], m = (u0 + u1) / 2;
    const her = got.filter((g) => g.u0 < m && g.u1 > m).sort((x, y) => x.v0 - y.v0);
    let nedri = 0;
    const bil: { v0: number; v1: number | null }[] = [];
    for (const g of her) {
      if (g.v0 > nedri + 1e-3) bil.push({ v0: nedri, v1: g.v0 });
      nedri = Math.max(nedri, g.v1);
    }
    bil.push({ v0: nedri, v1: null });
    for (const { v0, v1 } of bil) {
      const h0 = v1 ?? topp(u0), h1 = v1 ?? topp(u1);
      if (h0 <= v0 + 1e-3 && h1 <= v0 + 1e-3) continue;
      const uv: [number, number][] = [[u0, v0], [u1, v0], [u1, h1], [u0, h0]];
      fern(ytra, [p(u0, v0, 1), p(u1, v0, 1), p(u1, h1, 1), p(u0, h0, 1)], uv, [ut.x, 0, ut.z]);
      fern(innra, [p(u0, v0, -1), p(u1, v0, -1), p(u1, h1, -1), p(u0, h0, -1)], uv, [-ut.x, 0, -ut.z]);
      const k: [number, number][] = [[u0, 0], [u1, 0], [u1, thykkt], [u0, thykkt]];
      fern(kantar, [p(u0, h0, 1), p(u1, h1, 1), p(u1, h1, -1), p(u0, h0, -1)], k, [0, 1, 0]);
      if (v0 > 1e-3) fern(kantar, [p(u0, v0, 1), p(u1, v0, 1), p(u1, v0, -1), p(u0, v0, -1)], k, [0, -1, 0]);
      const kv = (v: number, h: number): [number, number][] => [[0, v], [thykkt, v], [thykkt, h], [0, h]];
      fern(kantar, [p(u0, v0, 1), p(u0, v0, -1), p(u0, h0, -1), p(u0, h0, 1)], kv(v0, h0), [-ex, 0, -ez]);
      fern(kantar, [p(u1, v0, 1), p(u1, v0, -1), p(u1, h1, -1), p(u1, h1, 1)], kv(v0, h1), [ex, 0, ez]);
    }
  }
  return { ytra, innra, kantar };
}

/* ── Senan ────────────────────────────────────────────────────────────────────────────────────────────────────── */

interface Veggbutur {
  a: Vigur;
  b: Vigur;
  ut: Vigur;
  /** Útveggur á rýminu, útveggur annars hluta hússins, eða veggur milli rýmisins og hans. */
  tegund: "rymi" | "annad" | "milli";
}

export function smidaSenu(h: Husid, ppm: number): Sena | null {
  const hus = h.hus;
  if (!hus || !(ppm > 0)) return null;
  const mx = hus.x + hus.width / 2, my = hus.y + hus.height / 2, X = (x: number) => (x - mx) / ppm, Z = (y: number) => (y - my) / ppm;
  const vig = (p: number[]): Vigur[] => Array.from({ length: p.length / 2 }, (_, i) => ({ x: X(p[2 * i]), z: Z(p[2 * i + 1]) }));
  const HX = hus.width / ppm / 2, HZ = hus.height / ppm / 2, langsX = HX >= HZ, half = Math.min(HX, HZ), r = hus.husgerd;
  // Rýmið lagt að útlínum hússins svo hvergi verði sprungur
  const rymi = vig(hornABordi(h.holf ?? hus)).map((p) => ({ x: Math.abs(Math.abs(p.x) - HX) < 0.6 ? Math.sign(p.x) * HX : p.x, z: Math.abs(Math.abs(p.z) - HZ) < 0.6 ? Math.sign(p.z) * HZ : p.z }));
  const rymiFlatt = rymi.flatMap((p) => [p.x, p.z]);
  const inniIRymi = (x: number, z: number) => innan(rymiFlatt, { x, y: z });
  const u = (x: number, z: number) => Math.max(0, half - Math.abs(langsX ? z : x));
  const undir = (x: number, z: number) => undirThaki(r, u(x, z), half), ofan = (x: number, z: number) => undir(x, z) + r.thak;
  const utlit: Utlit = r.utlit ?? {}, litur = utlit.litur ?? "#b0101e";

  const s: Sena = { kassar: [], net: [], likon: [], skilti: [], ljos: [], veggir: [], sjonarhorn: [], mork: { x0: 0, x1: 0, z0: 0, z1: 0, haed: r.maenir }, fram: { x: 0, z: 1 }, litur };
  const kassi = (efni: Efni, x: number, y: number, z: number, b: number, hh: number, d: number, sn = 0, hluti: Hluti = "alltaf", veggur?: number) => {
    s.kassar.push({ efni, x, y: y + hh / 2, z, b, h: hh, d, sn, hluti, ...(veggur != null ? { veggur } : {}) });
  };

  // ── Framhliðin ──
  const inn = innkeyrslur(h, ppm);
  const atkv = new Map<string, { v: Vigur; m: number }>();
  for (const i of inn) {
    const k = `${i.hlid.nx},${i.hlid.ny}`, q = atkv.get(k) ?? { v: { x: -i.hlid.nx, z: -i.hlid.ny }, m: 0 };
    q.m += i.breidd;
    atkv.set(k, q);
  }
  const fram = [...atkv.values()].sort((a, b) => b.m - a.m)[0]?.v ?? { x: 0, z: 1 };
  s.fram = { x: fram.x + 0, z: fram.z + 0 };

  // ── Veggbútar: hliðar hússins skiptar í rýmið og hitt, og veggirnir á milli ──
  const butar: Veggbutur[] = [];
  const C = [{ x: -HX, z: HZ }, { x: HX, z: HZ }, { x: HX, z: -HZ }, { x: -HX, z: -HZ }];
  for (let i = 0; i < 4; i++) {
    const a = C[i], b = C[(i + 1) % 4], L = Math.hypot(b.x - a.x, b.z - a.z), e = { x: (b.x - a.x) / L, z: (b.z - a.z) / L };
    const ut = { x: -e.z, z: e.x }; // hornin ganga rangsælis séð ofan frá
    const ur = ut.x * (a.x + b.x) + ut.z * (a.z + b.z) > 0 ? ut : { x: -ut.x, z: -ut.z };
    const t = (p: Vigur) => (p.x - a.x) * e.x + (p.z - a.z) * e.z, fra = (p: Vigur) => Math.abs((p.x - a.x) * ur.x + (p.z - a.z) * ur.z);
    const bil = rymi.map((p, j) => [p, rymi[(j + 1) % rymi.length]] as const).filter(([p, q]) => fra(p) < 0.05 && fra(q) < 0.05).map(([p, q]) => [t(p), t(q)].sort((x, y) => x - y)).filter(([p, q]) => q - p > 0.05).sort((x, y) => x[0] - y[0]);
    let k = 0;
    const baeta = (u0: number, u1: number, tegund: Veggbutur["tegund"]) => {
      if (u1 - u0 > 0.05) butar.push({ a: { x: a.x + e.x * u0, z: a.z + e.z * u0 }, b: { x: a.x + e.x * u1, z: a.z + e.z * u1 }, ut: ur, tegund });
    };
    for (const [p, q] of bil) {
      baeta(k, p, "annad");
      baeta(Math.max(k, p), q, "rymi");
      k = Math.max(k, q);
    }
    baeta(k, L, "annad");
  }
  rymi.forEach((a, i) => {
    const b = rymi[(i + 1) % rymi.length], m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, L = Math.hypot(b.x - a.x, b.z - a.z);
    if (L < 0.05 || (Math.abs(Math.abs(a.x) - HX) < 0.05 && Math.abs(a.x - b.x) < 0.05) || (Math.abs(Math.abs(a.z) - HZ) < 0.05 && Math.abs(a.z - b.z) < 0.05)) return;
    const n = { x: -(b.z - a.z) / L, z: (b.x - a.x) / L }, utan = !inniIRymi(m.x + n.x * 0.1, m.z + n.z * 0.1);
    butar.push({ a, b, ut: utan ? n : { x: -n.x, z: -n.z }, tegund: "milli" });
  });

  // ── Op á hverjum vegg ──
  interface Opid {
    o: OpObj | null;
    u0: number;
    u1: number;
    h: number;
    v0: number;
    gerd: "bilar" | "gongu" | "gler" | "gluggi";
    nr: number;
  }
  const afgr = h.herbergi.find((q) => q.husgerd.hlutverk === "afgreidsla") ?? null;
  const opAVegg = butar.map((): Opid[] => []);
  for (const o of h.op) {
    if ((o.husgerd.stada ?? "til") === "burt") continue;
    const b = butarLinu(o)[0];
    if (!b) continue;
    const m = { x: X((b.ax + b.bx) / 2), z: Z((b.ay + b.by) / 2) }, br = Math.hypot(b.bx - b.ax, b.by - b.ay) / ppm;
    let best = -1, d0 = 0.6;
    butar.forEach((v, i) => {
      const L = Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z), e = { x: (v.b.x - v.a.x) / L, z: (v.b.z - v.a.z) / L }, t = (m.x - v.a.x) * e.x + (m.z - v.a.z) * e.z, d = Math.abs((m.x - v.a.x) * v.ut.x + (m.z - v.a.z) * v.ut.z);
      if (t > 0 && t < L && d < d0) {
        d0 = d;
        best = i;
      }
    });
    if (best < 0) continue;
    const v = butar[best], L = Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z), t = ((m.x - v.a.x) * (v.b.x - v.a.x) + (m.z - v.a.z) * (v.b.z - v.a.z)) / L;
    opAVegg[best].push({ o, u0: Math.max(0.02, t - br / 2), u1: Math.min(L - 0.02, t + br / 2), h: o.husgerd.haed, v0: 0, gerd: br >= 2.2 ? "bilar" : "gongu", nr: 0 });
  }
  /** Rammi herbergis: miðja, stefna að framhlið og hálf mál. */
  const rammi = (o: HerbergiObj | HlutObj) => {
    const q = vig(hornABordi(o)), xs = q.map((p) => p.x), zs = q.map((p) => p.z), sn = horn2(o.husgerd.stefna), snuid = o.husgerd.stefna % 180 === 0;
    const w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cz = (Math.max(...zs) + Math.min(...zs)) / 2;
    /** Staðbundið: lx til hliðar, lz fram (í átt að götu). */
    const p = (lx: number, lz: number): Vigur => ({ x: cx + lx * Math.cos(sn) + lz * Math.sin(sn), z: cz - lx * Math.sin(sn) + lz * Math.cos(sn) });
    return { cx, cz, sn, b: snuid ? d : w, d: snuid ? w : d, p };
  };
  /** Hvor hlið herbergis er heil (1 = hægri): sú sem er innan við metra frá vegg rýmisins, annars sú sem snýr frá lyftunum.
   * Þar eru felgurnar; hin hliðin er gler svo viðskiptavinurinn sjái inn á verkstæðið. */
  const heilHlid = (q: ReturnType<typeof rammi>): 1 | -1 => {
    const [h1, v1] = [1, -1].map((e) => q.p(e * (q.b / 2 + 1), 0)).map((p) => !inniIRymi(p.x, p.z));
    if (h1 !== v1) return h1 ? 1 : -1;
    const lyftur = h.hlutir.filter((o) => HLUTIR[o.husgerd.tegund].fyrirBil).map(rammi);
    return lyftur.reduce((n, l) => n + (l.cx - q.cx) * Math.cos(q.sn) - (l.cz - q.cz) * Math.sin(q.sn), 0) > 0 ? -1 : 1;
  };
  // Glerveggur afgreiðslunnar að götu
  if (afgr) {
    const q = rammi(afgr), gler = Math.min(q.b - 0.3, Math.max(1.6, afgr.husgerd.gler ?? q.b - 0.9)), mid = q.p(0, q.d / 2);
    butar.forEach((v, i) => {
      if (v.tegund !== "rymi" || v.ut.x * Math.sin(q.sn) + v.ut.z * Math.cos(q.sn) < 0.9 || Math.abs((mid.x - v.a.x) * v.ut.x + (mid.z - v.a.z) * v.ut.z) > 0.7) return;
      const L = Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z), t = ((mid.x - v.a.x) * (v.b.x - v.a.x) + (mid.z - v.a.z) * (v.b.z - v.a.z)) / L;
      let u0 = Math.max(0.35, t - gler / 2), u1 = Math.min(L - 0.35, t + gler / 2);
      for (const g of opAVegg[i]) if (g.gerd === "bilar") {
        if (g.u1 + 0.3 > u0 && g.u0 < u0) u0 = g.u1 + 0.3;
        if (g.u0 - 0.3 < u1 && g.u1 > u1) u1 = g.u0 - 0.3;
      }
      if (u1 - u0 < 1.2) return;
      const dyr = opAVegg[i].filter((g) => g.gerd === "gongu" && g.u1 > u0 && g.u0 < u1);
      opAVegg[i] = opAVegg[i].filter((g) => !dyr.includes(g));
      const dm = dyr[0] ? (dyr[0].u0 + dyr[0].u1) / 2 : (u0 + u1) / 2;
      opAVegg[i].push({ o: null, u0: Math.min(u0, dyr[0]?.u0 ?? u0), u1: Math.max(u1, dyr[0]?.u1 ?? u1), h: Math.min(3, r.vegghaed - 0.9), v0: 0, gerd: "gler", nr: dm });
    });
  }
  // Bílahurðirnar númeraðar frá afgreiðslunni, eins og viðskiptavinurinn gengur
  {
    const allar = opAVegg.flatMap((l, i) => l.filter((g) => g.gerd === "bilar" && butar[i].tegund === "rymi" && butar[i].ut.x * fram.x + butar[i].ut.z * fram.z > 0.9).map((g) => {
      const v = butar[i], L = Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z), m = (g.u0 + g.u1) / 2 / L;
      return { g, x: v.a.x + (v.b.x - v.a.x) * m, z: v.a.z + (v.b.z - v.a.z) * m };
    }));
    const vid = afgr ? rammi(afgr) : null, hlidar = { x: fram.z, z: -fram.x };
    allar.sort((p, q) => (vid ? Math.hypot(p.x - vid.cx, p.z - vid.cz) - Math.hypot(q.x - vid.cx, q.z - vid.cz) : p.x * hlidar.x + p.z * hlidar.z - q.x * hlidar.x - q.z * hlidar.z)).forEach((q, i) => (q.g.nr = i + 1));
  }

  // ── Veggirnir sjálfir ──
  const ljosir = utlit.klaedning === "dokk" ? { ljosir: true } : {};
  const ytraEfni: Efni = utlit.klaedning === "hvit" ? "hvitt" : utlit.klaedning === "dokk" ? "dokkt" : "klaedning";
  butar.forEach((v, i) => {
    s.veggir.push({ nx: v.ut.x, nz: v.ut.z, x: (v.a.x + v.b.x) / 2, z: (v.a.z + v.b.z) / 2 });
    const L = Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z), e = { x: (v.b.x - v.a.x) / L, z: (v.b.z - v.a.z) / L }, sn = Math.atan2(-e.z, e.x);
    const pt = (t: number, ut = 0): Vigur => ({ x: v.a.x + e.x * t + v.ut.x * ut, z: v.a.z + e.z * t + v.ut.z * ut });
    const milli = v.tegund === "milli", T = milli ? 0.2 : VT;
    const topp = (t: number) => {
      const p = pt(t);
      return milli ? ofan(p.x, p.z) : ofan(p.x, p.z) - 0.02;
    };
    // Mænirinn brýtur efri brúnina
    const as = langsX ? [v.a.z, v.b.z] : [v.a.x, v.b.x], brot = as[0] * as[1] < 0 ? [(L * Math.abs(as[0])) / (Math.abs(as[0]) + Math.abs(as[1]))] : [];
    const got = opAVegg[i].map((g) => ({ u0: g.u0, u1: g.u1, v0: g.v0, v1: g.h }));
    const setja = (hluti: Hluti, tp: (t: number) => number, gt: Gat[]) => {
      const n = veggnet(v.a, v.b, T, v.ut, tp, gt, brot), veggur = hluti === "alltaf" ? undefined : i;
      s.net.push({ efni: milli ? "veggur" : ytraEfni, hluti, veggur, ...n.ytra }, { efni: "veggur", hluti, veggur, ...n.innra }, { efni: milli || hluti === "lagt" ? "veggur" : "ljosgra", hluti, veggur, ...n.kantar });
    };
    const skorinn = v.tegund === "rymi";
    setja(skorinn ? "hatt" : "alltaf", topp, got);
    if (skorinn) setja("lagt", () => LAGT, got);
    const H: Hluti = skorinn ? "hatt" : "alltaf", vn = skorinn ? i : undefined;
    // Sökkull og litaður toppkantur
    const heilt = (hh: number) => {
      const op = got.filter((g) => g.v0 < hh).sort((p, q) => p.u0 - q.u0), ut: [number, number][] = [];
      let t = 0;
      for (const g of op) {
        if (g.u0 > t) ut.push([t, g.u0]);
        t = Math.max(t, g.u1);
      }
      if (t < L) ut.push([t, L]);
      return ut;
    };
    if (!milli) for (const [p, q] of heilt(0.4)) {
      const m = pt((p + q) / 2, T / 2 + 0.015);
      kassi("sokkull", m.x, 0, m.z, q - p, 0.42, 0.04, sn);
    }
    if (skorinn) for (const [p, q] of heilt(0.5)) {
      const m = pt((p + q) / 2);
      kassi("litur", m.x, LAGT, m.z, q - p + 0.01, 0.05, T + 0.02, sn, "lagt", i);
    }
    if (milli) { // litaður kantur ofan á milliveggnum þar sem þakið er skorið frá
      const n = brot.length ? [0, brot[0], L] : [0, L];
      for (let k = 1; k < n.length; k++) {
        const a = pt(n[k - 1]), b = pt(n[k]), ha = topp(n[k - 1]), hb = topp(n[k]);
        const w = T / 2 + 0.03;
        const q = [[a, ha, 1], [b, hb, 1], [b, hb, -1], [a, ha, -1]].map(([p, hh, m]) => [(p as Vigur).x + v.ut.x * w * (m as number), (hh as number) + 0.04, (p as Vigur).z + v.ut.z * w * (m as number)]);
        const upp = (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) > 0;
        s.net.push({ efni: "litur", hluti: "alltaf", punktar: (upp ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).flatMap((m) => q[m]), uv: [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1] });
      }
    }
    // ── Hurðir og gler ──
    for (const g of opAVegg[i]) {
      const br = g.u1 - g.u0, m = (g.u0 + g.u1) / 2, sn0 = Math.atan2(v.ut.x, v.ut.z);
      const lod = (t: number, efni: Efni, b: number, hh: number, d: number, ut = 0, y = 0, hluti: Hluti = H, vv = vn) => {
        const p = pt(t, ut);
        kassi(efni, p.x, y, p.z, b, hh, d, sn, hluti, vv);
      };
      if (g.gerd === "gler") {
        // Rammi, póstar á ~1,2 m og tvöföld hurð
        const nyr = (h1: number, hluti: Hluti) => {
          lod(g.u0 + 0.04, "hvitt", 0.08, h1, 0.12, 0, 0, hluti);
          lod(g.u1 - 0.04, "hvitt", 0.08, h1, 0.12, 0, 0, hluti);
          lod(m, "gler", br - 0.16, h1 - 0.1, 0.02, 0, 0.05, hluti);
        };
        nyr(g.h, "hatt");
        nyr(LAGT, "lagt");
        lod(m, "hvitt", br, 0.08, 0.12, 0, g.h - 0.08, "hatt");
        lod(m, "hvitt", br, 0.06, 0.11, 0, 2.2, "hatt");
        const dm = Math.min(g.u1 - 1.05, Math.max(g.u0 + 1.05, g.nr)), n = Math.max(1, Math.round(br / 1.25));
        for (let k = 1; k < n; k++) {
          const t = g.u0 + (br * k) / n;
          if (Math.abs(t - dm) > 1.02) lod(t, "hvitt", 0.06, g.h, 0.11, 0, 0, "hatt");
        }
        for (const [t, b] of [[dm - 0.95, 0.08], [dm, 0.1], [dm + 0.95, 0.08]]) lod(t, "dokkt", b, 2.2, 0.13, 0.01, 0, "hatt");
        for (const q of [-0.47, 0.47]) {
          lod(dm + q, "dokkt", 0.94, 0.14, 0.12, 0.01, 0, "hatt");
          lod(dm + q, "dokkt", 0.94, 0.1, 0.12, 0.01, 2.1, "hatt");
          lod(dm + q * 0.25, "stal", 0.03, 0.9, 0.05, T / 2 + 0.03, 0.7, "hatt");
        }
        const yta = pt(m, T / 2 + 0.03);
        s.skilti.push({ texti: "AFGREIÐSLA", gerd: "stafir", x: yta.x, y: Math.min(g.h + 0.55, r.vegghaed - 0.4), z: yta.z, b: Math.min(br * 0.8, 3.4), h: 0.42, sn: sn0, hluti: "hatt", veggur: i, ...ljosir });
        const mt = pt(dm, 1);
        kassi("motta", mt.x, 0.002, mt.z, 1.7, 0.012, 1, sn);
      } else if (g.gerd === "bilar") {
        const opin = v.tegund === "rymi" && (g.nr ? g.nr % 2 === 1 || g.nr === 2 : false);
        for (const t of [g.u0 + 0.05, g.u1 - 0.05]) lod(t, "dokkt", 0.1, g.h, T + 0.05);
        lod(m, "dokkt", br, 0.12, T + 0.05, 0, g.h - 0.12);
        if (opin) lod(m, "hurd", br - 0.2, 0.34, 0.05, -0.04, g.h - 0.44);
        else {
          const n = Math.max(3, Math.round(g.h / 0.55)), ph = (g.h - 0.12) / n;
          for (let k = 0; k < n; k++) {
            if (k === n - 2) {
              const f = Math.max(3, Math.round(br / 0.95)), fb = (br - 0.2) / f;
              for (let q = 0; q < f; q++) lod(g.u0 + 0.1 + fb * (q + 0.5), "gler", fb - 0.14, ph - 0.16, 0.03, -0.04, k * ph + 0.08);
              for (let q = 0; q <= f; q++) lod(g.u0 + 0.1 + Math.min(br - 0.27, Math.max(0.07, fb * q)), "hurd", 0.14, ph - 0.012, 0.05, -0.04, k * ph);
              lod(m, "hurd", br - 0.2, 0.08, 0.05, -0.04, k * ph);
              lod(m, "hurd", br - 0.2, 0.08, 0.05, -0.04, k * ph + ph - 0.092);
            } else lod(m, "hurd", br - 0.2, ph - 0.014, 0.05, -0.04, k * ph);
          }
        }
        if (v.tegund === "rymi") {
          for (const t of [g.u0 - 0.02, g.u1 + 0.02]) {
            const q = pt(t, 0.45);
            s.likon.push({ nafn: "polli", x: q.x, y: 0, z: q.z, sn: 0, hluti: "alltaf" });
          }
          if (g.nr) {
            const q = pt(m, T / 2 + 0.02);
            s.skilti.push({ texti: String(g.nr), gerd: "numer", x: q.x, y: Math.min(g.h + 0.5, r.vegghaed - 0.35), z: q.z, b: 0.5, h: 0.5, sn: sn0, hluti: "hatt", veggur: i, ...ljosir });
          }
        }
      } else {
        lod(m, milli ? "ljosgra" : "gra", br - 0.1, g.h - 0.05, 0.06, 0, 0, H, vn);
        for (const t of [g.u0 + 0.03, g.u1 - 0.03]) lod(t, "hvitt", 0.06, g.h, T + 0.03);
        lod(m, "hvitt", br, 0.06, T + 0.03, 0, g.h - 0.06);
        if (skorinn) lod(m, "gra", br - 0.1, LAGT, 0.06, 0, 0, "lagt");
      }
    }
    // Litaðar súlur á framhliðinni milli hurða
    if (skorinn && v.ut.x * fram.x + v.ut.z * fram.z > 0.9) {
      const l = opAVegg[i].filter((g) => g.gerd !== "gongu").sort((p, q) => p.u0 - q.u0), st: number[] = [];
      l.forEach((g, k) => {
        const n = l[k + 1];
        if (n && n.u0 - g.u1 < 3) st.push((g.u1 + n.u0) / 2);
        else {
          if (g.u1 + 0.4 < L) st.push(g.u1 + 0.3);
          if (n) st.push(n.u0 - 0.3);
        }
        if (!k && g.u0 - 0.4 > 0) st.push(g.u0 - 0.3);
      });
      for (const t of st) {
        const p = pt(t), hh = ofan(p.x, p.z) - 0.25;
        lod2(t, 0.3, hh, "hatt");
        lod2(t, 0.3, LAGT + 0.05, "lagt");
      }
      function lod2(t: number, b: number, hh: number, hluti: Hluti) {
        const p = pt(t, T / 2 + 0.05);
        kassi("litur", p.x, 0, p.z, b, hh, 0.12, sn, hluti, i);
      }
      // Aðalskiltið: yfir innganginum þar sem veggurinn er nógu hár, annars á breiðasta lausa bútnum milli opa
      const gler = opAVegg[i].find((g) => g.gerd === "gler"), yfirOpum = Math.max(0, ...opAVegg[i].map((g) => g.h));
      if (utlit.skilti && gler && r.vegghaed - yfirOpum >= 2.8) {
        const b = Math.min(7, gler.u1 - gler.u0), hh = Math.min(1.6, b * 0.3), q = pt((gler.u0 + gler.u1) / 2, T / 2 + 0.16);
        s.skilti.push({ texti: utlit.skilti, undir: utlit.undirskilti, gerd: "litur", x: q.x, y: Math.min(r.vegghaed - 0.35 - hh / 2, gler.h + 1.25 + hh / 2), z: q.z, b, h: hh, sn: sn0Af(v.ut), hluti: "hatt", veggur: i });
      } else if (utlit.skilti) {
        const laus = heilt(3).filter(([p, q]) => q - p > 1.6).map(([p, q]) => ({ p, q, k: q - p }));
        const val = laus.sort((p, q) => q.k - p.k)[0], bmax = val ? Math.min(5, val.k - 0.5) : Math.min(5, L * 0.3), t = val ? (val.p + val.q) / 2 : L / 2, q = pt(t, T / 2 + 0.16);
        const hh = Math.min(1.5, bmax * 0.34), y = val ? Math.min(r.vegghaed - 0.5 - hh / 2, 3.6) : r.vegghaed - 0.45 - hh / 2;
        if (y + hh / 2 < r.vegghaed + 0.1) s.skilti.push({ texti: utlit.skilti, undir: utlit.undirskilti, gerd: "litur", x: q.x, y, z: q.z, b: bmax, h: hh, sn: sn0Af(v.ut), hluti: "hatt", veggur: i });
      }
    }
  });
  function sn0Af(v: Vigur) {
    return Math.atan2(v.x, v.z);
  }

  // ── Þakið: það sem er utan rýmisins sést alltaf, hitt aðeins þegar lokið er á ──
  const kross = langsX ? { x0: -HX, x1: HX, z0: -HZ, z1: HZ } : { x0: -HZ, x1: HZ, z0: -HX, z1: HX };
  const snua = (p: Vigur): Vigur => (langsX ? p : { x: p.z, z: p.x }); // þverásinn er alltaf „z" í trapisunum
  const heimM = (x: number, z: number): Vigur => (langsX ? { x, z } : { x: z, z: x });
  const flotur = (t: Trapisa, hh: (x: number, z: number) => number, efni: Efni, hluti: Hluti, upp: boolean) => {
    const q = [heimM(t.a0, t.z0), heimM(t.b0, t.z0), heimM(t.b1, t.z1), heimM(t.a1, t.z1)], p = q.map((v) => [v.x, hh(v.x, v.z), v.z]);
    const ny = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]);
    const rod = ny > 0 === upp ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    s.net.push({ efni, hluti, punktar: rod.flatMap((i) => p[i]), uv: rod.flatMap((i) => [q[i].x, q[i].z]) });
  };
  const rymiS = rymi.map(snua), UTSKOT = 0.25;
  const vidara = { x0: kross.x0 - UTSKOT, x1: kross.x1 + UTSKOT, z0: kross.z0 - UTSKOT, z1: kross.z1 + UTSKOT };
  const yta = (x: number, z: number) => r.vegghaed + ((r.maenir - r.vegghaed) * (half - Math.abs(langsX ? z : x))) / half;
  // Rýmið nær út á þakskeggið þar sem það liggur að útvegg
  const teygt = rymiS.map((p) => ({ x: Math.abs(p.x - kross.x0) < 0.05 ? vidara.x0 : Math.abs(p.x - kross.x1) < 0.05 ? vidara.x1 : p.x, z: Math.abs(p.z - kross.z0) < 0.05 ? vidara.z0 : Math.abs(p.z - kross.z1) < 0.05 ? vidara.z1 : p.z }));
  for (const [t, hluti] of [...trapisur(teygt, vidara, [0], false).map((q) => [q, "alltaf"] as const), ...trapisur(teygt, vidara, [0], true).map((q) => [q, "lok"] as const)]) {
    flotur(t, yta, "thak", hluti, true);
    flotur(t, (x, z) => yta(x, z) - r.thak, "loft", hluti, false);
  }
  // Þakkantur á langhliðum og göflum
  for (const v of butar) {
    if (v.tegund === "milli") continue;
    const L = Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z), hluti: Hluti = v.tegund === "rymi" ? "lok" : "alltaf", ut = UTSKOT + 0.02;
    const lang = Math.abs(langsX ? v.ut.z : v.ut.x) > 0.9;
    if (lang) kassi("ljosgra", (v.a.x + v.b.x) / 2 + v.ut.x * ut, yta(v.a.x, v.a.z) - 0.42, (v.a.z + v.b.z) / 2 + v.ut.z * ut, L + 0.5, 0.42, 0.05, Math.atan2(-(v.b.z - v.a.z), v.b.x - v.a.x), hluti);
  }

  // ── Gólf og land ──
  for (const t of trapisur(rymiS, kross, [], true)) flotur(t, () => 0, "golf", "alltaf", true);
  s.net.push({ efni: "malbik", hluti: "alltaf", punktar: [-160, -0.03, -160, -160, -0.03, 160, 160, -0.03, 160, -160, -0.03, -160, 160, -0.03, 160, 160, -0.03, -160], uv: [-160, -160, -160, 160, 160, 160, -160, -160, 160, 160, 160, -160] });

  // ── Bitar, súlur og ljós ──
  const xs = rymi.map((p) => p.x), zs = rymi.map((p) => p.z), R = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  if (r.bitar) {
    const L = 2 * Math.max(HX, HZ), n = r.bitabil && r.bitabil > 1 ? Math.min(60, Math.round(L / r.bitabil)) : 0, sula = r.bitar.sula && r.bitar.sula.fra > 0 && r.bitar.sula.fra < half ? r.bitar.sula : null;
    for (let i = 1; i < n; i++) {
      const l = -L / 2 + (L * i) / n;
      for (const hl of [-1, 1]) {
        const st = [0, ...(sula ? [sula.fra] : []), half];
        for (let k = 1; k < st.length; k++) {
          // aðeins sá hluti bitans sem er yfir rýminu
          let fra: number | null = null;
          const N = 24;
          for (let q = 0; q <= N; q++) {
            const uu = st[k - 1] + ((st[k] - st[k - 1]) * q) / N, p = heimM(l, hl * (half - uu)), inni = q < N && inniIRymi(p.x, p.z);
            if (inni && fra == null) fra = uu;
            if (!inni && fra != null) {
              const v = (a: number, hh: number, sk: number) => {
                const m = heimM(l + sk, hl * (half - a));
                return [m.x, hh, m.z];
              };
              const h0 = undirBita(r, fra, half) ?? 0, h1 = undirBita(r, uu, half) ?? 0, t0 = undirThaki(r, fra, half), t1 = undirThaki(r, uu, half), w = 0.09;
              const punktar: number[] = [];
              for (const sk of [-w, w]) for (const m of [0, 1, 2, 0, 2, 3]) punktar.push(...[v(fra, h0, sk), v(uu, h1, sk), v(uu, t1, sk), v(fra, t0, sk)][m]);
              for (const m of [0, 1, 2, 0, 2, 3]) punktar.push(...[v(fra, h0, -w), v(uu, h1, -w), v(uu, h1, w), v(fra, h0, w)][m]);
              s.net.push({ efni: "vidur", hluti: "lok", punktar, uv: punktar.filter((_, m) => m % 3 !== 2) });
              fra = null;
            }
          }
        }
        // Súlur við langvegg (og innri röðina) þar sem þær eru í rýminu
        for (const uu of [0.24, ...(sula ? [sula.fra] : [])]) {
          const p = heimM(l, hl * (half - uu));
          const vidVegg = rymi.some((a, k) => {
            const b = rymi[(k + 1) % rymi.length], LL = Math.hypot(b.x - a.x, b.z - a.z), t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (LL * LL)));
            return Math.hypot(p.x - a.x - (b.x - a.x) * t, p.z - a.z - (b.z - a.z) * t) < 0.5;
          });
          // Súla við framhliðina sést ekki í yfirliti: þar er veggurinn skorinn
          if (inniIRymi(p.x, p.z) || vidVegg) {
            const iOpi = butar.some((v, k) => opAVegg[k].some((g) => {
              const LL = Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z), t = ((p.x - v.a.x) * (v.b.x - v.a.x) + (p.z - v.a.z) * (v.b.z - v.a.z)) / LL, d = Math.abs((p.x - v.a.x) * v.ut.x + (p.z - v.a.z) * v.ut.z);
              return d < 1 && t > g.u0 - 0.1 && t < g.u1 + 0.1;
            }));
            const aFram = p.x * fram.x + p.z * fram.z > (Math.abs(fram.x) * HX + Math.abs(fram.z) * HZ) - 0.6;
            if (!iOpi) kassi("vidur", p.x, 0, p.z, 0.2, uu < 1 ? undir(p.x, p.z) : sula!.haed, 0.2, 0, aFram ? "lok" : "alltaf");
          }
        }
      }
    }
  }
  {
    // Ljós í rist, 1 á um 22 m², 0,35 m undir þaki eða bita
    const A = (R.x1 - R.x0) * (R.z1 - R.z0), bil = Math.max(4, Math.sqrt(Math.max(22, A / 60))), nx = Math.max(1, Math.round((R.x1 - R.x0) / bil)), nz = Math.max(1, Math.round((R.z1 - R.z0) / bil));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = R.x0 + ((i + 0.5) * (R.x1 - R.x0)) / nx, z = R.z0 + ((j + 0.5) * (R.z1 - R.z0)) / nz;
      if (!inniIRymi(x, z)) continue;
      const loft = h.loft.filter((l) => l.husgerd.stada !== "burt" && x > X(l.x) && x < X(l.x + l.width) && z > Z(l.y) && z < Z(l.y + l.height)).map((l) => (l.husgerd.hlutverk === "haed" ? l.husgerd.golf - l.husgerd.thykkt : Infinity));
      const y = Math.min(undir(x, z), undirBita(r, u(x, z), half) ?? Infinity, ...loft) - 0.12;
      s.ljos.push({ x, y, z, afl: 1 });
      kassi("ljos", x, y, z, langsX ? 1.5 : 0.22, 0.06, langsX ? 0.22 : 1.5, 0, "lok");
    }
  }

  // ── Milliloft í rýminu ──
  for (const l of h.loft) {
    if (l.husgerd.stada === "burt") continue;
    const q = vig(hornABordi(l)), x0 = Math.min(...q.map((p) => p.x)), x1 = Math.max(...q.map((p) => p.x)), z0 = Math.min(...q.map((p) => p.z)), z1 = Math.max(...q.map((p) => p.z));
    if (!inniIRymi((x0 + x1) / 2, (z0 + z1) / 2)) {
      if (l.husgerd.hlutverk === "milliloft") continue;
      // Hæð yfir hluta rýmisins: loftplatan sést aðeins þegar þakið er á
      const kl = { x0: Math.max(x0, R.x0), x1: Math.min(x1, R.x1), z0: Math.max(z0, R.z0), z1: Math.min(z1, R.z1) };
      if (kl.x1 - kl.x0 < 0.5 || kl.z1 - kl.z0 < 0.5) continue;
    }
    const g = l.husgerd, kl = { x0: Math.max(x0, R.x0 + 0.1), x1: Math.min(x1, R.x1 - 0.1), z0: Math.max(z0, R.z0 + 0.1), z1: Math.min(z1, R.z1 - 0.1) };
    if (kl.x1 - kl.x0 < 0.5 || kl.z1 - kl.z0 < 0.5) continue;
    const cx = (kl.x0 + kl.x1) / 2, cz = (kl.z0 + kl.z1) / 2, haed = g.hlutverk === "haed";
    kassi(haed ? "veggur" : "steypa", cx, g.golf - g.thykkt, cz, kl.x1 - kl.x0, g.thykkt, kl.z1 - kl.z0, 0, haed ? "lok" : "alltaf");
    if (haed) continue;
    // Handrið á brúnum sem ekki liggja að vegg, og stálsúlur undir þeim
    for (const [ax, az, bx, bz] of [[kl.x0, kl.z0, kl.x1, kl.z0], [kl.x0, kl.z1, kl.x1, kl.z1], [kl.x0, kl.z0, kl.x0, kl.z1], [kl.x1, kl.z0, kl.x1, kl.z1]]) {
      const L = Math.hypot(bx - ax, bz - az), mxx = (ax + bx) / 2, mzz = (az + bz) / 2, ox = mxx - cx, oz = mzz - cz, ol = Math.hypot(ox, oz) || 1, utx = mxx + (ox / ol) * 0.45, utz = mzz + (oz / ol) * 0.45;
      const vidAnnad = h.loft.some((m) => m.id !== l.id && m.husgerd.stada !== "burt" && m.husgerd.hlutverk === "milliloft" && Math.abs(m.husgerd.golf - g.golf) < 0.4 && utx > X(m.x) && utx < X(m.x + m.width) && utz > Z(m.y) && utz < Z(m.y + m.height));
      if (!inniIRymi(utx, utz) || vidAnnad) continue;
      const n = Math.max(1, Math.round(L / 2)), sn = Math.atan2(-(bz - az), bx - ax);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        s.likon.push({ nafn: "handrid", x: ax + (bx - ax) * t, y: g.golf, z: az + (bz - az) * t, sn, hluti: "alltaf", skali: [L / n / 2, 1, 1] });
      }
      const m = Math.max(1, Math.round(L / 4));
      for (let k = 0; k <= m; k++) kassi("gra", ax + ((bx - ax) * k) / m - (ox / ol) * 0.1, 0, az + ((bz - az) * k) / m - (oz / ol) * 0.1, 0.12, g.golf - g.thykkt, 0.12);
    }
  }

  // ── Innréttingin ──
  let bilnr = 0;
  const lakk = () => LAKK[bilnr++ % LAKK.length];
  const lyftur = h.hlutir.filter((o) => HLUTIR[o.husgerd.tegund].fyrirBil);
  /** Bílar á borðinu sem standa á lyftu fylgja henni upp. */
  const aLyftu = new Map<string, HlutObj>();
  for (const b of h.bilar) {
    const l = lyftur.find((o) => bilMilli(hornABordi(o), hornABordi(b)) === 0);
    if (l) aLyftu.set(b.id, l);
  }
  for (const o of h.hlutir) hlutur(o);
  for (const b of h.bilar) {
    const q = vig(hornABordi(b)), l = aLyftu.get(b.id), cx = (q[0].x + q[2].x) / 2, cz = (q[0].z + q[2].z) / 2;
    s.likon.push({ nafn: b.husgerd.tegund, x: cx, y: l ? LYFT[l.husgerd.tegund as keyof typeof LYFT] : 0, z: cz, sn: horn2(b.husgerd.stefna), hluti: "alltaf", litur: lakk() });
  }
  function hlutur(o: HlutObj) {
    const g = o.husgerd, q = rammi(o), m = HLUTIR[g.tegund], sn = q.sn;
    const lik = (nafn: string, lx: number, y: number, lz: number, ds = 0, a: Partial<Likan> = {}) => {
      const p = q.p(lx, lz);
      s.likon.push({ nafn, x: p.x, y, z: p.z, sn: sn + ds, hluti: "alltaf", ...a });
    };
    const kas = (efni: Efni, lx: number, y: number, lz: number, b: number, hh: number, d: number) => {
      const p = q.p(lx, lz);
      kassi(efni, p.x, y, p.z, b, hh, d, sn);
    };
    const bill = (y: number, t: BilTegund | null | undefined) => {
      if (!t || [...aLyftu.values()].includes(o)) return;
      lik(t, 0, y, 0, bilnr % 2 ? Math.PI : 0, { litur: lakk() });
    };
    switch (g.tegund) {
      case "lyfta": {
        const upp = g.bill || [...aLyftu.values()].includes(o) ? LYFT.lyfta : 0;
        lik("lyfta_sula", 0, 0, 0);
        lik("lyfta_armar", 0, upp ? upp - 0.55 : -0.42, 0);
        bill(LYFT.lyfta, g.bill);
        break;
      }
      case "skaeralyfta": {
        const y = g.bill || [...aLyftu.values()].includes(o) ? LYFT.skaeralyfta : 0.12;
        kas("raudt", 0, 0, 0, 2.1, 0.07, 2.2);
        for (const hl of [-0.55, 0.55]) {
          kas("raudt", hl, y - 0.12, 0, 0.62, 0.12, 2.1);
          for (const e of [-0.8, 0.8]) kas("dokkt", hl, y, e, 0.4, 0.05, 0.3);
          if (y > 0.3) for (const k of [-1, 1]) {
            // skæri: tveir hallandi armar
            const L = 1.75, hh = y - 0.17, br = Math.sqrt(Math.max(0.2, L * L - hh * hh)), p = q.p(hl + k * 0.12, 0);
            s.likon.push({ nafn: "armur", x: p.x, y: 0.06 + hh / 2, z: p.z, sn, hluti: "alltaf", skali: [0.07, Math.atan2(hh, br) * k, L] });
          }
        }
        kas("dokkt", -1.3, 0, -1.3, 0.4, 1.05, 0.35);
        kas("blatt", -1.3, 1.05, -1.3, 0.36, 0.06, 0.32);
        bill(LYFT.skaeralyfta, g.bill);
        break;
      }
      case "hjolastilling": {
        const y = LYFT.hjolastilling, D = Math.min(q.d, m.d), lz = q.d / 2 - 3.3;
        for (const hl of [-0.83, 0.83]) {
          kas("raudt", hl, y - 0.16, lz, 0.56, 0.16, 4.9);
          kas("dokkt", hl, y, lz, 0.5, 0.012, 4.7);
          for (const e of [-2.1, 2.1]) kas("dokkt", hl, 0, lz + e, 0.3, y - 0.16, 0.3);
          // Rampar niður á gólf
          const p = q.p(hl, lz + 2.45 + 0.62);
          s.likon.push({ nafn: "rampur", x: p.x, y: y / 2 - 0.05, z: p.z, sn, hluti: "alltaf", skali: [0.56, Math.atan2(y - 0.05, 1.25), 1.38] });
        }
        const bakhlid = -q.d / 2 + (m.d - D) / 2;
        for (const hl of [-1.35, 1.35]) kas("raudt", hl, 0, bakhlid + 0.95, 0.24, 2.35, 0.24);
        kas("dokkt", 0, 1.95, bakhlid + 0.95, 2.95, 0.2, 0.18);
        for (const hl of [-1.45, 1.45]) kas("dokkt", hl, 1.86, bakhlid + 1.02, 0.34, 0.36, 0.3);
        kas("raudt", 0, 0, bakhlid + 0.35, 0.85, 1.05, 0.55);
        lik("skjar", 0, 1.05, bakhlid + 0.35);
        if (g.bill && ![...aLyftu.values()].includes(o)) lik(g.bill, 0, y, lz, bilnr % 2 ? Math.PI : 0, { litur: lakk() });
        break;
      }
      case "rekkar": {
        const n = einingar(o, ppm), hd = rekkahaedir(h, hornABordi(o), ppm);
        for (let k = 0; k < n; k++) for (let j = 0; j < hd; j++) lik("dekkjarekki", (k - (n - 1) / 2) * m.b, j * 1.83, 0);
        break;
      }
      case "hillur": {
        const n = einingar(o, ppm);
        for (let k = 0; k < n; k++) lik("hillur", (k - (n - 1) / 2) * m.b, 0, 0);
        break;
      }
      case "brettarekki": {
        const n = einingar(o, ppm);
        for (let k = 0; k < n; k++) {
          lik("brettarekki", (k - (n - 1) / 2) * m.b, 0, 0);
          for (const e of [-0.65, 0.65]) lik("bretti", (k - (n - 1) / 2) * m.b + e, 0.02, 0);
        }
        break;
      }
      case "dekkjastafli":
        for (let k = 0; k < 4; k++) lik("dekkjaliggjandi", k % 2 ? 0.01 : -0.01, 0.13 + k * 0.25, 0, k * 0.7);
        break;
      case "vinnubord":
        lik("vinnubord", 0, 0, 0);
        for (const e of [-0.6, -0.05, 0.5]) lik("verkfaeraveggur", e, 1.25, -q.d / 2 + 0.05);
        break;
      default:
        lik(g.tegund, 0, 0, 0);
    }
  }

  // ── Herbergin ──
  for (const o of h.herbergi) {
    const q = rammi(o), H = 2.7, T = 0.1, sn = q.sn, w = q.b / 2, d = q.d / 2;
    const kas = (efni: Efni, lx: number, y: number, lz: number, b: number, hh: number, dd: number, hluti: Hluti = "alltaf") => {
      const p = q.p(lx, lz);
      kassi(efni, p.x, y, p.z, b, hh, dd, sn, hluti);
    };
    const lik = (nafn: string, lx: number, y: number, lz: number, ds = 0, a: Partial<Likan> = {}) => {
      const p = q.p(lx, lz);
      s.likon.push({ nafn, x: p.x, y, z: p.z, sn: sn + ds, hluti: "alltaf", ...a });
    };
    const vidVeggi = (lx: number, lz: number) => {
      const p = q.p(lx, lz);
      return !inniIRymi(p.x, p.z);
    };
    const vinstri = vidVeggi(-w - 0.35, 0), haegri = vidVeggi(w + 0.35, 0), bak = vidVeggi(0, -d - 0.35);
    const afg = o.husgerd.hlutverk === "afgreidsla";
    kas(afg ? "parket" : "golf", 0, 0.004, 0, q.b - 0.02, 0.012, q.d - 0.02);
    kas("veggur", 0, H, 0, q.b, 0.08, q.d, "lok");
    // Skilveggir: heilir að neðan, gler í augnhæð á hliðinni sem snýr að salnum
    const skil = (lx: number, lz: number, L: number, thvert: boolean, gler: boolean, dyr = 0) => {
      const stk = (efni: Efni, t: number, y: number, b: number, hh: number, th = T) => (thvert ? kas(efni, lx, y, lz + t, th, hh, b) : kas(efni, lx + t, y, lz, b, hh, th));
      const byrja = -L / 2, endir = L / 2, dm = endir - 0.65, hlutar: [number, number][] = dyr ? [[byrja, dm - 0.46], [dm + 0.46, endir]] : [[byrja, endir]];
      for (const [a, b] of hlutar) {
        if (b - a < 0.03) continue;
        const m = (a + b) / 2, l = b - a;
        if (gler && l > 0.9) {
          stk("veggur", m, 0, l, 0.95);
          stk("veggur", m, 2.25, l, H - 2.25);
          stk("gler", m, 0.95, l - 0.1, 1.3, 0.02);
          stk("hvitt", a + 0.04, 0.95, 0.08, 1.3, T + 0.02);
          stk("hvitt", b - 0.04, 0.95, 0.08, 1.3, T + 0.02);
          stk("hvitt", m, 0.95, l, 0.05, T + 0.02);
        } else stk("veggur", m, 0, l, H);
      }
      if (dyr) {
        stk("veggur", dm, 2.1, 0.92, H - 2.1);
        stk("hvitt", dm - 0.44, 0, 0.05, 2.1, T + 0.03);
        stk("hvitt", dm + 0.44, 0, 0.05, 2.1, T + 0.03);
      }
    };
    if (!bak) skil(0, -d + T / 2, q.b, false, !afg, afg ? 1 : 0);
    const V = heilHlid(q);
    if (!vinstri) skil(-w + T / 2, 0, q.d - T, true, !(afg && V < 0), !afg && haegri ? 1 : 0);
    if (!haegri) skil(w - T / 2, 0, q.d - T, true, !(afg && V > 0), !afg && !haegri ? 1 : 0);
    if (afg) {
      // Bakveggurinn í einkennislit með nafni
      const bz = -d + T + 0.03, bb = Math.min(3.4, q.b * 0.5), bx = bak ? 0 : -0.35;
      kas("litur", bx, 1.45, bz, bb, 0.95, 0.04);
      {
        const p = q.p(bx, bz + 0.03);
        s.skilti.push({ texti: utlit.skilti ?? "VERKSTÆÐIÐ", undir: utlit.undirskilti, gerd: "litur", x: p.x, y: 1.925, z: p.z, b: bb, h: 0.95, sn, hluti: "alltaf" });
      }
      // Afgreiðsluborð
      const L = Math.min(3.6, q.b - 2.4), lz = -d + 1.75;
      kas("hvitt", bx, 0, lz, L, 1.02, 0.6);
      kas("litur", bx, 0.3, lz + 0.305, L, 0.16, 0.012);
      kas("vidur", bx, 1.02, lz + 0.02, L + 0.1, 0.05, 0.72);
      for (const e of L > 2.4 ? [-L / 4, L / 4] : [0]) {
        lik("skjar", bx + e, 1.07, lz - 0.02, Math.PI);
        lik("kollur", bx + e, 0, lz - 0.62);
      }
      // Felguveggur á heilum vegg
      const fx = V * (w - 0.22), fh = Math.min(q.d - 1.6, 3.4), n = Math.max(2, Math.floor(fh / 0.62));
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < n; k++) lik("felga", fx, 0.95 + j * 0.58, -d + 1 + (k + 0.5) * (fh / n), -V * (Math.PI / 2));
        kas("stal", V * (w - 0.12), 0.68 + j * 0.58, -d + 1 + fh / 2, 0.16, 0.025, fh);
      }
      // Svartir leðurstólar við gluggann, borð á milli
      const m = Math.min(5, Math.max(2, Math.floor((q.b - 3.2) / 0.95) + 2)), sidu = Math.min(m, Math.max(1, Math.floor((q.d - 3.4) / 0.95)));
      for (let k = 0; k < sidu; k++) lik("stoll", -V * (w - 0.65), 0, d - 0.95 - k * 0.95, (V * Math.PI) / 2);
      lik("planta", V * (w - 0.45), 0, d - 0.55);
      for (let k = 0; k < Math.min(2, m - sidu); k++) lik("stoll", -V * (w - 2.2 - k * 0.95), 0, d - 2.9, 0);
      kas("vidur", -V * (w - 1.85), 0.38, d - 1.4, 0.95, 0.05, 0.6);
      for (const [a, b] of [[-0.4, -0.22], [0.4, -0.22], [-0.4, 0.22], [0.4, 0.22]]) kas("dokkt", -V * (w - 1.85) + a, 0, d - 1.4 + b, 0.04, 0.38, 0.04);
      // Kaffi og vatn við bakvegginn
      const kx = bx + V * (bb / 2 + 0.75);
      if (Math.abs(kx) < w - 0.5) {
        kas("hvitt", kx, 0, -d + T + 0.32, 0.9, 0.9, 0.5);
        kas("vidur", kx, 0.9, -d + T + 0.32, 0.94, 0.04, 0.54);
        lik("kaffivel", kx, 0.94, -d + T + 0.3);
      }
      for (const e of [-w / 2, w / 2]) {
        const p = q.p(e, 0.2);
        s.ljos.push({ x: p.x, y: H - 0.12, z: p.z, afl: 0.55 });
        kassi("ljos", p.x, H - 0.05, p.z, 1.2, 0.045, 0.3, sn, "lok");
      }
    } else {
      // Kaffistofa: borð og kollar, innrétting með kaffivél
      kas("vidur", 0.15, 0.72, d - 1, 0.9, 0.04, 0.7);
      kas("dokkt", 0.15, 0, d - 1, 0.08, 0.72, 0.08);
      for (const a of [0, 1, 2, 3]) lik("kollur", 0.15 + Math.cos((a * Math.PI) / 2) * 0.72, 0, d - 1 + Math.sin((a * Math.PI) / 2) * 0.62, a);
      kas("hvitt", 0, 0, -d + 0.42, q.b - 0.3, 0.88, 0.55);
      kas("vidur", 0, 0.88, -d + 0.42, q.b - 0.28, 0.04, 0.6);
      lik("kaffivel", -0.45, 0.92, -d + 0.4);
      lik("vatnsvel", w - 0.35, 0, -d + 0.95, -Math.PI / 2);
      const p = q.p(0, 0);
      s.ljos.push({ x: p.x, y: H - 0.12, z: p.z, afl: 0.35 });
    }
  }

  // ── Gular línur milli stæða og bílar á planinu ──
  const hornid = { x: fram.z, z: -fram.x }, framan = Math.abs(fram.x) * HX + Math.abs(fram.z) * HZ;
  for (const i of inn) {
    if (-i.hlid.nx * fram.x - i.hlid.ny * fram.z < 0.9) continue;
    const b = butarLinu(i.op)[0], cx = X((b.ax + b.bx) / 2), cz = Z((b.ay + b.by) / 2);
    for (const e of [-1, 1]) for (const [d0, d1] of [[0.35, 6.4]]) {
      const lx = e * (i.breidd / 2 + 0.08), md = (d0 + d1) / 2, x = cx + hornid.x * lx - fram.x * md, z = cz + hornid.z * lx - fram.z * md;
      if (inniIRymi(x, z)) kassi("gult", x, 0.003, z, 0.09, 0.006, d1 - d0, Math.atan2(fram.x, fram.z));
    }
  }
  const midF = { x: (R.x0 + R.x1) / 2, z: (R.z0 + R.z1) / 2 }, breiddF = Math.abs(hornid.x) * (R.x1 - R.x0) + Math.abs(hornid.z) * (R.z1 - R.z0);
  const fP = (a: number, d: number): Vigur => ({ x: hornid.x * (midF.x * hornid.x + midF.z * hornid.z + a) + fram.x * (framan + d), z: hornid.z * (midF.x * hornid.x + midF.z * hornid.z + a) + fram.z * (framan + d) });

  // ── Sjónarhorn ──
  const af = afgr ? rammi(afgr) : null, hlid = af ? Math.sign((af.cx - midF.x) * hornid.x + (af.cz - midF.z) * hornid.z) || 1 : 1;
  const V3 = (p: Vigur, y: number): [number, number, number] => [p.x, y, p.z];
  // Vinnusalurinn við framhliðina: þangað horfa myndirnar, líka þegar rýmið er L-laga
  const hurdMid = inn.length ? { x: inn.reduce((q, i) => q + X(i.op.x + (butarLinu(i.op)[0].bx - butarLinu(i.op)[0].ax) / 2), 0) / inn.length, z: inn.reduce((q, i) => q + Z(i.op.y + (butarLinu(i.op)[0].by - butarLinu(i.op)[0].ay) / 2), 0) / inn.length } : midF;
  const aM = hurdMid.x * hornid.x + hurdMid.z * hornid.z - (midF.x * hornid.x + midF.z * hornid.z), fj = Math.max(15, breiddF * 0.5);
  // Það sem yfirlitið sýnir: rýmið næst framhliðinni, mest 17 m inn, og veggurinn þar fyrir aftan
  const ae = rymi.filter((p) => framan - (p.x * fram.x + p.z * fram.z) < 17).map((p) => p.x * hornid.x + p.z * hornid.z - (midF.x * hornid.x + midF.z * hornid.z)), a0 = Math.min(...ae), a1 = Math.max(...ae);
  const dypst = Math.max(...rymi.map((p) => framan - (p.x * fram.x + p.z * fram.z))), dj = Math.min(17, dypst), am = (a0 + a1) / 2;
  const horn3 = (d0: number, d1: number, y: number) => [a0, a1].flatMap((a) => [V3(fP(a, d0), 0), V3(fP(a, d1), y)]);
  // Bílar á planinu, þar sem þeir skyggja ekki á framhliðina séða frá afgreiðsluendanum
  const W = a1 - a0, uti: [number, number, number, BilTegund, string][] = [[am - hlid * W * 0.2, 9.5, 0.35, "folksbill", "#e6e8ea"], [am - hlid * W * 0.46, 7.5, -0.5, "jeppi", "#c9ced3"], [am + hlid * W * 0.05, Math.max(21, W * 0.62), 0.5, "sendibill", "#f1f1ee"]];
  for (const [a, d, sn, t, l] of uti) {
    const p = fP(a, d);
    s.likon.push({ nafn: t, x: p.x, y: -0.03, z: p.z, sn: Math.atan2(fram.x, fram.z) + Math.PI / 2 + sn, hluti: "alltaf", litur: l });
  }
  // Augað í salnum stendur þar sem rúmt er um það, sem næst óskastaðnum
  const fyrir = [...h.hlutir, ...h.herbergi, ...h.bilar].map((o) => {
    const q = vig(hornABordi(o));
    return { x0: Math.min(...q.map((p) => p.x)), x1: Math.max(...q.map((p) => p.x)), z0: Math.min(...q.map((p) => p.z)), z1: Math.max(...q.map((p) => p.z)) };
  });
  const salur = (() => {
    const osk = { a: aM - hlid * Math.min(W * 0.4, 13), d: -Math.min(8.4, dj * 0.62) };
    let best = osk, mest = -Infinity;
    const til = fP(aM + hlid * W * 0.12, -4.6);
    /** Hve langt sést í miðri myndinni áður en eitthvað stendur í vegi, mest 4 m: enginn stólpi beint fyrir framan augað. */
    const autt = (p: Vigur) => {
      const midja = Math.atan2(til.z - p.z, til.x - p.x);
      let naest = 4;
      for (const v of [-0.42, -0.21, 0, 0.21, 0.42]) for (let f = 0.5; f < naest; f += 0.25) {
        const x = p.x + Math.cos(midja + v) * f, z = p.z + Math.sin(midja + v) * f;
        if (!inniIRymi(x, z) || fyrir.some((k) => x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1)) naest = f;
      }
      return naest;
    };
    for (let a = a0 + 0.8; a < a1 - 0.8; a += 0.5) for (let d = -1.2; d > -dj + 0.8; d -= 0.5) {
      const p = fP(a, d);
      if (!inniIRymi(p.x, p.z)) continue;
      const rum = Math.min(...fyrir.map((k) => Math.hypot(Math.max(k.x0 - p.x, 0, p.x - k.x1), Math.max(k.z0 - p.z, 0, p.z - k.z1)))), e = rum > 0.6 ? Math.min(1.2, rum) * 4 + autt(p) * 3 - Math.hypot(a - osk.a, d - osk.d) * 0.8 : -Infinity;
      if (e > mest) {
        mest = e;
        best = { a, d };
      }
    }
    return best;
  })();
  // Á uppréttum skjá: afgreiðslan og tvær næstu hurðir við hana
  const aAf = (x: number, z: number) => x * hornid.x + z * hornid.z - (midF.x * hornid.x + midF.z * hornid.z);
  const mjott = (() => {
    const l = inn.map((i) => {
      const b = butarLinu(i.op)[0], p = aAf(X(b.ax), Z(b.ay)), q = aAf(X(b.bx), Z(b.by));
      return [Math.min(p, q), Math.max(p, q)];
    }).sort((p, q) => hlid * (q[0] - p[0])).slice(0, 2);
    if (af) l.push([aAf(af.cx, af.cz) - af.b / 2, aAf(af.cx, af.cz) + af.b / 2]);
    return l.length ? [Math.max(a0, Math.min(...l.map((p) => p[0])) - 0.6), Math.min(a1, Math.max(...l.map((p) => p[1])) + 0.6)] : [a0, a1];
  })();
  s.sjonarhorn.push(
    { id: "yfirlit", heiti: "Yfirlit", auga: V3(fP(am - hlid * fj * 0.22, fj * 0.72), fj * 0.95), mark: V3(fP(am, -dj * 0.42), 0.6), fov: 36, lok: false, passa: horn3(0.6, -Math.min(dj, 12), 3) },
    { id: "framhlid", heiti: "Framhlið", auga: V3(fP(am + hlid * (a1 - a0) * 0.5, Math.max(9, (a1 - a0) * 0.42)), 2), mark: V3(fP(am + hlid * (a1 - a0) * 0.06, 0), 2.5), fov: 50, lok: true, passa: [a0, a1].flatMap((a) => [V3(fP(a, 0), 0), V3(fP(a, 0), r.vegghaed)]), passaMjo: mjott.flatMap((a) => [V3(fP(a, 0), 0), V3(fP(a, 0), r.vegghaed)]) },
    { id: "salur", heiti: "Inni í sal", auga: V3(fP(salur.a, salur.d), 2.1), mark: V3(fP(aM + hlid * W * 0.12, -4.6), 1.35), fov: 58, lok: true },
  );
  if (af) s.sjonarhorn.push({ id: "afgreidsla", heiti: "Afgreiðsla", auga: V3(af.p(heilHlid(af) * (af.b / 2 - 0.6), af.d / 2 - 0.45), 1.7), mark: V3(af.p(-heilHlid(af) * 0.6, -af.d / 2 + 1.2), 1.15), fov: 66, lok: true });
  s.mork = { x0: R.x0 - 6, x1: R.x1 + 6, z0: R.z0 - 6, z1: R.z1 + 6, haed: r.maenir };
  return s;
}
