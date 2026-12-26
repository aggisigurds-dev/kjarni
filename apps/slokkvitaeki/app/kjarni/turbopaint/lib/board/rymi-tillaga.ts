// „Finna rými" (Rými V3, áfangi 1 — verk 7cb59dcb): hólfin sem vélin finnur (holf.ts) verða TILLAGA sem notandinn samþykkir.
// Hrein föll: hvað er tekið með, hverju er sleppt og hvaða hlutir verða til. Staðan er í rymi-tillaga-stada.ts.
//
// Reglurnar:
//  · Rými sem notandinn teiknaði eða leiðrétti er ALDREI snert, og hólf sem skarast við það er sleppt — annars teldust
//    sömu fermetrarnir tvisvar í Magntöflunni.
//  · Rými sem urðu til úr veggjunum (`ur: "veggir"`) víkja fyrir nýju hólfi á sama stað, sem erfir nafn, lit, „frátalið"
//    og gata eftir. Hólf sem er óbreytt kemur ekki aftur sem tillaga.

import type { Holf } from "./holf";
import { rymiUrHolfum } from "./holf";
import { innan, localCorners, rymisMalTexti, type Punktur } from "./room-polygon";
import { roomKeyOf } from "./rooms";
import type { BoardObject, ImageObject, LineObject, RectObject } from "./types";
import { heimsPunktar } from "./veggja-ritill";

export type TillaguHolf = Holf & {
  /** Notandinn hefur hólfið með í tillögunni. */
  med: boolean;
  /** „3,20 × 4,45 m" */
  mal: string;
  /** Eldri rými úr veggjum (lykill rýmisins) sem hólfið kemur í staðinn fyrir, mesta skörunin fyrst. */
  iStad: string[];
};

export type Flokkun = {
  holf: TillaguHolf[];
  /** Hólf sem var sleppt af því að notandinn á þegar rými þar. */
  sleppt: number;
  /** Hólf sem eru þegar komin sem rými, óbreytt. */
  thegar: number;
};

/** Rýmið er í hólfinu ef það þekur ≥ 10 % hólfsins eða liggur að minnsta kosti hálft inni í því (lítið rými í stórum sal).
 * Minni skörun er rými sem nær aðeins yfir vegginn í næsta herbergi; það herbergi á samt að koma með. */
const HLUTI_HOLFS = 0.1;
const HLUTI_RYMIS = 0.5;
const OBREYTT = 0.98;

const erRymi = (o: BoardObject): o is RectObject => o.type === "rect" && Boolean(o.isRoom);

/** Horn rýmis-ferningsins í borðhnitum (snúningur um efra vinstra hornið, eins og Konva). */
export function rymisHornIBordi(o: RectObject): number[] {
  const a = ((o.rotation || 0) * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const l = localCorners(o);
  return l.map((v, i) => (i % 2 === 0 ? o.x + c * v - s * l[i + 1]! : o.y + s * l[i - 1]! + c * v));
}

type Ramma = [number, number, number, number];
const ramma = (p: number[]): Ramma => {
  const r: Ramma = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 2) {
    r[0] = Math.min(r[0], p[i]!);
    r[1] = Math.min(r[1], p[i + 1]!);
    r[2] = Math.max(r[2], p[i]!);
    r[3] = Math.max(r[3], p[i + 1]!);
  }
  return r;
};

/** Hve stór hluti af `a` er inni í `b` (0–1), mælt með ~400 punkta neti yfir `a`. */
export function hlutiInni(a: number[], b: number[]): number {
  const [ra, rb] = [ramma(a), ramma(b)];
  if (ra[2] <= rb[0] || rb[2] <= ra[0] || ra[3] <= rb[1] || rb[3] <= ra[1]) return 0;
  const [w, h] = [ra[2] - ra[0], ra[3] - ra[1]];
  const skref = Math.sqrt((w * h) / 400);
  const [nx, ny] = [Math.max(3, Math.round(w / skref)), Math.max(3, Math.round(h / skref))];
  let [alls, inni] = [0, 0];
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const p: Punktur = { x: ra[0] + ((i + 0.5) * w) / nx, y: ra[1] + ((j + 0.5) * h) / ny };
      if (!innan(a, p)) continue;
      alls += 1;
      if (innan(b, p)) inni += 1;
    }
  }
  return alls ? inni / alls : 0;
}

