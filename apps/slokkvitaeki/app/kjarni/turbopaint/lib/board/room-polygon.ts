// Fjölhyrnings-rými (verk ce22c08f): óregluleg rými — L-laga stofur, skakkar byggingar — teiknuð horn fyrir horn.
// Rýmið er venjulegur rýmis-ferningur (x, y, width, height = umgjörðin) með `horn`: hornin sem HLUTFÖLL af b × h.
// Þannig fylgja hornin öllu sem ferningurinn gerir (færa, teygja, snúa, afrita, kvarða teikninguna) án sérreglna;
// aðeins teikningin af rýminu og flatarmálið lesa `horn`.

export type Punktur = { x: number; y: number };

/** Flatarmál fjölhyrnings í flötum lista [x0, y0, x1, y1, …] (shoelace), alltaf jákvætt. */
export function shoelaceArea(points: number[]): number {
  const n = points.length / 2;
  if (n < 3) return 0;
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    sum += points[i * 2]! * points[j * 2 + 1]! - points[j * 2]! * points[i * 2 + 1]!;
  }
  return Math.abs(sum) / 2;
}

/** Flatarmál rýmis-ferningsins í borðdílum²: fjölhyrningurinn ef `horn` er til, annars b × h. */
export function rectAreaPx(obj: { width: number; height: number; horn?: number[] }): number {
  const kassi = Math.abs(obj.width * obj.height);
  return obj.horn ? shoelaceArea(obj.horn) * kassi : kassi;
}

/** Hornin í hnitum hlutarins sjálfs (0…b, 0…h). */
export function localCorners(obj: { width: number; height: number; horn?: number[] }): number[] {
  const horn = obj.horn ?? [0, 0, 1, 0, 1, 1, 0, 1];
  return horn.map((v, i) => v * (i % 2 === 0 ? obj.width : obj.height));
}

type Rymiskassi = { c: number; s: number; u0: number; u1: number; v0: number; v1: number };

/** Minnsti rétthyrningurinn utan um hornin, lagður að hliðunum svo skakkt hús mælist rétt. (c, s) er stefna u-ássins. */
function rymiskassi(points: number[]): Rymiskassi | null {
  const n = points.length / 2;
  let best: Rymiskassi | null = null;
  for (let i = 0; i < n; i += 1) {
    const a = hornNr(points, i);
    const b = hornNr(points, (i + 1) % n);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1e-9) continue;
    const [c, s] = [(b.x - a.x) / len, (b.y - a.y) / len];
    let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let j = 0; j < n; j += 1) {
      const p = hornNr(points, j);
      const u = c * p.x + s * p.y;
      const v = c * p.y - s * p.x;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
    if (!best || (u1 - u0) * (v1 - v0) < (best.u1 - best.u0) * (best.v1 - best.v0)) best = { c, s, u0, u1, v0, v1 };
  }
  return best;
}

/** Breidd og lengd rýmisins. `hornrett` = rýmið fyllir rétthyrninginn (≥ 97 %); annars eru tölurnar MESTA breidd og
 * lengd (L-laga rými). */
export function rymisMal(points: number[]): { breidd: number; lengd: number; hornrett: boolean } | null {
  const flotur = shoelaceArea(points);
  if (points.length < 6 || flotur <= 0) return null;
  const k = rymiskassi(points);
  if (!k) return null;
  const [h1, h2] = [k.u1 - k.u0, k.v1 - k.v0];
  return { breidd: Math.min(h1, h2), lengd: Math.max(h1, h2), hornrett: flotur >= 0.97 * h1 * h2 };
}

const malTala = (dilar: number, dilarAMetra: number) => (Math.round((dilar / dilarAMetra) * 20) / 20).toFixed(2).replace(".", ",");

/** Mælistika milli gagnstæðra veggja rýmisins, í sömu hnitum og hornin. (tx, ty) = miðja tölunnar. */
export type Maelistika = { ax: number; ay: number; bx: number; by: number; lengd: number; tx: number; ty: number };

