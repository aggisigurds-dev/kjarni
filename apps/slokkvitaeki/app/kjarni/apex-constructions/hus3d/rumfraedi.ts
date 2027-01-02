// Reikningurinn á bak við þrívíddina, án three.js svo hægt sé að prófa hann.
import type { Ferningur, Herbergi, Hlutur, Husbreyting, Husgrunnur, Husstada, Punktur, Utgafa, Veggur3d } from "./gerdir";

/** Stærð vöru á gólfi. `umgjord` = dýptin með stólunum í kring. */
export interface Staerd {
  b: number;
  d: number;
  umgjord?: number;
}

const tolur = (x: unknown, n: number) => Array.isArray(x) && x.length === n && x.every(Number.isFinite);
/** Er þetta hús sem hægt er að teikna? Gallað hús á ekki að fella síðuna. */
export function erHus(h: unknown): h is Husgrunnur {
  try {
    const x = h as Husgrunnur;
    return Number.isFinite(x.lofthaed) && Number.isFinite(x.nordur) && tolur(x.plata, 4)
      && x.veggir.every((v) => tolur(v.r, 4) && (v.op ?? []).every((o) => [o.a, o.b, o.n, o.e].every(Number.isFinite)))
      && x.herbergi.every((q) => !!q.id && q.p.length > 2 && q.p.every((p) => tolur(p, 2)))
      && (x.svalir ?? []).every((q) => tolur(q.r, 4) && q.handrid.every((l) => tolur(l, 4)))
      && (x.mallinur ?? []).every((l) => tolur(l, 4))
      && (x.valkostir ?? []).every((v) => !!v.id && v.kostir.length > 0);
  } catch {
    return false;
  }
}

type Greinar = Record<string, Record<string, unknown>>;
/** Sama sameining og `apexc_hus3d_breyta` í gagnagrunninum: aðeins nefndir lyklar breytast, null tekur lykil út. */
export function sameina(stada: Husstada, b: Husbreyting): Husstada {
  const ut = { ...stada } as Greinar;
  for (const [g, breyttir] of Object.entries(b as Greinar)) {
    const nu = Object.fromEntries(Object.entries({ ...ut[g], ...breyttir }).filter(([, x]) => x !== null));
    if (Object.keys(nu).length) ut[g] = nu; else delete ut[g];
  }
  return ut as Husstada;
}
/** Breytingin sem tekur `b` til baka. Snertir aðeins sömu lykla, svo það sem annað tæki skráði á meðan stendur. */
export function andhverfa(stada: Husstada, b: Husbreyting): Husbreyting {
  const s = stada as Greinar;
  return Object.fromEntries(Object.entries(b as Greinar).map(([g, l]) => [g, Object.fromEntries(Object.keys(l).map((k) => [k, s[g]?.[k] ?? null]))]));
}

