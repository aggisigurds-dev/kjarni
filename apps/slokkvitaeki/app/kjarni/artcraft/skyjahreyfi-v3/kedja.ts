/** Skýjahreyfi V3: áætlun fyrir sjálfvirka keðju af Wan 2.2-bútum.
 *
 * Hver bútur byrjar á síðasta ramma þess fyrri, svo fyrsti rammi hvers
 * framhaldsbúts er tvítekinn og klipptur af við sauminn. Hrein föll, prófuð
 * í node; flytur ekkert inn. */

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
  const vidbot = butLengd - 1 / fps;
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
  const vidbot = rammar / fps - 1 / fps;
  const vantar = Math.max(0, clampKedjuLengd(markSek) - komidSek);
  return Math.max(0, Math.min(KEDJA_MAX_BUTAR - fjoldiKominn, Math.ceil(vantar / vidbot - 1e-9)));
}

/** Lengd keðju úr mældum lengdum bútanna: hver framhaldsbútur missir tvítekna rammann. */
export function kedjuLengd(lengdir: readonly number[], fps: number): number {
  return lengdir.reduce((s, l) => s + l, 0) - Math.max(0, lengdir.length - 1) / fps;
}

/** Inn- og útpunktar hvers búts fyrir sauminn: framhaldsbútar sleppa tvítekna rammanum. */
export function saumaPunktar(fjoldi: number, fps: number): Array<{ inT: number; outT: number }> {
  return Array.from({ length: fjoldi }, (_, i) => ({
    inT: i === 0 ? 0 : 1 / fps,
    outT: Number.POSITIVE_INFINITY,
  }));
}
