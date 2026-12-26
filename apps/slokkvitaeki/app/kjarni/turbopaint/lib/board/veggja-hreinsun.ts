// SJÁLFVIRK HREINSUN VEGGJA (Agnar 08.10.2026: „automater sem reynir að tengja saman veggina og henda burtu stökum
// veggjaeiningum og aðra hluti"). Hreinar föll — línur inn, línur út — notuð af sjálfvirka verkferlinu (sjalfvirkt.ts)
// á veggi sem greiningin skilaði (vigur-PDF, Veggjavél eða myndgreining í vafranum).
//
// Röðin (hver liður telur hvað hann gerði):
//   1. strik-punkt  reglulegar raðir stuttra samlínu búta (ásalínur, falin lína) fara
//   2. rétta        næstum láréttir / lóðréttir (±rettaGradur) verða nákvæmlega 0° / 90°
//   3. sameina      samlínu bútar sömu tegundar sem skarast eða liggja í línu með bili < samlinaBilM renna saman
//   4. smella       endapunktar ≤ smellaM frá öðrum enda (horn) eða frá hlið annars veggjar (T) mætast
//   5. lengja       laus endi lengist að næsta vegg (horn / T / samlína) ef hann er < lengjaM frá
//   6. stakir       bútar < stakurM sem tengjast engu í hvorugum enda fara
//   6b. hillur      langir bútar (≥ hillurM) sem tengjast engu í hvorugum enda: hillurekkar og aðrar raðir, ekki veggir
//   7. utan húss    (husUtlina — eftir hurðagreiningu, svo hurðargöt loki útlínunni) allt utan útlínu hússins fer
//
// FASTAR LÍNUR (`fastar`): veggir sem Agnar teiknaði / leiðrétti sjálfur. Hreinsunin breytir þeim ALDREI — nýju línurnar
// mega smellast og lengjast AÐ þeim, en þær hreyfast hvorki, sameinast né hverfa.
//
// VIKMÖRK eru í metrum (og gráðum) og reiknast yfir í einingar línanna (borðdílar eða dílar frummyndar) með `dpm`
// (einingar á metra — kvarði teikningarinnar). Sjálfgefin gildi: SJALFGEFIN_VIKMORK; stillanleg með `lesaVikmork`
// (t.d. úr localStorage `tp_sjalfvirkt_vikmork`, JSON með þeim gildum sem á að breyta).

import { tengjaVeggi } from "./veggja-leidretting";
import type { VeggTegund } from "./teikning-veggir";
import type { LineObject } from "./types";

/** Lína í hreinsun: miðlína (x0, y0, x1, y1, …), þykkt og tegund — sömu einingar og `dpm`. */
export interface HLina {
  p: number[];
  t: number;
  tegund?: VeggTegund;
}

export interface Vikmork {
  /** Endapunktar sem eru nær hver öðrum (eða hlið annars veggjar) en þetta mætast — horn og T. Sjálfgefið 0,15 m. */
  smellaM: number;
  /** Samlínu bútar sömu tegundar sem skarast eða hafa minna bil en þetta renna saman. Sjálfgefið 0,10 m. */
  samlinaBilM: number;
  /** Hliðrun þvert á línu sem telst „sama lína" (auk helmings þynnri veggjarins). Sjálfgefið 0,05 m. */
  samlinaThvertM: number;
  /** Næstum láréttur / lóðréttur innan þessa (gráður) verður nákvæmlega 0° / 90°. Sjálfgefið 3°. */
  rettaGradur: number;
  /** Skekkja blaðsins í gráðum — sett af notandanum. Vantar (null) = mæld á línunum sjálfum. */
  skekkjaGradur?: number | null;
  /** Laus endi lengist að næsta vegg ef hann er nær en þetta. Sjálfgefið 0,40 m. */
  lengjaM: number;
  /** Bútar styttri en þetta sem tengjast engu í hvorugum enda fara. Sjálfgefið 0,50 m. */
  stakurM: number;
  /** Sama á SKÖNNUÐUM teikningum (myndgreining / Veggjavél): húsgögn og texti verða að stökum „veggjum" ~0,5–1 m.
   * Mælt 08.10.2026: 1,0 m gaf einni lagfæringu færra á Álfaborg 2. hæð (báðar leiðir) en 4 fleiri á vigur-PDF
   * Fiskislóðar — þess vegna aðeins á skönnunum. Sjálfgefið 1,0 m. */
  stakurSkonnunM: number;
  /** Langir bútar sem tengjast engu í hvorugum enda og eru ≥ þetta fara: hillurekkar í lager (miðlína rekka greinist sem
   * 30 m „veggur"). Veggur sem endar hvergi í öðrum vegg er ekki veggur. 0 = slökkt. Mælt 04.11.2026 á Nesdekk Breiðhöfða 13 1. hæð:
   * 6 langar línur, 28–35 m, allar frístandandi. Sjálfgefið 6 m. */
  hillurM: number;
  /** Endi „hillu" telst tengdur ef annar veggur er nær en þetta (auk hálfrar þykktar beggja). Sjálfgefið 0,15 m. */
  hillurTengingM: number;
  /** Rekkar standa í RÖÐ: frístandandi löng lína fer aðeins ef a.m.k. svo margar AÐRAR frístandandi línur eru samsíða henni,
   * álíka langar (−20 % / +25 %) og skarast að hálfu, innan hillurRodM þvert á hana. 0 = gamla reglan (hver frístandandi lína fer). */
  hillurSystkini: number;
  hillurRodM: number;
  /** Frístandandi línur styttri en þetta fara ÞÓTT þær standi ekki í röð (gamla reglan) — röðin verndar aðeins langar línur. */
  hillurEinarUndirM: number;
  /** KASSAR (lota 5, umferð 3): einangraður LOKAÐUR hópur lína (tengist engu utan sín, enginn laus endi) sem er mjór —
   * skemmri hlið ≥ kassiMinM og ≤ kassiMaxM — er hlutur (smurgryfja, afgreiðsluborð, bekkur), ekki veggir. 0 = slökkt. */
  kassiMinM: number;
  kassiMaxM: number;
  /** Opinn (laus endi) einangraður hópur fer líka ef hann er ekki lengri en þetta (bílar, borð). 0 = aðeins lokaðir. */
  kassiOpinnM?: number;
  /** Fæstar línur í opnum hópi. */
  kassiOpinnFjoldi?: number;
  /** Útstæðar línur (utan húss á báða vegu í þessari fjarlægð, m) falla með „utan húss". 0 = slökkt. */
  utstaedM?: number;
  /** 1 = endar sem standa út úr húsinu eru skornir af línunum (skeraUtstaedaEnda). */
  utstaedirEndar?: number;
  /** Op í útlínu hússins sem lokast þegar „utan húss" er metið (hurðargöt sem fundust ekki). Sjálfgefið 1,30 m. */
  lokunM: number;
  /** Hlutfall af heildar veggjaþunga sem gerir klasa að hluta hússins óháð fjarlægð (husKassi). Sjálfgefið 0,08. */
  husHlutur: number;
  /** Strik-punkt-línur: a.m.k. `butar` samlínu bútar með reglulegu bili [bilMinM, bilMaxM] sem spanna ≥ spannM. */
  strikPunkt: { butar: number; bilMinM: number; bilMaxM: number; spannM: number };
  /** Hurðir: bil í vegg [minM, maxM] = hurð; [bogiMinM, bogiMaxM] = hurð AÐEINS ef bogi sést á teikningunni;
   * (bilahurdM, bilahurdMaxM] í útvegg = bílahurð. Bil [glerMinM, glerMaxM] með línum þvert yfir (gluggi) = gler. */
  hurd: {
    minM: number;
    maxM: number;
    bogiMinM: number;
    bogiMaxM: number;
    bilahurdM: number;
    bilahurdMaxM: number;
    glerMinM: number;
    glerMaxM: number;
    /** 1 = gat með línum þvert yfir (gluggi) verður gler; 0 = það verður hvorki hurð né gler. */
    glerUrBili: number;
    /** 1 = hurð við laust veggjarend (b) krefst boga á teikningunni. */
    bKrefstBoga: number;
  };
}

export const SJALFGEFIN_VIKMORK: Vikmork = {
  smellaM: 0.15,
  samlinaBilM: 0.1,
  samlinaThvertM: 0.05,
  rettaGradur: 3,
  lengjaM: 0.4,
  stakurM: 0.5,
  stakurSkonnunM: 1,
  hillurM: 6,
  hillurTengingM: 0.15,
  hillurSystkini: 2,
  hillurRodM: 15,
  hillurEinarUndirM: 12,
  kassiMinM: 0.5,
  kassiMaxM: 2.5,
  kassiOpinnM: 6,
  kassiOpinnFjoldi: 4,
  utstaedM: 0.95,
  utstaedirEndar: 1,
  lokunM: 1.3,
  husHlutur: 0.08,
  strikPunkt: { butar: 4, bilMinM: 0.03, bilMaxM: 0.65, spannM: 3 },
  hurd: { minM: 0.7, maxM: 1.3, bogiMinM: 0.6, bogiMaxM: 1.3, bilahurdM: 2.4, bilahurdMaxM: 6, glerMinM: 0.3, glerMaxM: 8, glerUrBili: 0, bKrefstBoga: 1 },
};

/** Lykill í localStorage fyrir stillt vikmörk (JSON með þeim gildum sem víkja frá sjálfgefnu). */
export const VIKMORK_LYKILL = "tp_sjalfvirkt_vikmork";

