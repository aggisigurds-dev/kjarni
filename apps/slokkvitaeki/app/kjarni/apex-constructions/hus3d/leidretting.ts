// Húsið lagað eftir málum sem notandinn slær inn. Hvert mál man í `faerdi` hvað það færði og færsla veggjar er summan yfir þau mál sem
// standa. Hún er hvergi geymd uppsöfnuð: mál sem hverfur tekur þá sinn hluta með sér, sama hvaða tæki tók það út og í hvaða röð.
// Endar á máli geyma ekki stað heldur hvað þeir sitja á (`fest`), og hlutir muna sjálfir hvaða mál flutti þá (`flutt`). Ein leiðrétting
// skrifar því aðeins sitt eigið mál og hlutina sem færðust, aldrei önnur mál.
// Lykillinn er staður veggjarins á teikningunni: sé teikningin sjálf löguð síðar fellur gömul færsla dauð niður.
//
//   vegg.x4_1            veggurinn við x = 4 færður um svona marga metra (útveggur: hliðin sem snýr inn)
//   op.z4_2.5.a|b        kantur á hurð, glugga eða opi færður eftir veggnum
//   haed.veggur|maenir   lofthæðin sem mældist, í metrum. Hún er ein tala og stendur í `val`
// Reiknað, aldrei geymt í `faerdi`:
//   hlid.x8              húshliðin þar sem útveggur þynnist ekki meira
//   lengd.<valkostur>    lausi endinn á vegg sem má lengja
//   hlutur.<id>.0–3      hlið á hlut: vinstri, efri, hægri, neðri
import type { Eigidmal, Ferningur, Herbergi, Hlutur, Husbreyting, Husgrunnur, Husstada, Mallina, Op, Punktur, Rumpunktur, Veggur3d } from "./gerdir";
import { bilMilli, erMal, inniI, radad, sameina, snyrta, stadarkassi, valNu, veggirNu, type Staerd } from "./rumfraedi";

type As = 0 | 1;
/** `HORN`: mál meðfram vegg stendur 10 cm frá honum og nær því rétt út fyrir endann á þverveggnum í horninu. */
const SAMI = 0.012, VID = 0.16, HORN = 0.13, AS = "xz";
const tala = (n: number) => String(Math.round(n * 10000) / 10000);
const langt = (r: Ferningur): As => (r[2] - r[0] >= r[3] - r[1] ? 0 : 1);
const skorun = (a: number, b: number, c: number, d: number) => Math.min(b, d) - Math.max(a, c);
/** Hliðar veggjar sem herbergi liggja að. Útveggur á aðeins þá sem snýr inn. */
const HLID_INN = { upp: 3, nidur: 1, vinstri: 2, haegri: 0 } as const;
const HLID_UT = { upp: 1, nidur: 3, vinstri: 0, haegri: 2 } as const;
/** Þynnri verður útveggur ekki. Þurfi herbergið meira pláss færist öll húshliðin út. */
const THYNNST = 0.1;
const hlidar = (v: Veggur3d): number[] => { const i = 1 - langt(v.r); return v.ytri ? [v.r[HLID_INN[v.ytri]]] : [v.r[i], v.r[i + 2]]; };
const brunir = (p: Punktur[]) => p.map((q, n) => {
  const s = p[(n + 1) % p.length], i = Math.abs(q[0] - s[0]) < SAMI ? 0 : Math.abs(q[1] - s[1]) < SAMI ? 1 : null;
  return i === null ? null : { i: i as As, c: q[i], a: Math.min(q[1 - i], s[1 - i]), b: Math.max(q[1 - i], s[1 - i]) };
});

/* ── Hvaða fletir eru sama línan? ────────────────────────────────────────────────────────────────────────────── */

interface Flotur { i: As; c: number[]; a: number; b: number; veggur?: number; herb?: number; brun?: number }
interface Linur { veggir: string[]; brunir: (string | null)[][] }
const geymt = new WeakMap<Husgrunnur, Linur>();
/** Veggir og herbergjabrúnir á sömu línu hreyfast saman: beinn veggur helst beinn og herbergin beggja vegna fylgja honum. */
function linur(hus: Husgrunnur): Linur {
  const fyrra = geymt.get(hus);
  if (fyrra) return fyrra;
  const f: Flotur[] = [
    ...hus.veggir.map((v, n): Flotur => { const j = langt(v.r); return { i: (1 - j) as As, c: hlidar(v), a: v.r[j], b: v.r[j + 2], veggur: n }; }),
    ...hus.herbergi.flatMap((h, n) => brunir(h.p).flatMap((b, k): Flotur[] => (b ? [{ i: b.i, c: [b.c], a: b.a, b: b.b, herb: n, brun: k }] : []))),
  ];
  const rot = f.map((_, n) => n), finna = (n: number): number => (rot[n] === n ? n : (rot[n] = finna(rot[n])));
  for (let p = 0; p < f.length; p++) for (let q = p + 1; q < f.length; q++) {
    if (f[p].i === f[q].i && skorun(f[p].a, f[p].b, f[q].a, f[q].b) > 0.03 && f[p].c.some((x) => f[q].c.some((y) => Math.abs(x - y) < SAMI))) rot[finna(p)] = finna(q);
  }
  const heiti = new Map<number, string>();
  f.map((x, n) => ({ x, r: finna(n) })).filter(({ x }) => x.veggur !== undefined).sort((p, q) => p.x.a - q.x.a || p.x.c[0] - q.x.c[0])
    .forEach(({ x, r }) => { if (!heiti.has(r)) heiti.set(r, `vegg.${AS[x.i]}${tala(x.c[0])}_${tala(x.a)}`); });
  const ut: Linur = { veggir: [], brunir: hus.herbergi.map((h) => h.p.map(() => null)) };
  f.forEach((x, n) => { const k = heiti.get(finna(n)) ?? null; if (x.veggur !== undefined) ut.veggir[x.veggur] = k!; else ut.brunir[x.herb!][x.brun!] = k; });
  geymt.set(hus, ut);
  return ut;
}
/** Línan sem endi lendir á: veggur þvert á `i` við hnitið `c`, þar sem hinn ásinn er á milli `a` og `b`. */
function linaVid(hus: Husgrunnur, l: Linur, i: As, c: number, a: number, b: number): string | null {
  let best = -Infinity, ut: string | null = null;
  hus.veggir.forEach((v, n) => {
    if (langt(v.r) === i) return;
    const h = hlidar(v), s = skorun(a, b, v.r[1 - i], v.r[3 - i]);
    if (c > Math.min(...h) - SAMI && c < Math.max(...h) + SAMI && s > -(b - a) / 2 - SAMI && s > best) { best = s; ut = l.veggir[n]; }
  });
  return ut;
}
const opLykill = (r: Ferningur, a: number) => { const j = langt(r); return `op.${AS[j]}${tala(r[1 - j])}_${tala(a)}`; };

