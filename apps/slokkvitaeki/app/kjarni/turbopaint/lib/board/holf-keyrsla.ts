// Ein keyrsla hólfavélarinnar: í vinnuþræði, með framvindu og „Hætta við" sem stöðvar þráðinn strax. Fáist enginn þráður
// (gamall vafri, lokað umhverfi) er reiknað á aðalþræðinum og `hvar` segir frá því.

import { finnaHolf, type Holf, type HolfVeggur } from "./holf";

/** Aðeins það af Worker sem hér er notað — prófin setja sinn eigin. */
export type Thradur = Pick<Worker, "postMessage" | "terminate"> & {
  onmessage: ((e: MessageEvent) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
};

export type HolfSvar = { holf: Holf[]; hvar: "thradur" | "adalthradur" };

export type HolfKeyrsla = {
  /** null = hætt var við. */
  svar: Promise<HolfSvar | null>;
  haetta: () => void;
};

const nyrThradur = (): Thradur => new Worker(new URL("./holf-verk.ts", import.meta.url));

export function keyraHolf(
  veggir: HolfVeggur[],
  dpm: number,
  framvinda: (hlutfall: number) => void,
  thradur: () => Thradur = nyrThradur
): HolfKeyrsla {
  let haett = false;
  let ljuka: (s: HolfSvar | null) => void = () => {};
  let verk: Thradur | null = null;
  const svar = new Promise<HolfSvar | null>((res, rej) => {
    ljuka = res;
    const her = () => {
      // Einn rammi fyrst svo glugginn nái að birtast áður en aðalþráðurinn er upptekinn.
      setTimeout(() => {
        if (haett) return;
        try {
          res({ holf: finnaHolf(veggir, { dpm }), hvar: "adalthradur" });
        } catch (err) {
          rej(err);
        }
      }, 30);
    };
    try {
      verk = thradur();
    } catch {
      return her();
    }
    const w = verk;
    w.onmessage = (e: MessageEvent<{ framvinda?: number; holf?: Holf[]; villa?: string }>) => {
      if (haett) return;
      const d = e.data;
      if (d.framvinda != null) return framvinda(d.framvinda);
      w.terminate();
      if (d.villa) rej(new Error(d.villa));
      else res({ holf: d.holf ?? [], hvar: "thradur" });
    };
    w.onerror = () => {
      w.terminate();
      if (!haett) her();
    };
    w.postMessage({ veggir, dpm });
  });
  return {
    svar,
    haetta: () => {
      haett = true;
      verk?.terminate();
      ljuka(null);
    },
  };
}