/** Sjálfgefin vikmörk + þau sem eru stillt (hlutur eða JSON-strengur). Rusl og ógild gildi hunsast. */
export function lesaVikmork(still?: unknown): Vikmork {
  let o: unknown = still;
  if (typeof o === "string") {
    try {
      o = JSON.parse(o);
    } catch {
      o = null;
    }
  }
  const ut: Vikmork = JSON.parse(JSON.stringify(SJALFGEFIN_VIKMORK));
  if (!o || typeof o !== "object") return ut;
  // skekkjaGradur er ekki í sjálfgefnu (null = mæld sjálfkrafa) og má vera neikvæð — tekin hér, utan `blanda`
  {
    const sk = (o as { skekkjaGradur?: unknown }).skekkjaGradur;
    if (typeof sk === "number" && Number.isFinite(sk) && Math.abs(sk) <= 45) ut.skekkjaGradur = sk;
  }
  const blanda = (a: Record<string, unknown>, b: Record<string, unknown>) => {
    for (const k of Object.keys(a)) {
      const v = b[k];
      if (a[k] && typeof a[k] === "object") {
        if (v && typeof v === "object") blanda(a[k] as Record<string, unknown>, v as Record<string, unknown>);
      } else if (typeof v === "number" && Number.isFinite(v) && v >= 0) a[k] = v;
    }
  };
  blanda(ut as unknown as Record<string, unknown>, o as Record<string, unknown>);
  return ut;
}

export interface HreinsunTalning {
  /** Strik-punkt-bútar fjarlægðir. */
  strikPunkt: number;
  /** Bútar réttir í 0° / 90°. */
  rettir: number;
  /** Bútar sem runnu saman við annan (fjöldi búta sem hvarf í samruna). */
  sameinadir: number;
  /** Endar smelltir saman (horn, T, samlína ≤ smellaM). */
  smellt: number;
  /** Lausir endar lengdir að næsta vegg (≤ lengjaM). */
  lengdir: number;
  /** Stakir stuttir bútar fjarlægðir. */
  stakir: number;
  /** Mæld skekkja blaðsins í gráðum (0 = beint). */
  skekkja: number;
  /** Langir frístandandi bútar (hillurekkar) fjarlægðir. */
  hillur: number;
  /** Línur einangraðra mjórra kassa (smurgryfja, borð) fjarlægðar. */
  kassar?: number;
}

export interface Fjarlaegd {
  p: number[];
  astaeda: "strikpunkt" | "stakur" | "hilla" | "kassi" | "utan";
}

const tomTalning = (): HreinsunTalning => ({ strikPunkt: 0, rettir: 0, sameinadir: 0, smellt: 0, lengdir: 0, stakir: 0, hillur: 0, kassar: 0, skekkja: 0 });

// ── grunnur ────────────────────────────────────────────────────────────────────────────────────────────────

type P = [number, number];

export function lengdLinu(p: number[]): number {
  let s = 0;
  for (let i = 2; i + 1 < p.length; i += 2) s += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  return s;
}

/** Fjarlægð punkts frá brotalínu. */
export function fjarlaegdFraLinu(x: number, y: number, p: number[]): number {
  let best = Infinity;
  for (let i = 2; i + 1 < p.length; i += 2) {
    const ax = p[i - 2], ay = p[i - 1], dx = p[i] - ax, dy = p[i + 1] - ay, L2 = dx * dx + dy * dy;
    const u = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0;
    best = Math.min(best, Math.hypot(x - (ax + u * dx), y - (ay + u * dy)));
  }
  return best;
}

/** Skerast bútarnir a–b og c–d? */
function skerast(a: P, b: P, c: P, d: P): boolean {
  const den = (d[1] - c[1]) * (b[0] - a[0]) - (d[0] - c[0]) * (b[1] - a[1]);
  if (Math.abs(den) < 1e-12) return false;
  const ua = ((d[0] - c[0]) * (a[1] - c[1]) - (d[1] - c[1]) * (a[0] - c[0])) / den;
  const ub = ((b[0] - a[0]) * (a[1] - c[1]) - (b[1] - a[1]) * (a[0] - c[0])) / den;
  return ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1;
}

/** Brotalínur → stakir tveggja punkta bútar (tegund og þykkt fylgja). */
export function iButa(linur: HLina[]): HLina[] {
  const ut: HLina[] = [];
  for (const l of linur) {
    for (let i = 2; i + 1 < l.p.length; i += 2) {
      const p = [l.p[i - 2], l.p[i - 1], l.p[i], l.p[i + 1]];
      if (Math.hypot(p[2] - p[0], p[3] - p[1]) < 1e-6) continue;
      ut.push(l.tegund ? { p, t: l.t, tegund: l.tegund } : { p, t: l.t });
    }
  }
  return ut;
}

const tegundAf = (l: HLina): VeggTegund => l.tegund ?? "veggur";

/** Stefna búts í [0, π). */
function stefna(p: number[]): number {
  let th = Math.atan2(p[3] - p[1], p[2] - p[0]);
  if (th < 0) th += Math.PI;
  if (th >= Math.PI - 1e-9) th -= Math.PI;
  return th;
}

/** Er búturinn lárétt eða lóðréttur (innan `gradur`)? 0 = lárétt, 1 = lóðrétt, -1 = hvorugt (skáveggur). */
export function asStefna(p: number[], gradur = 1.5): 0 | 1 | -1 {
  const th = (stefna(p) * 180) / Math.PI;
  if (th <= gradur || th >= 180 - gradur) return 0;
  if (Math.abs(th - 90) <= gradur) return 1;
  return -1;
}

// ── 1. strik-punkt-línur ───────────────────────────────────────────────────────────────────────────────────

/** Bútar sem mynda REGLULEGA röð á einni línu (ásalína, falin lína): ≥ `butar` samlínu bútar, öll bil innan
 * [bilMin, bilMax] og svipuð (mesta ≤ 2,2 × minnsta), röðin spannar ≥ spann, og bútarnir eru annaðhvort stuttir
 * (≤ 1,2 m) eða skiptast á langir og örstuttir (punktar ≤ 0,3 m). Hurðargöt (≥ 0,7 m) eru utan bilsins. Skilar
 * vísum búta í `butar`. Aðeins „veggur" — gler og hurðir eru aldrei strik-punkt. */
export function strikPunktLinur(butar: HLina[], dpm: number, st: Vikmork["strikPunkt"] = SJALFGEFIN_VIKMORK.strikPunkt): Set<number> {
  const ut = new Set<number>();
  const m = (x: number) => x * dpm;
  const hopar = new Map<string, { i: number; th: number; rho: number; t0: number; t1: number }[]>();
  butar.forEach((b, i) => {
    if (tegundAf(b) !== "veggur" || b.p.length !== 4) return;
    const th = stefna(b.p), c = Math.cos(th), s = Math.sin(th);
    const rho = (-s * (b.p[0] + b.p[2]) + c * (b.p[1] + b.p[3])) / 2;
    const a = c * b.p[0] + s * b.p[1], e = c * b.p[2] + s * b.p[3];
    // fötur eftir stefnu (~1°) — nágrannafötur eru skoðaðar líka með því að námunda á tvo vegu
    const k = String(Math.round((th * 180) / Math.PI) % 180);
    const l = hopar.get(k) ?? [];
    l.push({ i, th, rho, t0: Math.min(a, e), t1: Math.max(a, e) });
    hopar.set(k, l);
  });
  const vikRho = m(0.06);
  for (const listi of hopar.values()) {
    listi.sort((a, b) => a.rho - b.rho);
    for (let a = 0; a < listi.length; ) {
      let b = a + 1;
      while (b < listi.length && listi[b].rho - listi[b - 1].rho <= vikRho) b++;
      const rod = listi.slice(a, b).sort((x, y) => x.t0 - y.t0);
      a = b;
      if (rod.length < st.butar) continue;
      // samfelldar keðjur með bil innan marka
      let k0 = 0;
      for (let k = 1; k <= rod.length; k++) {
        const bil = k < rod.length ? rod[k].t0 - rod[k - 1].t1 : Infinity;
        if (k < rod.length && bil >= m(st.bilMinM) && bil <= m(st.bilMaxM)) continue;
        const kedja = rod.slice(k0, k);
        k0 = k;
        if (kedja.length < st.butar) continue;
        const spann = kedja[kedja.length - 1].t1 - kedja[0].t0;
        if (spann < m(st.spannM)) continue;
        const bilin: number[] = [];
        for (let j = 1; j < kedja.length; j++) bilin.push(kedja[j].t0 - kedja[j - 1].t1);
        const mn = Math.min(...bilin), mx = Math.max(...bilin);
        if (mx > Math.max(mn, m(0.02)) * 2.2) continue;
        const lengdir = kedja.map((x) => x.t1 - x.t0);
        const stuttir = lengdir.every((L) => L <= m(1.2));
        const punktar = lengdir.filter((L) => L <= m(0.3)).length;
        if (!stuttir && punktar < 2) continue;
        for (const x of kedja) ut.add(x.i);
      }
    }
  }
  return ut;
}

// ── 2. rétta ───────────────────────────────────────────────────────────────────────────────────────────────

/** SKEKKJA BLAÐSINS (Agnar 05.11.2026: „skannaða blaðið þarna er aðeins skakt, svo allar línur þurfa að vera ööörlítið á ská · það er
 * mögulega að trufla vélina"). Mælt 05.11.2026 á Breiðhöfða 13: 1. hæð −0,10°, 2. hæð −0,65°. Blaðið er lagt skakkt í skannann, svo
 * veggirnir liggja allir á sama örlitla halla. Réttingin hér að neðan snýr þeim annars í NÁKVÆMLEGA 0° / 90° og þá hætta þeir að
 * falla að teikningunni undir. Skekkjan er mæld á löngu línunum sjálfum: horn hverrar línu mátað í [−45°, 45°) og miðgildið tekið,
 * vegið með lengd. Finnist hún ekki (of fáar langar línur, eða dreifin of mikil) er 0 skilað og allt er eins og áður. */
