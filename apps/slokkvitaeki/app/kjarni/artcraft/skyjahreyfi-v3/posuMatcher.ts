/** Skýjahreyfi V3: ber liðamót greindrar manneskju saman við pósurnar í galleríinu.
 *
 * Samanburðurinn er á BEINUNUM, ekki punktunum: hvert bein (upphandleggur, læri …)
 * er vigur milli tveggja liðamóta, og vigrarnir eru skalaðir svo samanlögð lengd
 * þeirra sé 1. Þannig skiptir hvorki stærð né staðsetning á myndinni máli, en
 * stefnan miðað við lóðlínu myndarinnar gerir það: standandi og liggjandi eru
 * ólíkar pósur þótt liðirnir séu jafn beinir. Bein sem snýr að myndavélinni
 * styttist á mynd og vegur þá sjálfkrafa minna (og stefnan á því er hvort eð er
 * ónákvæm), og það að það sé stutt er sjálft hluti af samanburðinum: það skilur
 * „krýpur“ frá „stendur“.
 *
 * Spegluð pósa telst sama pósan (liggur til vinstri eða hægri).
 *
 * Hrein föll, prófuð í node; flytur aðeins inn tegundir. */

import type { Posa } from "./posur";

/** Liðamótin sem pósur eru skilgreindar með og bornar saman á. */
export const LIDIR = [
  "hofud",
  "vAxl",
  "hAxl",
  "vOln",
  "hOln",
  "vUln",
  "hUln",
  "vMjodm",
  "hMjodm",
  "vHne",
  "hHne",
  "vOkkli",
  "hOkkli",
] as const;
export type Lidur = (typeof LIDIR)[number];

export type Punktur = readonly [x: number, y: number];
/** Einn punktur á hvert liðamót, í röð `LIDIR`. */
export type Lidamot = readonly Punktur[];

/** Liðamót greindrar manneskju: null þar sem liðurinn sást ekki. */
export type GreindLidamot = ReadonlyArray<readonly [number, number] | null>;

type Bein = { fra: Lidur | "axlir" | "mjadmir"; til: Lidur | "axlir" | "mjadmir"; vaegi: number };

/** Búkurinn vegur mest: hann ræður hvort manneskjan stendur, situr eða liggur. */
const BEIN: readonly Bein[] = [
  { fra: "mjadmir", til: "axlir", vaegi: 2 },
  { fra: "axlir", til: "hofud", vaegi: 0.5 },
  { fra: "vAxl", til: "vOln", vaegi: 1 },
  { fra: "hAxl", til: "hOln", vaegi: 1 },
  { fra: "vOln", til: "vUln", vaegi: 1 },
  { fra: "hOln", til: "hUln", vaegi: 1 },
  { fra: "vMjodm", til: "vHne", vaegi: 1.5 },
  { fra: "hMjodm", til: "hHne", vaegi: 1.5 },
  { fra: "vHne", til: "vOkkli", vaegi: 1.5 },
  { fra: "hHne", til: "hOkkli", vaegi: 1.5 },
];

/** Fæst bein sem þurfa að sjást til að samanburður segi eitthvað. */
export const LAGMARK_BEINA = 5;

const VISIR = new Map<Lidur, number>(LIDIR.map((l, i) => [l, i]));
/** Speglun víxlar vinstri og hægri liðum. */
const SPEGIL_ROD: readonly number[] = LIDIR.map((l) => {
  const hinn = l.startsWith("v") ? `h${l.slice(1)}` : l.startsWith("h") && l !== "hofud" ? `v${l.slice(1)}` : l;
  return VISIR.get(hinn as Lidur)!;
});

type P = readonly [number, number];

function midja(a: P | null, b: P | null): P | null {
  return a && b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : null;
}

function punktur(l: GreindLidamot, nafn: Bein["fra"]): P | null {
  if (nafn === "axlir") return midja(punktur(l, "vAxl"), punktur(l, "hAxl"));
  if (nafn === "mjadmir") return midja(punktur(l, "vMjodm"), punktur(l, "hMjodm"));
  const p = l[VISIR.get(nafn)!];
  return p && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? p : null;
}

function beinavigrar(l: GreindLidamot): Array<P | null> {
  return BEIN.map((b) => {
    const a = punktur(l, b.fra);
    const c = punktur(l, b.til);
    return a && c ? ([c[0] - a[0], c[1] - a[1]] as const) : null;
  });
}

/** Speglar liðamót um lóðréttan ás: x snýst við og vinstri/hægri liðir víxlast. */
export function spegla(l: GreindLidamot): GreindLidamot {
  return SPEGIL_ROD.map((i) => {
    const p = l[i];
    return p ? ([-p[0], p[1]] as const) : null;
  });
}

