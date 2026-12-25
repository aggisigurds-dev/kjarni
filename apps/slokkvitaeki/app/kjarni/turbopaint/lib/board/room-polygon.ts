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

/** Breidd og lengd rýmisins: minnsti rétthyrningurinn utan um hornin, lagður að hliðunum svo skakkt hús mælist rétt.
 * `hornrett` = rýmið fyllir rétthyrninginn (≥ 97 %); annars eru tölurnar MESTA breidd og lengd (L-laga rými). */
export function rymisMal(points: number[]): { breidd: number; lengd: number; hornrett: boolean } | null {
  const n = points.length / 2;
  const flotur = shoelaceArea(points);
  if (n < 3 || flotur <= 0) return null;
  let best: { breidd: number; lengd: number } | null = null;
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
    const [h1, h2] = [u1 - u0, v1 - v0];
    if (!best || h1 * h2 < best.breidd * best.lengd) best = { breidd: Math.min(h1, h2), lengd: Math.max(h1, h2) };
  }
  return best ? { ...best, hornrett: flotur >= 0.97 * best.breidd * best.lengd } : null;
}

/** „3,20 × 4,45 m" — námundað að 5 cm, sem er upplausn hólfavélarinnar. L-laga rými: „mest 3,20 × 4,45 m". */
export function rymisMalTexti(points: number[], dilarAMetra: number): string {
  const m = dilarAMetra > 0 ? rymisMal(points) : null;
  if (!m) return "";
  const tala = (d: number) => (Math.round((d / dilarAMetra) * 20) / 20).toFixed(2).replace(".", ",");
  return `${m.hornrett ? "" : "mest "}${tala(m.breidd)} × ${tala(m.lengd)} m`;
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