export function maelaSkekkju(linur: HLina[], dpm: number, hamark = 3): number {
  const horn: { v: number; w: number }[] = [];
  for (const l of iButa(linur)) {
    const L = lengdLinu(l.p);
    if (L < 2 * dpm) continue;
    let g = (Math.atan2(l.p[3] - l.p[1], l.p[2] - l.p[0]) * 180) / Math.PI;
    g = ((g % 90) + 135) % 90 - 45; // horn mátað í [−45°, 45°): lárétt og lóðrétt línur lenda á sama gildi
    if (Math.abs(g) > hamark) continue;
    horn.push({ v: g, w: L });
  }
  if (horn.length < 6) return 0;
  horn.sort((a, b) => a.v - b.v);
  const heild = horn.reduce((t, h) => t + h.w, 0);
  let s = 0, mid = 0;
  for (const h of horn) {
    s += h.w;
    if (s >= heild / 2) {
      mid = h.v;
      break;
    }
  }
  // dreifin: helmingur lengdarinnar verður að liggja innan 1° frá miðgildinu, annars er þetta ekki samfelld skekkja
  const naerri = horn.reduce((t, h) => t + (Math.abs(h.v - mid) <= 1 ? h.w : 0), 0);
  return naerri * 2 >= heild ? mid : 0;
}

/** Næstum lárétt / lóðrétt (innan `gradur`) → nákvæmlega 0° / 90° um miðju bútsins — eða `skekkja`° / `skekkja`+90° þegar blaðið
 * liggur skakkt í skannanum. Skilar nýjum bút eða null (óbreytt). */