export function flatarmal(p: Punktur[]): number {
  return Math.abs(p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0)) / 2;
}
export function midja(h: Herbergi): Punktur {
  if (h.midja) return h.midja;
  const xs = h.p.map((q) => q[0]), zs = h.p.map((q) => q[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
}
/** Valið eins og það stendur: fyrsti kosturinn gildir þar til annar er valinn. */
export function valNu(hus: Husgrunnur, stada: Husstada): Record<string, string> {
  return Object.fromEntries((hus.valkostir ?? []).map((v) => {
    const g = stada.val?.[v.id];
    return [v.id, g && v.kostir.some((k) => k.gildi === g) ? g : v.kostir[0].gildi];
  }));
}
export function veggirNu(hus: Husgrunnur, utgafa: Utgafa, val: Record<string, string>): Veggur3d[] {
  return hus.veggir.filter((v) => (!v.utgafa || v.utgafa === utgafa) && Object.entries(v.ef ?? {}).every(([k, g]) => val[k] === g));
}
/** Heilu bútarnir við gólf: það sem húsgögn leggjast að. Hurðir og op eru göt. */
export function veggbutar(veggir: Veggur3d[]): Ferningur[] {
  const ut: Ferningur[] = [];
  for (const v of veggir) {
    if (v.farinn) continue;
    const [x0, z0, x1, z1] = v.r, langsX = x1 - x0 >= z1 - z0;
    let t = langsX ? x0 : z0;
    const butur = (a: number, b: number) => { if (b - a > 0.002) ut.push(langsX ? [a, z0, b, z1] : [x0, a, x1, b]); };
    for (const o of [...(v.op ?? [])].filter((q) => q.n === 0).sort((p, q) => p.a - q.a)) { butur(t, o.a); t = o.b; }
    butur(t, langsX ? x1 : z1);
  }
  return ut;
}
/** Uppröðunin í grunninum með breytingum notandans ofan á. Hlutir sem kerfið þekkir ekki sleppa. */
export function radad(hus: Husgrunnur, stada: Husstada, thekkt: (t: string) => boolean): Record<string, Hlutur> {
  const ut: Record<string, Hlutur> = {};
  for (const [id, h] of Object.entries({ ...hus.innbu, ...stada.innbu })) {
    if ("burt" in h || !thekkt(h.t)) continue;
    const tala = (n: unknown) => (Number.isFinite(Number(n)) ? Number(n) : 0);
    ut[id] = { t: h.t, x: tala(h.x), z: tala(h.z), r: tala(h.r), ...(h.b ? { b: Math.min(8, Math.max(0.1, tala(h.b))) } : {}) };
  }
  return ut;
}
export const breidd = (h: Hlutur, s: Staerd) => h.b ?? s.b;

/** Ferhyrningurinn sem hluturinn tekur á gólfinu. */
export function stadarkassi(h: Hlutur, s: Staerd): Ferningur {
  const v = (h.r * Math.PI) / 180, c = Math.abs(Math.cos(v)), n = Math.abs(Math.sin(v)), d = s.umgjord ?? s.d, b = breidd(h, s);
  const bx = (c * b + n * d) / 2, bz = (n * b + c * d) / 2;
  return [h.x - bx, h.z - bz, h.x + bx, h.z + bz];
}
/** Færir hlutinn upp að vegg eða næsta hlut þegar stutt er í hann. */
export function leggjaAd(h: Hlutur, s: Staerd, hindranir: Ferningur[], grip = 0.13): Hlutur {
  const k = stadarkassi(h, s);
  let dx = 0, dz = 0, bx = grip, bz = grip;
  for (const w of hindranir) {
    if (w[1] < k[3] - 0.02 && w[3] > k[1] + 0.02) for (const d of [w[2] - k[0], w[0] - k[2]]) if (Math.abs(d) < bx) { bx = Math.abs(d); dx = d; }
    if (w[0] < k[2] - 0.02 && w[2] > k[0] + 0.02) for (const d of [w[3] - k[1], w[1] - k[3]]) if (Math.abs(d) < bz) { bz = Math.abs(d); dz = d; }
  }
  return { ...h, x: h.x + dx, z: h.z + dz };
}
/** Laust bil að næsta vegg sitt hvorum megin eftir breiddinni, eða null þegar enginn veggur er öðrum megin. */
export function bilTilHlida(h: Hlutur, s: Staerd, butar: Ferningur[]): [number, number] | null {
  const k = stadarkassi(h, s), langsX = Math.abs(Math.cos((h.r * Math.PI) / 180)) > 0.7;
  let v = Infinity, e = Infinity;
  for (const w of butar) {
    const skarast = langsX ? w[1] < k[3] - 0.03 && w[3] > k[1] + 0.03 : w[0] < k[2] - 0.03 && w[2] > k[0] + 0.03;
    if (!skarast) continue;
    const a = langsX ? k[0] - w[2] : k[1] - w[3], b = langsX ? w[0] - k[2] : w[1] - k[3];
    if (a > -0.1) v = Math.min(v, Math.max(0, a));
    if (b > -0.1) e = Math.min(e, Math.max(0, b));
  }
  return Number.isFinite(v) && Number.isFinite(e) ? [v, e] : null;
}
/** Hluturinn eins og hann er vistaður: millimetrar og snúningur á bilinu 0 til 359. */
export function snyrta(h: Hlutur): Hlutur {
  const n = (x: number) => Math.round(x * 1000) / 1000;
  return { t: h.t, x: n(h.x), z: n(h.z), r: ((Math.round(h.r) % 360) + 360) % 360, ...(h.b ? { b: n(h.b) } : {}) };
}
