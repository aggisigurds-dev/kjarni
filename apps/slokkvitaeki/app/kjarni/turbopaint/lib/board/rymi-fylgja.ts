// Rými sem urðu til úr veggjunum fylgja þeim (Rými V3, áfangi 2 — verk 7cb59dcb): þegar veggur er færður, honum eytt eða
// bætt við eru rýmin næst honum reiknuð aftur og m² og mælistikur með.
//
// Reglurnar:
//  · Aðeins rými merkt `ur: "veggir"` og aðeins þau sem liggja að breyttum vegg. Rými notandans eru aldrei snert.
//  · Rými hverfur aldrei af því að hólfið lokast ekki lengur: það stendur óbreytt. Ný hólf þar sem ekkert rými var koma
//    ekki af sjálfu sér, þau koma með „Finna rými".
//  · Rými sem klofnar verður tvö (stærra heldur nafninu), tvö sem renna saman verða eitt.
//  · Engin ný saga: Afturkalla tekur veggfærsluna til baka og rýmin fylgja aftur.

import { veggirTeikningar } from "./greining-teikning";
import { rymiUrHolfum, veggirTilHolfa, type Holf } from "./holf";
import { keyraHolf, type HolfKeyrsla } from "./holf-keyrsla";
import { newId } from "./ids";
import { polygonBox, shoelaceArea } from "./room-polygon";
import { opacityFromFill, roomKeyOf, solidHex } from "./rooms";
import { flokkaHolf, hlutiInni, rymisHornIBordi } from "./rymi-tillaga";
import { stilltKvardi, useRymiTillaga } from "./rymi-tillaga-stada";
import { useBoardStore } from "./store";
import type { BoardObject, ImageObject, LineObject, RectObject } from "./types";
import { erVeggur } from "./veggja-leidretting";
import { heimsPunktar } from "./veggja-ritill";

/** Fleiri veggir í einu en þetta er ný greining eða önnur teikning, ekki leiðrétting í höndunum. */
export const HAMARK_VEGGIR = 12;
/** Rýmið má ekki stækka meira en þetta: þá lak það út í opið svæði (veggur opnaðist) og gamla rýmið stendur. */
const HAMARK_STAEKKUN = 3;
const BID_MS = 400;
/** Hve langt (m) frá breyttum vegg rými telst liggja að honum. */
const NANDIN = 0.6;

type Ramma = [number, number, number, number];
const ramma = (p: number[], r = 0): Ramma => {
  const xs = p.filter((_, i) => i % 2 === 0);
  const ys = p.filter((_, i) => i % 2 === 1);
  return [Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) + r, Math.max(...ys) + r];
};
const skarast = (a: Ramma, b: Ramma) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

export type Veggjastada = Map<string, { lykill: string; ramma: Ramma }>;

const n1 = (v: number) => Math.round(v * 10);

export function veggjastada(objects: BoardObject[]): Veggjastada {
  const m: Veggjastada = new Map();
  for (const o of objects) {
    if (!erVeggur(o) || o.hidden) continue;
    const v = o as LineObject;
    const p = heimsPunktar(v);
    m.set(v.id, { lykill: [n1(v.strokeWidth), v.veggTegund ?? "", ...p.map(n1)].join(), ramma: ramma(p, v.strokeWidth / 2) });
  }
  return m;
}

/** Rammar þeirra veggja sem breyttust, bæði þar sem þeir voru og þar sem þeir eru. */
export function breyttirVeggir(adur: Veggjastada, nu: Veggjastada): { fjoldi: number; rammar: Ramma[] } {
  const rammar: Ramma[] = [];
  let fjoldi = 0;
  for (const [id, v] of nu) {
    const g = adur.get(id);
    if (g?.lykill === v.lykill) continue;
    fjoldi += 1;
    rammar.push(v.ramma, ...(g ? [g.ramma] : []));
  }
  for (const [id, g] of adur) {
    if (nu.has(id)) continue;
    fjoldi += 1;
    rammar.push(g.ramma);
  }
  return { fjoldi, rammar };
}

const erVeggjarymi = (o: BoardObject): o is RectObject => o.type === "rect" && Boolean(o.isRoom) && o.ur === "veggir";

const aTeikningu = (r: RectObject, plan: ImageObject): boolean => {
  if (r.parentId) return r.parentId === plan.id;
  const [cx, cy] = [r.x + r.width / 2, r.y + r.height / 2];
  return cx >= plan.x && cy >= plan.y && cx <= plan.x + plan.width && cy <= plan.y + plan.height;
};

/** Lyklar rýmanna sem liggja að breyttum vegg. */
export function rymiVidVeggi(objects: BoardObject[], rammar: Ramma[], dilarAMetra: number): Set<string> {
  const vid = new Set<string>();
  for (const o of objects) {
    if (!erVeggjarymi(o)) continue;
    const r = ramma(rymisHornIBordi(o), NANDIN * dilarAMetra);
    if (rammar.some((v) => skarast(r, v))) vid.add(roomKeyOf(o));
  }
  return vid;
}

