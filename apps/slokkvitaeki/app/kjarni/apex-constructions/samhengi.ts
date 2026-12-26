import { createContext, useContext } from "react";
import type { Allt, LidurRod, Tafla, Toflur } from "./lib/gagnalag";
import type { Verk } from "./lib/gerdir";
import type { Gogn, Nidurstada } from "./lib/reikna";

export const FLIPAR = [
  { id: "yfirlit", heiti: "Yfirlit" },
  { id: "lidir", heiti: "Verkliðir" },
  { id: "efni", heiti: "Efnislisti" },
  { id: "birgjar", heiti: "Birgjar og verð", stutt: "Verð" },
  { id: "husid", heiti: "Húsið" },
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
  /** Breytir strax á skjánum og vistar; bilar vistunin fer gamla talan aftur inn. */
  breyta: <T extends Tafla>(t: T, id: string, b: Partial<Toflur[T]> & { eytt?: boolean }) => Promise<boolean>;
  baeta: <T extends Tafla>(t: T, rod: Partial<Toflur[T]>) => Promise<Toflur[T] | null>;
  fara: (f: Flipi, hluti?: string) => void;
  /** Kaflinn sem opnast fyrst í Verkliðum. */
  hluti: string | null;
  segja: (s: string) => void;
}
export const ApexcSamhengi = createContext<Samhengi | null>(null);
export function useApexc(): Samhengi {
  const s = useContext(ApexcSamhengi);
  if (!s) throw new Error("ApexcSamhengi vantar");
  return s;
}
