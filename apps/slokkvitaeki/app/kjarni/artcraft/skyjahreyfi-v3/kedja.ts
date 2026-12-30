/** Skýjahreyfi V3: áætlun fyrir sjálfvirka keðju af Wan 2.2-bútum.
 *
 * Hver bútur byrjar á ramma úr þeim fyrri og bútarnir eru skeyttir saman án
 * endurþjöppunar, svo hver bútur leggur til fulla lengd sína (sjá
 * video/taplausSaumur.ts). Hrein föll, prófuð í node; flytur ekkert inn. */

export const KEDJA_MIN_SEK = 5;
export const KEDJA_MAX_SEK = 60;
/** Þak á fjölda búta: hver bútur er greitt kall. */
export const KEDJA_MAX_BUTAR = 12;

export type KedjuAaetlun = {
  /** Fjöldi búta (greiddra kalla). */
  butar: number;
  /** Lengd eins búts í sekúndum. */
  butLengd: number;
  /** Lengd saumaða myndbandsins í sekúndum. */
  heildarLengd: number;
};

export function clampKedjuLengd(sek: number): number {
  if (!Number.isFinite(sek)) return 15;
  return Math.min(KEDJA_MAX_SEK, Math.max(KEDJA_MIN_SEK, Math.round(sek)));
}

/** Hve marga búta þarf til að ná `markSek`. Síðasti búturinn er ekki styttur,
 * svo heildarlengdin er oftast aðeins yfir markinu. */
export function kedjuAaetlun(markSek: number, rammar: number, fps: number): KedjuAaetlun {
  const butLengd = rammar / fps;
  const vidbot = butLengd;
  const mark = clampKedjuLengd(markSek);
  const umfram = Math.max(0, mark - butLengd);
  // 1e-9: 10 sek mark með 5,0 sek bútum má ekki velta upp í þriðja bút á flotvillu.
  const butar = Math.min(KEDJA_MAX_BUTAR, 1 + Math.ceil(umfram / vidbot - 1e-9));
  return { butar, butLengd, heildarLengd: butLengd + (butar - 1) * vidbot };
}

/** Hve marga búta vantar enn þegar `komidSek` eru þegar til. Lengd þess sem til er
 * er mæld á bútunum sjálfum, því þeir geta verið úr annarri vél en nú er valin. */
export function butarEftir(markSek: number, komidSek: number, fjoldiKominn: number, rammar: number, fps: number): number {
  if (fjoldiKominn <= 0) return kedjuAaetlun(markSek, rammar, fps).butar;
  const vidbot = rammar / fps;
  const vantar = Math.max(0, clampKedjuLengd(markSek) - komidSek);
  return Math.max(0, Math.min(KEDJA_MAX_BUTAR - fjoldiKominn, Math.ceil(vantar / vidbot - 1e-9)));
}

/** Lengd keðju úr mældum lengdum bútanna (hver þegar styttur að sínum klippipunkti). */
export function kedjuLengd(lengdir: readonly number[]): number {
  return lengdir.reduce((s, l) => s + l, 0);
}

/** Inn- og útpunktar fyrir upptökusauminn (varaleið): þar má sleppa tvítekna rammanum. */
export function saumaPunktar(fjoldi: number, fps: number): Array<{ inT: number; outT: number }> {
  return Array.from({ length: fjoldi }, (_, i) => ({
    inT: i === 0 ? 0 : 1 / fps,
    outT: Number.POSITIVE_INFINITY,
  }));
}

/** Fjöldi lýsingareita í V3. */
export const LYSINGAR_FJOLDI = 6;

/** Röðin sem má nota: aðeins vísar á reiti sem eru til og hafa texta. Sami reitur má koma oftar en einu sinni. */
export function gildRod(rod: readonly number[], lysingar: readonly string[]): number[] {
  return rod.filter((i) => Number.isInteger(i) && i >= 0 && i < lysingar.length && lysingar[i].trim() !== "");
}

/** Hvaða lýsingu (vísir í reitina) bútur númer `butur` (frá 0) af `alls` fær.
 * Röðinni er skipt í jafna kafla: 3 lýsingar á 6 búta gefa 2 búta hverri. Séu bútarnir
 * færri en lýsingarnar komast aðeins þær fyrstu að. Skilar -1 þegar röðin er tóm. */
export function lysingFyrirBut(rod: readonly number[], butur: number, alls: number): number {
  const n = rod.length;
  if (n === 0) return -1;
  const saeti = alls <= n ? butur : Math.floor((butur * n) / alls);
  return rod[Math.max(0, Math.min(n - 1, saeti))];
}

/** Lengdarmark (heilar sek) sem gefur nákvæmlega `fjoldi` búta, eða eins nálægt og þakið leyfir. */
export function markFyrirButa(fjoldi: number, rammar: number, fps: number): number {
  const n = Math.max(1, Math.min(KEDJA_MAX_BUTAR, Math.floor(fjoldi)));
  return clampKedjuLengd(Math.floor((n * rammar) / fps));
}

/** Hve lengi rammi sem sendur var í Myndvinnslu má koma til baka sem framhald keðjunnar. */
export const BREYTING_GILDIR_MS = 6 * 60 * 60 * 1000;

/** Minnismiði um ramma sem var sendur í Myndvinnslu til að laga og teikna áfram frá. */
export type Breyting = { butur: number; outT: number };

/** Les minnismiðann og skilar honum aðeins ef hann á við keðjuna sem er opin: sami
 * vistunarstimpill, búturinn til og miðinn ekki orðinn gamall. Annars er mynd sem kemur
 * úr Myndvinnslu venjuleg upphafsmynd. */
export function gildBreyting(raw: unknown, fjoldiButa: number, kedja: number | null, nu: number): Breyting | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { butur?: unknown; outT?: unknown; kedja?: unknown; timi?: unknown };
  if (typeof r.butur !== "number" || !Number.isInteger(r.butur) || r.butur < 0 || r.butur >= fjoldiButa) return null;
  if (typeof r.outT !== "number" || !Number.isFinite(r.outT) || r.outT < 0) return null;
  if (kedja == null || r.kedja !== kedja) return null;
  if (typeof r.timi !== "number" || nu < r.timi || nu - r.timi > BREYTING_GILDIR_MS) return null;
  return { butur: r.butur, outT: r.outT };
}