/* ── Húsið með færslunum ─────────────────────────────────────────────────────────────────────────────────────── */

/** Lengra færir enginn vegg með máli. Stærri tala er rusl og er hunsuð. */
export const MEST = 5;
const hluti = (q: Eigidmal | undefined): [string, number][] => Object.entries(q?.faerdi ?? {}).filter((x): x is [string, number] => /^(vegg|op)\./.test(x[0]) && typeof x[1] === "number" && Math.abs(x[1]) <= MEST);
/** Færslurnar sem gilda: summan af því sem hvert mál færði, og lofthæðin sem mældist. */
export function faerslur({ mal, val }: Husstada): Record<string, number> {
  const ut: Record<string, number> = {};
  for (const q of Object.values(mal ?? {})) if (erMal(q)) for (const [k, d] of hluti(q)) ut[k] = hreinsa((ut[k] ?? 0) + d);
  for (const k of Object.keys(ut)) if (!ut[k] || Math.abs(ut[k]) > MEST) delete ut[k];
  for (const k of ["haed.veggur", "haed.maenir"]) { const n = Number(val?.[k]); if (n >= LOFT[0] && n <= LOFT[1]) ut[k] = n; }
  return ut;
}
const m = (n: number) => n.toFixed(2).replace(".", ",");
const hlidLykill = (i: number, c: number) => `hlid.${AS[i % 2]}${tala(c)}`;
/** Húshliðarnar sem færast út af því að útveggurinn þynnist ekki meira. */
function hlidarUt(hus: Husgrunnur, faert: Record<string, number>): Record<string, number> {
  const l = linur(hus), ut: Record<string, number> = {};
  hus.veggir.forEach((v, n) => {
    if (!v.ytri) return;
    const u = HLID_UT[v.ytri], i = u % 2, att = u > 1 ? 1 : -1, tharf = (faert[l.veggir[n]] ?? 0) * att - Math.max(0, v.r[i + 2] - v.r[i] - THYNNST), k = hlidLykill(i, v.r[u]);
    if (tharf > 0 && tharf > Math.abs(ut[k] ?? 0)) ut[k] = tharf * att;
  });
  return ut;
}
/** Húsið eins og það er í dag: teikningin með færslum notandans. Veggir og op fá líka heitin sín, `lina` og `lykill`. */
export function leidretta(hus: Husgrunnur, faert: Record<string, number>): Husgrunnur {
  const l = linur(hus), alls: Record<string, number> = { ...faert, ...hlidarUt(hus, faert) }, d = (k: string | null) => (k && alls[k]) || 0, hlid = (i: number, c: number) => d(hlidLykill(i, c));
  const veggir = hus.veggir.map((v, n): Veggur3d => {
    const r: Ferningur = [...v.r], j = langt(v.r), i = 1 - j, mitt = d(l.veggir[n]);
    if (v.ytri) { r[HLID_INN[v.ytri]] += mitt; r[HLID_UT[v.ytri]] += hlid(i, v.r[HLID_UT[v.ytri]]); } else { r[i] += mitt; r[i + 2] += mitt; }
    const endar = [j, j + 2].map((e) => linaVid(hus, l, j, v.r[e], v.r[i], v.r[i + 2]) ?? hlidLykill(j, v.r[e])) as [string, string];
    endar.forEach((k, e) => { r[j + e * 2] += d(k); });
    if (v.lengd) endar[v.lengd.fast === "a" ? 1 : 0] = `lengd.${v.lengd.val}`;
    return { ...v, r, lina: l.veggir[n], endar, ...(v.ytri ? { utan: hlidLykill(i, v.r[HLID_UT[v.ytri]]) } : {}), ...(v.op ? { op: v.op.map((o) => { const lykill = opLykill(v.r, o.a); return { ...o, lykill, a: o.a + d(`${lykill}.a`), b: o.b + d(`${lykill}.b`) }; }) } : {}) };
  });
  const herbergi = hus.herbergi.map((h, n): Herbergi => {
    const p = h.p.map((q): Punktur => [...q]);
    let faerdist = false;
    brunir(h.p).forEach((b, k) => { const x = b && d(l.brunir[n][k]); if (x) { faerdist = true; p[k][b.i] = p[(k + 1) % p.length][b.i] = b.c + x; } });
    if (!faerdist) return h;
    const [x, z] = [0, 1].map((i) => Math.max(...p.map((q) => q[i])) - Math.min(...p.map((q) => q[i])));
    return { ...h, p, m2: null, mal: h.mal?.includes("×") ? `${m(x)} × ${m(z)}` : undefined };
  });
  // Svalir og stigi fylgja húshliðinni sem þau standa við.
  const [x0, z0, x1, z1] = hus.plata, plata = hus.plata.map((c, n) => c + hlid(n, c)) as Ferningur;
  const utan = (x: number, z: number): Punktur => [x < x0 ? plata[0] - x0 : x > x1 ? plata[2] - x1 : 0, z < z0 ? plata[1] - z0 : z > z1 ? plata[3] - z1 : 0];
  const svalir = hus.svalir?.map((s) => { const [dx, dz] = utan((s.r[0] + s.r[2]) / 2, (s.r[1] + s.r[3]) / 2), f = ([a, b, c, e]: Ferningur): Ferningur => [a + dx, b + dz, c + dx, e + dz]; return { ...s, r: f(s.r), handrid: s.handrid.map(f) }; });
  const stigi = hus.stigi && { ...hus.stigi, x: hus.stigi.x + utan(hus.stigi.x, hus.stigi.z)[0], z: hus.stigi.z + utan(hus.stigi.x, hus.stigi.z)[1] };
  const haed = (k: string, sjalf: number) => faert[k] ?? sjalf, lofthaed = haed("haed.veggur", hus.lofthaed);
  return { ...hus, plata, veggir, herbergi, svalir, stigi, lofthaed, ...(hus.loft ? { loft: { ...hus.loft, haed: Math.max(lofthaed + 0.05, haed("haed.maenir", hus.loft.haed)) } } : {}) };
}
/** Lofthæð sem tekin er gild, í metrum. */
export const LOFT = [1.8, 8] as const;