export function retta(p: number[], gradur: number, skekkja = 0): number[] | null {
  if (p.length !== 4) return null;
  const dx = p[2] - p[0], dy = p[3] - p[1];
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return null;
  if (skekkja) {
    // snúið um skekkjuna, rétt þar, og snúið til baka — svo veggurinn fylgi blaðinu
    const r = (-skekkja * Math.PI) / 180, c = Math.cos(r), s2 = Math.sin(r);
    const mx = (p[0] + p[2]) / 2, my = (p[1] + p[3]) / 2;
    const sn = (x: number, y: number, k: number): [number, number] => {
      const ax = x - mx, ay = y - my, cc = Math.cos(k * r), ss = Math.sin(k * r);
      return [mx + ax * cc - ay * ss, my + ax * ss + ay * cc];
    };
    void c;
    void s2;
    const a = sn(p[0], p[1], 1), b = sn(p[2], p[3], 1);
    const r2 = retta([a[0], a[1], b[0], b[1]], gradur, 0);
    if (!r2) return null;
    const a2 = sn(r2[0], r2[1], -1), b2 = sn(r2[2], r2[3], -1);
    return [a2[0], a2[1], b2[0], b2[1]];
  }
  const halli = (Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI; // 0 = lárétt, 90 = lóðrétt
  if (halli > 1e-6 && halli <= gradur) {
    const y = (p[1] + p[3]) / 2;
    return [p[0], y, p[2], y];
  }
  if (90 - halli > 1e-6 && 90 - halli <= gradur) {
    const x = (p[0] + p[2]) / 2;
    return [x, p[1], x, p[3]];
  }
  return null;
}

// ── 3. sameina samlínu ─────────────────────────────────────────────────────────────────────────────────────

/** Sameinar samlínu búta sömu tegundar: sama stefna (< 1°), sama lína (miðlínur innan helmings þynnri + vikThvert),
 * og skarast eða bilið < `bil`. Þykkt = lengdarvegið meðaltal — en bútar af ólíkri þykkt (súla í vegg: > 1,8×) renna
 * ekki saman nema sá þynnri sé ALLUR innan þess þykkari (tvítekning). `fastar` sameinast aldrei; nýr bútur sem liggur
 * allur ofan á fastri línu sömu tegundar fer (tvítekning). Skilar nýjum lista og fjölda búta sem hurfu. */
export function sameinaSamlinur(butar: HLina[], bil: number, vikThvert: number, fastar: HLina[] = []): { butar: HLina[]; horfnir: number } {
  // Hver bútur heldur upprunalegu hnitunum sínum (`b`): bútur sem rennur ekki saman við annan kemur ÓBREYTTUR út. Ofanvarp
  // á sameiginlegan ás hópsins (meðalstefna) — ekki á stefnu hvers búts — annars hliðrast línur í hlutfalli við fjarlægð
  // frá núllpunkti (0,1° × 4.000 dílar = 7 dílar; fannst á Fiskislóð 2. hæð 08.10.2026).
  type L = { b: HLina; th: number; rho: number; t0: number; t1: number; t: number; tegund: VeggTegund; fast: boolean; burt: boolean };
  const allir: L[] = [];
  const bua = (b: HLina, fast: boolean): L | null => {
    if (b.p.length !== 4) return null;
    return { b, th: stefna(b.p), rho: 0, t0: 0, t1: 0, t: b.t, tegund: tegundAf(b), fast, burt: false };
  };
  const ekkiTveir: HLina[] = [];
  for (const b of butar) {
    const l = bua(b, false);
    if (l) allir.push(l);
    else ekkiTveir.push(b);
  }
  for (const f of iButa(fastar)) {
    const l = bua(f, true);
    if (l) allir.push(l);
  }
  const nyirFjoldi = allir.filter((l) => !l.fast).length;
  // stefnuhópar (< 1°)
  allir.sort((a, b) => a.th - b.th);
  const hopar: L[][] = [];
  for (const l of allir) {
    const h = hopar[hopar.length - 1];
    if (h && l.th - h[h.length - 1].th < 0.0175) h.push(l);
    else hopar.push([l]);
  }
  // fyrsti og síðasti hópur geta verið sama stefna (0 ≈ π)
  if (hopar.length > 1 && hopar[0][0].th + Math.PI - hopar[hopar.length - 1][hopar[hopar.length - 1].length - 1].th < 0.0175) {
    const sidasti = hopar.pop()!;
    for (const l of sidasti) l.th -= Math.PI;
    hopar[0].unshift(...sidasti);
  }
  const ut: HLina[] = [...ekkiTveir];
  let eftir = 0;
  for (const h of hopar) {
    const th = h.reduce((s0, l) => s0 + l.th, 0) / h.length, c = Math.cos(th), s = Math.sin(th);
    for (const l of h) {
      const p = l.b.p;
      const a = c * p[0] + s * p[1], e = c * p[2] + s * p[3];
      l.t0 = Math.min(a, e);
      l.t1 = Math.max(a, e);
      l.rho = (-s * (p[0] + p[2]) + c * (p[1] + p[3])) / 2;
    }
    // eftir tegund
    const tegundir = new Map<VeggTegund, L[]>();
    for (const l of h) {
      const x = tegundir.get(l.tegund) ?? [];
      x.push(l);
      tegundir.set(l.tegund, x);
    }
    for (const [tegund, listi] of tegundir) {
      listi.sort((a, b) => a.rho - b.rho);
      // raðir: sama lína
      const radir: L[][] = [];
      for (const l of listi) {
        const r = radir[radir.length - 1];
        const sidast = r?.[r.length - 1];
        if (r && sidast && Math.abs(l.rho - sidast.rho) <= Math.min(l.t, sidast.t) / 2 + vikThvert) r.push(l);
        else radir.push([l]);
      }
      for (const rod of radir) {
        // tvítekningar: nýr bútur allur innan annars (fasts eða nýs) sem er a.m.k. jafn þykkur (innan 15 %)
        for (const l of rod) {
          if (l.fast) continue;
          const yfir = rod.some(
            (o) =>
              o !== l &&
              !o.burt &&
              o.t >= l.t * 0.85 &&
              Math.abs(o.rho - l.rho) <= Math.min(o.t, l.t) / 2 + vikThvert &&
              o.t0 <= l.t0 + 1e-6 &&
              o.t1 >= l.t1 - 1e-6 &&
              (o.fast || o.t1 - o.t0 > l.t1 - l.t0 || (o.t1 - o.t0 === l.t1 - l.t0 && rod.indexOf(o) < rod.indexOf(l)))
          );
          if (yfir) l.burt = true;
        }
        const nyir = rod.filter((l) => !l.fast && !l.burt).sort((a, b) => a.t0 - b.t0);
        // samruni nýrra búta af svipaðri þykkt
        type Q = { t0: number; t1: number; tw: number; rw: number; w: number; tMin: number; tMax: number; med: L[] };
        let nu: Q | null = null;
        const loka = () => {
          if (!nu) return;
          eftir++;
          if (nu.med.length === 1) {
            ut.push(nu.med[0].b);
            return;
          }
          const rho = nu.rw / nu.w, t = nu.tw / nu.w;
          const p = [c * nu.t0 - s * rho, s * nu.t0 + c * rho, c * nu.t1 - s * rho, s * nu.t1 + c * rho];
          ut.push(tegund !== "veggur" ? { p, t, tegund } : { p, t });
        };
        for (const l of nyir) {
          const w = Math.max(1e-6, l.t1 - l.t0);
          const svipad = nu && Math.max(nu.tMax, l.t) <= Math.min(nu.tMin, l.t) * 1.8 + 1e-6;
          if (nu && svipad && l.t0 - nu.t1 <= bil) {
            nu.t1 = Math.max(nu.t1, l.t1);
            nu.tw += l.t * w;
            nu.rw += l.rho * w;
            nu.w += w;
            nu.tMin = Math.min(nu.tMin, l.t);
            nu.tMax = Math.max(nu.tMax, l.t);
            nu.med.push(l);
          } else {
            loka();
            nu = { t0: l.t0, t1: l.t1, tw: l.t * w, rw: l.rho * w, w, tMin: l.t, tMax: l.t, med: [l] };
          }
        }
        loka();
      }
    }
  }
  return { butar: ut, horfnir: nyirFjoldi - eftir };
}

// ── 4–5. smella og lengja (veggja-leidretting.ts tengjaVeggi) ──────────────────────────────────────────────

function semLinur(listi: HLina[], forskeyti: string): LineObject[] {
  return listi.map((l, i) => ({
    id: forskeyti + i,
    type: "polyline",
    x: 0,
    y: 0,
    points: l.p.slice(),
    stroke: "#000",
    strokeWidth: l.t,
    dash: "solid",
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    name: "Veggur",
    veggur: true,
  }));
}

/** Lausir endar nýju línanna mætast (horn, T, samlína) — fastar línur eru skotmörk en hreyfast aldrei. `vik` = mesta
 * lenging/færsla enda, `vikSamlina` = mesta bil sem lokast milli samlínu enda. Skilar línunum og fjölda tenginga. */
export function tengjaEnda(butar: HLina[], fastar: HLina[], vik: number, vikSamlina: number): { butar: HLina[]; fjoldi: number } {
  if (!butar.length) return { butar, fjoldi: 0 };
  const nyir = semLinur(butar, "n");
  const fast = semLinur(fastar, "f");
  const r = tengjaVeggi(nyir, [...nyir, ...fast], { vik, vikSamlina });
  const ut = butar.map((b, i) => {
    const np = r.punktar.get("n" + i);
    return np ? { ...b, p: np } : b;
  });
  return { butar: ut, fjoldi: r.fjoldi };
}

// ── 6. stakir stuttir bútar ────────────────────────────────────────────────────────────────────────────────

/** Er endinn (x, y) tengdur annarri línu (snertir hana innan hálfrar þykktar beggja + `bil`)? */
function endiTengdur(x: number, y: number, t: number, sjalfur: number, allar: HLina[], bil: number): boolean {
  for (let j = 0; j < allar.length; j++) {
    if (j === sjalfur) continue;
    const o = allar[j];
    if (fjarlaegdFraLinu(x, y, o.p) <= (t + o.t) / 2 + bil) return true;
  }
  return false;
}

/** Vísar langra búta (≥ lagmark) sem tengjast engu í hvorugum enda — hvort sem þeir skera aðra línu eða ekki (rekki með
 * þverstrikum sker aðrar línur en er samt enginn veggur). Aðeins veggir, ekki gler/hurðir/svalir/stigar. */
export function hillurButar(butar: HLina[], fastar: HLina[], lagmark: number, bil: number, systkini = 0, rod = Infinity, einarUndir = 0): Set<number> {
  const allar = [...butar, ...fastar];
  const ut = new Set<number>();
  if (!(lagmark > 0)) return ut;
  butar.forEach((b, i) => {
    if (b.tegund === "gler" || b.tegund === "hurd" || b.tegund === "svalir" || b.tegund === "stigi") return;
    if (lengdLinu(b.p) < lagmark) return;
    const n = b.p.length;
    if (endiTengdur(b.p[0], b.p[1], b.t, i, allar, bil)) return;
    if (endiTengdur(b.p[n - 2], b.p[n - 1], b.t, i, allar, bil)) return;
    ut.add(i);
  });
  if (!(systkini > 0) || ut.size === 0) return ut;
  // RÖÐ (Powerplan lota 5, 17.11.2026 — mælt á 4 raunhæðum, tools/veggja-maeling.ts): gamla reglan felldi HVERJA langa
  // frístandandi línu, líka útveggi og brunaveggi sem greiningin náði ekki að tengja í hornum (iðnaðarhús: hittni
  // myndgreiningarinnar 67 % → 12 %). Rekkar standa hins vegar í röð: frambjóðendur sem eru samsíða (≤ ~3°), álíka langir
  // (−20 % / +25 %), skarast að hálfu og liggja innan `rod` þvert hver á annan mynda klasa (keðja — endarekki raðarinnar er með).
  // Klasi með ≥ `systkini` + 1 línum fer; stakur langur veggur stendur. Styttri en `einarUndir` fara eins og áður.
  const C = [...ut].map((i) => {
    const p = butar[i].p, n = p.length, ax = p[0], ay = p[1], bx = p[n - 2], by = p[n - 1], L = Math.hypot(bx - ax, by - ay) || 1;
    return { i, ax, ay, ux: (bx - ax) / L, uy: (by - ay) / L, L };
  });
  const foreldri = C.map((_, k) => k);
  const rot = (k: number): number => (foreldri[k] === k ? k : (foreldri[k] = rot(foreldri[k])));
  for (let x = 0; x < C.length; x++)
    for (let y = x + 1; y < C.length; y++) {
      const a = C[x], b = C[y];
      if (Math.abs(a.ux * b.ux + a.uy * b.uy) < 0.9986) continue;
      if (b.L < a.L * 0.8 || b.L > a.L * 1.25) continue;
      const d = Math.abs((b.ax - a.ax) * -a.uy + (b.ay - a.ay) * a.ux);
      if (d > rod) continue;
      const s0 = (b.ax - a.ax) * a.ux + (b.ay - a.ay) * a.uy, s1 = s0 + b.L * (a.ux * b.ux + a.uy * b.uy);
      const ov = Math.min(Math.max(s0, s1), a.L) - Math.max(Math.min(s0, s1), 0);
      if (ov >= 0.5 * Math.min(a.L, b.L)) foreldri[rot(x)] = rot(y);
    }
  const staerd = new Map<number, number>();
  C.forEach((_, k) => staerd.set(rot(k), (staerd.get(rot(k)) ?? 0) + 1));
  const rodin = new Set<number>();
  C.forEach((a, k) => {
    if ((staerd.get(rot(k)) ?? 0) >= systkini + 1 || a.L < einarUndir) rodin.add(a.i);
  });
  return rodin;
}

/** Vísar lína í EINANGRUÐUM, LOKUÐUM, MJÓUM hópum: hópur = línur tengdar enda-í-línu (≤ bil + hálf þykkt) eða í krossi;
 * einangraður = engin lína hópsins tengist línu utan hans (né föstum veggjum); lokaður = enginn laus endi; mjór = skemmri
 * hlið rammans (í stefnu lengstu línunnar) á bilinu [minL, maxL]. Aðeins veggir; hópur með gleri/hurð stendur. */
export function kassaButar(butar: HLina[], fastar: HLina[], bil: number, minL: number, maxL: number, opinnLang = 0, opinnFjoldi = 3): Set<number> {
  const ut = new Set<number>();
  if (!(maxL > 0) || butar.length < 3) return ut;
  const allar = [...butar, ...fastar], n = allar.length;
  const f = allar.map((_, k) => k);
  const rot = (k: number): number => (f[k] === k ? k : (f[k] = rot(f[k])));
  const nalaegt = (a: HLina, b: HLina) => {
    const q = a.p.length;
    for (const [x, y] of [[a.p[0], a.p[1]], [a.p[q - 2], a.p[q - 1]]]) if (fjarlaegdFraLinu(x, y, b.p) <= (a.t + b.t) / 2 + bil) return true;
    return false;
  };
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const a = allar[i], b = allar[j];
      const A: P = [a.p[0], a.p[1]], B: P = [a.p[a.p.length - 2], a.p[a.p.length - 1]], C: P = [b.p[0], b.p[1]], D: P = [b.p[b.p.length - 2], b.p[b.p.length - 1]];
      if (nalaegt(a, b) || nalaegt(b, a) || skerast(A, B, C, D)) f[rot(i)] = rot(j);
    }
  const hopar = new Map<number, number[]>();
  for (let i = 0; i < n; i++) hopar.set(rot(i), [...(hopar.get(rot(i)) ?? []), i]);
  for (const h of hopar.values()) {
    if (h.length < 3 || h.some((i) => i >= butar.length || (butar[i].tegund && butar[i].tegund !== "veggur"))) continue;
    const L = h.map((i) => butar[i]);
    // lokaður: báðir endar hverrar línu snerta aðra línu hópsins (opinn hópur: aðeins ef hann er smár, ≤ opinnLang á lengd)
    const lokadur = h.every((i) => { const b = butar[i], q = b.p.length; return endiTengdur(b.p[0], b.p[1], b.t, i, butar, bil) && endiTengdur(b.p[q - 2], b.p[q - 1], b.t, i, butar, bil); });
    if (!lokadur && !(opinnLang > 0)) continue;
    // rammi í stefnu lengstu línunnar
    const lengst = L.reduce((x, y) => (lengdLinu(y.p) > lengdLinu(x.p) ? y : x));
    const q = lengst.p.length, ll = lengdLinu(lengst.p) || 1, ux = (lengst.p[q - 2] - lengst.p[0]) / ll, uy = (lengst.p[q - 1] - lengst.p[1]) / ll;
    let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
    for (const b of L)
      for (let k = 0; k + 1 < b.p.length; k += 2) {
        const s = b.p[k] * ux + b.p[k + 1] * uy, t = -b.p[k] * uy + b.p[k + 1] * ux;
        s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t);
      }
    const mjo = Math.min(s1 - s0, t1 - t0), langt = Math.max(s1 - s0, t1 - t0);
    if (!lokadur && (langt > opinnLang || h.length < opinnFjoldi)) continue;
    if (mjo >= minL && mjo <= maxL) for (const i of h) ut.add(i);
  }
  return ut;
}