/** Það sem stikurnar mega ekki leggjast yfir: merking rýmisins (nafn, m², númer), og stærð tölunnar á stikunni. */
export type Stikurymi = { merki: { x: number; y: number; b: number; h: number } | null; tala: { b: number; h: number } };

type Reitur = { p0: number; p1: number; q0: number; q1: number };
const reitirSkarast = (a: Reitur, b: Reitur) => a.p0 < b.p1 && b.p0 < a.p1 && a.q0 < b.q1 && b.q0 < a.q1;

/** Stikurnar tvær: strik milli veggja í hvora átt hússins þar sem rýmið er breiðast, til hliðar við merkinguna.
 * Mælt á hornunum sjálfum, svo talan og m² geta ekki sagt sitthvað. Rúmist þær ekki án þess að hylja merkinguna eða
 * hvor aðra kemur engin: þá stendur breidd × lengd í merkingunni. */
export function maelistikur(points: number[], rymi: Stikurymi = { merki: null, tala: { b: 0, h: 0 } }): Maelistika[] {
  if (points.length < 6 || shoelaceArea(points) <= 0) return [];
  const k = rymiskassi(points);
  if (!k) return [];
  const n = points.length / 2;
  const { c, s } = k;
  const iUv = (x: number, y: number) => [c * x + s * y, c * y - s * x] as const;
  const ur = (u: number, v: number): Punktur => ({ x: c * u - s * v, y: s * u + c * v });
  const uv = Array.from({ length: n }, (_, i) => iUv(hornNr(points, i).x, hornNr(points, i).y));
  // Reitir sem þegar eru teknir, í (u, v). `lina` = strik fyrri stikunnar: talan má ekki liggja á því.
  const tekid: Reitur[] = [];
  let lina: Reitur | null = null;
  if (rymi.merki) {
    const { x, y, b, h } = rymi.merki;
    const horn = [iUv(x, y), iUv(x + b, y), iUv(x + b, y + h), iUv(x, y + h)];
    const [us, vs] = [horn.map((p) => p[0]), horn.map((p) => p[1])];
    tekid.push({ p0: Math.min(...us), p1: Math.max(...us), q0: Math.min(...vs), q1: Math.max(...vs) });
  }
  const nidur: Maelistika[] = [];
  for (const as of [0, 1] as const) {
    // `as` = ásinn sem stikan liggur eftir; `t` = staða hennar á hinum ásnum.
    const [t0, t1] = as === 0 ? [k.v0, k.v1] : [k.u0, k.u1];
    const reitur = (p0: number, p1: number, t: number, h: number): Reitur =>
      as === 0 ? { p0, p1, q0: t - h / 2, q1: t + h / 2 } : { p0: t - h / 2, p1: t + h / 2, q0: p0, q1: p1 };
    const bil: { fra: number; til: number; t: number }[] = [];
    for (let i = 0; i <= 40; i += 1) {
      const t = t0 + (t1 - t0) * (0.08 + (0.84 * i) / 40);
      const skurdir: number[] = [];
      for (let j = 0; j < n; j += 1) {
        const [p, q] = [uv[j]!, uv[(j + 1) % n]!];
        const [pt, qt] = [p[1 - as]!, q[1 - as]!];
        if (pt > t !== qt > t) skurdir.push(p[as]! + ((q[as]! - p[as]!) * (t - pt)) / (qt - pt));
      }
      skurdir.sort((a, b) => a - b);
      for (let j = 0; j + 1 < skurdir.length; j += 2) bil.push({ fra: skurdir[j]!, til: skurdir[j + 1]!, t });
    }
    const lengst = Math.max(0, ...bil.map((b) => b.til - b.fra));
    let best: { fra: number; til: number; t: number; m: number; verd: number } | null = null;
    for (const b of bil) {
      const l = b.til - b.fra;
      if (!(l > 0) || l < lengst * 0.96 || l < rymi.tala.b * 1.25) continue;
      const strik = reitur(b.fra, b.til, b.t, 0);
      if (tekid.some((r) => reitirSkarast(strik, r))) continue;
      // Helst þar sem rýmið er breiðast, nálægt vegg, og talan á miðju strikinu.
      const jadar = Math.min(b.t - t0, t1 - b.t) / (t1 - t0);
      for (const hl of [0.5, 0.38, 0.62, 0.28, 0.72]) {
        const m = b.fra + l * hl;
        if (Math.min(m - b.fra, b.til - m) < rymi.tala.b * 0.6) continue;
        const tala = reitur(m - rymi.tala.b / 2, m + rymi.tala.b / 2, b.t, rymi.tala.h);
        if (tekid.some((r) => reitirSkarast(tala, r)) || (lina && reitirSkarast(tala, lina))) continue;
        const verd = (1 - l / lengst) * 12 + Math.abs(jadar - 0.16) + (b.t - t0 > t1 - b.t ? 0.03 : 0) + Math.abs(hl - 0.5) * 0.4;
        if (!best || verd < best.verd) best = { ...b, m, verd };
      }
    }
    if (!best) return [];
    const stadur = (p: number) => (as === 0 ? ur(p, best!.t) : ur(best!.t, p));
    const [a, b, t] = [stadur(best.fra), stadur(best.til), stadur(best.m)];
    nidur.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, lengd: best.til - best.fra, tx: t.x, ty: t.y });
    tekid.push(reitur(best.m - rymi.tala.b / 2, best.m + rymi.tala.b / 2, best.t, rymi.tala.h));
    lina = reitur(best.fra, best.til, best.t, 0);
  }
  return nidur;
}

