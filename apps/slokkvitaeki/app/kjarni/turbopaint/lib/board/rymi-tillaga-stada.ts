// Staða „Finna rými": tillagan lifir UTAN borðsins (ekki vistuð, ekki í Afturkalla) þar til hún er samþykkt.

import { create } from "zustand";
import { teikningTilGreiningar, veggirTeikningar } from "./greining-teikning";
import { veggirTilHolfa } from "./holf";
import { keyraHolf, type HolfKeyrsla, type HolfSvar } from "./holf-keyrsla";
import { newId } from "./ids";
import { LAYER_ALMENNT } from "./layers";
import { fingrafar, flokkaHolf, rymiUrTillogu, samtalsTillogu, umfang, type TillaguHolf } from "./rymi-tillaga";
import { useBoardStore } from "./store";
import type { ImageObject } from "./types";
import { useVeggjaRitill } from "./veggja-ritill-stada";

export type Stig = "lokad" | "vantar-kvarda" | "engir-veggir" | "reiknar" | "tillaga" | "villa";

type Stada = {
  stig: Stig;
  planId: string | null;
  framvinda: number;
  villa: string;
  holf: TillaguHolf[];
  sleppt: number;
  thegar: number;
  umfang: { b: number; h: number } | null;
  /** Borðið eins og það var þegar reiknað var; annað nú = tillagan er úrelt. */
  far: string;
  /** Hvar og hve lengi var reiknað (próf og bilanaleit). */
  hvar: HolfSvar["hvar"] | null;
  ms: number;
};

const TOMT: Stada = {
  stig: "lokad",
  planId: null,
  framvinda: 0,
  villa: "",
  holf: [],
  sleppt: 0,
  thegar: 0,
  umfang: null,
  far: "",
  hvar: null,
  ms: 0,
};

export const useRymiTillaga = create<Stada>(() => TOMT);

let keyrsla: HolfKeyrsla | null = null;

const planMed = (id: string | null): ImageObject | null =>
  useBoardStore.getState().objects.find((o): o is ImageObject => o.id === id && o.type === "image") ?? null;

/** Sama skilyrði og Magntaflan. Ágiskun um A1 í 1:100 (kvardiTeikningar) er ALDREI notuð hér: hún gaf tvöfalda
 * fermetra á teikningu sem reyndist A2. */
export const stilltKvardi = (dilar: number | null | undefined): number | null => (dilar && dilar > 0 ? dilar : null);

export function nuverandiFar(planId: string | null): string {
  const st = useBoardStore.getState();
  const plan = planMed(planId);
  return plan ? fingrafar(st.objects, plan, veggirTeikningar(st.objects, plan), stilltKvardi(st.pixelsPerMeter)) : "";
}

/** Byrjar leitina. „upptekinn" = fyrri leit stendur enn (engin ný byrjar), „engin-teikning" = ekki ljóst á hverju á að vinna. */
export async function finnaRymi(planId?: string | null): Promise<"upptekinn" | "engin-teikning" | "ok"> {
  if (keyrsla) return "upptekinn";
  const fyrst = useBoardStore.getState();
  const plan = planMed(planId ?? null) ?? teikningTilGreiningar(fyrst.objects, fyrst.selectedIds);
  if (!plan) return "engin-teikning";
  // Ritillinn tekur annars við smellunum á hólfin, og hálfteiknað rými verður að lokast svo það teljist með.
  if (useVeggjaRitill.getState().virkur) useVeggjaRitill.getState().slokkva();
  fyrst.setTool("hand");

  const st = useBoardStore.getState();
  const dpm = stilltKvardi(st.pixelsPerMeter);
  const grunnur = { ...TOMT, planId: plan.id };
  if (!dpm) {
    useRymiTillaga.setState({ ...grunnur, stig: "vantar-kvarda" });
    return "ok";
  }
  const veggir = veggirTeikningar(st.objects, plan);
  if (!veggir.length) {
    useRymiTillaga.setState({ ...grunnur, stig: "engir-veggir" });
    return "ok";
  }
  const far = nuverandiFar(plan.id);
  const t0 = performance.now();
  useRymiTillaga.setState({ ...grunnur, stig: "reiknar", far });
  const thessi = keyraHolf(veggirTilHolfa(veggir), dpm, (framvinda) => {
    if (keyrsla === thessi) useRymiTillaga.setState({ framvinda });
  });
  keyrsla = thessi;
  try {
    const svar = await thessi.svar;
    if (keyrsla !== thessi || !svar) return "ok";
    useRymiTillaga.setState({
      stig: "tillaga",
      ...flokkaHolf(svar.holf, useBoardStore.getState().objects, dpm),
      umfang: umfang(svar.holf, dpm),
      hvar: svar.hvar,
      ms: Math.round(performance.now() - t0),
    });
  } catch (err) {
    if (keyrsla === thessi) useRymiTillaga.setState({ stig: "villa", villa: err instanceof Error ? err.message : "óþekkt villa" });
  } finally {
    if (keyrsla === thessi) keyrsla = null;
  }
  return "ok";
}

/** „Hætta við": stöðvar útreikninginn og hendir tillögunni. Borðið er ósnert. */
export function haettaVidRymi() {
  const k = keyrsla;
  keyrsla = null;
  k?.haetta();
  useRymiTillaga.setState(TOMT);
}

export function vixlaHolfi(nr: number) {
  const { stig, holf } = useRymiTillaga.getState();
  if (stig === "tillaga") useRymiTillaga.setState({ holf: holf.map((h, i) => (i === nr ? { ...h, med: !h.med } : h)) });
}

export function veljaOllHolf(med: boolean) {
  useRymiTillaga.setState({ holf: useRymiTillaga.getState().holf.map((h) => ({ ...h, med })) });
}

/** Setur valin hólf á borðið sem rými í EINU Afturkalla-skrefi. null = ekkert valið eða borðið hefur breyst síðan. */
export function samthykkjaRymi(): { fjoldi: number; m2: number } | null {
  const t = useRymiTillaga.getState();
  if (t.stig !== "tillaga" || nuverandiFar(t.planId) !== t.far) return null;
  const alls = samtalsTillogu(t.holf);
  if (!alls.fjoldi) return null;
  const st = useBoardStore.getState();
  // Rými á földu eða læstu lagi sæjust hvorki né yrðu leiðrétt.
  const lag = st.layers.find((l) => l.id === LAYER_ALMENNT);
  if (lag && !lag.visible) st.toggleLayerVisible(LAYER_ALMENNT);
  if (lag?.locked) st.toggleLayerLocked(LAYER_ALMENNT);
  const { burt, inn } = rymiUrTillogu(t.holf, st.objects, st.roomStyle, LAYER_ALMENNT, newId);
  useBoardStore.getState().skiptaRymum(burt, inn);
  useRymiTillaga.setState(TOMT);
  return { fjoldi: alls.fjoldi, m2: alls.m2 };
}
