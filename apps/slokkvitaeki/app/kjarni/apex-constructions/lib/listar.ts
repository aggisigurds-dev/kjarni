import { eins } from "../hus3d/rumfraedi";
import type { Verk } from "./gerdir";

/** Listarnir sem standa á verkinu sjálfu: upplýsingar um húsið, það sem getur stöðvað verkið og tenglar. */
export type Listi = "hus" | "hindranir" | "tenglar";
/** Ein röð í lista. `fyrri` er röðin eins og hún var þegar hún var opnuð (null: ný röð) og `ny` eins og hún á að vera (null: tekin út). */
export interface Rodbreyting<K extends Listi = Listi> { listi: K; fyrri: Verk[K][number] | null; ny: Verk[K][number] | null }

/** Listinn með breytingunni. Röðin er fundin eftir innihaldi, aldrei númeri. Svarið er null þegar hún er ekki lengur til eins og hún var. */
export function breytaRod<T>(l: readonly T[], { fyrri, ny }: { fyrri: T | null; ny: T | null }): T[] | null {
  const til = ny !== null && l.some((x) => eins(x, ny)); // sama svar sent aftur
  if (fyrri === null) return til || ny === null ? [...l] : [...l, ny];
  const i = l.findIndex((x) => eins(x, fyrri));
  if (i < 0) return til ? [...l] : null;
  return l.flatMap((x, n) => (n !== i ? [x] : ny === null ? [] : [ny]));
}