/** Talan á stikunni, námunduð eins og `rymisMalTexti`. */
export const stikuTexti = (lengd: number, dilarAMetra: number): string => (dilarAMetra > 0 ? `${malTala(lengd, dilarAMetra)} m` : "");

/** „3,20 × 4,45 m" — námundað að 5 cm, sem er upplausn hólfavélarinnar. L-laga rými: „mest 3,20 × 4,45 m". */
export function rymisMalTexti(points: number[], dilarAMetra: number): string {
  const m = dilarAMetra > 0 ? rymisMal(points) : null;
  if (!m) return "";
  return `${m.hornrett ? "" : "mest "}${malTala(m.breidd, dilarAMetra)} × ${malTala(m.lengd, dilarAMetra)} m`;
}

/** Umgjörð hornanna + hlutföllin innan hennar. null = ekki nothæft rými (færri en 3 horn eða ekkert flatarmál). */
export function polygonBox(points: number[]) {
  if (points.length < 6) return null;
  const xs = points.filter((_, i) => i % 2 === 0);
  const ys = points.filter((_, i) => i % 2 === 1);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const width = Math.max(...xs) - x;
  const height = Math.max(...ys) - y;
  if (width <= 0 || height <= 0 || shoelaceArea(points) < 1) return null;
  const horn = points.map((v, i) => (i % 2 === 0 ? (v - x) / width : (v - y) / height));
  return { x, y, width, height, horn };
}

function snyst(ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  return Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
}

/** Skerast strikin AB og CD í raun (endapunktar sem snertast teljast ekki)? */
function skerast(a: Punktur, b: Punktur, c: Punktur, d: Punktur) {
  return (
    snyst(a.x, a.y, b.x, b.y, c.x, c.y) * snyst(a.x, a.y, b.x, b.y, d.x, d.y) < 0 &&
    snyst(c.x, c.y, d.x, d.y, a.x, a.y) * snyst(c.x, c.y, d.x, d.y, b.x, b.y) < 0
  );
}

const hornNr = (points: number[], i: number): Punktur => ({ x: points[i * 2]!, y: points[i * 2 + 1]! });

/** Myndi hliðin frá síðasta horni að `p` skera eldri hlið? (Þá yrði flatarmálið rangt.) */
export function nyHlidSker(points: number[], p: Punktur): boolean {
  const n = points.length / 2;
  if (n < 3) return false;
  const sidasta = hornNr(points, n - 1);
  for (let i = 0; i < n - 2; i += 1) {
    if (skerast(sidasta, p, hornNr(points, i), hornNr(points, i + 1))) return true;
  }
  return false;
}