/** Það sem gengur ekki upp í húsinu: hurð sem kemst ekki fyrir, herbergi sem snýst við eða veggur sem hverfur. Aðeins ný merki skipta máli. */
function gallar(hus: Husgrunnur, veggir: Veggur3d[]): Set<string> {
  const ut = new Set<string>();
  veggir.forEach((v, n) => {
    if (v.farinn) return;
    const j = langt(v.r), i = 1 - j;
    if (v.r[j + 2] - v.r[j] < 0.05) ut.add(`v${n}`);
    let t = v.r[j];
    for (const o of [...(v.op ?? [])].sort((p, q) => p.a - q.a)) { if (o.a < t - SAMI || o.b - o.a < 0.2) ut.add(`o${n}.${o.lykill}`); t = o.b; }
    if (v.op?.length && t > v.r[j + 2] + SAMI) ut.add(`o${n}.endi`);
    for (const o of v.op ?? []) veggir.forEach((w, k) => { if (k !== n && !w.farinn && langt(w.r) === i && skorun(w.r[i], w.r[i + 2], v.r[i], v.r[i + 2]) > -SAMI && skorun(w.r[j], w.r[j + 2], o.a, o.b) > SAMI) ut.add(`o${n}.${o.lykill}v${k}`); });
  });
  for (const h of hus.herbergi) brunir(h.p).forEach((b, k) => {
    const q = h.p[k], s = h.p[(k + 1) % h.p.length];
    if (b && b.b - b.a < 0.03) ut.add(`h${h.id}${k}`);
    else if (b) ut.add(`${h.id}${k}${Math.sign(s[1 - b.i] - q[1 - b.i])}`); // áttin: snúist brúnin við verður þetta annað merki
  });
  return ut;
}

/* ── Lengdir hússins ─────────────────────────────────────────────────────────────────────────────────────────── */

const GOLF = 0.03, INN = 0.1, NOFN = { gluggi: "Gluggi", renni: "Rennihurð", hurd: "Hurð", op: "Op" } as const;
/**
 * Hver lengd sem hægt er að mæla á staðnum: stærð hvers herbergis, og veggirnir í því bút fyrir bút, með hurðum, gluggum og
 * opum. Hver hurð og gluggi kemur einu sinni.
 */
