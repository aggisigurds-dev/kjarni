// Magntaka: les mál af TurboPaint-borði („Hús og breytingar") og skilar þeim á föstum lyklum sem verkliðirnir vísa í.
// Mælingin sjálf býr í husgerd.ts og er ekki endurtekin hér. Tvennt bætist við: klæðning neðan á þak við brunaveggi og
// fletir herbergja (veggir, loft, gólf, gler).
import { butarLinu, eiSamantekt, flotur, hornABordi, innkeyrslur, lesaHusid, loftMal, veggMal, type HerbergiObj, type Husid } from "../../turbopaint/lib/board/husgerd";
import { einingar, HLUTIR } from "../../turbopaint/lib/board/innretting";
import { innan } from "../../turbopaint/lib/board/room-polygon";
import type { BoardObject } from "../../turbopaint/lib/board/types";
import type { Eining } from "./gerdir";

/** Klæðning neðan á þak hvoru megin við brunavegg þegar þakið er án brunamótstöðu, metrar. */
export const THAKKLAEDNING = 1.2;
/** Sömu mál og í raunmyndinni (raunmynd-sena.ts): hæð herbergja, gler í augnhæð inn í salinn, dyr og glerfront. */
export const HERBERGI = { haed: 2.7, veggur: 0.1, glerband: 1.3, dyr: { b: 0.92, h: 2.1 }, front: { hamark: 3, undirVegg: 0.9, minnst: 1.6 } };

export interface Maeling {
  lykill: string;
  heiti: string;
  eining: Eining;
  magn: number;
  skyring: string;
}

const t1 = (n: number) => n.toFixed(1).replace(".", ",");

export interface HerbergiMal {
  breidd: number;
  dypt: number;
  golf: number;
  /** Nýir skilveggir: ein hlið, að frádregnum dyrum og gleri. */
  veggir: number;
  veggjalengd: number;
  /** Gler frá herbergi inn í salinn. */
  glerInn: number;
  /** Glerfrontur að götu, með hurðinni í. */
  front: { breidd: number; haed: number; m2: number } | null;
  dyr: number;
  golflistar: number;
}

/** Fletir eins herbergis. Veggir sem falla að útvegg eða brunavegg hólfsins eru ekki smíðaðir aftur. */
export function herbergiMal(o: HerbergiObj, h: Husid, ppm: number): HerbergiMal {
  const H = HERBERGI, afg = o.husgerd.hlutverk === "afgreidsla";
  const horn = hornABordi(o), xs = horn.filter((_, i) => i % 2 === 0), ys = horn.filter((_, i) => i % 2 === 1);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), sn = o.husgerd.stefna % 180 === 0;
  const W = (x1 - x0) / ppm, D = (y1 - y0) / ppm, breidd = sn ? D : W, dypt = sn ? W : D, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  // Stefnan fram (að götu) og til hliðar, í borðhnitum
  const f = ({ 0: [1, 0], 90: [0, 1], 180: [-1, 0], 270: [0, -1] } as const)[o.husgerd.stefna], hl = [f[1], -f[0]] as const;
  const rymi = h.holf ? hornABordi(h.holf) : h.hus ? hornABordi(h.hus) : null;
  const inni = (til: number, fram: number) => {
    if (!rymi) return true;
    return innan(rymi, { x: cx + (hl[0] * til + f[0] * fram) * ppm, y: cy + (hl[1] * til + f[1] * fram) * ppm });
  };
  const hlidar = [
    { lengd: breidd, smidud: inni(0, -dypt / 2 - 0.35), gler: false, bak: true, att: 0 },
    { lengd: dypt - H.veggur, smidud: inni(-breidd / 2 - 0.35, 0), gler: false, bak: false, att: -1 },
    { lengd: dypt - H.veggur, smidud: inni(breidd / 2 + 0.35, 0), gler: false, bak: false, att: 1 },
  ];
  // Heila hliðin er sú sem er innan við metra frá mörkum rýmisins; hin er með gleri svo sjáist inn á verkstæðið.
  if (afg) {
    const vid = (e: number) => !inni(e * (breidd / 2 + 1), 0), heil = vid(1) !== vid(-1) ? (vid(1) ? 1 : -1) : 1;
    hlidar[heil === 1 ? 1 : 2].gler = true;
  } else {
    hlidar[0].gler = true;
    for (const s of hlidar.slice(1)) s.gler = true;
  }
  let veggir = 0, veggjalengd = 0, glerInn = 0;
  for (const s of hlidar) {
    if (!s.smidud) continue;
    const g = s.gler ? Math.max(0, s.lengd - 0.1) * H.glerband : 0;
    veggjalengd += s.lengd;
    glerInn += g;
    veggir += s.lengd * H.haed - g;
  }
  const dyr = veggjalengd > 0 ? 1 : 0;
  veggir -= dyr * H.dyr.b * H.dyr.h;
  let front: HerbergiMal["front"] = null;
  if (afg && h.hus) {
    const b = Math.min(breidd - 0.3, Math.max(H.front.minnst, o.husgerd.gler ?? breidd - 0.9)), hh = Math.min(H.front.hamark, h.hus.husgerd.vegghaed - H.front.undirVegg);
    front = { breidd: b, haed: hh, m2: b * hh };
  }
  return { breidd, dypt, golf: flotur(o, ppm), veggir, veggjalengd, glerInn, front, dyr, golflistar: 2 * (breidd + dypt) - (front?.breidd ?? 0) - dyr * H.dyr.b };
}

