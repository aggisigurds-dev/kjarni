// Rými sem urðu til úr veggjunum fylgja þeim (Rými V3, áfangi 2 — verk 7cb59dcb): þegar veggur er færður, honum eytt eða
// bætt við eru rýmin næst honum reiknuð aftur og m² og mælistikur með.
//
// Reglurnar:
//  · Aðeins rými merkt `ur: "veggir"` og aðeins þau sem liggja að breyttum vegg. Rými notandans eru aldrei snert.
//  · Rými hverfur aldrei af því að hólfið lokast ekki lengur: það stendur óbreytt. Ný hólf þar sem ekkert rými var koma
//    ekki af sjálfu sér, þau koma með „Finna rými".
//  · Rými sem notandinn færir til eða stækkar stendur þannig þar til veggur við það breytist.
//  · Rými sem klofnar verður tvö (stærra heldur nafninu), tvö sem renna saman verða eitt.
//  · Engin ný saga: Afturkalla tekur veggfærsluna til baka og rýmin fylgja aftur.
//
// Rými er úrelt ef veggirnir við það eru aðrir en þegar útlína þess var reiknuð (`mork`), ekki ef eitthvað breyttist
// síðan síðast: sögumynd getur geymt nýjan vegg og eldri rými, og þá verður Afturkalla að laga þau líka.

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

/** Fleiri NÝIR eða HORFNIR veggir í einu en þetta er ný greining eða önnur teikning, ekki leiðrétting í höndunum. Færðir
 * veggir teljast ekki með: eitt mál leiðrétt getur fært 26 búta í einu (mælt á sex teikningum 25.12.2026). */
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

/** Hve margir veggir eru ólíkir milli tveggja staða (færðir, nýir eða horfnir). */
export function fjoldiBreyttra(adur: Veggjastada, nu: Veggjastada): number {
  let fjoldi = 0;
  for (const [id, v] of nu) if (adur.get(id)?.lykill !== v.lykill) fjoldi += 1;
  for (const id of adur.keys()) if (!nu.has(id)) fjoldi += 1;
  return fjoldi;
}

const nyirOgHorfnir = (adur: Veggjastada, nu: Veggjastada): number =>
  [...nu.keys()].filter((id) => !adur.has(id)).length + [...adur.keys()].filter((id) => !nu.has(id)).length;

const erVeggjarymi = (o: BoardObject): o is RectObject => o.type === "rect" && Boolean(o.isRoom) && o.ur === "veggir";

const aTeikningu = (r: RectObject, plan: ImageObject): boolean => {
  if (r.parentId) return r.parentId === plan.id;
  const [cx, cy] = [r.x + r.width / 2, r.y + r.height / 2];
  return cx >= plan.x && cy >= plan.y && cx <= plan.x + plan.width && cy <= plan.y + plan.height;
};

/** Útlína rýmis og veggirnir við hana, sem lykill → gildi: sama útlína við sömu veggi er þegar reiknuð. */
function mork(o: RectObject, veggir: Veggjastada, dilarAMetra: number): [string, string] {
  const horn = rymisHornIBordi(o);
  const r = ramma(horn, NANDIN * dilarAMetra);
  const vid: string[] = [];
  for (const [id, v] of veggir) if (skarast(r, v.ramma)) vid.push(`${id}:${v.lykill}`);
  return [`${o.id}|${horn.map(n1).join()}`, vid.sort().join("|")];
}