export function malHussins(hus: Husgrunnur, veggir: Veggur3d[]): Mallina[] {
  const ut: Mallina[] = [], til = veggir.filter((v) => !v.farinn), komid = new Set<string>();
  // Málsett lína nær alltaf að vegg sem stendur, líka þar sem herbergi eru opin hvort inn í annað: aðra lengd er ekki hægt að mæla.
  const linurnar = (hus.mallinur ?? []).map(([a, b, c, d]): Mallina => {
    const mitt: Punktur = [(a + c) / 2, (b + d) / 2], i = Math.abs(c - a) >= Math.abs(d - b) ? 0 : 1, t = mitt[1 - i], h = hus.herbergi.find((q) => inniI(mitt, q.p));
    const thver = til.filter((v) => v.r[1 - i] < t && v.r[3 - i] > t), nedri = Math.max(...thver.map((v) => v.r[i + 2]).filter((x) => x <= mitt[i] + SAMI), -Infinity), efri = Math.min(...thver.map((v) => v.r[i]).filter((x) => x >= mitt[i] - SAMI), Infinity);
    const fra = Number.isFinite(nedri) ? nedri : Math.min(i ? b : a, i ? d : c), ad = Number.isFinite(efri) ? efri : Math.max(i ? b : a, i ? d : c), punktur = (x: number): Rumpunktur => (i ? [t, GOLF, x] : [x, GOLF, t]);
    const onnur = [fra + 0.05, ad - 0.05].map((x) => hus.herbergi.find((q) => q !== h && inniI(i ? [t, x] : [x, t], q.p))?.heiti.toLowerCase()).filter((x) => x);
    return { a: punktur(fra), b: punktur(ad), m: ad - fra, herb: h?.id, heiti: [h?.heiti ?? "Húsið", ...onnur].join(" og "), tegund: "lengd" };
  });
  for (const h of [...hus.herbergi, undefined]) {
    const l = linurnar.filter((x) => x.herb === h?.id).sort((p, q) => p.m - q.m);
    l.forEach((x, n) => ut.push({ ...x, heiti: l.length === 1 ? x.heiti : l.length === 2 ? `${x.heiti}, ${n ? "lengd" : "breidd"}` : `${x.heiti}, mál ${n + 1}` }));
  }
  for (const v of til) {
    const k = v.lengd && hus.valkostir?.find((q) => q.id === v.lengd!.val);
    if (!k?.lengd) continue;
    const j = langt(v.r), hlid = v.r[1 - j] - 0.14, punktur = (t: number): Rumpunktur => (j ? [hlid, GOLF, t] : [t, GOLF, hlid]);
    ut.push({ a: punktur(v.r[j]), b: punktur(v.r[j + 2]), m: v.r[j + 2] - v.r[j], heiti: k.heiti, tegund: "veggur", val: { id: k.id, min: k.lengd.min, max: k.lengd.max } });
  }
  for (const h of hus.herbergi) for (const b of brunir(h.p)) {
    if (!b) continue;
    const j = (1 - b.i) as As, mitt = (b.a + b.b) / 2, prof = (c: number): Punktur => (b.i ? [mitt, c] : [c, mitt]), att = inniI(prof(b.c + 0.02), h.p) ? 1 : -1;
    const punktur = (t: number): Rumpunktur => (j ? [b.c + att * INN, GOLF, t] : [t, GOLF, b.c + att * INN]);
    // Veggirnir við þessa hlið, samfelldir bútar saman. Þar sem enginn veggur er stendur ekkert mál.
    const vid = til.filter((v) => langt(v.r) === j && hlidar(v).some((c) => Math.abs(c - b.c) < 0.03) && skorun(b.a, b.b, v.r[j], v.r[j + 2]) > 0.05);
    const bilin: [number, number][] = [];
    for (const [a, c] of vid.map((v): [number, number] => [Math.max(b.a, v.r[j]), Math.min(b.b, v.r[j + 2])]).sort((p, q) => p[0] - q[0])) {
      const s = bilin[bilin.length - 1];
      if (s && a - s[1] < 0.13) s[1] = Math.max(s[1], c); else bilin.push([a, c]);
    }
    // Í horni nær hliðin yfir þykktina á þverveggnum sem endar þar.
    const horn = (x: number) => til.some((v) => { const y = b.c - att * 0.02, [p, q]: Punktur = b.i ? [x, y] : [y, x]; return p > v.r[0] && p < v.r[2] && q > v.r[1] && q < v.r[3]; }), sidasta = bilin[bilin.length - 1];
    if (sidasta && bilin[0][0] > b.a && horn((b.a + bilin[0][0]) / 2)) bilin[0][0] = b.a;
    if (sidasta && sidasta[1] < b.b && horn((b.b + sidasta[1]) / 2)) sidasta[1] = b.b;
    const op = vid.flatMap((v) => v.op ?? []).sort((p, q) => p.a - q.a);
    const laus = vid.flatMap((v) => (v.lengd ? [v.lengd.fast === "a" ? v.r[j + 2] : v.r[j]] : [])); // lausi endinn á vegg sem má lengja: sú lengd er þegar komin
    for (const [fra, tilC] of bilin) {
      if (laus.some((c) => Math.abs(c - fra) < SAMI || Math.abs(c - tilC) < SAMI)) continue;
      const inni = op.filter((o) => skorun(o.a, o.b, fra, tilC) > 0.1);
      let t = fra, a = "horni";
      const butur = (e: number, hvad: string) => { if (e - t > 0.05) ut.push({ a: punktur(t), b: punktur(e), m: e - t, herb: h.id, heiti: inni.length ? `Frá ${a} að ${hvad}` : "Veggur", tegund: "butur" }); };
      for (const o of inni) {
        const ad = o.t === "gluggi" ? "glugga" : o.t === "op" ? "opi" : "hurð";
        butur(o.a, ad);
        const lykill = o.lykill ?? `${o.t}${o.a}`;
        if (!komid.has(lykill)) ut.push({ a: punktur(o.a), b: punktur(o.b), m: o.b - o.a, herb: h.id, heiti: NOFN[o.t], tegund: "op" });
        komid.add(lykill);
        t = o.b;
        a = ad;
      }
      butur(tilC, "horni");
    }
  }
  // Heill veggur sem er jafn langur og málið þvert yfir herbergið segir ekkert nýtt.
  const eins = (p: Mallina, q: Mallina) => p.herb === q.herb && [0, 2].some((i) => Math.abs(p.a[2 - i] - p.b[2 - i]) < SAMI && Math.abs(q.a[2 - i] - q.b[2 - i]) < SAMI && Math.abs(Math.min(p.a[i], p.b[i]) - Math.min(q.a[i], q.b[i])) < SAMI && Math.abs(Math.max(p.a[i], p.b[i]) - Math.max(q.a[i], q.b[i])) < SAMI);
  return ut.filter((q, n) => q.heiti !== "Veggur" || !ut.some((p, k) => k !== n && (p.tegund === "lengd" || (p.heiti === "Veggur" && k < n)) && eins(p, q)));
}

/* ── Hvar eru endarnir á máli? ───────────────────────────────────────────────────────────────────────────────── */

/** `grunnur` er húsið eins og það er geymt, `hus` og `veggir` það sama með færslum notandans, og `faert` allar færslurnar eftir lyklum. */
export interface Umhverfi { grunnur: Husgrunnur; hus: Husgrunnur; stada: Husstada; veggir: Veggur3d[]; innbu: Innbu; faert: Record<string, number>; staerd: (t: string) => Staerd }
export type Innbu = Record<string, Hlutur>;
type Lina = { a: Rumpunktur; b: Rumpunktur };
type Festa = NonNullable<Eigidmal["fest"]>;
const naer = (x: number, y: number, e: number) => Math.abs(x - y) < e;
const hreinsa = (x: number) => Math.round(x * 10000) / 10000;
const lengdLinu = (q: Lina) => bilMilli(q.a, q.b);
const kassi = ({ staerd }: Umhverfi, h: Hlutur) => stadarkassi(h, { ...staerd(h.t), umgjord: undefined });
const asLinu = (q: Lina): As | null => { const x = Math.abs(q.a[0] - q.b[0]), y = Math.abs(q.a[1] - q.b[1]), z = Math.abs(q.a[2] - q.b[2]); return y > 0.05 || Math.max(x, z) < 0.02 ? null : z < SAMI ? 0 : x < SAMI ? 1 : null; };