/** Sker lokahliðin (síðasta horn → fyrsta) einhverja hinna? */
export function lokahlidSker(points: number[]): boolean {
  const n = points.length / 2;
  if (n < 4) return false;
  const fyrsta = hornNr(points, 0);
  const sidasta = hornNr(points, n - 1);
  for (let i = 1; i < n - 2; i += 1) {
    if (skerast(sidasta, fyrsta, hornNr(points, i), hornNr(points, i + 1))) return true;
  }
  return false;
}

/** Mjúk hornrétting: hlið sem er innan við 4° frá láréttu/lóðréttu verður nákvæmlega það. Skakkir veggir haldast
 * skakkir — það er tilgangur tólsins — og Shift (`frjalst`) slekkur alveg á. */
export function mjukHorn(fra: Punktur, p: Punktur, frjalst = false): Punktur {
  if (frjalst) return p;
  const dx = Math.abs(p.x - fra.x);
  const dy = Math.abs(p.y - fra.y);
  const mork = Math.tan((4 * Math.PI) / 180);
  if (dy <= dx * mork) return { x: p.x, y: fra.y };
  if (dx <= dy * mork) return { x: fra.x, y: p.y };
  return p;
}

export type HornNidurstada = "added" | "closed" | "crossing" | "ignored";

/** Einn smellur/snerting í fjölhyrningsrými. `tol` = hve nærri (borðdílar) telst „sama horn". */
export function addCorner(
  points: number[],
  smellur: Punktur,
  tol: number,
  frjalst = false
): { kind: HornNidurstada; points: number[] } {
  const n = points.length / 2;
  if (!n) return { kind: "added", points: [smellur.x, smellur.y] };
  const fyrsta = hornNr(points, 0);
  const sidasta = hornNr(points, n - 1);
  const loka = () => (lokahlidSker(points) ? "crossing" : "closed");
  if (n >= 3 && Math.hypot(smellur.x - fyrsta.x, smellur.y - fyrsta.y) <= tol) {
    return { kind: loka(), points };
  }
  // Tvísnerting á síðasta horni: loka ef nóg er komið, annars hunsa (ekkert horn tvisvar).
  if (Math.hypot(smellur.x - sidasta.x, smellur.y - sidasta.y) <= tol * 0.6) {
    return { kind: n >= 3 ? loka() : "ignored", points };
  }
  const p = mjukHorn(sidasta, smellur, frjalst);
  if (nyHlidSker(points, p)) return { kind: "crossing", points };
  return { kind: "added", points: [...points, p.x, p.y] };
}

/** Er punkturinn inni í fjölhyrningnum? */
export function innan(points: number[], p: Punktur): boolean {
  const n = points.length / 2;
  let inni = false;
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const a = hornNr(points, i);
    const b = hornNr(points, j);
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inni = !inni;
  }
  return inni;
}

/** Hvar merkingin (nafn + m²) stendur: þungamiðjan, eða — þegar hún lendir utan rýmisins (L-laga) — miðjan á
 * breiðasta bilinu innan rýmisins í sömu hæð. */
export function labelPoint(points: number[]): Punktur {
  const n = points.length / 2;
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i += 1) {
    const p = hornNr(points, i);
    const q = hornNr(points, (i + 1) % n);
    const kross = p.x * q.y - q.x * p.y;
    a += kross;
    cx += (p.x + q.x) * kross;
    cy += (p.y + q.y) * kross;
  }
  if (!a) return hornNr(points, 0);
  const midja = { x: cx / (3 * a), y: cy / (3 * a) };
  if (innan(points, midja)) return midja;
  const skurdir: number[] = [];
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const p = hornNr(points, i);
    const q = hornNr(points, j);
    if (p.y > midja.y !== q.y > midja.y) skurdir.push(((q.x - p.x) * (midja.y - p.y)) / (q.y - p.y) + p.x);
  }
  skurdir.sort((x, y) => x - y);
  let best = hornNr(points, 0);
  let breidd = 0;
  for (let i = 0; i + 1 < skurdir.length; i += 2) {
    const b = skurdir[i + 1]! - skurdir[i]!;
    if (b > breidd) {
      breidd = b;
      best = { x: (skurdir[i]! + skurdir[i + 1]!) / 2, y: midja.y };
    }
  }
  return best;
}
