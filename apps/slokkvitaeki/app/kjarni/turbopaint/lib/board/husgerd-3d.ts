// Rúmfræði þrívíddar hamsins „Hús og breytingar" — hrein föll, engin three.js, svo þau prófist í node. Einingin er METRI:
// x eftir borðinu til hægri, z niður eftir borðinu, y upp; núllið er miðja hússins á gólfi.

import { brotVeggjar, butarLinu, toppurVeggjar, undirBita, undirThaki, type BilTegund, type Butur, type EiFlokkur, type HusObj, type VeggObj } from "./husgerd";

export interface Midja {
  x: number;
  y: number;
}
export function midjaHuss(h: { x: number; y: number; width: number; height: number }): Midja {
  return { x: h.x + h.width / 2, y: h.y + h.height / 2 };
}

/** Þversnið strendings á einum stað eftir lengdinni: t = 0–1. */
export interface Snid {
  t: number;
  nedri: number;
  efri: number;
}

/** Strendingur eftir línu (metrar) með breytilegri efri og neðri brún: þríhyrningar, 9 tölur hver, tilbúnir í
 * BufferGeometry. Núllháir hlutar falla út svo engin yfirborðslaus horn verði til. */
export function strendingur(a: { x: number; z: number }, b: { x: number; z: number }, thykkt: number, snid: Snid[]): Float32Array {
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
  const nx = (-dz / L) * (thykkt / 2), nz = (dx / L) * (thykkt / 2);
  const ut: number[] = [];
  const p = (s: Snid, hlid: 1 | -1, efri: boolean): [number, number, number] => [a.x + dx * s.t + nx * hlid, efri ? s.efri : s.nedri, a.z + dz * s.t + nz * hlid];
  const ferhyrna = (q: [number, number, number][]) => ut.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
  for (let i = 1; i < snid.length; i++) {
    const s0 = snid[i - 1], s1 = snid[i];
    if (s1.t - s0.t < 1e-9 || (s0.efri - s0.nedri < 1e-6 && s1.efri - s1.nedri < 1e-6)) continue;
    ferhyrna([p(s0, 1, false), p(s1, 1, false), p(s1, 1, true), p(s0, 1, true)]);
    ferhyrna([p(s1, -1, false), p(s0, -1, false), p(s0, -1, true), p(s1, -1, true)]);
    ferhyrna([p(s0, 1, true), p(s1, 1, true), p(s1, -1, true), p(s0, -1, true)]);
    ferhyrna([p(s1, 1, false), p(s0, 1, false), p(s0, -1, false), p(s1, -1, false)]);
  }
  for (const [s, att] of [[snid[0], 1], [snid[snid.length - 1], -1]] as const) {
    if (!s || s.efri - s.nedri < 1e-6) continue;
    const q: [number, number, number][] = [p(s, -1, false), p(s, 1, false), p(s, 1, true), p(s, -1, true)];
    ferhyrna(att === 1 ? q : [q[1], q[0], q[3], q[2]]);
  }
  return new Float32Array(ut);
}

function snidVeggjar(b: Butur, nedri: number, topp: (t: number) => number, brot: number[], fint: boolean): Snid[] {
  const t = fint ? [...new Set([...brot, ...Array.from({ length: 33 }, (_, i) => i / 32)])].sort((x, y) => x - y) : brot;
  return t.map((v) => ({ t: v, nedri, efri: Math.max(nedri, topp(v)) }));
}

export interface Veggur3D {
  punktar: Float32Array;
  nu: EiFlokkur;
  verdur: EiFlokkur;
}
/** Veggir hamsins, hver bútur sem strendingur upp í þak (eða að `upp`). */
export function veggir3D(veggir: VeggObj[], hus: HusObj | null, ppm: number, m: Midja, thykkt = 0.22): Veggur3D[] {
  const ut: Veggur3D[] = [];
  for (const v of veggir) {
    const r = v.husgerd;
    for (const b of butarLinu(v)) {
      const snid = snidVeggjar(b, r.fra ?? 0, toppurVeggjar(b, r, hus, ppm), brotVeggjar(b, hus, ppm), r.upp != null);
      const punktar = strendingur({ x: (b.ax - m.x) / ppm, z: (b.ay - m.y) / ppm }, { x: (b.bx - m.x) / ppm, z: (b.by - m.y) / ppm }, thykkt, snid);
      if (punktar.length) ut.push({ punktar, nu: r.nu, verdur: r.verdur });
    }
  }
  return ut;
}

/** Útveggirnir fjórir sem strendingar: langveggir jafnháir, gaflarnir upp í mæni. */
export function utveggir3D(hus: HusObj, ppm: number, m: Midja, thykkt = 0.2): Float32Array[] {
  const { x, y, width: w, height: h } = hus;
  const horn = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  return horn.map((a, i) => {
    const c = horn[(i + 1) % 4];
    const b: Butur = { ax: a[0], ay: a[1], bx: c[0], by: c[1] };
    const snid = snidVeggjar(b, 0, toppurVeggjar(b, { gerd: "veggur", nu: 0, verdur: 0 }, hus, ppm), brotVeggjar(b, hus, ppm), false);
    return strendingur({ x: (b.ax - m.x) / ppm, z: (b.ay - m.y) / ppm }, { x: (b.bx - m.x) / ppm, z: (b.by - m.y) / ppm }, thykkt, snid);
  });
}