/** Umhverfið eins og það er, eða yrði með stöðunni `stada`. */
export function umhverfi(grunnur: Husgrunnur, stada: Husstada, staerd: Umhverfi["staerd"], hus = leidretta(grunnur, faerslur(stada))): Umhverfi {
  const val = valNu(hus, stada), faert = faerslur(stada);
  Object.assign(faert, hlidarUt(grunnur, faert));
  grunnur.veggir.forEach(({ r, lengd: l }, n) => {
    const j = langt(r), m = Number(l && val[l.val]), nu = hus.veggir[n].r;
    if (l && m > 0) faert[`lengd.${l.val}`] = l.fast === "a" ? nu[j] + m - r[j + 2] : nu[j + 2] - m - r[j];
  });
  return { grunnur, stada, staerd, hus, faert, veggir: veggirNu(hus, "idag", val), innbu: radad(hus, stada, (t) => !!staerd(t)) };
}
/** Flötur eða brún sem endi á máli getur setið á: staðurinn `c` á ásnum `i`, og `a` til `b` á hinum ásnum. */
interface Sess { k: string; i: As; c: number; a: number; b: number; slaki: number }
/** Allt sem mál geta setið á, í flokkum. Fremri flokkur gengur fyrir: húsið á undan húsgögnum, því skápur upp við vegg er veggurinn. */
function sessar(u: Umhverfi): Sess[][] {
  const op: Sess[] = [], fletir: Sess[] = [], horn: Sess[] = [], endar: Sess[] = [], l = linur(u.grunnur);
  for (const v of u.veggir) {
    if (v.farinn || !v.lina) continue;
    const j = langt(v.r), i = (1 - j) as As, langs = { i, a: v.r[j], b: v.r[j + 2], slaki: HORN }, thvert = { i: j, a: v.r[i], b: v.r[i + 2], slaki: VID };
    for (const o of v.op ?? []) if (o.lykill) op.push({ ...thvert, k: `${o.lykill}.a`, c: o.a }, { ...thvert, k: `${o.lykill}.b`, c: o.b });
    for (const c of hlidar(v)) fletir.push({ ...langs, k: v.lina, c });
    if (v.endar) endar.push({ ...thvert, k: v.endar[0], c: v.r[j] }, { ...thvert, k: v.endar[1], c: v.r[j + 2] });
    if (v.utan) endar.push({ ...langs, k: v.utan, c: v.r[HLID_UT[v.ytri!]] });
  }
  u.hus.herbergi.forEach((h, n) => brunir(h.p).forEach((b, e) => { const k = b && l.brunir[n][e]; if (k) horn.push({ k, i: b.i, c: b.c, a: b.a, b: b.b, slaki: HORN }); }));
  const hlutir = Object.entries(u.innbu).flatMap(([id, h]) => { const k = kassi(u, h); return k.map((c, n): Sess => { const i = (n % 2) as As; return { k: `hlutur.${id}.${n}`, i, c, a: k[1 - i], b: k[3 - i], slaki: VID }; }); });
  return [op, fletir, horn, endar, hlutir];
}
/** Á hverju situr hvor endi á línunni? Línan `heild` er málsett þvert yfir herbergi og fylgir engum vegg til hliðar. */
function festa(u: Umhverfi, q: Lina, heild = false): Festa {
  const i = asLinu(q), s = sessar(u), fjarri = (x: Sess, t: number) => Math.max(0, x.a - t, t - x.b);
  const naest = (l: Sess[], mat: (x: Sess) => number) => l.reduce<[number, string | null]>((best, x) => { const n = mat(x); return n < best[0] ? [n, x.k] : best; }, [Infinity, null])[1];
  const situr = (p: Rumpunktur, n: As) => {
    for (const l of s) { const k = naest(l, (x) => { const t = p[2 - n * 2]; return x.i === n && naer(x.c, p[n * 2], SAMI) && fjarri(x, t) < x.slaki ? fjarri(x, t) + Math.abs(x.c - p[n * 2]) : Infinity; }); if (k) return k; }
    return null;
  };
  // Breiddin á opi: báðir endar sitja á sama opinu, þótt annað standi svo þétt að það deili kantinum.
  const opid = i !== null && s[0].find((x, n) => n % 2 === 0 && x.i === i && fjarri(x, q.a[2 - i * 2]) < VID && naer(x.c, Math.min(q.a[i * 2], q.b[i * 2]), SAMI) && naer(s[0][n + 1].c, Math.max(q.a[i * 2], q.b[i * 2]), SAMI));
  const samsida = i === null || heild ? null : naest([...s[1], ...s[2]], (x) => { const t = q.a[2 - i * 2]; return x.i !== i && naer(x.c, t, VID) && skorun(x.a, x.b, Math.min(q.a[i * 2], q.b[i * 2]), Math.max(q.a[i * 2], q.b[i * 2])) > 0.05 ? Math.abs(x.c - t) : Infinity; });
  const endi = (e: "a" | "b", hinn: "a" | "b") => ([0, 1] as const).map((n) => (i !== null && n !== i ? samsida : opid ? `${opid.k.slice(0, -1)}${q[e][n * 2] < q[hinn][n * 2] ? "a" : "b"}` : situr(q[e], n))) as [string | null, string | null];
  return { a: endi("a", "b"), b: endi("b", "a") };
}
const faersla = (u: Umhverfi, k: unknown) => (typeof k === "string" && !k.startsWith("hlutur.") && Number(u.faert[k])) || 0;
/** Línan eins og hún er geymd: endarnir á teikningunni og það sem þeir sitja á. */
export function festaLinu(u: Umhverfi, q: Lina & { tegund?: Mallina["tegund"] }): Lina & { fest: Festa } {
  const fest = festa(u, q, q.tegund === "lengd"), grunnstadur = (e: "a" | "b") => q[e].map((c, n) => hreinsa(n === 1 ? c : c - faersla(u, fest[e][n / 2]))) as Rumpunktur;
  return { a: grunnstadur("a"), b: grunnstadur("b"), fest };
}
const erFesta = (f: unknown) => !!f && typeof f === "object" && (["a", "b"] as const).every((e) => { const k = (f as Festa)[e] as unknown; return Array.isArray(k) && k.length === 2 && k.every((x) => x === null || typeof x === "string"); });
/** Staðan með `fest` á öllum málum. Eldri útgáfa geymdi aðeins endana: þá ræður teikningin sjálf því á hverju þeir sitja. */
export function medFestu(grunnur: Husgrunnur, stada: Husstada, staerd: Umhverfi["staerd"]): Husstada {
  const vantar = Object.entries(stada.mal ?? {}).filter(([, q]) => erMal(q) && !erFesta(q.fest));
  if (!vantar.length) return stada;
  const u = umhverfi(grunnur, { innbu: stada.innbu }, staerd);
  return { ...stada, mal: { ...stada.mal, ...Object.fromEntries(vantar.map(([id, q]) => [id, { ...q, fest: festa(u, q) }])) } };
}
/** Hvar málið er núna. Endarnir fylgja því sem þeir sitja á. */
export function linaNu(u: Umhverfi, q: Lina & { fest?: Festa }): Lina {
  const stadur = (e: "a" | "b") => q[e].map((c, n) => {
    const k: unknown = n === 1 ? null : q.fest?.[e]?.[n / 2], [, id, hlid] = typeof k === "string" && k.startsWith("hlutur.") ? k.split(".") : [];
    return hreinsa(id ? (Object.hasOwn(u.innbu, id) ? kassi(u, u.innbu[id])[Number(hlid)] : null) ?? c : c + faersla(u, k));
  }) as Rumpunktur;
  return { a: stadur("a"), b: stadur("b") };
}

