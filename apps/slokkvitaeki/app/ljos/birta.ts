// Hvert ljósið nær á teikningunni: beint frá ljósinu að næsta vegg, og áfram inn í rými sem eru opin hvort í annað.
import { OPID } from "./einingar";
import type { Teikning } from "./herbergi";

type Herbergin = Teikning["herbergi"];
type Veggur = [number, number, number, number];
const NAER_MEST = 480, SKREF = 6, OP = 16, INN = 6; // op er þar sem fletir tveggja opinna rýma liggja þétt saman

/** Herbergið og öll sem opnast inn í það, beint eða í gegnum annað. */
export function samtengd(rymi: string): string[] {
  const ut = [rymi];
  for (const k of ut) for (const o of OPID) if (o.includes(k)) for (const m of o) if (!ut.includes(m)) ut.push(m);
  return ut.sort();
}

const fjarlaegd = (p: [number, number][], x: number, y: number) => Math.min(...p.map(([a, b], i) => {
  const [c, d] = p[(i + 1) % p.length], l = (c - a) ** 2 + (d - b) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l));
  return Math.hypot(x - a - t * (c - a), y - b - t * (d - b));
}));

const geymt = new WeakMap<Herbergin, Map<string, Veggur[]>>();
function veggir(herbergi: Herbergin, hopur: string[]): Veggur[] {
  const min = geymt.get(herbergi) ?? new Map<string, Veggur[]>(), lykill = hopur.join();
  geymt.set(herbergi, min);
  const til = min.get(lykill);
  if (til) return til;
  const ut: Veggur[] = [];
  for (const h of herbergi.filter((r) => hopur.includes(r.key))) {
    const opin = herbergi.filter((r) => OPID.some((o) => o.includes(h.key) && o.includes(r.key) && r.key !== h.key));
    h.p.forEach(([a, b], i) => {
      const [c, d] = h.p[(i + 1) % h.p.length], n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / SKREF));
      let fra = -1;
      for (let k = 0; k <= n; k++) {
        const t = (k + 0.5) / n, heilt = k < n && !opin.some((r) => fjarlaegd(r.p, a + (c - a) * t, b + (d - b) * t) < OP);
        if (heilt && fra < 0) fra = k;
        if (!heilt && fra >= 0) { ut.push([a + ((c - a) * fra) / n, b + ((d - b) * fra) / n, a + ((c - a) * k) / n, b + ((d - b) * k) / n]); fra = -1; }
      }
    });
  }
  min.set(lykill, ut);
  return ut;
}

const fletir = new WeakMap<Herbergin, Map<string, string>>();
/** Flöturinn sem ljós í punktinum lýsir upp að veggjunum. Liturinn dvínar í teikningunni sjálfri, svo flöturinn fer aðeins
    eftir staðnum og er geymdur. Annars væri hann reiknaður upp á nýtt við hvert skref þegar birtustika er dregin. */
export function ljosflotur(herbergi: Herbergin, hopur: string[], x: number, y: number): string {
  const min = fletir.get(herbergi) ?? new Map<string, string>(), lykill = `${hopur.join()} ${x} ${y}`, til = min.get(lykill);
  fletir.set(herbergi, min);
  if (til) return til;
  if (min.size > 300) min.clear(); // ljós sem er dregið til skilur eftir sig marga staði
  const ut = reikna(herbergi, hopur, x, y);
  min.set(lykill, ut);
  return ut;
}
function reikna(herbergi: Herbergin, hopur: string[], x: number, y: number): string {
  const v = veggir(herbergi, hopur), horn = Array.from({ length: 72 }, (_, i) => (i * Math.PI) / 36 - Math.PI);
  for (const [a, b, c, d] of v) for (const h of [Math.atan2(b - y, a - x), Math.atan2(d - y, c - x)]) horn.push(h - 0.0004, h, h + 0.0004);
  return `M${horn.sort((m, n) => m - n).map((h) => {
    const dx = Math.cos(h), dy = Math.sin(h);
    let t = NAER_MEST;
    for (const [a, b, c, d] of v) {
      const ex = c - a, ey = d - b, n = dx * ey - dy * ex;
      if (Math.abs(n) < 1e-9) continue;
      const u = ((a - x) * ey - (b - y) * ex) / n, m = ((a - x) * dy - (b - y) * dx) / n;
      if (u > 0 && m >= 0 && m <= 1 && u < t) t = u;
    }
    t = Math.min(NAER_MEST, t + INN);
    return `${(x + dx * t).toFixed(1)} ${(y + dy * t).toFixed(1)}`;
  }).join("L")}Z`;
}