function fjarlaegdBeint(a: GreindLidamot, b: GreindLidamot): number | null {
  const va = beinavigrar(a);
  const vb = beinavigrar(b);
  const sameiginleg = BEIN.map((_, i) => i).filter((i) => va[i] && vb[i]);
  // Án búksins (axlir og mjaðmir) er ekkert viðmið um hvernig manneskjan snýr.
  if (sameiginleg.length < LAGMARK_BEINA || !va[0] || !vb[0]) return null;
  const lengd = (v: P) => Math.hypot(v[0], v[1]);
  const sa = sameiginleg.reduce((s, i) => s + lengd(va[i]!), 0);
  const sb = sameiginleg.reduce((s, i) => s + lengd(vb[i]!), 0);
  if (!(sa > 0) || !(sb > 0)) return null;
  let munur = 0;
  let mest = 0;
  for (const i of sameiginleg) {
    const u: P = [va[i]![0] / sa, va[i]![1] / sa];
    const v: P = [vb[i]![0] / sb, vb[i]![1] / sb];
    munur += BEIN[i].vaegi * Math.hypot(u[0] - v[0], u[1] - v[1]);
    mest += BEIN[i].vaegi * (lengd(u) + lengd(v));
  }
  return mest > 0 ? munur / mest : null;
}

/** Fjarlægð milli tveggja pósa: 0 = sama pósa, 1 = hvert bein snýr öfugt. Spegluð pósa
 * telst sama pósan. null þegar of fá bein sjást í báðum til að bera saman. */
export function posuFjarlaegd(a: GreindLidamot, b: GreindLidamot): { fjarlaegd: number; speglud: boolean } | null {
  const beint = fjarlaegdBeint(a, b);
  const speglad = fjarlaegdBeint(spegla(a), b);
  if (beint === null && speglad === null) return null;
  if (speglad !== null && (beint === null || speglad < beint)) return { fjarlaegd: speglad, speglud: true };
  return { fjarlaegd: beint!, speglud: false };
}

export type PosuSamsvorun = { posa: Posa; fjarlaegd: number; speglud: boolean };

/** Allar pósurnar raðaðar eftir því hve stutt er í þær frá greindu liðamótunum,
 * næsta fyrst. Tómur listi þegar of lítið sést af manneskjunni. */
export function radaEftirNaelgd(lidir: GreindLidamot, posur: readonly Posa[]): PosuSamsvorun[] {
  const ut: PosuSamsvorun[] = [];
  for (const posa of posur) {
    const f = posuFjarlaegd(lidir, posa.lidir);
    if (f) ut.push({ posa, ...f });
  }
  return ut.sort((x, y) => x.fjarlaegd - y.fjarlaegd);
}

/** Yfir þessu er næsta pósa of ólík til að segja að manneskjan sé „í“ henni. */
export const HAMARK_SAMSVORUNAR = 0.3;

/** Pósan sem manneskjan er í núna, eða null ef engin er nógu lík (eða of lítið sést). */
export function likastaPosa(lidir: GreindLidamot, posur: readonly Posa[]): PosuSamsvorun | null {
  const naest = radaEftirNaelgd(lidir, posur)[0];
  return naest && naest.fjarlaegd <= HAMARK_SAMSVORUNAR ? naest : null;
}

/** BlazePose-vísar (MediaPipe Pose Landmarker) fyrir liðina í röð `LIDIR`. */
const BLAZEPOSE: readonly number[] = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

/** Liðir með lægri sýnileika en þetta teljast ekki hafa sést. */
export const LAGMARK_SYNILEIKA = 0.5;

/** Breytir MediaPipe-liðamótum í liðamót matcherans. MediaPipe gefur x sem hlutfall af
 * breidd og y af hæð, svo hnitin eru margfölduð með stærð myndarinnar: annars skekkjast
 * allar stefnur á mynd sem er ekki ferningur (9:16). */
export function fraMediapipe(
  landmarks: ReadonlyArray<{ x: number; y: number; visibility?: number }>,
  breidd: number,
  haed: number,
): GreindLidamot {
  return BLAZEPOSE.map((i) => {
    const lm = landmarks[i];
    if (!lm || !Number.isFinite(lm.x) || !Number.isFinite(lm.y)) return null;
    if (lm.visibility !== undefined && lm.visibility < LAGMARK_SYNILEIKA) return null;
    return [lm.x * breidd, lm.y * haed] as const;
  });
}

/** Til prófana og smámynda: pósa sem `GreindLidamot`. */
export function semGreind(lidir: Lidamot): GreindLidamot {
  return lidir.map((p) => [p[0], p[1]] as const);
}