/** Vísar stuttra búta (< lagmark) sem tengjast engu í hvorugum enda og skera enga aðra línu. `fastar` telja sem tengi. */
export function stakirButar(butar: HLina[], fastar: HLina[], lagmark: number, bil: number): Set<number> {
  const allar = [...butar, ...fastar];
  const ut = new Set<number>();
  butar.forEach((b, i) => {
    if (lengdLinu(b.p) >= lagmark) return;
    const n = b.p.length;
    const a = endiTengdur(b.p[0], b.p[1], b.t, i, allar, bil);
    const e = endiTengdur(b.p[n - 2], b.p[n - 1], b.t, i, allar, bil);
    if (a || e) return;
    // sker hann aðra línu (kross)?
    const A: P = [b.p[0], b.p[1]], B: P = [b.p[n - 2], b.p[n - 1]];
    for (let j = 0; j < allar.length; j++) {
      if (j === i) continue;
      const o = allar[j].p;
      for (let k = 2; k + 1 < o.length; k += 2) if (skerast(A, B, [o[k - 2], o[k - 1]], [o[k], o[k + 1]])) return;
    }
    ut.add(i);
  });
  return ut;
}

// ── heildarhreinsun (1–6) ──────────────────────────────────────────────────────────────────────────────────

export interface HreinsunNidurstada {
  linur: HLina[];
  talning: HreinsunTalning;
  fjarlaegdar: Fjarlaegd[];
}

/** Liðir 1–6 á nýju línunum (`nyjar`); `fastar` (veggir Agnars) eru óbreyttar. `dpm` = einingar línanna á metra. */
export function hreinsaVeggi(nyjar: HLina[], fastar: HLina[], dpm: number, vik: Vikmork = SJALFGEFIN_VIKMORK): HreinsunNidurstada {
  const talning = tomTalning();
  const fjarlaegdar: Fjarlaegd[] = [];
  const m = (x: number) => x * dpm;
  let butar = iButa(nyjar);
  // 1. strik-punkt
  const sp = strikPunktLinur(butar, dpm, vik.strikPunkt);
  if (sp.size) {
    butar.forEach((b, i) => sp.has(i) && fjarlaegdar.push({ p: b.p, astaeda: "strikpunkt" }));
    butar = butar.filter((_, i) => !sp.has(i));
    talning.strikPunkt = sp.size;
  }
  // 2. rétta — eftir blaðinu sjálfu þegar skönnunin er skökk (skekkjan mæld á löngu línunum)
  // Veggir Agnars (`fastar`) eru ALDREI snúnir, svo þeir eru mældir með: hafi hann teiknað ásrétta veggi dregur það
  // miðgildið að núlli og nýir veggir tilta ekki frá hans (Lisbeth 05.11.2026: 40 m veggur færðist 22 cm við −0,645°,
  // umfram smellaM 15 cm). ÞRÖSKULDUR: miðgildið er vegið með lengd, svo `fastar` ráða aðeins ef þeir eiga MEIRA EN
  // HELMING heildarlengdarinnar — mælt af Lisbeth 05.11.2026: 44 % → −0,64°, 55 % → 0°.
  const skekkja = vik.skekkjaGradur != null ? vik.skekkjaGradur : maelaSkekkju([...butar, ...fastar], dpm, vik.rettaGradur);
  talning.skekkja = Math.round(skekkja * 100) / 100;
  butar = butar.map((b) => {
    const r = retta(b.p, vik.rettaGradur, skekkja);
    if (!r) return b;
    talning.rettir++;
    return { ...b, p: r };
  });
  // 3. sameina samlínu (og tvítekningar ofan á föstum línum)
  const s = sameinaSamlinur(butar, m(vik.samlinaBilM), m(vik.samlinaThvertM), fastar);
  butar = s.butar;
  talning.sameinadir = s.horfnir;
  // 4. smella (≤ smellaM): horn, T og samlína
  const t1 = tengjaEnda(butar, fastar, m(vik.smellaM), m(vik.smellaM));
  butar = t1.butar;
  talning.smellt = t1.fjoldi;
  // 5. lengja (≤ lengjaM) að næsta vegg
  const t2 = tengjaEnda(butar, fastar, m(vik.lengjaM), m(vik.lengjaM));
  butar = t2.butar;
  talning.lengdir = t2.fjoldi;
  // samlína sem lokaðist í 4–5 rennur saman (endar mætast á miðju)
  const s2 = sameinaSamlinur(butar, m(0.01), m(vik.samlinaThvertM), fastar);
  butar = s2.butar;
  talning.sameinadir += s2.horfnir;
  // 6. stakir stuttir (tvær umferðir: brottfall getur losað næsta)
  for (let umf = 0; umf < 2; umf++) {
    const st = stakirButar(butar, fastar, m(vik.stakurM), m(0.04));
    if (!st.size) break;
    butar.forEach((b, i) => st.has(i) && fjarlaegdar.push({ p: b.p, astaeda: "stakur" }));
    butar = butar.filter((_, i) => !st.has(i));
    talning.stakir += st.size;
  }
  // 6b. hillur: langir bútar sem enda hvergi í vegg (einn skammtur — rekkar tengjast ekki hver öðrum)
  const hi = hillurButar(butar, fastar, m(vik.hillurM), m(vik.hillurTengingM), vik.hillurSystkini, m(vik.hillurRodM), m(vik.hillurEinarUndirM));
  if (hi.size) {
    butar.forEach((b, i) => hi.has(i) && fjarlaegdar.push({ p: b.p, astaeda: "hilla" }));
    butar = butar.filter((_, i) => !hi.has(i));
    talning.hillur = hi.size;
  }
  // 6c. einangraðir mjóir kassar (smurgryfja, borð)
  const ka = kassaButar(butar, fastar, m(vik.hillurTengingM), m(vik.kassiMinM), m(vik.kassiMaxM), m(vik.kassiOpinnM ?? 0), vik.kassiOpinnFjoldi ?? 3);
  if (ka.size) {
    butar.forEach((b, i) => ka.has(i) && fjarlaegdar.push({ p: b.p, astaeda: "kassi" }));
    butar = butar.filter((_, i) => !ka.has(i));
    talning.kassar = ka.size;
  }
  butar = butar.filter((b) => lengdLinu(b.p) > m(0.02));
  return { linur: butar, talning, fjarlaegdar };
}

// ── 7. utan húss ───────────────────────────────────────────────────────────────────────────────────────────

export interface Rammi {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface HusUtlina {
  /** Útlínan er teiknuð í höndunum (uttekt.husUtlina) — vélin reiknaði hana ekki. */
  handvirk?: boolean;
  /** Er punkturinn innan útlínu hússins (eða húskassans ef útlínan lokaðist ekki)? */
  inni: (x: number, y: number) => boolean;
  /** Lokaðist útlínan (rými inni ≥ fjórðungur kassans)? Annars er aðeins kassinn notaður. */
  lokud: boolean;
  /** Kassi hússins (aðalhluti). */
  kassi: Rammi | null;
  /** Rúðustærð (einingar) — fyrir prófanir. */
  reitur: number;
}

/** Svigrúm handteiknaðrar útlínu: veggur á jaðrinum liggur oft nokkrum sentimetrum utan við útlínu sem er teiknuð með augunum,
 * og miðlína hans mátti þá ekki lenda „utan húss" og fara. 0,3 m = tvöföld þykkt venjulegs útveggjar. */
export const HAND_SPASSIA_M = 0.3;

/** Gild handteiknuð útlína: jafn fjöldi endanlegra talna, ≥ 3 horn. Annars null (vélin reiknar þá). */
export function lesaHandUtlinu(v: unknown): number[] | null {
  if (!Array.isArray(v) || v.length < 6 || v.length % 2) return null;
  for (const n of v) if (typeof n !== "number" || !Number.isFinite(n)) return null;
  return v as number[];
}

/** Kassi handteiknaðrar útlínu (flat [x,y,…]) með `spassia` (hlutfall lengri hliðar) hvoru megin — skurður hæðar þegar
 * Agnar hefur teiknað Húsið: hann ræður, vélin giskar ekki á kassa úr veggjum (Agnar 06.11.2026: „ráðið hvað telst vera húsið“). */
export function kassiUtlinu(utlina: number[], spassia = 0.025): Rammi | null {
  const p = lesaHandUtlinu(utlina);
  if (!p) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < p.length; i += 2) {
    x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]);
    y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
  }
  if (!(x1 > x0) || !(y1 > y0)) return null;
  const sp = spassia * Math.max(x1 - x0, y1 - y0);
  return { x0: x0 - sp, y0: y0 - sp, x1: x1 + sp, y1: y1 + sp };
}

/** Hliðar handteiknaðrar útlínu sem enginn veggur liggur þegar eftir — útveggirnir sem vantar (Agnar 10.11.2026: 2. hæð
 * Breiðhöfða 13, vöruhús með hárfínum tvöföldum útveggjalínum sem hvorki veggjavélin né þunnveggjaleitin sér: vélin fann
 * aðeins efri útvegginn). Hlið telst þakin ef ≥ `thekja` af sýnishornum hennar eru innan `nandM` frá veggbút sem liggur
 * samsíða henni (±20°). Skilar hverri óþakinni hlið sem [ax, ay, bx, by] í sömu hnitum og útlínan. */