/** Þakið sem tveir halla fletir við efri brún (salarhæðina), og línurnar sem teikna húsið: þakbrúnir, mænir, gaflar, horn. */
export function thak3D(hus: HusObj, ppm: number): { fletir: Float32Array; linur: Float32Array } {
  const r = hus.husgerd;
  const langsX = hus.width >= hus.height;
  const L = Math.max(hus.width, hus.height) / ppm / 2, B = Math.min(hus.width, hus.height) / ppm / 2;
  const v = (l: number, b: number, y: number): [number, number, number] => (langsX ? [l, y, b] : [b, y, l]);
  const A = v(-L, -B, r.vegghaed), C = v(L, -B, r.vegghaed), D = v(L, B, r.vegghaed), E = v(-L, B, r.vegghaed);
  const M0 = v(-L, 0, r.maenir), M1 = v(L, 0, r.maenir);
  const fletir = [A, C, M1, A, M1, M0, M0, M1, D, M0, D, E].flat();
  const nidur = (p: [number, number, number]): [number, number, number] => [p[0], 0, p[2]];
  const linur = [A, C, D, E, M0, M1, A, M0, M0, E, C, M1, M1, D, A, nidur(A), C, nidur(C), D, nidur(D), E, nidur(E)].flat();
  return { fletir: new Float32Array(fletir), linur: new Float32Array(linur) };
}

/** Hliðarsvipur bíls: [hlutfall af lengd frá framenda, hlutfall af hæð] fyrir yfirbyggingu og rúður, og hjólin. */
export const BIL_SNID: Record<BilTegund, { hus: [number, number][]; rudur: [number, number][]; hjol: [number, number]; radius: number }> = {
  folksbill: { hus: [[0, 0.24], [0, 0.52], [0.05, 0.6], [0.27, 0.66], [0.41, 1], [0.72, 1], [0.92, 0.68], [1, 0.62], [1, 0.24]], rudur: [[0.31, 0.68], [0.425, 0.94], [0.7, 0.94], [0.85, 0.7]], hjol: [0.18, 0.8], radius: 0.33 },
  jeppi: { hus: [[0, 0.25], [0, 0.56], [0.03, 0.6], [0.27, 0.64], [0.35, 1], [0.95, 1], [1, 0.6], [1, 0.25]], rudur: [[0.305, 0.66], [0.37, 0.94], [0.92, 0.94], [0.955, 0.66]], hjol: [0.19, 0.8], radius: 0.4 },
  breyttur: { hus: [[0, 0.36], [0, 0.6], [0.03, 0.64], [0.27, 0.68], [0.35, 1], [0.95, 1], [1, 0.64], [1, 0.36]], rudur: [[0.305, 0.7], [0.37, 0.95], [0.92, 0.95], [0.955, 0.7]], hjol: [0.19, 0.8], radius: 0.53 },
  sendibill: { hus: [[0, 0.14], [0, 0.4], [0.11, 0.47], [0.22, 0.95], [0.27, 1], [1, 1], [1, 0.14]], rudur: [[0.14, 0.5], [0.23, 0.88], [0.37, 0.88], [0.37, 0.5]], hjol: [0.16, 0.78], radius: 0.35 },
};

/** Bitar þvert á húsið með `bitabil` á milli, og súlur undir þeim þar sem innri súluröð er skráð. */
export function bitar3D(hus: HusObj, ppm: number): { bitar: Float32Array[]; sulur: { x: number; z: number; haed: number }[] } {
  const r = hus.husgerd;
  const ut = { bitar: [] as Float32Array[], sulur: [] as { x: number; z: number; haed: number }[] };
  if (!r.bitar || !r.bitabil || !(r.bitabil > 1)) return ut;
  const langsX = hus.width >= hus.height;
  const L = Math.max(hus.width, hus.height) / ppm, half = Math.min(hus.width, hus.height) / ppm / 2;
  const sula = r.bitar.sula && r.bitar.sula.fra > 0 && r.bitar.sula.fra < half ? r.bitar.sula : null;
  const stadir = [0, ...(sula ? [sula.fra] : []), half];
  const pt = (l: number, b: number) => (langsX ? { x: l, z: b } : { x: b, z: l });
  const n = Math.min(60, Math.round(L / r.bitabil));
  for (let i = 1; i < n; i++) {
    const l = -L / 2 + (L * i) / n;
    for (const hlid of [-1, 1]) {
      const snid = stadir.map((u) => ({ t: u / half, nedri: undirBita(r, u, half) ?? 0, efri: undirThaki(r, u, half) }));
      ut.bitar.push(strendingur(pt(l, hlid * half), pt(l, 0), 0.2, snid));
      if (sula) ut.sulur.push({ ...pt(l, hlid * (half - sula.fra)), haed: sula.haed });
    }
  }
  return ut;
}
