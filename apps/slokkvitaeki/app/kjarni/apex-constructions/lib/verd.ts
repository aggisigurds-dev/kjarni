// Verð: hvað kostar ein sölueining, hvað kostar ein eining efnis og hver er ódýrastur í það magn sem vantar.
import type { Birgir, Verd } from "./gerdir";

/** Aukastafavilla má ekki kaupa heila plötu í viðbót: 324 / 3,24 er 100, ekki 101. */
const EPS = 1e-6;

export interface GildandiVerd {
  verd: number;
  adferd: "serverd" | "afslattur" | "listaverd";
}

/** Sérverð sé það í gildi, annars listaverð að frádregnum afslætti birgja. Aldrei bæði. null = verð vantar. */
export function gildandiVerd(v: Verd, birgir: Birgir | undefined, idag: string): GildandiVerd | null {
  if (v.serverd != null && v.serverd > 0 && (!v.serverd_til || v.serverd_til >= idag)) return { verd: v.serverd, adferd: "serverd" };
  if (v.listaverd == null || v.listaverd <= 0) return null;
  const a = Math.min(100, Math.max(0, birgir?.afslattur ?? 0));
  return a > 0 ? { verd: v.listaverd * (1 - a / 100), adferd: "afslattur" } : { verd: v.listaverd, adferd: "listaverd" };
}

export function serverdUtrunnid(v: Verd, idag: string): boolean {
  return v.serverd != null && !!v.serverd_til && v.serverd_til < idag;
}

/** Fjöldi sölueininga fyrir `magn` einingar efnis, alltaf heilar. */
export function fjoldiPakka(magn: number, pakkning: number): number {
  if (!(magn > 0) || !(pakkning > 0)) return 0;
  return Math.ceil(magn / pakkning - EPS);
}

export interface Tilbod {
  v: Verd;
  birgir: Birgir | undefined;
  gildandi: GildandiVerd | null;
  /** Verð á eina einingu efnis (m², m, kg …), án VSK. */
  einingarverd: number | null;
  pakkar: number;
  /** Kostnaður við að kaupa allt magnið, án VSK. */
  alls: number | null;
}

/** Öll verð á efni, ódýrast fyrst miðað við magnið sem vantar. Verðlaus fara aftast. */
export function rada(verd: Verd[], birgjar: Map<string, Birgir>, magn: number, idag: string): Tilbod[] {
  return verd
    .map((v): Tilbod => {
      const birgir = birgjar.get(v.birgir_id), gildandi = gildandiVerd(v, birgir, idag), pakkar = fjoldiPakka(magn, v.pakkning);
      const ok = gildandi && v.pakkning > 0;
      return { v, birgir, gildandi, einingarverd: ok ? gildandi.verd / v.pakkning : null, pakkar, alls: ok ? gildandi.verd * pakkar : null };
    })
    .sort((a, b) => {
      if (a.alls == null || b.alls == null) return Number(a.alls == null) - Number(b.alls == null);
      return a.alls - b.alls || (a.einingarverd ?? 0) - (b.einingarverd ?? 0);
    });
}

/** Valið verð: fastvalið sé það til og hafi verð, annars það ódýrasta. */
export function valid(tilbod: Tilbod[], fastvalid: string | undefined): Tilbod | null {
  const f = fastvalid ? tilbod.find((t) => t.v.id === fastvalid) : undefined;
  if (f?.alls != null) return f;
  return tilbod[0]?.alls != null ? tilbod[0] : null;
}