export function utveggirSemVantar(utlina: number[], veggir: HLina[], dpm: number, st: { nandM?: number; thekja?: number } = {}): number[][] {
  const p = lesaHandUtlinu(utlina);
  if (!p || !(dpm > 0)) return [];
  const nand = (st.nandM ?? 0.6) * dpm, thekja = st.thekja ?? 0.7;
  const butar: number[][] = [];
  for (const l of veggir) {
    if (l.tegund === "hurd") continue;
    for (let i = 0; i + 3 < l.p.length; i += 2) butar.push([l.p[i], l.p[i + 1], l.p[i + 2], l.p[i + 3]]);
  }
  const COS20 = Math.cos((20 * Math.PI) / 180);
  const ut: number[][] = [];
  const n = p.length / 2;
  for (let i = 0; i < n; i++) {
    const ax = p[2 * i], ay = p[2 * i + 1], bx = p[2 * ((i + 1) % n)], by = p[2 * ((i + 1) % n) + 1];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    if (!(len > 0.5 * dpm)) continue; // styttri en hálfur metri: ekki veggur
    const ux = dx / len, uy = dy / len;
    const samsida = butar.filter((b) => {
      const bl = Math.hypot(b[2] - b[0], b[3] - b[1]);
      return bl > 0 && Math.abs(((b[2] - b[0]) * ux + (b[3] - b[1]) * uy) / bl) >= COS20;
    });
    const syni = Math.max(8, Math.ceil(len / (0.5 * dpm)));
    let thakin = 0;
    for (let k = 0; k < syni; k++) {
      const t = (k + 0.5) / syni, x = ax + dx * t, y = ay + dy * t;
      for (const b of samsida) {
        const ex = b[2] - b[0], ey = b[3] - b[1], l2 = ex * ex + ey * ey;
        const s = l2 > 0 ? Math.max(0, Math.min(1, ((x - b[0]) * ex + (y - b[1]) * ey) / l2)) : 0;
        if (Math.hypot(x - (b[0] + ex * s), y - (b[1] + ey * s)) <= nand) {
          thakin++;
          break;
        }
      }
    }
    if (thakin / syni < thekja) ut.push([ax, ay, bx, by]);
  }
  return ut;
}

/** Punktur innan margstiku (geislaregla). */
export function punktIFjolhyrningi(x: number, y: number, p: number[]): boolean {
  let inni = false;
  const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = p[2 * i], yi = p[2 * i + 1], xj = p[2 * j], yj = p[2 * j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inni = !inni;
  }
  return inni;
}

/** Stysta fjarlægð punkts frá jaðri margstiku. */
export function fjarlaegdFraJadri(x: number, y: number, p: number[]): number {
  let best = Infinity;
  const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = p[2 * j], ay = p[2 * j + 1], bx = p[2 * i], by = p[2 * i + 1];
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    const u = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0;
    best = Math.min(best, Math.hypot(x - (ax + u * dx), y - (ay + u * dy)));
  }
  return best;
}

/** Útlína hússins úr línunum: línurnar teiknaðar þykkar (lokunM / 2 hvoru megin, svo op ≤ lokunM lokist), flætt utan frá
 * og stærsti samfelldi hlutinn sem flóðið náði ekki = húsið (veggir + rými). Stakir hlutir utan þess (lóðarmörk,
 * nágrannahús, norðurör, titilreitur) eru utan húss. Leki útlínan (stórt op án hurðar) er aðeins kassinn notaður. */
export function husUtlina(
  linur: HLina[],
  dpm: number,
  lokunM = SJALFGEFIN_VIKMORK.lokunM,
  hlutHus = SJALFGEFIN_VIKMORK.husHlutur,
  handvirk: number[] | null = null
): HusUtlina {
  const reitur = Math.max(1e-6, 0.1 * dpm);
  // HANDTEIKNUÐ ÚTLÍNA GENGUR ALLTAF FYRIR (Agnar 06.11.2026): vélin reiknar ekki neitt þegar hún er til.
  const hand = lesaHandUtlinu(handvirk);
  if (hand) {
    const sv = HAND_SPASSIA_M * dpm;
    let hx0 = Infinity, hy0 = Infinity, hx1 = -Infinity, hy1 = -Infinity;
    for (let i = 0; i < hand.length; i += 2) {
      hx0 = Math.min(hx0, hand[i]);
      hx1 = Math.max(hx1, hand[i]);
      hy0 = Math.min(hy0, hand[i + 1]);
      hy1 = Math.max(hy1, hand[i + 1]);
    }
    return {
      handvirk: true,
      lokud: true,
      kassi: { x0: hx0, y0: hy0, x1: hx1, y1: hy1 },
      reitur,
      inni: (x, y) => punktIFjolhyrningi(x, y, hand) || fjarlaegdFraJadri(x, y, hand) <= sv,
    };
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of linur)
    for (let i = 0; i + 1 < l.p.length; i += 2) {
      x0 = Math.min(x0, l.p[i]);
      x1 = Math.max(x1, l.p[i]);
      y0 = Math.min(y0, l.p[i + 1]);
      y1 = Math.max(y1, l.p[i + 1]);
    }
  if (!Number.isFinite(x0)) return { inni: () => true, lokud: false, kassi: null, reitur };
  const sp = 3 * dpm;
  x0 -= sp;
  y0 -= sp;
  x1 += sp;
  y1 += sp;
  const W = Math.max(1, Math.ceil((x1 - x0) / reitur)), H = Math.max(1, Math.ceil((y1 - y0) / reitur));
  if (W * H > 12e6) return { inni: () => true, lokud: false, kassi: null, reitur };
  const veggur = new Uint8Array(W * H);
  const R = (lokunM / 2) * dpm;
  for (const l of linur) {
    for (let i = 2; i + 1 < l.p.length; i += 2) {
      const ax = l.p[i - 2], ay = l.p[i - 1], bx = l.p[i], by = l.p[i + 1];
      const h = l.t / 2 + R;
      const cx0 = Math.max(0, Math.floor((Math.min(ax, bx) - h - x0) / reitur)), cx1 = Math.min(W - 1, Math.ceil((Math.max(ax, bx) + h - x0) / reitur));
      const cy0 = Math.max(0, Math.floor((Math.min(ay, by) - h - y0) / reitur)), cy1 = Math.min(H - 1, Math.ceil((Math.max(ay, by) + h - y0) / reitur));
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      for (let cy = cy0; cy <= cy1; cy++) {
        const py = y0 + (cy + 0.5) * reitur;
        for (let cx = cx0; cx <= cx1; cx++) {
          const px = x0 + (cx + 0.5) * reitur;
          const u = L2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0;
          if (Math.hypot(px - (ax + u * dx), py - (ay + u * dy)) <= h) veggur[cy * W + cx] = 1;
        }
      }
    }
  }
  // flóð utan frá (4-tengt)
  const uti = new Uint8Array(W * H);
  const stafli = new Int32Array(W * H);
  let top = 0;
  const yta = (q: number) => {
    if (!uti[q] && !veggur[q]) {
      uti[q] = 1;
      stafli[top++] = q;
    }
  };
  for (let x = 0; x < W; x++) {
    yta(x);
    yta((H - 1) * W + x);
  }
  for (let y = 0; y < H; y++) {
    yta(y * W);
    yta(y * W + W - 1);
  }
  while (top) {
    const q = stafli[--top], qx = q % W;
    if (qx > 0) yta(q - 1);
    if (qx < W - 1) yta(q + 1);
    if (q >= W) yta(q - W);
    if (q < W * (H - 1)) yta(q + W);
  }
  // samfelldir hlutar hússins (allt sem flóðið náði ekki)
  const merki = new Int32Array(W * H);
  let n = 0, best = 0, bestFlat = 0;
  const kassar: Rammi[] = [];
  const flatar: number[] = [];
  for (let i = 0; i < W * H; i++) {
    if (uti[i] || merki[i]) continue;
    n++;
    let flat = 0, kx0 = W, ky0 = H, kx1 = 0, ky1 = 0;
    stafli[(top = 0)] = i;
    top = 1;
    merki[i] = n;
    while (top) {
      const q = stafli[--top], qx = q % W, qy = (q - qx) / W;
      flat++;
      if (qx < kx0) kx0 = qx;
      if (qx > kx1) kx1 = qx;
      if (qy < ky0) ky0 = qy;
      if (qy > ky1) ky1 = qy;
      const nb = [qx > 0 ? q - 1 : -1, qx < W - 1 ? q + 1 : -1, q >= W ? q - W : -1, q < W * (H - 1) ? q + W : -1];
      for (const r of nb) {
        if (r < 0 || uti[r] || merki[r]) continue;
        merki[r] = n;
        stafli[top++] = r;
      }
    }
    kassar[n] = { x0: kx0, y0: ky0, x1: kx1, y1: ky1 };
    flatar[n] = flat;
    if (flat > bestFlat) {
      bestFlat = flat;
      best = n;
    }
  }
  if (!best) return { inni: () => true, lokud: false, kassi: null, reitur };
  const k = kassar[best];
  let rymi = 0;
  for (let i = 0; i < W * H; i++) if (merki[i] === best && !veggur[i]) rymi++;
  const kassiFlat = (k.x1 - k.x0 + 1) * (k.y1 - k.y0 + 1);
  const lokud = rymi >= kassiFlat * 0.25;
  let kassi: Rammi = { x0: x0 + k.x0 * reitur, y0: y0 + k.y0 * reitur, x1: x0 + (k.x1 + 1) * reitur, y1: y0 + (k.y1 + 1) * reitur };
  // Útlínan lokaðist ekki (óþétt skönnun, op án hurðar): stærsta „lokaða“ svæðið er þá oft aðeins eitt herbergi — kassinn utan um
  // það henti 80 af 110 veggjum á Breiðhöfða 13 (2018-skönnun, 04.11.2026: 87 fjarlægð, 42 eftir). Varaleiðin er því kassi
  // hússins úr veggjaklösunum (husKassi) — hann nær yfir húsið allt og heldur öllu nema lóðarmörkum og titilreit.
  if (!lokud) {
    const hk = husKassi(linur, dpm, { spassia: 0.02, hlutur: hlutHus });
    if (hk) kassi = { x0: Math.min(kassi.x0, hk.x0), y0: Math.min(kassi.y0, hk.y0), x1: Math.max(kassi.x1, hk.x1), y1: Math.max(kassi.y1, hk.y1) };
  }
  const inni = (x: number, y: number) => {
    const cx = Math.floor((x - x0) / reitur), cy = Math.floor((y - y0) / reitur);
    if (cx < 0 || cy < 0 || cx >= W || cy >= H) return false;
    if (lokud) return merki[cy * W + cx] === best;
    return x >= kassi.x0 - dpm && x <= kassi.x1 + dpm && y >= kassi.y0 - dpm && y <= kassi.y1 + dpm;
  };
  return { inni, lokud, kassi, reitur };
}

