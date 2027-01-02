import { createContext, useContext } from "react";
import type { Allt, LidurRod, Tafla, Toflur } from "./lib/gagnalag";
import type { Verk } from "./lib/gerdir";
import type { Breyting } from "./lib/geymir";
import type { Gogn, Nidurstada } from "./lib/reikna";

export const FLIPAR = [
  { id: "yfirlit", heiti: "Yfirlit" },
  { id: "lidir", heiti: "Verkliðir" },
  { id: "efni", heiti: "Efnislisti" },
  { id: "birgjar", heiti: "Birgjar og verð", stutt: "Verð" },
  { id: "husid", heiti: "Húsið" },
  { id: "thrividd", heiti: "Þrívídd" },
] as const;
export type Flipi = (typeof FLIPAR)[number]["id"];

export interface Samhengi {
  lykill: string;
  idag: string;
  allt: Allt;
  verk: Verk;
  lidir: LidurRod[];
  gogn: Gogn;
  n: Nidurstada;
  /** Breytir strax á skjánum og vistar. Bregðist vistunin fer gamla gildið aftur í þann reit, boð koma upp og svarið er false. */
  breyta: <T extends Tafla>(t: T, id: string, b: Breyting<T>) => Promise<boolean>;
  baeta: <T extends Tafla>(t: T, rod: Partial<Toflur[T]>) => Promise<Toflur[T] | null>;
  /** Les allt aftur úr grunninum og skilar því sem stendur þar, eða því sem er á skjánum náist ekki samband. */
  endurlesa: () => Promise<Allt | null>;
  fara: (f: Flipi, hluti?: string) => void;
  /** Kaflinn sem opnast fyrst í Verkliðum. */
  hluti: string | null;
  /** Stutt boð neðst á skjánum. Með `villa` standa þau þar til þeim er lokað. */
  segja: (s: string, villa?: boolean) => void;
}
export const ApexcSamhengi = createContext<Samhengi | null>(null);
export function useApexc(): Samhengi {
  const s = useContext(ApexcSamhengi);
  if (!s) throw new Error("ApexcSamhengi vantar");
  return s;
}