/** Allar mælingar borðsins. Lyklarnir eru samningur við verkliðina: breyttu þeim ekki. */
export function magntaka(objects: BoardObject[], ppm: number): Maeling[] {
  const h = lesaHusid(objects), ut: Maeling[] = [];
  const m = (lykill: string, heiti: string, eining: Eining, magn: number, skyring: string) => {
    if (magn > 0.005) ut.push({ lykill, heiti, eining, magn, skyring });
  };

  // ── Brunaveggir ──
  const hopar = eiSamantekt(h, ppm);
  const leggja = (l: typeof hopar) => l.reduce((s, g) => ({ m2: s.m2 + g.m2, lengd: s.lengd + g.lengd, op: s.op + g.op }), { m2: 0, lengd: 0, op: 0 });
  const nyir = leggja(hopar.filter((g) => !g.nu && g.verdur)), upp = leggja(hopar.filter((g) => g.nu && g.verdur > g.nu)), mork = leggja(hopar.filter((g) => g.verdur));
  m("brunaveggir.nyir.m2", "Nýir brunaveggir", "m2", nyir.m2, `${t1(nyir.lengd)} m, gólf að þaki`);
  m("brunaveggir.nyir.m", "Nýir brunaveggir, lengd", "m", nyir.lengd, "mælt eftir vegg");
  m("brunaveggir.eldri.m2", "Eldri veggir, ein hlið", "m2", upp.m2, `${t1(upp.lengd)} m`);
  m("brunaveggir.eldri.m", "Eldri veggir, lengd", "m", upp.lengd, "mælt eftir vegg");
  m("brunaveggir.eldri.hlidar", "Eldri veggir, báðar hliðar", "m2", upp.m2 * 2, `${t1(upp.m2)} m² × 2 hliðar`);
  m("brunaveggir.mork.m2", "Mörk hólfsins", "m2", mork.m2, `${t1(mork.lengd)} m`);
  m("brunaveggir.mork.m", "Mörk hólfsins, lengd", "m", mork.lengd, "mælt eftir vegg");
  m("brunaveggir.op", "Hurðir í brunaveggjum", "stk", mork.op, "hurðir í mörkum hólfsins");

  // ── Klæðning neðan á þak: aðeins veggir sem ná upp í þak ──
  let thNy = 0, thEl = 0;
  for (const v of h.veggir) {
    const r = v.husgerd;
    if (r.upp != null || !r.verdur || r.verdur <= r.nu) continue;
    const l = veggMal(v, h.hus, ppm).lengd;
    if (r.nu) thEl += l;
    else thNy += l;
  }
  const breidd = 2 * THAKKLAEDNING;
  m("thak.nyir.m2", "Klæðning neðan á þak við nýja veggi", "m2", thNy * breidd, `${t1(thNy)} m × ${t1(breidd)} m`);
  m("thak.eldri.m2", "Klæðning neðan á þak við eldri veggi", "m2", thEl * breidd, `${t1(thEl)} m × ${t1(breidd)} m`);

  // ── Milliloft ──
  for (const [stada, heiti] of [["nytt", "Nýtt milliloft"], ["burt", "Milliloft sem fer"]] as const) {
    const l = h.loft.filter((x) => x.husgerd.hlutverk === "milliloft" && x.husgerd.stada === stada);
    m(`milliloft.${stada}.m2`, heiti, "m2", l.reduce((s, x) => s + loftMal(x, h.hus, ppm).m2, 0), l.map((x) => `${t1(x.width / ppm)} × ${t1(x.height / ppm)} m`).join(" og "));
  }

  // ── Herbergi ──
  for (const hlutverk of ["afgreidsla", "kaffistofa"] as const) {
    const mal = h.herbergi.filter((o) => o.husgerd.hlutverk === hlutverk).map((o) => herbergiMal(o, h, ppm));
    if (!mal.length) continue;
    const s = (f: (x: HerbergiMal) => number) => mal.reduce((a, x) => a + f(x), 0), nafn = hlutverk === "afgreidsla" ? "Afgreiðsla" : "Kaffistofa";
    const staerd = mal.map((x) => `${t1(x.breidd)} × ${t1(x.dypt)} m`).join(" og ");
    m(`${hlutverk}.veggir.m2`, `${nafn}: veggir`, "m2", s((x) => x.veggir), `${t1(s((x) => x.veggjalengd))} m × ${t1(HERBERGI.haed)} m að frádregnu gleri og dyrum`);
    m(`${hlutverk}.loft.m2`, `${nafn}: loft`, "m2", s((x) => x.golf), staerd);
    m(`${hlutverk}.golf.m2`, `${nafn}: gólf`, "m2", s((x) => x.golf), staerd);
    m(`${hlutverk}.gler_front.m2`, `${nafn}: glerfrontur að götu`, "m2", s((x) => x.front?.m2 ?? 0), mal.filter((x) => x.front).map((x) => `${t1(x.front!.breidd)} × ${t1(x.front!.haed)} m, hurð innifalin`).join(" og "));
    m(`${hlutverk}.gler_inn.m2`, `${nafn}: gler inn á verkstæðið`, "m2", s((x) => x.glerInn), `${t1(HERBERGI.glerband)} m hátt band í augnhæð`);
    m(`${hlutverk}.dyr`, `${nafn}: innihurð`, "stk", s((x) => x.dyr), "0,9 × 2,1 m");
    m(`${hlutverk}.golflistar.m`, `${nafn}: gólflistar`, "m", s((x) => x.golflistar), "ummál að frádregnu gleri og dyrum");
  }

  // ── Op í útveggjum. Inngangur í miðjum glerfronti afgreiðslunnar telst með glerinu. ──
  const inn = new Set(innkeyrslur(h, ppm).map((i) => i.op.id));
  const nyOp = h.op.filter((o) => o.husgerd.stada === "nytt"), br = (o: (typeof nyOp)[number]) => { const b = butarLinu(o)[0]; return b ? Math.hypot(b.bx - b.ax, b.by - b.ay) / ppm : 0; };
  const iFronti = (o: (typeof nyOp)[number]) => {
    const b = butarLinu(o)[0];
    if (!b) return false;
    const x = (b.ax + b.bx) / 2, y = (b.ay + b.by) / 2;
    return h.herbergi.some((q) => q.husgerd.hlutverk === "afgreidsla" && x > q.x - ppm && x < q.x + q.width + ppm && y > q.y - ppm && y < q.y + q.height + ppm);
  };
  const storar = nyOp.filter((o) => inn.has(o.id)), smaar = nyOp.filter((o) => !inn.has(o.id)), stakar = smaar.filter((o) => !iFronti(o));
  m("hurdir.innkeyrslu", "Nýjar innkeyrsluhurðir", "stk", storar.length, storar.map((o) => `${t1(br(o))} × ${t1(o.husgerd.haed)} m`).filter((x, i, a) => a.indexOf(x) === i).join(" og "));
  m("hurdir.gongu", "Nýjar gönguhurðir", "stk", stakar.length, smaar.length > stakar.length ? "aðalinngangur er í glerfrontinum" : "í útvegg");
  m("op.ny", "Ný op í útveggjum", "stk", nyOp.length, "innkeyrslu- og gönguhurðir");

  // ── Vélar og innrétting ──
  const vel = new Map<string, number>();
  for (const o of h.hlutir) vel.set(o.husgerd.tegund, (vel.get(o.husgerd.tegund) ?? 0) + (HLUTIR[o.husgerd.tegund].teygjanlegt ? einingar(o, ppm) : 1));
  for (const [tegund, n] of vel) m(`hlutir.${tegund}`, HLUTIR[tegund as keyof typeof HLUTIR].heiti, "stk", n, "á teikningunni");
  return ut;
}