/** Vísar línanna (`nyjar`) sem standa utan húss: minna en helmingur sýna á miðlínunni er innan útlínunnar.
 * ÚTSTÆÐAR (lota 5, umferð 3; `utstaedD` > 0, dílar): lína sem stendur ÚT úr húsinu — ás-, málsetningar- og hjálparlínur
 * sem byrja á útvegg — telst líka utan: meirihluti sýnanna hefur utanhúss á BÁÐA vegu í `utstaedD` fjarlægð þvert á línuna
 * (útlínan er flóð um þykkt teiknaðar línur, svo slík lína fær sína eigin „inni"-rönd). Útveggur hefur hús öðrum megin. */
export function utanHuss(nyjar: HLina[], hus: HusUtlina, utstaedD = 0): Set<number> {
  const ut = new Set<number>();
  nyjar.forEach((l, i) => {
    let alls = 0, inni = 0, utst = 0;
    for (let k = 2; k + 1 < l.p.length; k += 2) {
      const ax = l.p[k - 2], ay = l.p[k - 1], bx = l.p[k], by = l.p[k + 1];
      const L = Math.hypot(bx - ax, by - ay) || 1, nx = (-(by - ay) / L) * utstaedD, ny = ((bx - ax) / L) * utstaedD;
      for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        alls++;
        const x = ax + (bx - ax) * f, y = ay + (by - ay) * f;
        if (hus.inni(x, y)) inni++;
        if (utstaedD > 0 && !hus.inni(x + nx, y + ny) && !hus.inni(x - nx, y - ny)) utst++;
      }
    }
    if (alls && (inni * 2 < alls || utst * 2 > alls)) ut.add(i);
  });
  return ut;
}

/** ÚTSTÆÐIR ENDAR (lota 5, umferð 3): lína sem nær út fyrir húsið — eldveggur sem rann saman við áslínu, útveggur sem
 * lengdist í málsetningu — er skorin við útlínuna: endabútar þar sem sýnin (á `skref` dílum) eru utan húss eða hafa utanhúss á
 * BÁÐA vegu í `utstaedD` fjarlægð falla af. Skilar nýjum línum (sami fjöldi og röð; óbreyttar þar sem ekkert stóð út). */
export function skeraUtstaedaEnda(linur: HLina[], hus: HusUtlina, utstaedD: number, skref: number, lagmark: number): { linur: HLina[]; skornir: number } {
  let skornir = 0;
  const ut = linur.map((l) => {
    if (l.p.length !== 4 || !(utstaedD > 0)) return l;
    const [ax, ay, bx, by] = l.p, L = Math.hypot(bx - ax, by - ay);
    if (L < 2 * skref) return l;
    const n = Math.ceil(L / skref), nx = (-(by - ay) / L) * utstaedD, ny = ((bx - ax) / L) * utstaedD;
    const gott = (k: number) => {
      const f = k / n, x = ax + (bx - ax) * f, y = ay + (by - ay) * f;
      return hus.inni(x, y) && (hus.inni(x + nx, y + ny) || hus.inni(x - nx, y - ny));
    };
    let k0 = 0, k1 = n;
    while (k0 <= n && !gott(k0)) k0++;
    while (k1 >= k0 && !gott(k1)) k1--;
    if (k0 > k1) return l; // öll lína utan — utanHuss sér um hana
    if (k0 === 0 && k1 === n) return l;
    const f0 = k0 / n, f1 = k1 / n;
    if ((f1 - f0) * L < lagmark) return l;
    skornir++;
    return { ...l, p: [ax + (bx - ax) * f0, ay + (by - ay) * f0, ax + (bx - ax) * f1, ay + (by - ay) * f1] };
  });
  return { linur: ut, skornir };
}

// ── húsið á blaðinu (skurður) ──────────────────────────────────────────────────────────────────────────────

/** Kassi hússins á blaðinu úr veggjunum: klasar veggjanetsins (veggir sem snertast innan `tengiM`), vegnir með lengd ×
 * þykkt (hús er úr þykkum veggjum, titilreitur og málsetning úr línum); stærsti klasinn + álmur (≥ 20 % af honum eða heil
 * herbergi, innan `almaM` frá því sem er með). Álma með þunna veggi (< 0,6 af þykkt hússins) kemst aðeins inn ef hún hallar
 * sér að húsinu: veggir á þrem hliðum og opin að því. Þunnur klasi sem UMLYKUR veggjaklasa er lóðarmörk eða rammi; bygging (heil, eða opin
 * en með vegg að aðalhúsinu) meira en `annadHusM` frá heilum aðalklasa er annað hús. Skilar kassanum með `spassia` (hlutfall
 * lengri hliðar) hvoru megin, eða null. */
