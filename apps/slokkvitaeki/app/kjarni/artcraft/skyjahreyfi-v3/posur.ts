/** Skýjahreyfi V3: pósugalleríið.
 *
 * Hver pósa er gagnafærsla: nafn, flokkur, liðamótapunktar og lýsing á ensku.
 * Punktarnir eru skrifaðir hér frá grunni (ekki teknir af ljósmyndum) og eru
 * bæði smámyndin í galleríinu (teiknuð beinagrind) og uppskriftin sem
 * `posuMatcher.ts` ber greinda manneskju saman við.
 *
 * Hnit: x til hægri, y niður, sama kvarði á báðum ásum (ekki hlutfall af
 * myndbreidd/-hæð). Staðsetning og stærð skipta ekki máli, aðeins lögunin.
 * „v“ er vinstri hlið manneskjunnar sjálfrar, „h“ hægri.
 *
 * Wan 2.2 tekur ekki beinagrind sem inntak. Pósan verður því að kyrrmynd af
 * sömu manneskju (sjá `posuMynd.ts`) sem er notuð sem lokarammi búts.
 *
 * Hrein gögn og hrein föll, prófuð í node; flytur aðeins inn tegundir. */

import type { Lidamot } from "./posuMatcher";

export const POSU_FLOKKAR = ["standandi", "sitjandi", "krjupandi", "liggjandi"] as const;
export type PosuFlokkur = (typeof POSU_FLOKKAR)[number];

export const FLOKKA_HEITI: Record<PosuFlokkur, string> = {
  standandi: "Standandi",
  sitjandi: "Sitjandi",
  krjupandi: "Krjúpandi",
  liggjandi: "Liggjandi",
};

export type Posa = {
  id: string;
  nafn: string;
  flokkur: PosuFlokkur;
  /** Lýsing á ensku sem fellur inn í setningu: „the person is now …“. */
  enska: string;
  lidir: Lidamot;
};

/** Styttir færslurnar hér að neðan: liðamótin í röð `LIDIR` (sjá posuMatcher.ts). */
function posa(id: string, nafn: string, flokkur: PosuFlokkur, enska: string, lidir: Lidamot): Posa {
  return { id, nafn, flokkur, enska, lidir };
}