/** Hólfin borin saman við rýmin sem eru þegar á borðinu (falin rými teljast með). `obreytt` = skörunin sem telst sama rýmið. */
export function flokkaHolf(holf: Holf[], objects: BoardObject[], dilarAMetra: number, obreytt = OBREYTT): Flokkun {
  const hlutar = objects.filter(erRymi).map((o) => ({ lykill: roomKeyOf(o), ur: o.ur === "veggir", horn: rymisHornIBordi(o) }));
  // Rými í mörgum hlutum er notandans ef EINN hluti þess er það.
  const eigin = new Set(hlutar.filter((r) => !r.ur).map((r) => r.lykill));
  const nidur: Flokkun = { holf: [], sleppt: 0, thegar: 0 };
  for (const h of holf) {
    const skorun = new Map<string, { afHolfi: number; afRymi: number }>();
    for (const r of hlutar) {
      const afHolfi = hlutiInni(h.punktar, r.horn);
      const afRymi = hlutiInni(r.horn, h.punktar);
      const fyrir = skorun.get(r.lykill);
      skorun.set(r.lykill, { afHolfi: (fyrir?.afHolfi ?? 0) + afHolfi, afRymi: Math.max(fyrir?.afRymi ?? 0, afRymi) });
    }
    const sama = [...skorun].filter(([, s]) => s.afHolfi >= HLUTI_HOLFS || s.afRymi >= HLUTI_RYMIS);
    if (sama.some(([k]) => eigin.has(k))) nidur.sleppt += 1;
    else if (sama.some(([, s]) => s.afHolfi >= obreytt && s.afRymi >= obreytt)) nidur.thegar += 1;
    else {
      nidur.holf.push({
        ...h,
        med: true,
        mal: rymisMalTexti(h.punktar, dilarAMetra),
        iStad: sama.sort((a, b) => b[1].afHolfi - a[1].afHolfi).map(([k]) => k),
      });
    }
  }
  return nidur;
}

/** Fjöldi og heildarfermetrar valinna hólfa — sömu tölur og Magntaflan sýnir eftir samþykkt. */
export function samtalsTillogu(holf: TillaguHolf[]): { fjoldi: number; m2: number; iStad: number } {
  const med = holf.filter((h) => h.med);
  return { fjoldi: med.length, m2: med.reduce((s, h) => s + h.m2, 0), iStad: new Set(med.flatMap((h) => h.iStad)).size };
}

/** Hlutirnir sem samþykktin setur inn og þeir sem víkja — hvort tveggja í einu Afturkalla-skrefi. */
export function rymiUrTillogu(
  holf: TillaguHolf[],
  objects: BoardObject[],
  still: { color: string; opacity: number },
  layerId: string,
  nyttId: () => string
): { burt: string[]; inn: RectObject[] } {
  const med = holf.filter((h) => h.med);
  const vikur = new Set(med.flatMap((h) => h.iStad));
  const gomul = objects.filter(erRymi).filter((o) => vikur.has(roomKeyOf(o)));
  const erft = new Set<string>();
  const inn = med.flatMap((h) => {
    const [nytt] = rymiUrHolfum([h], { ...still, counted: true }, nyttId);
    if (!nytt) return [];
    // Klofni eldra rými í tvennt fær stærri hlutinn (fyrstur í röðinni hér að neðan) nafnið, hinn er nýtt rými.
    const lykill = h.iStad.find((k) => !erft.has(k) && staerstiArfi(med, k) === h);
    const gamalt = lykill ? gomul.find((o) => roomKeyOf(o) === lykill) : undefined;
    if (!gamalt) return [{ ...nytt, layerId }];
    erft.add(lykill!);
    return [
      {
        ...nytt,
        layerId: gamalt.layerId ?? layerId,
        name: gamalt.name,
        fill: gamalt.fill,
        stroke: gamalt.stroke,
        hidden: gamalt.hidden,
        roomOpacity: gamalt.roomOpacity,
        roomCounted: gamalt.roomCounted,
        roomExcluded: gamalt.roomExcluded,
        roomGataCount: gamalt.roomGataCount,
      },
    ];
  });
  return { burt: gomul.map((o) => o.id), inn };
}

const staerstiArfi = (med: TillaguHolf[], lykill: string) =>
  med.filter((h) => h.iStad[0] === lykill).sort((a, b) => b.m2 - a.m2)[0] ?? med.find((h) => h.iStad.includes(lykill));

/** Svæðið sem hólfin ná yfir, í metrum — til að sjá strax hvort kvarðinn er réttur. Mælt á hólfunum en ekki veggjunum:
 * greiningin tekur stundum áttavita og málalínur utan hússins með sem veggi. */
export function umfang(holf: Holf[], dilarAMetra: number): { b: number; h: number } | null {
  if (!holf.length || !(dilarAMetra > 0)) return null;
  const r = ramma(holf.flatMap((h) => h.punktar));
  return { b: (r[2] - r[0]) / dilarAMetra, h: (r[3] - r[1]) / dilarAMetra };
}

/** Breytist þetta á meðan tillagan er opin er hún orðin úrelt (veggur, rými, teikning eða kvarði). */
export function fingrafar(objects: BoardObject[], plan: ImageObject, veggir: LineObject[], dilarAMetra: number | null): string {
  const n = (v: number) => Math.round(v * 10);
  return JSON.stringify([
    plan.id,
    dilarAMetra,
    veggir.map((v) => [v.id, n(v.strokeWidth), v.veggTegund ?? "", ...heimsPunktar(v).map(n)]),
    objects.filter(erRymi).map((o) => [o.id, o.ur ?? "", ...rymisHornIBordi(o).map(n)]),
  ]);
}