/** Hlutir borðsins með rýmin löguð að hólfunum, eða null ef ekkert breytist. `vid` = rýmin sem mega breytast. */
export function lagaRymi(objects: BoardObject[], holf: Holf[], vid: Set<string>, dilarAMetra: number, nyttId: () => string): BoardObject[] | null {
  const m2 = new Map<string, number>();
  for (const o of objects) {
    if (!erVeggjarymi(o)) continue;
    const k = roomKeyOf(o);
    m2.set(k, (m2.get(k) ?? 0) + shoelaceArea(rymisHornIBordi(o)) / (dilarAMetra * dilarAMetra));
  }
  const ny = flokkaHolf(holf, objects, dilarAMetra)
    .holf.filter((h) => h.iStad.length > 0 && h.iStad.every((k) => vid.has(k)))
    .filter((h) => h.m2 <= HAMARK_STAEKKUN * h.iStad.reduce((s, k) => s + (m2.get(k) ?? 0), 0))
    .sort((a, b) => b.m2 - a.m2);
  if (!ny.length) return null;

  const nyLogun = new Map<string, RectObject>();
  const burt = new Set<string>();
  const vidbot: RectObject[] = [];
  const erft = new Set<string>();
  for (const h of ny) {
    const kassi = polygonBox(h.punktar);
    if (!kassi) continue;
    const arfur = h.iStad.find((k) => !erft.has(k));
    const hlutar = objects.filter(erVeggjarymi).filter((o) => roomKeyOf(o) === (arfur ?? h.iStad[0]));
    const fyrsti = hlutar[0];
    if (!fyrsti) continue;
    if (arfur) {
      // Sama rými, ný útlína: auðkennið helst svo val, nafn, litur og gata haldist líka.
      erft.add(arfur);
      nyLogun.set(fyrsti.id, { ...fyrsti, ...kassi, rotation: 0 });
      for (const o of hlutar.slice(1)) burt.add(o.id);
      for (const k of h.iStad) {
        if (k === arfur || erft.has(k)) continue;
        // Rann rýmið saman við þetta? Aðeins ef það liggur að mestu inni í nýja hólfinu og á ekkert annað sjálft.
        if (ny.some((a) => a !== h && a.iStad[0] === k)) continue;
        if (!objects.some((o) => erVeggjarymi(o) && roomKeyOf(o) === k && hlutiInni(rymisHornIBordi(o), h.punktar) >= 0.5)) continue;
        erft.add(k);
        for (const o of objects) if (erVeggjarymi(o) && roomKeyOf(o) === k) burt.add(o.id);
      }
    } else {
      const litur = solidHex(fyrsti.stroke || fyrsti.fill);
      const [nytt] = rymiUrHolfum([h], { color: litur, opacity: fyrsti.roomOpacity ?? opacityFromFill(fyrsti.fill), counted: fyrsti.roomCounted !== false }, nyttId);
      if (nytt) vidbot.push({ ...nytt, layerId: fyrsti.layerId, hidden: fyrsti.hidden });
    }
  }
  if (!nyLogun.size && !vidbot.length) return null;
  return [...objects.filter((o) => !burt.has(o.id)).map((o) => nyLogun.get(o.id) ?? o), ...vidbot];
}

/** Vaktar veggina og lætur rýmin fylgja. Skilar falli sem hættir. `reikna` er skipt út í prófum. */
export function rymiFylgiVeggjum(reikna: typeof keyraHolf = keyraHolf, bid = BID_MS): () => void {
  let sidast = veggjastada(useBoardStore.getState().objects);
  let klukka: ReturnType<typeof setTimeout> | null = null;
  let keyrsla: HolfKeyrsla | null = null;

  const stodva = () => {
    keyrsla?.haetta();
    keyrsla = null;
  };

  const athuga = async () => {
    klukka = null;
    const st = useBoardStore.getState();
    const nu = veggjastada(st.objects);
    const { fjoldi, rammar } = breyttirVeggir(sidast, nu);
    if (!fjoldi) return;
    // Tillaga „Finna rými" er opin: hún segir sjálf að hún sé úrelt og notandinn reiknar aftur.
    if (useRymiTillaga.getState().stig !== "lokad" || fjoldi > HAMARK_VEGGIR) return void (sidast = nu);
    const dpm = stilltKvardi(st.pixelsPerMeter);
    const vid = dpm ? rymiVidVeggi(st.objects, rammar, dpm) : new Set<string>();
    if (!dpm || !vid.size) return void (sidast = nu);
    // Aðeins teikningarnar sem rýmin liggja á: hinar eru ósnertar.
    const planar = st.objects.filter(
      (o): o is ImageObject => o.type === "image" && st.objects.some((r) => erVeggjarymi(r) && vid.has(roomKeyOf(r)) && aTeikningu(r, o))
    );
    stodva();
    for (const plan of planar) {
      const veggir = veggirTeikningar(useBoardStore.getState().objects, plan);
      if (!veggir.length) continue;
      const thessi = reikna(veggirTilHolfa(veggir), dpm, () => {});
      keyrsla = thessi;
      let svar;
      try {
        svar = await thessi.svar;
      } catch {
        // Rýmin standa óbreytt; „Finna rými" segir frá villunni ef hún er viðvarandi.
        keyrsla = null;
        return void (sidast = nu);
      }
      // Ný breyting kom á meðan (keyrslan var stöðvuð): hún reiknar sjálf, og mælir frá sama upphafi.
      if (keyrsla !== thessi || !svar) return;
      keyrsla = null;
      const nuna = useBoardStore.getState();
      if (breyttirVeggir(nu, veggjastada(nuna.objects)).fjoldi) return;
      const naest = lagaRymi(nuna.objects, svar.holf, vid, dpm, newId);
      if (naest) useBoardStore.setState({ objects: naest });
    }
    sidast = nu;
  };

  const haetta = useBoardStore.subscribe((st, adur) => {
    if (st.objects === adur.objects) return;
    // Borð opnað eða sótt: það sem er á því stendur.
    if (st.bordNr !== adur.bordNr) {
      stodva();
      if (klukka) clearTimeout(klukka);
      klukka = null;
      sidast = veggjastada(st.objects);
      return;
    }
    if (klukka) clearTimeout(klukka);
    klukka = setTimeout(() => void athuga(), bid);
  });
  return () => {
    haetta();
    stodva();
    if (klukka) clearTimeout(klukka);
  };
}