/** Hlutir borðsins með rýmin löguð að hólfunum, eða null ef ekkert breytist. `vid` = rýmin sem mega breytast. */
export function lagaRymi(objects: BoardObject[], holf: Holf[], vid: Set<string>, dilarAMetra: number, nyttId: () => string): BoardObject[] | null {
  const m2 = new Map<string, number>();
  for (const o of objects) {
    if (!erVeggjarymi(o)) continue;
    const k = roomKeyOf(o);
    m2.set(k, (m2.get(k) ?? 0) + shoelaceArea(rymisHornIBordi(o)) / (dilarAMetra * dilarAMetra));
  }
  // Hér telst ekkert „nógu líkt": 10 cm í 10 m sal eru 1 % af honum en samt rangt mál.
  const ny = flokkaHolf(holf, objects, dilarAMetra, Infinity)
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
      const gomul = rymisHornIBordi(fyrsti);
      const eins = hlutar.length === 1 && gomul.length === h.punktar.length && gomul.every((v, i) => Math.abs(v - h.punktar[i]!) < 0.002 * dilarAMetra);
      if (!eins) nyLogun.set(fyrsti.id, { ...fyrsti, ...kassi, rotation: 0 });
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
  let sidast: Veggjastada = new Map();
  const reiknad = new Map<string, string>();
  let klukka: ReturnType<typeof setTimeout> | null = null;
  let keyrsla: HolfKeyrsla | null = null;

  const stodva = () => {
    keyrsla?.haetta();
    keyrsla = null;
  };
  const afpanta = () => {
    if (klukka) clearTimeout(klukka);
    klukka = null;
  };
  /** Rýmin (öll, eða þau með þessa lykla) standa eins og þau eru við þessa veggi. */
  const skra = (veggir: Veggjastada, adeins?: Set<string>) => {
    const st = useBoardStore.getState();
    const dpm = stilltKvardi(st.pixelsPerMeter);
    if (!dpm) return;
    for (const o of st.objects) {
      if (!erVeggjarymi(o) || (adeins && !adeins.has(roomKeyOf(o)))) continue;
      reiknad.set(...mork(o, veggir, dpm));
    }
  };
  /** Nýtt borð: það sem er á því stendur. */
  const byrja = () => {
    afpanta();
    stodva();
    reiknad.clear();
    sidast = veggjastada(useBoardStore.getState().objects);
    skra(sidast);
  };

  const athuga = async () => {
    klukka = null;
    // Tillaga „Finna rými" er opin: hún segir sjálf að hún sé úrelt. Rýmin eru skoðuð þegar henni er lokað.
    if (useRymiTillaga.getState().stig !== "lokad") return;
    const st = useBoardStore.getState();
    const dpm = stilltKvardi(st.pixelsPerMeter);
    if (!dpm) return;
    const nu = veggjastada(st.objects);
    if (nyirOgHorfnir(sidast, nu) > HAMARK_VEGGIR) {
      sidast = nu;
      return skra(nu);
    }
    const urelt = st.objects.filter(erVeggjarymi).filter((o) => {
      const [lykill, vid] = mork(o, nu, dpm);
      const adur = reiknad.get(lykill);
      // Útlína sem er ekki héðan: nýsamþykkt tillaga, eða notandinn færði rýmið sjálfur. Hún stendur þar til veggur breytist.
      if (adur === undefined) reiknad.set(lykill, vid);
      return adur !== undefined && adur !== vid;
    });
    if (!urelt.length) return void (sidast = nu);
    stodva();
    // Aðeins teikningarnar sem rýmin liggja á: hinar eru ósnertar.
    for (const plan of st.objects.filter((o): o is ImageObject => o.type === "image")) {
      const vid = new Set(urelt.filter((o) => aTeikningu(o, plan)).map(roomKeyOf));
      const veggir = vid.size ? veggirTeikningar(st.objects, plan) : [];
      if (!veggir.length) continue;
      const thessi = reikna(veggirTilHolfa(veggir), dpm, () => {});
      keyrsla = thessi;
      let svar;
      try {
        svar = await thessi.svar;
      } catch {
        // Rýmin standa óbreytt; „Finna rými" segir frá villunni ef hún er viðvarandi.
        if (keyrsla === thessi) keyrsla = null;
        return;
      }
      // Ný breyting kom á meðan: rýmin eru enn úrelt og næsta umferð tekur þau.
      if (keyrsla !== thessi || !svar) return;
      keyrsla = null;
      const nuna = useBoardStore.getState();
      if (fjoldiBreyttra(nu, veggjastada(nuna.objects)) || stilltKvardi(nuna.pixelsPerMeter) !== dpm) return;
      const ids = new Set(nuna.objects.map((o) => o.id));
      const naest = lagaRymi(nuna.objects, svar.holf, vid, dpm, newId);
      if (naest) useBoardStore.setState({ objects: naest });
      for (const o of (naest ?? []).filter(erVeggjarymi)) if (!ids.has(o.id)) vid.add(roomKeyOf(o));
      skra(nu, vid);
    }
    sidast = nu;
  };

  const seinna = () => {
    afpanta();
    klukka = setTimeout(() => void athuga(), bid);
  };
  byrja();
  const haettaBord = useBoardStore.subscribe((st, adur) => {
    if (st.bordNr !== adur.bordNr) byrja();
    else if (st.objects !== adur.objects) seinna();
  });
  const haettaTillogu = useRymiTillaga.subscribe((st, adur) => {
    if (st.stig === "lokad" && adur.stig !== "lokad") seinna();
  });
  return () => {
    haettaBord();
    haettaTillogu();
    afpanta();
    stodva();
  };
}
