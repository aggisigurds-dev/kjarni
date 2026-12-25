// Rétt mál slegið inn á mælistiku (Rými V3): veggurinn við annan enda hennar færist svo málið stemmi. Hreint fall.
//
// Það er veggurinn sem er leiðréttur, ekki kvarðinn: kvarðinn var tekinn á langri línu og er nákvæmari en eitt
// herbergismál (mælt 25.12.2026 á prentuðum málum: 12,14 × 27,32 m varð 12,12 × 27,31). Sé munurinn mikill er það hins
// vegar kvarðinn sem er rangur, og þá er ekkert fært (`ofMikid`).

import type { Holf } from "./holf";
import { maelistikur, shoelaceArea } from "./room-polygon";
import type { LineObject } from "./types";
import { faeraEnda, heimsPunktar, hlidra, type P } from "./veggja-ritill";

/** Stika í borðhnitum: endarnir a og b liggja á veggflötunum. */
export type StikaIBordi = { a: P; b: P; horn: number[] };

/** Munur sem er meiri en veggur á röngum stað: líklega rangur kvarði. */
export const ofMikid = (nuM: number, nyttM: number): boolean => Math.abs(nyttM - nuM) > Math.max(0.5, nuM * 0.15);

/** Enda stikunnar lýst í eigin ásum (o = út úr herberginu, q = eftir hliðinni) og hlið herbergisins þar: [q0, q1]. */
function vidEnda({ a, b, horn }: StikaIBordi, endi: "a" | "b", nyLengd: number, m: number) {
  const lengd = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!(lengd > 0) || !(nyLengd > 0) || !(m > 0)) return null;
  const e = endi === "b" ? b : a;
  const att = endi === "b" ? 1 : -1;
  const ut: P = [((b[0] - a[0]) / lengd) * att, ((b[1] - a[1]) / lengd) * att];
  const iKerfi = (x: number, y: number) => ({ o: (x - e[0]) * ut[0] + (y - e[1]) * ut[1], q: (y - e[1]) * ut[0] - (x - e[0]) * ut[1] });
  // Samfelldar hliðar útlínunnar á sömu línu og endinn
  const n = horn.length / 2;
  const hlidar: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    const [p, r] = [iKerfi(horn[2 * i]!, horn[2 * i + 1]!), iKerfi(horn[2 * j]!, horn[2 * j + 1]!)];
    if (Math.abs(p.o) <= 0.2 * m && Math.abs(r.o) <= 0.2 * m) hlidar.push([Math.min(p.q, r.q), Math.max(p.q, r.q)]);
  }
  let [q0, q1] = [-0.05 * m, 0.05 * m];
  for (let breytt = true; breytt; ) {
    breytt = false;
    for (const [h0, h1] of hlidar) {
      if (h0 > q1 + 0.05 * m || h1 < q0 - 0.05 * m || (h0 >= q0 && h1 <= q1)) continue;
      [q0, q1] = [Math.min(q0, h0), Math.max(q1, h1)];
      breytt = true;
    }
  }
  return { ut, iKerfi, q0, q1, faersla: nyLengd - lengd };
}

/** Útlína rýmis sem notandinn teiknaði (engir veggir ráða henni): hliðin sjálf færist. */
export function faeraHlidAdMali(stika: StikaIBordi, endi: "a" | "b", nyLengd: number, dilarAMetra: number): number[] | null {
  const k = vidEnda(stika, endi, nyLengd, dilarAMetra);
  if (!k) return null;
  const vik = 0.05 * dilarAMetra;
  return Array.from({ length: stika.horn.length / 2 }, (_, i) => {
    const [x, y] = [stika.horn[2 * i]!, stika.horn[2 * i + 1]!];
    const { o, q } = k.iKerfi(x, y);
    const med = Math.abs(o) <= 0.2 * dilarAMetra && q >= k.q0 - vik && q <= k.q1 + vik;
    return med ? [x + k.ut[0] * k.faersla, y + k.ut[1] * k.faersla] : [x, y];
  }).flat();
}

