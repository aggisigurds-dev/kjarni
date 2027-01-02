// Reikningurinn á bak við þrívíddina, án three.js svo hægt sé að prófa hann.
import type { Eigidmal, Ferningur, Herbergi, Hlutur, Husbreyting, Husgrunnur, Husstada, Op, Punktur, Rumpunktur, Utgafa, Veggur3d } from "./gerdir";

/** Stærð vöru á gólfi. `umgjord` = dýptin með stólunum í kring. */
export interface Staerd {
  b: number;
  d: number;
  umgjord?: number;
}

/** Gólflistarnir séðir ofan frá: með hverri vegghlið sem snýr inn í herbergi, en ekki þvert yfir hurð eða op. */
export function golflistar(veggir: Veggur3d[], herbergi: Herbergi[], th = 0.012): Ferningur[] {
  const butar = veggbutar(veggir), ut: Ferningur[] = [];
  const iVegg = (x: number, z: number) => butar.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
  for (const r of butar) for (const i of [0, 1] as const) for (const att of [-1, 1]) {
    const c = att < 0 ? r[1 - i] : r[3 - i], [a, b] = [r[i], r[i + 2]], p = (t: number, thvert: number): Punktur => (i ? [thvert, t] : [t, thvert]);
    const skil = [a, b, ...butar.flatMap((q) => [q[i], q[i + 2]]), ...herbergi.flatMap((h) => h.p.map((q) => q[i]))].filter((t) => t >= a && t <= b).sort((x, y) => x - y);
    const kaflar: { a: number; b: number; h: "listi" | "autt" | "ekki" }[] = []; // bútarnir á milli tveggja skila eru annaðhvort allir við herbergi eða ekki
    for (let n = 1; n < skil.length; n++) {
      if (skil[n] - skil[n - 1] < 1e-6) continue;
      const q = p((skil[n - 1] + skil[n]) / 2, c + att * 0.01), vegg = iVegg(...q), herb = herbergi.find((x) => inniI(q, x.p)), h = vegg || herb?.listalaust ? "ekki" : herb ? "listi" : "autt", s = kaflar.at(-1);
      if (s?.h === h) s.b = skil[n]; else kaflar.push({ a: skil[n - 1], b: skil[n], h });
    }
    // Þar sem veggur var tekinn er mjó rönd sem er í hvorugu herberginu: listinn heldur áfram yfir hana.
    kaflar.forEach((k, n) => { if (k.h === "autt" && k.b - k.a < 0.2 && kaflar[n - 1]?.h === "listi" && kaflar[n + 1]?.h === "listi") k.h = "listi"; });
    kaflar.forEach((k, n) => {
      if (k.h !== "listi" || kaflar[n - 1]?.h === "listi") return;
      let m = n;
      while (kaflar[m + 1]?.h === "listi") m++;
      const [x0, z0] = p(k.a - th, att < 0 ? c - th : c), [x1, z1] = p(kaflar[m].b + th, att < 0 ? c : c + th);
      ut.push([x0, z0, x1, z1]);
    });
  }
  return ut;
}
/** Sillan nær þetta langt út fyrir gluggann hvorum megin. */
const SILLA_YFIR = 0.05;
/** Gluggasillan séð ofan frá: frá miðjum vegg og `silla` metra inn í herbergið. */
export function sillan({ r, ytri }: Veggur3d, { a, b, silla }: Op): Ferningur | null {
  if (!silla || !ytri) return null;
  const x = ytri === "upp" || ytri === "nidur", [n, f] = x ? [r[1], r[3]] : [r[0], r[2]], m = (n + f) / 2, [p, q] = ytri === "upp" || ytri === "vinstri" ? [m, f + silla] : [n - silla, m];
  return x ? [a - SILLA_YFIR, p, b + SILLA_YFIR, q] : [p, a - SILLA_YFIR, q, b + SILLA_YFIR];
}

