// Mælistikurnar inni í rýmunum: sjást þær (stilling á tækinu, ekki á borðinu) og hvaða stiku er verið að leiðrétta.

import { create } from "zustand";
import type { StikaIBordi } from "./veggur-ad-mali";

const LYKILL = "turbopaint:maelistikur";

export type StikuLeidretting = StikaIBordi & {
  /** Rýmið sem stikan er í. */
  rymiId: string;
  /** Lengd stikunnar í borðdílum. */
  px: number;
  /** Talan sem stendur á stikunni núna, í metrum („3,20"). */
  nu: string;
};

/** „3,2" eða „3200" (100 og yfir eru millimetrar, byggingavenja) → metrar. Null ef talan er ekki jákvæð. */
export function lesaMetra(texti: string): number | null {
  const n = Number(texti.trim().replace(/\s*m{1,2}$/i, "").replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  return n >= 100 ? n / 1000 : n;
}

type Stada = {
  synilegar: boolean;
  setjaSynilegar: (v: boolean) => void;
  /** Les stillingu tækisins. Kallað eftir hleðslu svo þjóns-teikningin og vafrinn byrji eins. */
  lesa: () => void;
  leidretting: StikuLeidretting | null;
  leidretta: (l: StikuLeidretting | null) => void;
};

export const useMaelistikur = create<Stada>((set) => ({
  synilegar: true,
  setjaSynilegar: (synilegar) => {
    set({ synilegar });
    try {
      window.localStorage.setItem(LYKILL, synilegar ? "1" : "0");
    } catch {
      /* lokuð geymsla: stillingin lifir þá bara lotuna */
    }
  },
  lesa: () => {
    try {
      set({ synilegar: window.localStorage.getItem(LYKILL) !== "0" });
    } catch {
      /* sjálfgefið: sýnilegar */
    }
  },
  leidretting: null,
  leidretta: (leidretting) => set({ leidretting }),
}));