export const POSUR: readonly Posa[] = [
  // ── Standandi ─────────────────────────────────────────────────────────
  posa("standandi-bein", "Bein staða", "standandi", "standing upright, facing the camera, arms relaxed at the sides", [
    [0.5, 0.08],
    [0.59, 0.2], [0.41, 0.2],
    [0.61, 0.36], [0.39, 0.36],
    [0.62, 0.5], [0.38, 0.5],
    [0.56, 0.5], [0.44, 0.5],
    [0.56, 0.72], [0.44, 0.72],
    [0.56, 0.93], [0.44, 0.93],
  ]),
  posa("standandi-hendur-a-mjodmum", "Hendur á mjöðmum", "standandi", "standing upright, facing the camera, both hands on the hips with elbows pointing out", [
    [0.5, 0.08],
    [0.59, 0.2], [0.41, 0.2],
    [0.72, 0.35], [0.28, 0.35],
    [0.58, 0.47], [0.42, 0.47],
    [0.56, 0.5], [0.44, 0.5],
    [0.57, 0.72], [0.43, 0.72],
    [0.58, 0.93], [0.42, 0.93],
  ]),
  posa("standandi-hendur-upp", "Hendur upp", "standandi", "standing upright, facing the camera, both arms raised straight above the head", [
    [0.5, 0.2],
    [0.59, 0.3], [0.41, 0.3],
    [0.63, 0.15], [0.37, 0.15],
    [0.6, 0.01], [0.4, 0.01],
    [0.56, 0.58], [0.44, 0.58],
    [0.56, 0.79], [0.44, 0.79],
    [0.56, 0.99], [0.44, 0.99],
  ]),
  posa("standandi-armar-ut", "Armar út til hliða", "standandi", "standing upright, facing the camera, both arms stretched straight out to the sides at shoulder height", [
    [0.5, 0.08],
    [0.59, 0.2], [0.41, 0.2],
    [0.75, 0.2], [0.25, 0.2],
    [0.89, 0.2], [0.11, 0.2],
    [0.56, 0.5], [0.44, 0.5],
    [0.56, 0.72], [0.44, 0.72],
    [0.56, 0.93], [0.44, 0.93],
  ]),
  posa("standandi-krosslagdir-armar", "Krosslagðir armar", "standandi", "standing upright, facing the camera, arms crossed over the chest", [
    [0.5, 0.08],
    [0.59, 0.2], [0.41, 0.2],
    [0.62, 0.35], [0.38, 0.35],
    [0.45, 0.33], [0.55, 0.33],
    [0.56, 0.5], [0.44, 0.5],
    [0.56, 0.72], [0.44, 0.72],
    [0.56, 0.93], [0.44, 0.93],
  ]),
  posa("standandi-thungi-a-odrum-faeti", "Þungi á öðrum fæti", "standandi", "standing with the weight on one leg and the hip pushed out to the side, one hand on the hip, the other arm hanging relaxed", [
    [0.47, 0.08],
    [0.57, 0.21], [0.39, 0.19],
    [0.7, 0.35], [0.36, 0.35],
    [0.6, 0.46], [0.35, 0.49],
    [0.59, 0.49], [0.47, 0.51],
    [0.57, 0.72], [0.4, 0.71],
    [0.55, 0.93], [0.34, 0.92],
  ]),
  posa("standandi-veifar", "Veifar", "standandi", "standing upright, facing the camera, one arm raised high waving, the other arm relaxed at the side", [
    [0.5, 0.12],
    [0.59, 0.24], [0.41, 0.24],
    [0.68, 0.12], [0.39, 0.4],
    [0.72, -0.02], [0.38, 0.54],
    [0.56, 0.54], [0.44, 0.54],
    [0.56, 0.75], [0.44, 0.75],
    [0.56, 0.96], [0.44, 0.96],
  ]),
  posa("ganga", "Á göngu", "standandi", "walking mid-stride seen from the side, one leg forward and one back, arms swinging naturally", [
    [0.52, 0.08],
    [0.51, 0.2], [0.49, 0.2],
    [0.44, 0.35], [0.57, 0.35],
    [0.4, 0.48], [0.65, 0.46],
    [0.51, 0.5], [0.49, 0.5],
    [0.6, 0.7], [0.44, 0.71],
    [0.68, 0.9], [0.32, 0.88],
  ]),
  posa("hallar-ser-fram", "Hallar sér fram", "standandi", "seen from the side, bending forward at the hips with a straight back and legs, hands resting on the knees", [
    [0.78, 0.36],
    [0.67, 0.38], [0.65, 0.38],
    [0.66, 0.54], [0.64, 0.54],
    [0.56, 0.67], [0.54, 0.67],
    [0.41, 0.48], [0.39, 0.48],
    [0.48, 0.7], [0.46, 0.7],
    [0.46, 0.93], [0.44, 0.93],
  ]),

  // ── Sitjandi ──────────────────────────────────────────────────────────
  posa("sitjandi-a-stol", "Situr á stól", "sitjandi", "sitting upright on a chair seen from the side, thighs horizontal, feet flat on the floor, hands resting on the thighs", [
    [0.43, 0.12],
    [0.43, 0.25], [0.41, 0.25],
    [0.46, 0.41], [0.44, 0.41],
    [0.59, 0.51], [0.57, 0.51],
    [0.43, 0.55], [0.41, 0.55],
    [0.65, 0.55], [0.63, 0.55],
    [0.65, 0.79], [0.63, 0.79],
  ]),
  posa("sitjandi-krosslagdir-faetur", "Krosslagðir fætur á gólfi", "sitjandi", "sitting cross-legged on the floor, facing the camera, back straight, hands resting on the knees", [
    [0.5, 0.28],
    [0.59, 0.4], [0.41, 0.4],
    [0.67, 0.56], [0.33, 0.56],
    [0.72, 0.7], [0.28, 0.7],
    [0.57, 0.7], [0.43, 0.7],
    [0.74, 0.75], [0.26, 0.75],
    [0.42, 0.81], [0.58, 0.81],
  ]),
  posa("sitjandi-faetur-beinir", "Situr með beina fætur", "sitjandi", "sitting on the floor seen from the side, legs stretched straight out in front, leaning back slightly on both hands placed behind the body", [
    [0.33, 0.35],
    [0.35, 0.47], [0.33, 0.47],
    [0.27, 0.61], [0.25, 0.61],
    [0.23, 0.76], [0.21, 0.76],
    [0.41, 0.75], [0.39, 0.75],
    [0.63, 0.76], [0.61, 0.76],
    [0.85, 0.77], [0.83, 0.77],
  ]),
  posa("sitjandi-hne-ad-bringu", "Hné að bringu", "sitjandi", "sitting on the floor seen from the side, knees pulled up to the chest, arms wrapped around the shins", [
    [0.44, 0.33],
    [0.41, 0.45], [0.39, 0.45],
    [0.5, 0.58], [0.48, 0.58],
    [0.6, 0.62], [0.58, 0.62],
    [0.41, 0.75], [0.39, 0.75],
    [0.57, 0.52], [0.55, 0.52],
    [0.63, 0.78], [0.61, 0.78],
  ]),
  posa("sitjandi-til-hlidar", "Situr til hliðar", "sitjandi", "sitting on the floor with both legs folded to one side, leaning on one straight arm, the other hand resting on the thigh", [
    [0.46, 0.28],
    [0.55, 0.4], [0.39, 0.42],
    [0.6, 0.54], [0.33, 0.58],
    [0.64, 0.66], [0.3, 0.76],
    [0.56, 0.72], [0.46, 0.74],
    [0.74, 0.7], [0.72, 0.78],
    [0.88, 0.8], [0.86, 0.84],
  ]),

  // ── Krjúpandi ─────────────────────────────────────────────────────────
  posa("krjupandi-upprett", "Krýpur upprétt", "krjupandi", "kneeling on both knees, facing the camera, torso and thighs upright, arms relaxed at the sides", [
    [0.5, 0.22],
    [0.59, 0.34], [0.41, 0.34],
    [0.61, 0.5], [0.39, 0.5],
    [0.62, 0.64], [0.38, 0.64],
    [0.56, 0.64], [0.44, 0.64],
    [0.57, 0.86], [0.43, 0.86],
    [0.57, 0.91], [0.43, 0.91],
  ]),
  posa("krjupandi-a-odru-hne", "Krýpur á öðru hné", "krjupandi", "kneeling on one knee seen from the side, the other foot flat on the floor in front, torso upright, one hand resting on the raised knee", [
    [0.46, 0.12],
    [0.46, 0.24], [0.44, 0.24],
    [0.53, 0.4], [0.43, 0.4],
    [0.63, 0.5], [0.42, 0.54],
    [0.46, 0.52], [0.44, 0.52],
    [0.67, 0.54], [0.46, 0.78],
    [0.67, 0.78], [0.25, 0.78],
  ]),
  posa("krjupandi-a-haelum", "Situr á hælum", "krjupandi", "kneeling and sitting back on the heels seen from the side, back straight, hands resting on the thighs", [
    [0.44, 0.26],
    [0.44, 0.38], [0.42, 0.38],
    [0.47, 0.54], [0.45, 0.54],
    [0.56, 0.65], [0.54, 0.65],
    [0.43, 0.68], [0.41, 0.68],
    [0.64, 0.79], [0.62, 0.79],
    [0.4, 0.8], [0.38, 0.8],
  ]),
  posa("a-fjorum-fotum", "Á fjórum fótum", "krjupandi", "on hands and knees seen from the side, back flat and horizontal, arms straight under the shoulders, knees under the hips", [
    [0.81, 0.46],
    [0.69, 0.5], [0.67, 0.5],
    [0.69, 0.65], [0.67, 0.65],
    [0.69, 0.8], [0.67, 0.8],
    [0.37, 0.5], [0.35, 0.5],
    [0.37, 0.8], [0.35, 0.8],
    [0.15, 0.8], [0.13, 0.8],
  ]),
  posa("a-haekjum-ser", "Á hækjum sér", "krjupandi", "in a deep squat facing the camera, knees apart, feet flat on the floor, forearms resting on the knees", [
    [0.5, 0.26],
    [0.59, 0.38], [0.41, 0.38],
    [0.66, 0.53], [0.34, 0.53],
    [0.6, 0.63], [0.4, 0.63],
    [0.57, 0.64], [0.43, 0.64],
    [0.71, 0.66], [0.29, 0.66],
    [0.62, 0.89], [0.38, 0.89],
  ]),

  // ── Liggjandi ─────────────────────────────────────────────────────────
  posa("liggjandi-a-baki", "Liggur á bakinu", "liggjandi", "lying flat on the back seen from the side, legs straight, arms resting along the body", [
    [0.1, 0.69],
    [0.22, 0.71], [0.22, 0.73],
    [0.37, 0.73], [0.37, 0.75],
    [0.51, 0.74], [0.51, 0.76],
    [0.52, 0.71], [0.52, 0.73],
    [0.73, 0.71], [0.73, 0.73],
    [0.93, 0.72], [0.93, 0.74],
  ]),
  posa("liggjandi-a-baki-hne-upp", "Liggur á bakinu, hné upp", "liggjandi", "lying on the back seen from the side, knees bent and pointing up, feet flat on the floor, arms resting along the body", [
    [0.1, 0.69],
    [0.22, 0.71], [0.22, 0.73],
    [0.37, 0.73], [0.37, 0.75],
    [0.51, 0.74], [0.51, 0.76],
    [0.52, 0.71], [0.52, 0.73],
    [0.67, 0.52], [0.69, 0.54],
    [0.8, 0.72], [0.82, 0.74],
  ]),
  posa("liggjandi-a-hlid", "Liggur á hlið", "liggjandi", "lying on one side facing the camera, propped up on one elbow with the head resting on the hand, the other hand on the hip, legs extended", [
    [0.2, 0.52],
    [0.27, 0.6], [0.26, 0.64],
    [0.39, 0.58], [0.16, 0.73],
    [0.5, 0.64], [0.18, 0.56],
    [0.52, 0.66], [0.52, 0.71],
    [0.72, 0.66], [0.72, 0.7],
    [0.9, 0.72], [0.9, 0.75],
  ]),
  posa("liggjandi-a-maga", "Liggur á maganum", "liggjandi", "lying on the stomach seen from the side, propped up on the forearms with the chest lifted, lower legs bent up in the air", [
    [0.2, 0.42],
    [0.27, 0.54], [0.25, 0.54],
    [0.23, 0.72], [0.21, 0.72],
    [0.11, 0.72], [0.09, 0.72],
    [0.54, 0.7], [0.52, 0.7],
    [0.76, 0.72], [0.74, 0.72],
    [0.83, 0.51], [0.81, 0.51],
  ]),
];