/* ── Hvað færist þegar mál er leiðrétt? ──────────────────────────────────────────────────────────────────────── */

/** Annar endi á máli: það sem hægt er að færa svo málið verði rétt. */
export interface Endi {
  hvad: "hlutur" | "op" | "kantur" | "veggur" | "utveggur";
  /** Lyklarnir í `val` sem breytast, eða auðkenni hlutarins. */
  lyklar: string[];
  /** Hvor endinn á málinu þetta er, og ásinn sem málið liggur eftir. */
  endi: "a" | "b";
  as: As;
  /** Það sem færist, til að lýsa það upp á myndinni. */
  kassar: Ferningur[];
  /** Hvers konar op þetta er, eða hvaða herbergi er hinum megin við vegginn. */
  op?: Op["t"];
  handan?: string;
}
/** Endarnir sem má færa, sá líklegasti fyrst: hlutur, hurð eða gluggi, innveggur og loks útveggur. */
export function endarMals(q: Lina & { fest?: Festa }, u: Umhverfi): Endi[] {
  const i = asLinu(q), { veggir, innbu, hus: { herbergi } } = u;
  if (i === null) return [];
  const fest = q.fest ?? festa(u, q), [ka, kb] = [fest.a?.[i], fest.b?.[i]], breidd = !!ka?.startsWith("op.") && ka !== kb && ka.slice(0, -2) === kb?.slice(0, -2);
  const finna = (endi: "a" | "b"): Endi | null => {
    const k = fest[endi]?.[i], c = q[endi][i * 2], t = q[endi][2 - i * 2], a = { endi, as: i }, stok = k?.slice(0, -2);
    if (typeof k !== "string") return null;
    if (k.startsWith("op.")) for (const v of veggir) for (const o of v.op ?? []) if (!v.farinn && o.lykill === stok) {
      const fra = !breidd || k.endsWith(".a") ? o.a : o.b - 0.06, til = breidd ? fra + 0.06 : o.b, lyklar = breidd ? [k] : [k, `${stok}.${k.endsWith(".a") ? "b" : "a"}`];
      return { ...a, hvad: breidd ? "kantur" : "op", op: o.t, lyklar, kassar: [i ? [v.r[0], fra, v.r[2], til] : [fra, v.r[1], til, v.r[3]]] };
    }
    if (k.startsWith("vegg.")) {
      const l = veggir.filter((x) => x.lina === k && !x.farinn), fjarri = (v: Veggur3d) => Math.max(0, v.r[1 - i] - t, t - v.r[3 - i]), v = [...l].sort((x, y) => fjarri(x) - fjarri(y))[0];
      if (!v) return null;
      const ut = c > q[endi === "a" ? "b" : "a"][i * 2] ? v.r[i + 2] + 0.05 : v.r[i] - 0.05;
      return { ...a, hvad: v.ytri ? "utveggur" : "veggur", handan: herbergi.find((h) => inniI(i ? [t, ut] : [ut, t], h.p))?.heiti, lyklar: [k], kassar: l.map((x) => x.r) };
    }
    const id = k.startsWith("hlutur.") ? k.split(".")[1] : "";
    return Object.hasOwn(innbu, id) ? { ...a, hvad: "hlutur", lyklar: [id], kassar: [kassi(u, innbu[id])] } : null;
  };
  const [a, b] = [finna("a"), finna("b")];
  if (a && b && a.lyklar[0] === b.lyklar[0]) return [];
  const rod = ["hlutur", "op", "kantur", "veggur", "utveggur"];
  return [b, a].filter((e): e is Endi => !!e).sort((p, r) => rod.indexOf(p.hvad) - rod.indexOf(r.hvad));
}

