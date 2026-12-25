// Vinnustaða hamsins „Hús og breytingar": hvað er verið að teikna og hvort þrívíddin er opin. Hlutirnir sjálfir eru á
// borðinu (husgerd.ts). Notandinn velur t.d. „+ Milliloft", dregur kassa með venjulega tólinu, og næsti hluti sem verður
// til fær gerðina, nafnið og litinn. Áskriftin er á borðinu sjálfu en ekki í spjaldinu, því í síma lokast spjaldið um
// leið og byrjað er að teikna.

import { create } from "zustand";
import { ALAG_REGLUR, EI_LITIR, HUS_UTLIT, lesaHusid, type HusGerd, type HusHlutur } from "./husgerd";
import { useBoardStore } from "./store";
import type { BoardObject, Tool } from "./types";

/** Leiðbeiningin sem stendur í spjaldinu, og sem skilaboð í síma þar sem spjaldið víkur fyrir teikningunni. */
export const LEIDBEINING: Record<HusGerd, string> = {
  hus: "Dragðu kassa utan um útveggi hússins.",
  holf: "Smelltu á hvert horn rýmisins og svo aftur á það fyrsta.",
  milliloft: "Dragðu kassa þar sem milliloftið á að vera.",
  haed: "Dragðu kassa þar sem efri hæðin liggur yfir rýminu.",
  veggur: "Dragðu línu eftir veggnum.",
  op: "Dragðu línu þvert yfir hurðaropið.",
};

interface Stada {
  /** Gerðin sem næsti teiknaði hlutur fær. null = ekkert í teikningu. */
  bida: HusGerd | null;
  /** Auðkenni síðasta hlutar sem varð til í hamnum — í síma opnast spjaldið þá aftur svo hæðirnar verði skráðar. */
  sidasti: string | null;
  thrividd: boolean;
  setThrividd: (v: boolean) => void;
}
export const useHusgerd = create<Stada>((set) => ({
  bida: null,
  sidasti: null,
  thrividd: false,
  setThrividd: (thrividd) => set({ thrividd }),
}));

const TOL: Record<HusGerd, Tool> = { hus: "rect", holf: "roomPoly", milliloft: "rect", haed: "rect", veggur: "line", op: "line" };

/** Upphafsgildi: algeng skemma. Notandinn les réttu tölurnar af sniði teikningarinnar og skrifar þær yfir. */
export function upphafsgildi(gerd: HusGerd): HusHlutur {
  switch (gerd) {
    case "hus":
      return { gerd: "hus", vegghaed: 5, maenir: 6, thak: 0.3, bitar: null };
    case "holf":
      return { gerd: "holf", alag: "medal" };
    case "milliloft":
      return { gerd: "loft", hlutverk: "milliloft", golf: 2.8, thykkt: 0.3, stada: "nytt" };
    case "haed":
      return { gerd: "loft", hlutverk: "haed", golf: 3.1, thykkt: 0.26, stada: "til" };
    case "veggur":
      return { gerd: "veggur", nu: 60, verdur: ALAG_REGLUR.medal.ei };
    case "op":
      return { gerd: "op", haed: 2.1 };
  }
}

/** Reitirnir sem gera teiknaðan hlut að hlut hamsins. */
export function sniddurHlutur(o: BoardObject, gerd: HusGerd, objects: BoardObject[], ppm: number | null): Partial<BoardObject> {
  const u = HUS_UTLIT[gerd];
  const eins = objects.filter((x) => x.id !== o.id && x.husgerd && x.name.startsWith(u.heiti)).length;
  const name = eins && gerd !== "hus" && gerd !== "holf" ? `${u.heiti} ${eins + 1}` : u.heiti;
  const metri = ppm && ppm > 0 ? ppm : 20;
  const husgerd = upphafsgildi(gerd);
  if (gerd === "veggur" || gerd === "op") {
    // Nýr veggur fylgir brunaálagi hólfsins sé það til (EI 120 yfir 1.600 MJ/m²).
    const holf = lesaHusid(objects).holf;
    if (husgerd.gerd === "veggur" && holf) husgerd.verdur = ALAG_REGLUR[holf.husgerd.alag].ei;
    const stroke = husgerd.gerd === "veggur" ? EI_LITIR[husgerd.verdur] : u.stroke;
    return { husgerd, name, stroke, strokeWidth: Math.max(2, metri * (gerd === "veggur" ? 0.35 : 0.5)), dash: "solid", opacity: 0.9 } as Partial<BoardObject>;
  }
  return {
    husgerd, name, stroke: u.stroke, fill: u.fill, strokeWidth: Math.max(2, metri * 0.1), locked: gerd === "hus",
    // Fjölhyrningstólið býr til 🏠 rými; hér er hluturinn brunahólf og á hvorki heima í rýmalista né magntöflu.
    ...(gerd === "holf" ? { isRoom: undefined, roomCounted: undefined, roomOpacity: undefined, roomGataCount: undefined, groupId: undefined } : {}),
  } as Partial<BoardObject>;
}

/** Húsið og hólfið liggja undir öðrum hlutum (rétt ofan á teikningunni, eða undir fyrsta hlut hamsins sé engin teikning)
 * svo veggir og milliloft séu smellanleg. */
export function undirHina(objects: BoardObject[], id: string): BoardObject[] {
  const o = objects.find((x) => x.id === id);
  if (!o) return objects;
  const hinir = objects.filter((x) => x.id !== id);
  const mynd = hinir.reduce((s, x, k) => (x.type === "image" ? k + 1 : s), -1);
  const fyrsti = hinir.findIndex((x) => x.husgerd && x.husgerd.gerd !== "hus");
  const i = mynd >= 0 ? mynd : fyrsti >= 0 ? fyrsti : hinir.length;
  return [...hinir.slice(0, i), o, ...hinir.slice(i)];
}

let haettaAskrift: (() => void) | null = null;

export function haettaTeikningu() {
  haettaAskrift?.();
  haettaAskrift = null;
  if (useHusgerd.getState().bida) useHusgerd.setState({ bida: null });
}

/** Velur tólið og bíður eftir næsta hlut af réttri tegund. Skipti notandinn um tól án þess að teikna er hætt við. */
export function byrjaTeikningu(gerd: HusGerd) {
  haettaTeikningu();
  const bord = useBoardStore;
  const fyrir = new Set(bord.getState().objects.map((o) => o.id));
  const tol = TOL[gerd];
  if (tol === "roomPoly") bord.getState().startRoomPoly();
  else bord.getState().setTool(tol);
  useHusgerd.setState({ bida: gerd });
  haettaAskrift = bord.subscribe((s) => {
    const nyr = s.objects.find((o) => !fyrir.has(o.id) && !o.husgerd && (tol === "line" ? o.type === "line" : o.type === "rect"));
    if (nyr) {
      haettaTeikningu();
      bord.getState().patchObject(nyr.id, sniddurHlutur(nyr, gerd, s.objects, s.pixelsPerMeter), false);
      if (gerd === "hus" || gerd === "holf") bord.setState({ objects: undirHina(bord.getState().objects, nyr.id) });
      bord.getState().setTool("select");
      useHusgerd.setState({ sidasti: nyr.id });
      return;
    }
    if (s.tool !== tol) haettaTeikningu();
  });
}