const POSUR_EFTIR_ID = new Map(POSUR.map((p) => [p.id, p]));

export function finnaPosu(id: string): Posa | undefined {
  return POSUR_EFTIR_ID.get(id);
}

/** Þak á lengd pósuraðar: ein pósa er einn bútur og hver bútur er greitt kall. */
export const POSUROD_MAX = 12;

/** Röðin sem má nota: aðeins pósur sem eru til í galleríinu, upp að þakinu.
 * Sama pósa má koma oftar en einu sinni, en ekki tvisvar í röð (engin hreyfing á milli). */
export function gildPosurod(rod: unknown): string[] {
  if (!Array.isArray(rod)) return [];
  const ut: string[] = [];
  for (const id of rod) {
    if (typeof id !== "string" || !POSUR_EFTIR_ID.has(id)) continue;
    if (ut[ut.length - 1] === id) continue;
    ut.push(id);
    if (ut.length >= POSUROD_MAX) break;
  }
  return ut;
}

/** Pósan sem bútur númer `butur` (frá 0) endar í: bútur i endar í i-tu pósu raðarinnar.
 * Bútar umfram röðina fá enga pósu og eru teiknaðir frjálst eins og áður. */
export function posaFyrirBut(rod: readonly string[], butur: number): Posa | null {
  if (!Number.isInteger(butur) || butur < 0 || butur >= rod.length) return null;
  return POSUR_EFTIR_ID.get(rod[butur]) ?? null;
}

/** Lýsing búts sem endar í pósu: hreyfilýsing notandans (má vera tóm) og svo pósan,
 * svo Wan viti hvert hreyfingin stefnir en ekki aðeins hvar hún endar. */
export function lysingMedPosu(lysing: string, p: Posa): string {
  const grunnur = lysing.trim().replace(/[.\s]+$/, "");
  const endir = `The person moves smoothly and naturally into a new pose and ends ${p.enska}.`;
  return grunnur ? `${grunnur}. ${endir}` : endir;
}

/** Fyrirmælin til myndbreytingarlíkansins sem býr til kyrrmyndina af pósunni. */
export function fyrirmaeliFyrirPosu(p: Posa): string {
  return `Change only the pose of the person: the person is now ${p.enska}`;
}

/** Ferhyrningurinn utan um liðamótin, til að miðja smámynd. */
export function umgjord(lidir: Lidamot): { x: number; y: number; breidd: number; haed: number } {
  let x0 = Number.POSITIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (const [x, y] of lidir) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x: x0, y: y0, breidd: x1 - x0, haed: y1 - y0 };
}