/** Hvað hver hlutur fluttist: x, z og breidd. */
type Flutt = Record<string, [number, number, number]>;
/** Hlutirnir sem fylgja vegg: þeir sem standa við hann og þeir sem standa þétt við þá í röð, t.d. innrétting. Það sem fyllir upp á milli tveggja veggja lengist. Með `aftur` færist aðeins það sem veggurinn lenti annars inni í. */
function fylgja(u: Umhverfi, lina: string, d: number, kyrr?: string, aftur?: boolean): Flutt {
  const ut: Flutt = {}, { veggir } = u, i: As = lina[5] === "x" ? 0 : 1, j = 1 - i, kassar = Object.entries(u.innbu).filter(([id]) => id !== kyrr).map(([id, h]) => ({ id, h, k: kassi(u, h) }));
  const stendur = veggir.filter((v) => !v.farinn && langt(v.r) === j), samsida = (k: Ferningur, v: Veggur3d) => skorun(k[j], k[j + 2], v.r[j], v.r[j + 2]) > 0.05, vid = (k: Ferningur, v: Veggur3d, n: number) => samsida(k, v) && hlidar(v).some((c) => naer(k[n], c, 0.06));
  /** Bilið frá `c` að hlutnum, og hversu stórt það má vera: veggur sem færist í átt að hlut ýtir honum á undan sér. */
  const nalaegt = (k: Ferningur, n: number, c: number, grip: number) => { const bil = n === i ? k[i] - c : c - k[i + 2]; const ytir = (n === i) === d > 0; return bil > -0.06 && (aftur ? ytir && bil < Math.abs(d) - 0.001 : bil < (ytir ? Math.max(grip, Math.abs(d)) : grip)); };
  const rod: { k: Ferningur; fra: number }[] = []; // `fra`: hliðin á hlutnum sem snýr frá veggnum
  const baeta = (x: (typeof kassar)[number], fra: number) => {
    if (ut[x.id]) return;
    const fastur = stendur.some((v) => v.lina !== lina && vid(x.k, v, fra)), laust = Math.abs(Math.cos((x.h.r * Math.PI) / 180)) > 0.7 ? i === 0 : i === 1;
    if (fastur && !(x.h.b && laust)) return; // veggur beggja vegna og hluturinn teygist ekki: hann stendur
    const s = fastur ? d / 2 : d;
    ut[x.id] = [i ? 0 : s, i ? s : 0, fastur ? (fra === i ? d : -d) : 0];
    if (!fastur) rod.push({ k: x.k, fra });
  };
  for (const v of stendur) if (v.lina === lina) for (const x of kassar) for (const n of [i, i + 2]) if (samsida(x.k, v) && hlidar(v).some((c) => nalaegt(x.k, n, c, 0.06))) baeta(x, n === i ? i + 2 : i);
  for (let q; (q = rod.pop()); ) for (const x of kassar) if (nalaegt(x.k, q.fra === i ? i + 2 : i, q.k[q.fra], 0.015) && skorun(x.k[j], x.k[j + 2], q.k[j], q.k[j + 2]) > 0.1) baeta(x, q.fra);
  return ut;
}
/** Hlutirnir á nýja staðnum. `mal` er málið sem flytur þá: hluturinn man það og fer til baka með því. */
function flytja({ stada, innbu }: Umhverfi, flutt: Flutt, mal?: string): Record<string, Hlutur> {
  return Object.fromEntries(Object.entries(flutt).filter(([id]) => Object.hasOwn(innbu, id)).map(([id, [dx, dz, db]]) => {
    const h = innbu[id], nyr = snyrta({ ...h, x: h.x + dx, z: h.z + dz, ...(db && h.b ? { b: h.b + db } : {}) }), fyrir = fluttAdur(stada, id);
    if (mal) fyrir[mal] = [nyr.x - h.x, nyr.z - h.z, (nyr.b ?? 0) - (h.b ?? 0)].map((d, n) => hreinsa((fyrir[mal]?.[n] ?? 0) + d)) as [number, number, number];
    return [id, Object.keys(fyrir).length ? { ...nyr, flutt: fyrir } : nyr];
  }));
}
/** Hvaða mál hafa flutt hlutinn, og hve langt. Rusl fellur út. */
function fluttAdur(stada: Husstada, id: string): Flutt {
  const h = stada.innbu?.[id], f: unknown = h && typeof h === "object" && "flutt" in h ? h.flutt : null;
  return Object.fromEntries(Object.entries(f && typeof f === "object" ? f : {}).filter(([, x]) => Array.isArray(x) && x.length === 3 && x.every((n) => Number.isFinite(n) && Math.abs(n) <= MEST)));
}
/** Kantar hurða og glugga sem standa alveg við vegginn. Þeir fylgja honum, og það sem er þétt við þá líka, nema opið sem málið sjálft nær að (`fast`). */
function opVid(veggir: Veggur3d[], lina: string, fast: number): string[] {
  const ut = new Set<string>();
  for (const w of veggir) if (w.lina === lina && !w.farinn) for (const v of veggir) {
    const i = (1 - langt(w.r)) as As, rod = [...(v.op ?? [])].sort((p, q) => p.a - q.a);
    if (v.farinn || langt(v.r) !== i || skorun(v.r[1 - i], v.r[3 - i], w.r[1 - i], w.r[3 - i]) < -SAMI) continue;
    for (const att of [1, -1]) {
      let c = att > 0 ? Math.max(...hlidar(w)) : Math.min(...hlidar(w)), grip = 0.15;
      for (const o of att > 0 ? rod : [...rod].reverse()) {
        const bil = att > 0 ? o.a - c : c - o.b;
        if (bil < -SAMI) continue;
        if (bil > grip || !o.lykill || naer(o.a, fast, SAMI) || naer(o.b, fast, SAMI)) break;
        ut.add(`${o.lykill}.a`).add(`${o.lykill}.b`);
        c = att > 0 ? o.b : o.a;
        grip = 0.06;
      }
    }
  }
  return [...ut];
}
const ny = (til: Umhverfi, fyrir: Umhverfi) => { const g = gallar(fyrir.hus, fyrir.veggir); return [...gallar(til.hus, til.veggir)].some((x) => !g.has(x)); };
/** Gengur húsið upp eftir breytinguna? Aðeins nýir gallar skipta máli. */
export const gengurUpp = (u: Umhverfi, b: Husbreyting) => !ny(umhverfi(u.grunnur, sameina(u.stada, b), u.staerd), u);
/**
 * Breytingin sem gerir málið `q` að `rett` metrum með því að færa `endi`, eða skráir það aðeins þegar ekkert á að færast.
 * Sé málið `skra.id` þegar til er það leiðrétt þar sem það stendur núna. Svarið er null þegar húsið gengi ekki upp á eftir, eða málið
 * yrði ekki það sem slegið var inn.
 */