const tolur = (x: unknown, n: number) => Array.isArray(x) && x.length === n && x.every(Number.isFinite);
/** Er þetta hús sem hægt er að teikna? Gallað hús á ekki að fella síðuna. */
export function erHus(h: unknown): h is Husgrunnur {
  try {
    const x = h as Husgrunnur;
    return Number.isFinite(x.lofthaed) && Number.isFinite(x.nordur) && tolur(x.plata, 4)
      && (!x.loft || (Number.isFinite(x.loft.maenir) && x.loft.haed > x.lofthaed && Array.isArray(x.loft.herb)))
      && x.veggir.every((v) => tolur(v.r, 4) && (v.op ?? []).every((o) => [o.a, o.b, o.n, o.e].every(Number.isFinite)))
      && x.herbergi.every((q) => !!q.id && q.p.length > 2 && q.p.every((p) => tolur(p, 2)))
      && (x.svalir ?? []).every((q) => tolur(q.r, 4) && q.handrid.every((l) => tolur(l, 4)))
      && (x.mallinur ?? []).every((l) => tolur(l, 4))
      && (x.valkostir ?? []).every((v) => !!v.id && (v.lengd ? [v.lengd.min, v.lengd.max, v.lengd.sjalf].every(Number.isFinite) : v.kostir.length > 0));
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
/** Sama innihald, sama í hvaða röð lyklarnir eru. Gagnagrunnurinn skilar þeim í sinni eigin röð. */
export function eins(x: unknown, y: unknown): boolean {
  if (x === y) return true;
  if (!x || !y || typeof x !== "object" || typeof y !== "object" || Array.isArray(x) !== Array.isArray(y)) return false;
  const [p, q] = [x, y] as Record<string, unknown>[];
  return Object.keys({ ...p, ...q }).every((k) => eins(p[k], q[k]));
}
/** Stendur enn allt sem `b` skrifaði? Hafi annað tæki breytt því síðan á ekki að taka `b` til baka. */
export const stendurEnn = (stada: Husstada, b: Husbreyting) => Object.entries(b as Greinar).every(([g, l]) => Object.entries(l).every(([k, x]) => eins((stada as Greinar)[g]?.[k] ?? null, x)));

export function flatarmal(p: Punktur[]): number {
  return Math.abs(p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0)) / 2;
}
export function midja(h: Herbergi): Punktur {
  if (h.midja) return h.midja;
  const xs = h.p.map((q) => q[0]), zs = h.p.map((q) => q[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
}
/** Valið eins og það stendur: fyrsti kosturinn, eða sjálfgefna lengdin, gildir þar til annað er valið. */
export function valNu(hus: Husgrunnur, stada: Husstada): Record<string, string> {
  return Object.fromEntries((hus.valkostir ?? []).map((v) => {
    const g = stada.val?.[v.id];
    if (v.lengd) { const m = Number(g); return [v.id, String(g && m >= v.lengd.min && m <= v.lengd.max ? m : v.lengd.sjalf)]; }
    return [v.id, g && v.kostir.some((k) => k.gildi === g) ? g : v.kostir[0].gildi];
  }));
}
export function veggirNu(hus: Husgrunnur, utgafa: Utgafa, val: Record<string, string>): Veggur3d[] {
  return hus.veggir.filter((v) => (!v.utgafa || v.utgafa === utgafa) && Object.entries(v.ef ?? {}).every(([k, g]) => val[k] === g)).map((v) => {
    const farinn = v.farinnUndir ? Number(val[v.farinnUndir.val]) < v.farinnUndir.m : v.farinn, m = Number(v.lengd && val[v.lengd.val]);
    if (!v.lengd || !(m > 0)) return farinn === v.farinn ? v : { ...v, farinn };
    const r: Ferningur = [...v.r], i = r[2] - r[0] >= r[3] - r[1] ? 0 : 1;
    if (v.lengd.fast === "a") r[i + 2] = r[i] + m; else r[i] = r[i + 2] - m;
    return { ...v, farinn, r };
  });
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
    if (!h || typeof h !== "object" || "burt" in h || typeof h.t !== "string" || !thekkt(h.t)) continue;
    const tala = (n: unknown) => (Number.isFinite(Number(n)) ? Number(n) : 0);
    const stillt = Object.fromEntries((["b", "d", "h"] as const).filter((k) => h[k]).map((k) => [k, innan(tala(h[k]))]));
    ut[id] = { t: h.t, x: tala(h.x), z: tala(h.z), r: tala(h.r), ...stillt };
  }
  return ut;
}
/** Stillanleg stærð hlutar: 5 cm til 8 m. */
export const innan = (n: number) => Math.min(8, Math.max(0.05, n));
export const breidd = (h: Hlutur, s: Staerd) => h.b ?? s.b;
export const dypt = (h: Hlutur, s: Staerd) => h.d ?? s.d;

/** Ferhyrningurinn sem hluturinn tekur á gólfinu. */
export function stadarkassi(h: Hlutur, s: Staerd): Ferningur {
  const v = (h.r * Math.PI) / 180, c = Math.abs(Math.cos(v)), n = Math.abs(Math.sin(v)), d = s.umgjord ?? dypt(h, s), b = breidd(h, s);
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
export interface Bil { m: number; ad: "vegg" | "hurð" | "op" | "horni" }
/** Vinstri hlið hlutar, séð framan á hann: er hún við lægra hnitið eftir breiddinni? */
const vinstriLaegri = (r: number) => { const v = (r * Math.PI) / 180, c = Math.cos(v); return Math.abs(c) > 0.7 ? c > 0 : Math.sin(v) < 0; };
/**
 * Laust bil til vinstri og hægri, séð framan á hlutinn: að vegg, eða að hurð, opi eða horni á veggnum sem hann stendur við.
 * null þar sem ekkert af þessu er.
 */
export function bilTilHlida(h: Hlutur, s: Staerd, veggir: Veggur3d[]): [Bil | null, Bil | null] {
  const k = stadarkassi(h, s), v = (h.r * Math.PI) / 180, langsX = Math.abs(Math.cos(v)) > 0.7, i = langsX ? 0 : 1, j = 1 - i, nedri = k[i], efri = k[i + 2];
  const butar = veggbutar(veggir), bakLaegra = (langsX ? Math.cos(v) : Math.sin(v)) > 0, bak = bakLaegra ? k[j] : k[j + 2];
  const hlid = (w: Ferningur) => (bakLaegra ? w[j + 2] : w[j]), vidBak = butar.filter((w) => Math.abs(hlid(w) - bak) < 0.12);
  // Veggurinn að baki, allt að næsta gati eða horni.
  let a = Infinity, b = -Infinity;
  for (const w of vidBak) if (w[i] < efri - 0.03 && w[i + 2] > nedri + 0.03) { a = Math.min(a, w[i]); b = Math.max(b, w[i + 2]); }
  for (let n = 0; n < vidBak.length; n++) for (const w of vidBak) if (w[i] <= b + 0.01 && w[i + 2] >= a - 0.01) { a = Math.min(a, w[i]); b = Math.max(b, w[i + 2]); }
  const op = veggir.filter((w) => !w.farinn && Math.abs(hlid(w.r) - bak) < 0.12 && (w.r[2] - w.r[0] >= w.r[3] - w.r[1]) === langsX).flatMap((w) => (w.op ?? []).filter((o) => o.n === 0));
  const bil = (laegri: boolean): Bil | null => {
    const ut: Bil[] = [];
    for (const w of butar) if (w[j] < k[j + 2] - 0.03 && w[j + 2] > k[j] + 0.03) ut.push({ m: laegri ? nedri - w[i + 2] : w[i] - efri, ad: "vegg" });
    if (b > a) {
      const e = laegri ? a : b, o = op.find((q) => Math.abs((laegri ? q.b : q.a) - e) < 0.01);
      ut.push({ m: laegri ? nedri - a : b - efri, ad: o ? (o.t === "op" ? "op" : "hurð") : "horni" });
    }
    const naest = ut.filter((q) => q.m > -0.1).sort((p, q) => p.m - q.m || (p.ad === "vegg" ? -1 : 1))[0];
    return naest ? { ...naest, m: Math.max(0, naest.m) } : null;
  };
  return vinstriLaegri(h.r) ? [bil(true), bil(false)] : [bil(false), bil(true)];
}
/** Færir hlutinn eftir veggnum svo bilið þeim megin verði `m`. */
export function faeraBil(h: Hlutur, s: Staerd, veggir: Veggur3d[], hlid: 0 | 1, m: number): Hlutur {
  const nu = bilTilHlida(h, s, veggir)[hlid];
  if (!nu) return h;
  const att = (hlid === 0) === vinstriLaegri(h.r) ? -1 : 1, d = att * (nu.m - m);
  return Math.abs(Math.cos((h.r * Math.PI) / 180)) > 0.7 ? { ...h, x: h.x + d } : { ...h, z: h.z + d };
}

/* ── Mál sem notandinn setur inn ─────────────────────────────────────────────────────────────────────────────── */

/** Lóðréttar brúnir sem mælipunktur grípur í: horn veggja, kantar hurða og glugga, og horn hluta. */
export function kantar(veggir: Veggur3d[], hlutir: Ferningur[]): Punktur[] {
  const horn = ([a, b, c, d]: Ferningur): Punktur[] => [[a, b], [c, b], [c, d], [a, d]];
  const gluggar = veggir.filter((v) => !v.farinn).flatMap((v) => (v.op ?? []).filter((o) => o.n > 0).map((o): Ferningur => (v.r[2] - v.r[0] >= v.r[3] - v.r[1] ? [o.a, v.r[1], o.b, v.r[3]] : [v.r[0], o.a, v.r[2], o.b])));
  return [...veggbutar(veggir), ...gluggar, ...hlutir].flatMap(horn);
}
/** Næsta brún innan `grip` metra, annars punkturinn sjálfur. */
export function gripa([x, y, z]: Rumpunktur, brunir: Punktur[], grip: number): Rumpunktur {
  let best = grip, ut: Rumpunktur = [x, y, z];
  for (const [a, b] of brunir) { const d = Math.hypot(a - x, b - z); if (d < best) { best = d; ut = [a, y, b]; } }
  return ut;
}
/** Réttir seinni punktinn: málið er lárétt og samsíða veggjum, eða lóðrétt þegar mest munar á hæðinni. */
export function retta(a: Rumpunktur, b: Rumpunktur): Rumpunktur {
  const x = Math.abs(b[0] - a[0]), y = Math.abs(b[1] - a[1]), z = Math.abs(b[2] - a[2]);
  if (y > Math.hypot(x, z) * 2) return [a[0], b[1], a[2]];
  return [x < z * 0.35 ? a[0] : b[0], a[1], z < x * 0.35 ? a[2] : b[2]];
}
/** Húsgagn stendur sjaldan alveg þétt að vegg. Sé hvort tveggja á sama stað er það veggurinn sem er mældur. */
const VEGGUR_FYRST = 0.03;
/** Næsta horn eða kantur innan `grip` metra, annars null. */
function horn(p: Rumpunktur, veggir: Veggur3d[], hlutir: Ferningur[], grip: number): Rumpunktur | null {
  const [v, h] = [kantar(veggir, []), kantar([], hlutir)].map((b) => gripa(p, b, grip)), bil = (q: Rumpunktur) => (q[0] === p[0] && q[2] === p[2] ? Infinity : Math.hypot(q[0] - p[0], q[2] - p[2])), [a, b] = [bil(v), bil(h)];
  return Math.min(a, b) === Infinity ? null : a <= b + VEGGUR_FYRST ? v : h;
}
/** Næsti flötur þvert á ásinn `i`, þar sem hinn ásinn er við `t`. */
function flotur(veggir: Veggur3d[], hlutir: Ferningur[], i: 0 | 1, x: number, t: number, grip: number): number | null {
  let best = Infinity, ut: number | null = null;
  for (const [listi, vik] of [[veggbutar(veggir), 0], [hlutir, VEGGUR_FYRST]] as const) for (const r of listi) if (t > r[1 - i] - 0.02 && t < r[3 - i] + 0.02) for (const c of [r[i], r[i + 2]]) {
    const d = Math.abs(c - x);
    if (d < grip && d + vik < best) { best = d + vik; ut = c; }
  }
  return ut;
}
/** Fyrri endi á máli: hornið eða kanturinn innan `grip` metra, annars flöturinn sem er næstur, annars staðurinn sjálfur. */
export function malpunktur(p: Rumpunktur, veggir: Veggur3d[], hlutir: Ferningur[], grip: number): Rumpunktur {
  const h = horn(p, veggir, hlutir, grip);
  if (h) return h;
  const x = flotur(veggir, hlutir, 0, p[0], p[2], grip), z = flotur(veggir, hlutir, 1, p[2], p[0], grip);
  return x !== null && (z === null || Math.abs(x - p[0]) <= Math.abs(z - p[2])) ? [x, p[1], p[2]] : z !== null ? [p[0], p[1], z] : p;
}
/**
 * Mál á milli tveggja staða sem bent var á. Línan réttist eftir veggjunum og hvor endi nemur við það sem hún stefnir á. Lendi endinn inni í
 * vegg, eða fari fingurinn rétt yfir hann, ræður hliðin sem snýr að línunni: mál á milli tveggja veggja er alltaf bilið á milli þeirra.
 */
export function dreginLina(pa: Rumpunktur, pb: Rumpunktur, veggir: Veggur3d[], hlutir: Ferningur[], grip: number): [Rumpunktur, Rumpunktur] {
  const a = malpunktur(pa, veggir, hlutir, grip), ha = horn(pa, veggir, hlutir, grip), hb = horn(pb, veggir, hlutir, grip), b = retta(a, hb ?? pb);
  if (b[1] !== a[1]) return [a, b]; // lóðrétt: hæð
  const ut: [Rumpunktur, Rumpunktur] = [[...a], b], i = b[2] === a[2] ? 0 : b[0] === a[0] ? 1 : null;
  if (i === null) return ut;
  const t = a[2 - i * 2], butar = veggbutar(veggir), iVegg = (x: number, s: number) => butar.some((r) => x > r[i] - 0.001 && x < r[i + 2] + 0.001 && s > r[1 - i] - 0.001 && s < r[3 - i] + 0.001);
  // Veggirnir sem línan fer þvert í gegnum: veggur er beggja vegna við hana. Við úthorn er hún laus öðrum megin og nær þá út á hornið.
  const thver = butar.filter((r) => r[i + 2] - r[i] <= r[3 - i] - r[1 - i] && [t - 0.02, t + 0.02].every((s) => iVegg((r[i] + r[i + 2]) / 2, s)));
  ([[pa, ha, pb], [pb, hb, pa]] as const).forEach(([p, h, hinn], n) => {
    const x = p[i * 2], fra = hinn[i * 2], att = Math.sign(x - fra), yfir = thver.map((r) => (att > 0 ? [r[i], r[i + 2]] : [r[i + 2], r[i]]))
      .filter(([naer, fjaer]) => (x - naer) * att > 0.001 && (x - fjaer) * att < grip && (naer - fra) * att > -0.001).sort((q, r) => Math.abs(x - q[0]) - Math.abs(x - r[0]))[0];
    if (yfir) ut[n][i * 2] = yfir[0];
    else if (!h) ut[n][i * 2] = flotur(veggir, hlutir, i, x, t, grip) ?? x;
    ut[n][i * 2] = flotur(veggir, [], i, ut[n][i * 2], t, VEGGUR_FYRST) ?? ut[n][i * 2]; // greip í hornið á húsgagni við vegginn
  });
  return ut;
}
export const bilMilli = (a: Rumpunktur, b: Rumpunktur) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
export const inniI = ([x, z]: Punktur, p: Punktur[]) => p.reduce((inni, [ax, az], i) => { const [bx, bz] = p[(i + p.length - 1) % p.length]; return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !inni : inni; }, false);
/** Er þetta mál sama línan, sama í hvora áttina hún var mæld? Hæðin skiptir ekki máli ofan frá. */
export function samaLina(p: { a: Rumpunktur; b: Rumpunktur }, q: { a: Rumpunktur; b: Rumpunktur }): boolean {
  const nalaegt = (x: Rumpunktur, y: Rumpunktur) => Math.hypot(x[0] - y[0], x[2] - y[2]) < 0.02;
  return (nalaegt(p.a, q.a) && nalaegt(p.b, q.b)) || (nalaegt(p.a, q.b) && nalaegt(p.b, q.a));
}
export const erMal = (q: Eigidmal) => tolur(q?.a, 3) && tolur(q?.b, 3) && Number.isFinite(q.m) && (q.texti == null || typeof q.texti === "string");
/** Slegið mál í metrum. Talan er í sentimetrum. Metrar eru „2,4 m", og „1,25" með tveimur aukastöfum undir 10: reitirnir sýna aldrei nema einn, svo „8,7" eru alltaf sentimetrar. */
export function lesaMal(t: string): number | null {
  const q = t.trim().toLowerCase().replace(",", ".").match(/^(\d+(?:\.\d+)?|\.\d+)\s*(mm|cm|m)?$/);
  if (!q) return null;
  const n = Number(q[1]), eining = q[2] ?? (/\.\d{2,}$/.test(q[1]) && n < 10 ? "m" : "cm"), m = n / { mm: 1000, cm: 100, m: 1 }[eining as "mm" | "cm" | "m"];
  return m >= 0.005 && m <= 30 ? Math.round(m * 10000) / 10000 : null;
}
/** Hluturinn eins og hann er vistaður: millimetrar og snúningur á bilinu 0 til 359. */
export function snyrta(h: Hlutur): Hlutur {
  const n = (x: number) => Math.round(x * 1000) / 1000;
  return { t: h.t, x: n(h.x), z: n(h.z), r: ((Math.round(h.r) % 360) + 360) % 360, ...(h.b ? { b: n(h.b) } : {}), ...(h.d ? { d: n(h.d) } : {}), ...(h.h ? { h: n(h.h) } : {}) };
}
