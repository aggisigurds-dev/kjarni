// Vinnustaða hamsins „Hús og breytingar": hvað er verið að teikna og hvort þrívíddin er opin. Hlutirnir sjálfir eru á
// borðinu (husgerd.ts). Notandinn velur t.d. „+ Milliloft", dregur kassa með venjulega tólinu, og næsti hluti sem verður
// til fær gerðina, nafnið og litinn. Áskriftin er á borðinu sjálfu en ekki í spjaldinu, því í síma lokast spjaldið um
// leið og byrjað er að teikna.

import { create } from "zustand";
import { ALAG_REGLUR, BILAR, EI_LITIR, HUS_UTLIT, INNKEYRSLA, lesaHusid, stadurBils, stadurInnkeyrslu, type BilTegund, type HusGerd, type HusHlutur } from "./husgerd";
import { newId } from "./ids";
import { HERBERGI, HLUTIR, husAnTeikningar, radaUpp, stadurHlutar, type HlutTegund, type HusMal, type Kassi, type Utlit } from "./innretting";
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
  /** Raunmyndin (HusgerdRaunmynd) er opin. */
  raunmynd: boolean;
  setRaunmynd: (v: boolean) => void;
}
export const useHusgerd = create<Stada>((set) => ({
  bida: null,
  sidasti: null,
  thrividd: false,
  setThrividd: (thrividd) => set({ thrividd }),
  raunmynd: false,
  setRaunmynd: (raunmynd) => set({ raunmynd }),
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

const sameiginlegt = { rotation: 0, locked: false, hidden: false };

/** Setur 4,0 × 3,5 m innkeyrsluhurð í næsta lausa bil á útveggnum. false = hvergi pláss. */
export function baetaInnkeyrslu(): boolean {
  const s = useBoardStore.getState(), ppm = s.pixelsPerMeter, h = lesaHusid(s.objects);
  const p = ppm ? stadurInnkeyrslu(h, ppm) : null;
  if (!p || !ppm) return false;
  haettaTeikningu();
  s.addObjects([{
    ...sameiginlegt, id: newId(), name: "Innkeyrsluhurð", type: "line", x: p[0], y: p[1], points: [0, 0, p[2] - p[0], p[3] - p[1]],
    stroke: HUS_UTLIT.milliloft.stroke, strokeWidth: Math.max(2, ppm * 0.5), dash: "solid", opacity: 0.9, husgerd: { gerd: "op", haed: INNKEYRSLA.haed, stada: "nytt" },
  } as BoardObject]);
  return true;
}

/** Setur bíl í réttri stærð inn af næstu lausu innkeyrsluhurð. false = hvergi pláss. */
export function baetaBil(tegund: BilTegund): boolean {
  const s = useBoardStore.getState(), ppm = s.pixelsPerMeter;
  const p = ppm ? stadurBils(lesaHusid(s.objects), ppm, tegund) : null;
  if (!p || !ppm) return false;
  haettaTeikningu();
  const { stefna, ...k } = p;
  s.addObjects([{
    ...sameiginlegt, ...k, id: newId(), name: BILAR[tegund].heiti, type: "rect", stroke: "#334155", fill: "#94a3b8cc", strokeWidth: Math.max(1, ppm * 0.06),
    cornerRadius: ppm * 0.35, opacity: 1, husgerd: { gerd: "bill", tegund, stefna },
  } as BoardObject]);
  return true;
}

/* ── Innréttingin (innretting.ts) ─────────────────────────────────────────────────────────────────────────────── */

function kassahlutur(name: string, k: Kassi, stroke: string, fill: string, husgerd: HusHlutur, ppm: number): BoardObject {
  return { ...sameiginlegt, ...k, id: newId(), name, type: "rect", stroke, fill, strokeWidth: Math.max(0.6, ppm * 0.05), cornerRadius: 0, opacity: 1, husgerd } as BoardObject;
}
const hurdarlina = (name: string, [x0, y0, x1, y1]: [number, number, number, number], haed: number, stada: "til" | "nytt", ppm: number): BoardObject => ({
  ...sameiginlegt, id: newId(), name, type: "line", x: x0, y: y0, points: [0, 0, x1 - x0, y1 - y0], stroke: stada === "nytt" ? HUS_UTLIT.milliloft.stroke : HUS_UTLIT.op.stroke,
  strokeWidth: Math.max(2, ppm * 0.5), dash: "solid", opacity: 0.9, husgerd: { gerd: "op", haed, stada },
} as BoardObject);

/** Raðar upp dekkjaverkstæði í rýminu, í einu sögu-skrefi: vélar og herbergi sem fyrir voru víkja, bílar á borðinu halda sér.
 * Skilar athugasemdum um það sem komst ekki fyrir; null = vantar hús eða kvarða. */
export function radaUppVerkstaedi(): string[] | null {
  const s = useBoardStore.getState(), ppm = s.pixelsPerMeter, h = lesaHusid(s.objects);
  const u = ppm ? radaUpp(h, ppm) : null;
  if (!u || !ppm) return null;
  if (!u.hlutir.length) return u.athugasemdir;
  haettaTeikningu();
  s.skiptaRymum([...h.hlutir, ...h.herbergi].map((o) => o.id), [
    ...u.op.map((o) => hurdarlina(o.heiti, o.lina, o.haed, "nytt", ppm)),
    ...u.hlutir.map((t) => {
      const g = t.husgerd, q = g.gerd === "hlutur" ? { litur: HLUTIR[g.tegund].litur, fylling: HLUTIR[g.tegund].litur + "66" } : HERBERGI[g.hlutverk];
      return kassahlutur(t.heiti, t.kassi, q.litur, q.fylling, g, ppm);
    }),
  ]);
  return u.athugasemdir;
}

/** Setur einn hlut á næsta lausa stað. false = hvergi pláss. */
export function baetaHlut(tegund: HlutTegund): boolean {
  const s = useBoardStore.getState(), ppm = s.pixelsPerMeter;
  const p = ppm ? stadurHlutar(lesaHusid(s.objects), ppm, tegund) : null;
  if (!p || !ppm) return false;
  haettaTeikningu();
  s.addObjects([kassahlutur(HLUTIR[tegund].heiti, p.kassi, HLUTIR[tegund].litur, HLUTIR[tegund].litur + "66", { gerd: "hlutur", tegund, stefna: p.stefna }, ppm)]);
  return true;
}

/** „Byrja án teikningar": hús eftir málum, með bílahurðum á langhliðinni og kvarða. Skilar fjölda hurða sem komust fyrir. */
export function byrjaAnTeikningar(m: HusMal): number {
  const s = useBoardStore.getState(), ppm = s.pixelsPerMeter || 20, u = husAnTeikningar(m);
  haettaTeikningu();
  s.setPixelsPerMeter(ppm);
  const x = 0, y = 0, width = m.lengd * ppm, height = m.breidd * ppm;
  s.addObjects([
    { ...kassahlutur("Húsið", { x, y, width, height }, HUS_UTLIT.hus.stroke, HUS_UTLIT.hus.fill ?? "transparent", { gerd: "hus", vegghaed: m.vegghaed, maenir: u.maenir, thak: 0.3, bitar: null }, ppm), strokeWidth: Math.max(2, ppm * 0.1), locked: true } as BoardObject,
    ...u.hurdir.map((d, i) => hurdarlina(`Innkeyrsluhurð ${i + 1}`, [x + d.x0 * ppm, y + height, x + d.x1 * ppm, y + height], d.haed, "til", ppm)),
  ], false);
  return u.komast;
}

/** Rýmið er allt húsið: afmörkunin er lögð á útveggina svo enginn þurfi að smella á hornin. */
export function rymidErAlltHusid(): boolean {
  const s = useBoardStore.getState(), h = lesaHusid(s.objects), ppm = s.pixelsPerMeter;
  if (!h.hus || h.holf || !ppm) return false;
  const { x, y, width, height } = h.hus, o = { ...kassahlutur("Verkstæðið", { x, y, width, height }, HUS_UTLIT.holf.stroke, HUS_UTLIT.holf.fill ?? "transparent", { gerd: "holf", alag: "medal" }, ppm), horn: [0, 0, 1, 0, 1, 1, 0, 1], strokeWidth: Math.max(2, ppm * 0.1) } as BoardObject;
  s.addObjects([o], false);
  useBoardStore.setState({ objects: undirHina(useBoardStore.getState().objects, o.id) });
  return true;
}

export function setjaUtlit(breyting: Partial<Utlit>) {
  const s = useBoardStore.getState(), hus = lesaHusid(s.objects).hus;
  if (hus) s.patchObject(hus.id, { husgerd: { ...hus.husgerd, utlit: { ...hus.husgerd.utlit, ...breyting } } } as Partial<BoardObject>);
}

/** Bíllinn eftir stærð tegundar og stefnu, um sömu miðju. */
export function bilaKassi(o: { x: number; y: number; width: number; height: number }, tegund: BilTegund, stefna: number, ppm: number) {
  const t = BILAR[tegund], langs = stefna % 180 === 0;
  const width = (langs ? t.lengd : t.breidd) * ppm, height = (langs ? t.breidd : t.lengd) * ppm;
  return { x: o.x + (o.width - width) / 2, y: o.y + (o.height - height) / 2, width, height };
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
      if (gerd === "hus" || gerd === "holf") {
        // „Teikna aftur": nýja útlínan tekur við nafni og málum þeirrar gömlu, sem hverfur í sama sögu-skrefi.
        const gamalt = lesaHusid(s.objects)[gerd];
        if (gamalt) bord.getState().patchObject(nyr.id, { husgerd: gamalt.husgerd, name: gamalt.name } as Partial<BoardObject>, false);
        bord.setState({ objects: undirHina(bord.getState().objects, nyr.id).filter((o) => o.id !== gamalt?.id) });
      }
      bord.getState().setTool("select");
      useHusgerd.setState({ sidasti: nyr.id });
      return;
    }
    if (s.tool !== tol) haettaTeikningu();
  });
}
