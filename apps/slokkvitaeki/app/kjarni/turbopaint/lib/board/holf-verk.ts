// Vinnuþráður hólfavélarinnar (holf.ts): stór hæð er milljónir reita og má ekki frysta teikninguna á meðan.

import { finnaHolf, type HolfVeggur } from "./holf";

export type HolfBeidni = { veggir: HolfVeggur[]; dpm: number };

const svid = self as unknown as {
  onmessage: ((e: MessageEvent<HolfBeidni>) => void) | null;
  postMessage: (m: unknown) => void;
};

svid.onmessage = (e) => {
  try {
    const holf = finnaHolf(e.data.veggir, { dpm: e.data.dpm }, (framvinda) => svid.postMessage({ framvinda }));
    svid.postMessage({ holf });
  } catch (err) {
    svid.postMessage({ villa: err instanceof Error ? err.message : String(err) });
  }
};