export function husKassi(linur: HLina[], dpm: number, st: { tengiM?: number; almaM?: number; spassia?: number; hlutur?: number; annadHusM?: number } = {}): (Rammi & { veggir: number; klasar: number }) | null {
  const butar = iButa(linur).filter((b) => tegundAf(b) !== "hurd");
  const n = butar.length;
  if (n < 4) return null;
  const tengi = (st.tengiM ?? 1) * dpm, alma = (st.almaM ?? 4) * dpm;
  const rot = Array.from({ length: n }, (_, i) => i);
  const finna = (i: number): number => {
    while (rot[i] !== i) {
      rot[i] = rot[rot[i]];
      i = rot[i];
    }
    return i;
  };
  const kassi = butar.map((b) => [Math.min(b.p[0], b.p[2]), Math.min(b.p[1], b.p[3]), Math.max(b.p[0], b.p[2]), Math.max(b.p[1], b.p[3])]);
  const rod = butar.map((_, i) => i).sort((a, b) => kassi[a][0] - kassi[b][0]);
  for (let ii = 0; ii < n; ii++) {
    const i = rod[ii];
    for (let jj = ii + 1; jj < n; jj++) {
      const j = rod[jj];
      const bil = tengi + (butar[i].t + butar[j].t) / 2;
      if (kassi[j][0] - bil > kassi[i][2]) break;
      if (kassi[i][1] - bil > kassi[j][3] || kassi[j][1] - bil > kassi[i][3]) continue;
      const a = butar[i].p, b = butar[j].p;
      const d = skerast([a[0], a[1]], [a[2], a[3]], [b[0], b[1]], [b[2], b[3]])
        ? 0
        : Math.min(fjarlaegdFraLinu(a[0], a[1], b), fjarlaegdFraLinu(a[2], a[3], b), fjarlaegdFraLinu(b[0], b[1], a), fjarlaegdFraLinu(b[2], b[3], a));
      if (d <= bil) rot[finna(i)] = finna(j);
    }
  }
  type Klasi = Rammi & { flat: number; thungi: number; lengd: number; thykktSum: number; butar: HLina[]; med: boolean };
  const K = new Map<number, Klasi>();
  butar.forEach((b, i) => {
    const r = finna(i);
    const q: Klasi = K.get(r) ?? { flat: 0, thungi: 0, lengd: 0, thykktSum: 0, butar: [], x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, med: false };
    q.butar.push(b);
    q.flat += lengdLinu(b.p) * Math.max(b.t, 0.05 * dpm);
    // Þungi ÁN þykktargólfs: gólfið (0,05 · dpm) lætur langa hárlínu vega meira en stuttan þykkan vegg — titilreitur,
    // ásalínur og lóðarmörk eru löng og þunn. Hlutfallsreglan hér neðar notar þennan þunga, ekki `flat` (Lisbeth 05.11.2026).
    q.thungi += lengdLinu(b.p) * Math.max(0, b.t - 0.02 * dpm) ** 1.5;
    q.lengd += lengdLinu(b.p);
    q.thykktSum += lengdLinu(b.p) * b.t;
    q.x0 = Math.min(q.x0, kassi[i][0]);
    q.y0 = Math.min(q.y0, kassi[i][1]);
    q.x1 = Math.max(q.x1, kassi[i][2]);
    q.y1 = Math.max(q.y1, kassi[i][3]);
    K.set(r, q);
  });
  const klasar = K.size;
  const thykkt = (q: Klasi) => (q.lengd > 0 ? q.thykktSum / q.lengd : 0);
  // Þykkt ÚTVEGGJA klasans: sú þykkt sem efsti fjórðungur af lengd hans nær. Meðalþykktin (thykkt) togast niður af þunnum
  // innveggjum og lætur 15 cm lóðarmörk líta út eins og veggi 25 cm húss.
  const efriCache = new Map<Klasi, number>();
  const thykktEfri = (q: Klasi) => {
    let v = efriCache.get(q);
    if (v === undefined) {
      v = 0;
      let s = 0;
      for (const b of [...q.butar].sort((a, c) => c.t - a.t)) {
        s += lengdLinu(b.p);
        if (s >= q.lengd * 0.25) {
          v = b.t;
          break;
        }
      }
      efriCache.set(q, v);
    }
    return v;
  };
  // Hliðar kassa klasans sem hafa veggi eftir sér: [efri, hægri, neðri, vinstri] (sama röð og útlínan í utveggirSemVantar).
  const thaktarCache = new Map<Klasi, boolean[]>();
  const thaktar = (q: Klasi): boolean[] => {
    let t = thaktarCache.get(q);
    if (!t) {
      const p = [q.x0, q.y0, q.x1, q.y0, q.x1, q.y1, q.x0, q.y1];
      const vantar = utveggirSemVantar(p, q.butar, dpm);
      t = [0, 1, 2, 3].map((i) => !vantar.some((s) => s[0] === p[2 * i] && s[1] === p[2 * i + 1] && s[2] === p[(2 * i + 2) % 8] && s[3] === p[(2 * i + 3) % 8]));
      thaktarCache.set(q, t);
    }
    return t;
  };
  // Heil bygging eða herbergi: a.m.k. 3 m á báða vegu og veggir eftir hliðum kassans (mest `vantar` hliðar óþaktar).
  const heill = (q: Klasi, vantar: number) => Math.min(q.x1 - q.x0, q.y1 - q.y0) >= 3 * dpm && thaktar(q).filter((t) => !t).length <= vantar;
  const umlykur = (f: Rammi, g: Rammi, bil: number) => g.x0 - f.x0 >= bil && g.y0 - f.y0 >= bil && f.x1 - g.x1 >= bil && f.y1 - g.y1 >= bil;
  // LÓÐARMÖRK OG RAMMI (7663bfd9): klasi sem umlykur annan veggjaklasa með ≥ 1 m bili á öllum hliðum OG er miklu þynnri en
  // hann (< 12 cm og < 0,6 af þykkt hans) er ekki hús. Útveggir eru aldrei svo þunnir á við það sem þeir umlykja. Tekinn út
  // áður en aðalklasinn er valinn — á lítið hús á stórri lóð báru mörkin meiri flöt en húsið.
  // VEGGJAÞYKK LÓÐARMÖRK (7663bfd9, seinni umferð): lóðarmörk teiknuð 12–18 cm þykk komust enn inn. Þau eru líka mörk ef þau
  // umlykja klasa á stærð við hús (≥ 3 m á báða vegu, ≥ 20 % af þeirra eigin fleti) með ≥ 2 m bili á öllum hliðum og eru þynnri
  // en þrír fjórðu af þykkt ÚTVEGGJA hans (efsti fjórðungur lengdar, ekki meðalþykkt). Þakið 18 cm er það eina sem skilur lóð frá
  // útveggjum vöruhúss utan um þykkari kjarna: útveggir 18 cm og þykkari standa því áfram, líka þótt þeir séu lóð (þekkt takmörk).
  const mork = [...K].filter(([, f]) => {
    const tf = thykkt(f);
    if (!(tf < 0.18 * dpm)) return false;
    return [...K.values()].some((g) => {
      if (g === f || g.flat < f.flat * 0.2) return false;
      if (tf < 0.12 * dpm && tf < 0.6 * thykkt(g) && umlykur(f, g, dpm)) return true;
      return tf < 0.75 * thykktEfri(g) && umlykur(f, g, 2 * dpm) && Math.min(g.x1 - g.x0, g.y1 - g.y0) >= 3 * dpm;
    });
  });
  for (const [r] of mork) K.delete(r);
  let adal: Klasi | null = null;
  for (const q of K.values()) if (!adal || q.flat > adal.flat) adal = q;
  if (!adal) return null;
  adal.med = true;
  const bilK = (a: Rammi, b: Rammi) => Math.max(0, Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1), Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1));
  // Hliðin á q sem snýr að o: 0 efri, 1 hægri, 2 neðri, 3 vinstri (eftir því á hvorum ásnum kassarnir eru lengra í sundur).
  const hlidAdHusi = (q: Rammi, o: Rammi) => {
    const ex = Math.max(o.x0 - q.x1, q.x0 - o.x1), ey = Math.max(o.y0 - q.y1, q.y0 - o.y1);
    return ex >= ey ? (q.x0 >= o.x1 ? 3 : 1) : q.y0 >= o.y1 ? 0 : 2;
  };
  // Álma sem hallar sér að húsinu: nákvæmlega EIN hlið er án veggja og hún er sú hlið sem er næst klasa sem er þegar með
  // (miðja hennar innan `alma` frá veggjum hans, nær en miðjur hinna hliða).
  const hallarSer = (q: Klasi) => {
    const th = thaktar(q);
    if (th.filter((t) => !t).length !== 1) return false;
    const p = [q.x0, q.y0, q.x1, q.y0, q.x1, q.y1, q.x0, q.y1];
    const naest = (i: number) => {
      const mx = (p[2 * i] + p[(2 * i + 2) % 8]) / 2, my = (p[2 * i + 1] + p[(2 * i + 3) % 8]) / 2;
      let d = Infinity;
      for (const o of K.values()) if (o.med) for (const b of o.butar) d = Math.min(d, fjarlaegdFraLinu(mx, my, b.p));
      return d;
    };
    const ops = th.indexOf(false), dOpin = naest(ops);
    return dOpin <= alma && [0, 1, 2, 3].every((i) => i === ops || naest(i) > dOpin);
  };
  // ÞUNGIR KLASAR ERU LÍKA HÚSIÐ (Agnar 05.11.2026, Nesdekk Breiðhöfði 13, 2. hæð: „2. hæð er ennþá krapp" — 41 af 66 veggjum fóru
  // sem „utan húss"). Stærsti klasinn var skrifstofuhornið (margir stuttir þykkir veggir) og ytri veggir lagersins voru hvorki
  // 20 % af honum né innan 4 m, svo kassinn náði aðeins yfir hornið. Klasi sem ber ≥ `hlutur` af heildar VEGGJAÞUNGA blaðsins
  // telst hluti hússins óháð fjarlægð. Þunginn vex með þykktinni í veldinu 1,5 og dregur frá 2 cm, svo hárlínur (titilreitur,
  // ásalínur, lóðarmörk) vega nánast ekkert hversu langar sem þær eru — mælt af Lisbeth 05.11.2026: með `flat` komust
  // titilreitur (8×4 m), nágrannahús og fjórar ásalínur inn í kassann.
  // Klasinn verður líka að vera Á STÆRÐ VIÐ húsið (þvermál ≥ 60 % af aðalklasanum): álma sama húss er stór, en nágrannahús,
  // titilreitur og bílskúr úti á lóð eru lítil þótt veggirnir séu þykkir (Lisbeth 05.11.2026: 6 × 5 m nágrannahús bar 11 %).
  {
    const thvermal = (q: { x0: number; y0: number; x1: number; y1: number }) => Math.hypot(q.x1 - q.x0, q.y1 - q.y0);
    const heild = [...K.values()].reduce((t, q) => t + q.thungi, 0);
    const lagm = heild * (st.hlutur ?? 0.08), stort = thvermal(adal) * 0.6;
    // ANNAÐ HÚS (7663bfd9): aðalklasinn og hinn eru báðir heilar byggingar og langt á milli. Fjarlægðin ein dugar ekki —
    // brotakenndir útveggir sama vöruhúss liggja 30–45 m frá aðalklasanum (Breiðhöfði 13, mæligögn R3) og eru ekki heilir.
    // OPIÐ NÁGRANNAHÚS (seinni umferð): hús sem blaðið klippir (tvær eða þrjár hliðar sjást) er líka annað hús ef HLIÐIN SEM
    // SNÝR AÐ AÐALHÚSINU er veggur — brot af sama húsi hafa þá hlið opna því húsið heldur áfram þangað. Aðalhúsið má vanta eina
    // hlið (skönnuð hús sjást sjaldan lokuð); lokaða nágrannann má aftur ekkert vanta.
    const annadHus = (q: Klasi) => {
      if (!(bilK(q, adal) > (st.annadHusM ?? 10) * dpm && heill(adal, 1))) return false;
      if (heill(q, 0)) return true;
      return heill(q, 2) && thaktar(q)[hlidAdHusi(q, adal)];
    };
    if (lagm > 0) for (const q of K.values()) if (q.thungi >= lagm && thvermal(q) >= stort && !annadHus(q)) q.med = true;
  }
  for (let breytt = true; breytt; ) {
    breytt = false;
    for (const q of K.values()) {
      // Álman verður að vera úr VEGGJAÞYKKUM línum: `flat` hefur þykktargólf svo blaðrammi og hárfín lóðarmörk (sem UMLYKJA
      // húsið, bilK = 0) komust inn sem „álma" (Lisbeth 05.11.2026). Meðalþykkt klasans (vegin með lengd) sker þau frá — og
      // hún fellir ekki litlar álmur eins og hlutfall af þunga HÚSSINS gerði: 8 × 6 m inngangsskúr úr 20 cm veggjum féll þá út.
      // Undir 20 % kemst klasinn samt inn ef hann er heilt herbergi úr veggjum á við húsið (6 × 5 m álma, 7663bfd9).
      // ÞUNNIR VEGGIR (seinni umferð): álma með veggi undir 0,6 af þykkt hússins komst ekki inn. Hún á samt heima ef hún HALLAR
      // SÉR AÐ HÚSINU: veggir á þrem hliðum og opin að húsinu, sem lokar henni — lokaður kassi úr þunnum línum (titilreitur,
      // gámur, húsgögn) gerir það ekki, og málsetningalínur eru undir 7 cm gólfinu hér neðar.
      if (q.med || (q.flat < adal.flat * 0.2 && !(heill(q, 1) && (thykkt(q) >= 0.6 * thykkt(adal) || hallarSer(q))))) continue;
      if (q.lengd > 0 && thykkt(q) < 0.07 * dpm) continue;
      for (const o of K.values()) {
        if (o.med && bilK(o, q) <= alma) {
          q.med = true;
          breytt = true;
          break;
        }
      }
    }
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of K.values()) {
    if (!q.med) continue;
    x0 = Math.min(x0, q.x0);
    y0 = Math.min(y0, q.y0);
    x1 = Math.max(x1, q.x1);
    y1 = Math.max(y1, q.y1);
  }
  const sp = Math.max(x1 - x0, y1 - y0) * (st.spassia ?? 0.025);
  return { x0: x0 - sp, y0: y0 - sp, x1: x1 + sp, y1: y1 + sp, veggir: n, klasar };
}