export function leidrettaMal(u: Umhverfi, q: Lina & { tegund?: Mallina["tegund"] }, rett: number, endi: Endi | null, skra: { id: string; texti?: string; skrad: string; afHusi?: boolean }): Husbreyting | null {
  const fyrra = u.stada.mal?.[skra.id], til = fyrra && erMal(fyrra) ? fyrra : null, grunn = til?.fest ? til : festaLinu(skra.afHusi ? { ...u, innbu: {} } : u, til ? { a: til.a, b: til.b } : q), lina = linaNu(u, grunn);
  const nytt: Eigidmal = { ...til, a: grunn.a, b: grunn.b, fest: grunn.fest, m: rett, skrad: til?.skrad ?? skra.skrad };
  if (skra.texti) nytt.texti = skra.texti; else delete nytt.texti;
  if (skra.afHusi) nytt.afHusi = true;
  if (!endi) return { mal: { [skra.id]: nytt } };
  const n = endi.as * 2, hinn = endi.endi === "a" ? "b" : "a", d = hreinsa((rett - lengdLinu(lina)) * Math.sign(lina[endi.endi][n] - lina[hinn][n]));
  if (!d) return { mal: { [skra.id]: nytt } };
  /** Húsið verður að ganga upp og málið að vera orðið nákvæmlega það sem slegið var inn. */
  const stenst = (b: Husbreyting) => { const eftir = umhverfi(u.grunnur, sameina(u.stada, b), u.staerd); return naer(lengdLinu(linaNu(eftir, eftir.stada.mal![skra.id])), rett, 0.002) && !ny(eftir, u); };
  if (endi.hvad === "hlutur") {
    const h = u.innbu[endi.lyklar[0]], b: Husbreyting = { innbu: { [endi.lyklar[0]]: snyrta(endi.as ? { ...h, z: h.z + d } : { ...h, x: h.x + d }) }, mal: { [skra.id]: nytt } };
    return stenst(b) ? b : null;
  }
  const vidHinn = nytt.fest?.[hinn][endi.as]?.match(/^hlutur\.([^.]+)/)?.[1]; // mælt frá hlut að vegg: hluturinn stendur
  const med = endi.hvad.endsWith("veggur") ? opVid(u.veggir, endi.lyklar[0], lina[hinn][n]) : [];
  for (const lyklar of med.length ? [[...endi.lyklar, ...med], endi.lyklar] : [endi.lyklar]) { // rekist hurðin á þegar hún fylgir stendur hún kyrr
    const faerdi: Record<string, number> = Object.fromEntries(hluti(til ?? undefined)), flutt: Flutt = {};
    for (const k of lyklar) { faerdi[k] = hreinsa((faerdi[k] ?? 0) + d); if (k.startsWith("vegg.")) Object.assign(flutt, fylgja(u, k, d, vidHinn)); }
    const innbu = flytja(u, flutt, skra.id), b: Husbreyting = { ...(Object.keys(innbu).length ? { innbu } : {}), mal: { [skra.id]: { ...nytt, faerdi } } };
    if (stenst(b)) return b;
  }
  return null;
}
/** Tekur mál út. Það sem það færði fer til baka: veggirnir, hlutirnir sem fylgdu og það sem veggurinn lenti annars inni í. Svarið er null þegar húsið gengi ekki upp á eftir. */
export function takaUtMal(u: Umhverfi, id: string): Husbreyting | null {
  const til = Object.fromEntries(Object.keys(u.innbu).flatMap((h) => { const f = fluttAdur(u.stada, h)[id]; return f ? [[h, f.map((x) => -x)]] : []; })) as Flutt, ytt: Flutt = {};
  for (const [k, d] of hluti(u.stada.mal?.[id])) if (k.startsWith("vegg.")) Object.assign(ytt, fylgja(u, k, -d, undefined, true));
  const innbu = flytja(u, { ...ytt, ...til });
  for (const h of Object.keys(til)) { const { [id]: _, ...flutt } = innbu[h].flutt ?? {}; if (Object.keys(flutt).length) innbu[h].flutt = flutt; else delete innbu[h].flutt; }
  const b: Husbreyting = { ...(Object.keys(innbu).length ? { innbu } : {}), mal: { [id]: null } };
  return gengurUpp(u, b) ? b : null;
}
/** Mál sem notandinn hefur staðfest, stóðu rétt og stæðu það ekki lengur eftir breytinguna. */
export function malSemRaskast(u: Umhverfi, b: Husbreyting, nema?: string): { texti?: string; m: number; nu: number }[] {
  const eftir = umhverfi(u.grunnur, sameina(u.stada, b), u.staerd);
  return Object.entries(u.stada.mal ?? {}).flatMap(([id, q]) => {
    if (id === nema || !erMal(q) || !eftir.stada.mal?.[id] || !naer(lengdLinu(linaNu(u, q)), q.m, 0.005)) return [];
    const nu = hreinsa(lengdLinu(linaNu(eftir, q)));
    return naer(nu, q.m, 0.005) ? [] : [{ texti: q.texti, m: q.m, nu }];
  });
}