/** Breyttu veggirnir (og endar veggja sem hanga á þeim), eða null ef enginn veggur er við endann. */
export function faeraVeggAdMali(veggir: LineObject[], stika: StikaIBordi, endi: "a" | "b", nyLengd: number, dilarAMetra: number): Map<string, LineObject> | null {
  const k0 = vidEnda(stika, endi, nyLengd, dilarAMetra);
  if (!k0) return null;
  const { ut, iKerfi, q0, q1, faersla } = k0;
  const m = dilarAMetra;

  const nidur = new Map<string, LineObject>();
  const faerdir: { o0: number; q0: number; o1: number; q1: number; r: number }[] = [];
  for (const v of veggir) {
    const p = heimsPunktar(v);
    if (p.length !== 4 || v.veggTegund === "stigi") continue;
    const [f, l] = [iKerfi(p[0]!, p[1]!), iKerfi(p[2]!, p[3]!)];
    const dq = Math.abs(f.q - l.q);
    if (dq < 0.05 * m || Math.abs(f.o - l.o) > 0.18 * dq) continue;
    const sam = Math.min(q1, Math.max(f.q, l.q)) - Math.max(q0, Math.min(f.q, l.q));
    if (sam < Math.min(0.1 * m, dq * 0.5)) continue;
    const r = v.strokeWidth / 2;
    const o = (f.o + l.o) / 2;
    if (o < r - 0.12 * m || o > r + 0.12 * m) continue;
    nidur.set(v.id, hlidra(v, ut[0] * faersla, ut[1] * faersla));
    faerdir.push({ o0: f.o, q0: f.q, o1: l.o, q1: l.q, r });
  }
  if (!faerdir.length) return null;

  // Veggir sem enda við þann færða fylgja með endann svo hornin haldist lokuð.
  for (const v of veggir) {
    if (nidur.has(v.id)) continue;
    let nyr = v;
    for (const hlid of [0, 1] as const) {
      const p = heimsPunktar(nyr);
      const i = hlid === 0 ? 0 : p.length - 2;
      const k = iKerfi(p[i]!, p[i + 1]!);
      const haengir = faerdir.some((w) => {
        const [lo, hi] = [Math.min(w.q0, w.q1), Math.max(w.q0, w.q1)];
        if (k.q < lo - w.r - 0.1 * m || k.q > hi + w.r + 0.1 * m) return false;
        const u = Math.max(0, Math.min(1, (k.q - w.q0) / (w.q1 - w.q0)));
        return Math.abs(k.o - (w.o0 + (w.o1 - w.o0) * u)) <= w.r + 0.08 * m;
      });
      if (!haengir) continue;
      const jj = hlid === 0 ? 2 : p.length - 4;
      const annar = iKerfi(p[jj]!, p[jj + 1]!);
      // Aðeins veggir sem liggja að honum (ekki framhald hans í sömu línu), og aldrei svo að þeir hverfi eða snúist við.
      if (Math.abs(annar.o - k.o) < Math.abs(annar.q - k.q) || Math.abs(annar.o - k.o) <= Math.abs(faersla) * 1.2) continue;
      nyr = faeraEnda(nyr, hlid, [p[i]! + ut[0] * faersla, p[i + 1]! + ut[1] * faersla]);
    }
    if (nyr !== v) nidur.set(v.id, nyr);
  }
  return nidur;
}

const inniI = (p: number[], x: number, y: number): boolean => {
  let inni = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1]! > y !== p[j + 1]! > y && x < ((p[j]! - p[i]!) * (y - p[i + 1]!)) / (p[j + 1]! - p[i + 1]!) + p[i]!) inni = !inni;
  }
  return inni;
};

/** Varð herbergið rétt eftir færsluna? `holf` = hólfin reiknuð af nýju veggjunum. Á sex teikningum gengu 438 af 484 upp
 * (25.12.2026); hin eru oftast veggur sem er teiknaður í fleiri línum, og þá á ekkert að færast. */
export function malStemmir(holf: Holf[], stika: StikaIBordi, nyLengd: number, dilarAMetra: number): boolean {
  const [x, y] = [(stika.a[0] + stika.b[0]) / 2, (stika.a[1] + stika.b[1]) / 2];
  const herbergi = holf.find((h) => inniI(h.punktar, x, y));
  if (!herbergi) return false;
  const adur = shoelaceArea(stika.horn);
  // Herbergið má ekki hafa runnið saman við annað eða klofnað
  if (Math.abs(shoelaceArea(herbergi.punktar) - adur) > 0.3 * adur) return false;
  // Aðeins stikan í sömu stefnu: hin hlið herbergisins getur fyrir tilviljun verið jafnlöng nýja málinu.
  const [dx, dy] = [stika.b[0] - stika.a[0], stika.b[1] - stika.a[1]];
  const samsida = (ex: number, ey: number) => Math.abs(dx * ey - dy * ex) <= 0.3 * Math.hypot(dx, dy) * Math.hypot(ex, ey);
  return maelistikur(herbergi.punktar).some((q) => samsida(q.bx - q.ax, q.by - q.ay) && Math.abs(q.lengd - nyLengd) <= 0.025 * dilarAMetra);
}

/** Heiti veggjanna við enda stikunnar eins og þeir sjást á skjánum. */
export function veggjaheiti(a: P, b: P): { a: string; b: string } {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? { a: "vinstri", b: "hægri" } : { a: "hægri", b: "vinstri" };
  return dy > 0 ? { a: "efri", b: "neðri" } : { a: "neðri", b: "efri" };
}
