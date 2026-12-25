// Hólf → rými (Rými V3, áfangi 1 — verk 7cb59dcb): lokuðu svæðin milli veggjanna verða fjölhyrningsrými.
// Hrein föll (engin DOM-, store- eða netköll) svo þau keyri í Worker. Aðferðin: docs/turbopaint-rymi-v3.md.
//
//  1. Veggir, gler, hurðir og svalir eru hindranir með sinni þykkt; stigar ekki.
//  2. LAUS veggendi (snertir engan annan vegg) leitar beint áfram að næsta vegg innan 1,4 m (dyr eða mjótt op sem
//     engin hurðarlína er í) og lokar þangað. Finnist enginn framlengist hann aðeins um 0,4 m. 1,4 m er MÆLT á fjórum
//     teikningum þar sem herbergin voru talin í höndunum (25.12.2026): flest þeirra urðu eitt hólf hvert við 1,4 m,
//     færri bæði við 1,2 m (dyr standa opnar) og 1,7 m (hólf klofna).
//  3. Rastað á 5 cm net og flóðfyllt utan frá; hvert svæði sem eftir stendur og er ≥ 2 m² er hólf.
//  4. Reitirnir undir framlengingunum fara aftur til næsta hólfs, svo framlenging sem lokaði engu skilji ekki eftir
//     fleyg inn í herbergið.
//  5. Útlínan rakin eftir reitajöðrunum og einfölduð (Douglas–Peucker, 10 cm). Flöturinn er því innanmál.
//  6. Hliðar sem fylgja vegg eru lagðar nákvæmlega að veggfletinum: netið eitt skeikar um allt að 2,5 cm á hvert mál.

import { rdp } from "./geometry";
import { polygonBox, shoelaceArea } from "./room-polygon";
import { DEFAULT_ROOM_NAME, fillAlpha } from "./rooms";
import type { VeggTegund } from "./teikning-veggir";
import type { BoardObject, RectObject } from "./types";
import { erVeggur, veggTegundAf } from "./veggja-leidretting";
import { heimsPunktar } from "./veggja-ritill";

/** Veggbútur sem hindrun: punktar [x0, y0, …] og þykkt, í sömu einingu (borðdílum). */
export type HolfVeggur = { p: number[]; t: number; tegund?: VeggTegund };

export type HolfStillingar = {
  /** Einingar punktanna á hvern metra (kvarðinn). */
  dpm: number;
  framlengingM?: number;
  /** Lengsta op (m) sem laus veggendi lokar ef veggur er beint á móti honum. 0 = aðeins `framlengingM`. */
  opM?: number;
  lagmarkM2?: number;
  reiturM?: number;
  einfoldunM?: number;
};

export type Holf = {
  /** Útlína hólfsins í einingum veggjanna, [x0, y0, …]. Eyja inni í hólfinu (lyftustokkur o.þ.h.) er skorin úr. */
  punktar: number[];
  /** Flatarmál útlínunnar í m² — sama tala og Magntaflan reiknar af rýminu. */
  m2: number;
};

export const HOLF_SJALFGEFID = { framlengingM: 0.4, opM: 1.4, lagmarkM2: 2, reiturM: 0.05, einfoldunM: 0.1 } as const;
/** Fleiri reitir en þetta (≈ 300 × 330 m) er nær örugglega rangur kvarði. */
const HAMARK_REITIR = 40_000_000;

type Butur = { ax: number; ay: number; bx: number; by: number; r: number; veggur: number };

function fjarlaegd(px: number, py: number, s: Butur): number {
  const vx = s.bx - s.ax;
  const vy = s.by - s.ay;
  const u = Math.max(0, Math.min(1, ((px - s.ax) * vx + (py - s.ay) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(px - s.ax - u * vx, py - s.ay - u * vy);
}

/** Veggbútarnir í metrum og framlengingarnar sem lokuðu lausu endarnir fá (hver sem sinn stutti bútur). */
function hindranir(veggir: HolfVeggur[], dpm: number, framl: number, op: number, reitur: number): { butar: Butur[]; lengingar: Butur[] } {
  const butar: Butur[] = [];
  const lengingar: Butur[] = [];
  const endar: { i: number; a: boolean }[] = [];
  let nr = 0;
  for (const v of veggir) {
    if (v.tegund === "stigi" || v.p.length < 4) continue;
    const r = Math.max(v.t / dpm / 2, reitur * 0.75);
    const fyrsti = butar.length;
    for (let i = 0; i + 3 < v.p.length; i += 2) {
      const s = { ax: v.p[i]! / dpm, ay: v.p[i + 1]! / dpm, bx: v.p[i + 2]! / dpm, by: v.p[i + 3]! / dpm, r, veggur: nr };
      if (Math.hypot(s.bx - s.ax, s.by - s.ay) > 1e-6) butar.push(s);
    }
    if (butar.length > fyrsti) endar.push({ i: fyrsti, a: true }, { i: butar.length - 1, a: false });
    nr += 1;
  }
  const hamark = Math.max(framl, op);
  if (hamark <= 0) return { butar, lengingar };

  // Lausleikinn er metinn á ÓFRAMLENGDU veggjunum, svo röð þeirra skipti ekki máli.
  for (const { i, a } of endar) {
    const s = butar[i]!;
    const [x, y, fx, fy] = a ? [s.ax, s.ay, s.bx, s.by] : [s.bx, s.by, s.ax, s.ay];
    const len = Math.hypot(x - fx, y - fy);
    const [dx, dy] = [(x - fx) / len, (y - fy) / len];
    // Aðrir bútar sem geta náðst héðan; bútur úr SAMA vegg telst aðeins ef endinn sjálfur liggur ekki á honum fyrir
    // fram (nágrannabútur brotalínunnar), svo lokuð brotalína teljist tengd en beinn endi lengist.
    const naerri = butar.filter((o, j) => {
      if (j === i) return false;
      if (o.veggur === s.veggur && Math.abs(j - i) === 1) return false;
      return fjarlaegd(x, y, o) <= hamark + o.r;
    });
    if (naerri.some((o) => fjarlaegd(x, y, o) <= o.r + 0.01)) continue;
    let lengd = framl;
    for (let t = 0.02; t < hamark; t += 0.02) {
      if (naerri.some((o) => fjarlaegd(x + dx * t, y + dy * t, o) <= o.r)) {
        lengd = t;
        break;
      }
    }
    if (lengd <= 0) continue;
    lengingar.push({ ax: x, ay: y, bx: x + dx * lengd, by: y + dy * lengd, r: s.r, veggur: s.veggur });
  }
  return { butar, lengingar };
}

/** Jaðarlykkjur svæðis (reitirnir með merkið `k`): reitahorn [x, y, …], svæðið alltaf sömu megin við gönguna, svo ytri
 * lykkjan og eyjurnar fá gagnstæða stefnu. */
function lykkjur(merki: Int32Array, W: number, k: number, reitir: number[]): number[][] {
  const V = W + 1; // hornapunktar í röð
  const ut = new Map<number, number[]>(); // upphafshorn → endahorn
  const baeta = (a: number, b: number) => {
    const l = ut.get(a);
    if (l) l.push(b);
    else ut.set(a, [b]);
  };
  for (const i of reitir) {
    const x = i % W;
    const y = (i - x) / W;
    const h = y * V + x;
    if (merki[i - W] !== k) baeta(h, h + 1);
    if (merki[i + 1] !== k) baeta(h + 1, h + V + 1);
    if (merki[i + W] !== k) baeta(h + V + 1, h + V);
    if (merki[i - 1] !== k) baeta(h + V, h);
  }
  const nidur: number[][] = [];
  for (const [byrjun, listi] of ut) {
    while (listi.length) {
      const punktar: number[] = [];
      let fra = byrjun;
      let til = listi.pop()!;
      let stefna = til - fra;
      punktar.push(fra % V, Math.floor(fra / V));
      while (til !== byrjun) {
        const naest = ut.get(til)!;
        // Þar sem tveir reitir mætast á horni eru tvær leiðir: beygja að svæðinu (hægri) heldur lykkjunni einfaldri.
        let val = 0;
        if (naest.length > 1) {
          const haegri = stefna === 1 ? V : stefna === V ? -1 : stefna === -1 ? -V : 1;
          val = Math.max(0, naest.findIndex((n) => n - til === haegri));
        }
        const [n] = naest.splice(val, 1);
        if (n! - til !== stefna) punktar.push(til % V, Math.floor(til / V)); // aðeins hornin, ekki beinu kaflarnir
        stefna = n! - til;
        fra = til;
        til = n!;
      }
      nidur.push(punktar);
    }
  }
  return nidur;
}

/** Douglas–Peucker á lokaðri lykkju: skipt um tvö fjarlægustu hornin svo hvorugt hverfi. */
function einfalda(p: number[], eps: number): number[] {
  const n = p.length / 2;
  if (n <= 4) return p;
  const fjaerst = (fra: number) => {
    let best = 0;
    let d = -1;
    for (let i = 0; i < n; i += 1) {
      const nytt = Math.hypot(p[i * 2]! - p[fra * 2]!, p[i * 2 + 1]! - p[fra * 2 + 1]!);
      if (nytt > d) [d, best] = [nytt, i];
    }
    return best;
  };
  const a = fjaerst(0);
  const b = fjaerst(a);
  const [m, k] = a < b ? [a, b] : [b, a];
  const fyrri = rdp(p.slice(m * 2, k * 2 + 2), eps);
  const seinni = rdp([...p.slice(k * 2), ...p.slice(0, m * 2 + 2)], eps);
  return [...fyrri.slice(0, -2), ...seinni.slice(0, -2)];
}

/** Eyjan `gat` skorin úr `ytri` um skurð milli nálægustu hornanna (lykkjurnar hafa gagnstæða stefnu). */
function skeraUr(ytri: number[], gat: number[]): number[] {
  let [bi, bj, d] = [0, 0, Infinity];
  for (let i = 0; i < ytri.length; i += 2) {
    for (let j = 0; j < gat.length; j += 2) {
      const nytt = Math.hypot(ytri[i]! - gat[j]!, ytri[i + 1]! - gat[j + 1]!);
      if (nytt < d) [bi, bj, d] = [i, j, nytt];
    }
  }
  return [...ytri.slice(0, bi + 2), ...gat.slice(bj), ...gat.slice(0, bj + 2), ...ytri.slice(bi)];
}

/** Lokuðu hólfin milli veggjanna, raðað ofan frá og niður, vinstri til hægri. `framvinda` fær hlutfallið 0–1 jafnóðum. */
export function finnaHolf(veggir: HolfVeggur[], st: HolfStillingar, framvinda?: (hlutfall: number) => void): Holf[] {
  const { framlengingM, opM, lagmarkM2, reiturM, einfoldunM } = { ...HOLF_SJALFGEFID, ...st };
  if (!(st.dpm > 0)) return [];
  const { butar, lengingar } = hindranir(veggir, st.dpm, framlengingM, opM, reiturM);
  if (!butar.length) return [];

  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of [...butar, ...lengingar]) {
    x0 = Math.min(x0, s.ax - s.r, s.bx - s.r);
    y0 = Math.min(y0, s.ay - s.r, s.by - s.r);
    x1 = Math.max(x1, s.ax + s.r, s.bx + s.r);
    y1 = Math.max(y1, s.ay + s.r, s.by + s.r);
  }
  const minX = x0 - 3 * reiturM;
  const minY = y0 - 3 * reiturM;
  const W = Math.ceil((x1 - minX) / reiturM) + 3;
  const H = Math.ceil((y1 - minY) / reiturM) + 3;
  if (W * H > HAMARK_REITIR) throw new Error("Svæðið er of stórt til að reikna hólf — er kvarðinn réttur? (K)");

  const net = new Uint8Array(W * H); // 0 autt · 1 veggur · 2 framlenging
  const rasta = (s: Butur, gildi: number) => {
    const xa = Math.max(0, Math.floor((Math.min(s.ax, s.bx) - s.r - minX) / reiturM));
    const xb = Math.min(W - 1, Math.ceil((Math.max(s.ax, s.bx) + s.r - minX) / reiturM));
    const ya = Math.max(0, Math.floor((Math.min(s.ay, s.by) - s.r - minY) / reiturM));
    const yb = Math.min(H - 1, Math.ceil((Math.max(s.ay, s.by) + s.r - minY) / reiturM));
    for (let y = ya; y <= yb; y += 1) {
      for (let x = xa; x <= xb; x += 1) {
        const i = y * W + x;
        if (net[i] === 0 && fjarlaegd(minX + (x + 0.5) * reiturM, minY + (y + 0.5) * reiturM, s) <= s.r) net[i] = gildi;
      }
    }
  };
  framvinda?.(0.1);
  for (const s of butar) rasta(s, 1);
  for (const s of lengingar) rasta(s, 2);
  framvinda?.(0.35);

  // Jaðarreitirnir eru alltaf auðir og utan hússins, svo nágrannar hólfareits eru ávallt innan netsins.
  const merki = new Int32Array(W * H); // 0 ómerkt · 1 utan hússins · 2… hólf
  // Nágranni utan netsins fær vísi sem hvorki net né merki eiga (undefined), svo hann uppfyllir aldrei skilyrðin.
  const nagrannar = (i: number) => {
    const x = i % W;
    return [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W];
  };
  const svaedi: number[][] = [[]]; // reitir hvers merkis
  const fylla = (byrjun: number) => {
    const k = svaedi.length;
    const reitir = [byrjun];
    merki[byrjun] = k;
    for (let n = 0; n < reitir.length; n += 1) {
      for (const j of nagrannar(reitir[n]!)) {
        if (merki[j] === 0 && net[j] === 0) {
          merki[j] = k;
          reitir.push(j);
        }
      }
    }
    svaedi.push(reitir);
  };
  fylla(0); // utan hússins
  for (let i = 0; i < W * H; i += 1) if (merki[i] === 0 && net[i] === 0) fylla(i);

  framvinda?.(0.6);

  // Framlengingarreitirnir fara til næsta svæðis; öll svæði vaxa samtímis, svo dyragat skiptist milli herbergjanna.
  const staerd = svaedi.map((r) => r.length);
  let jadar: number[] = [];
  for (let i = 0; i < W * H; i += 1) if (net[i] === 2) jadar.push(i);
  while (jadar.length) {
    const vex: [number, number][] = [];
    for (const i of jadar) {
      const n = nagrannar(i).find((j) => (merki[j] ?? 0) > 0);
      if (n !== undefined) vex.push([i, merki[n]!]);
    }
    if (!vex.length) break;
    for (const [i, k] of vex) {
      merki[i] = k;
      svaedi[k]!.push(i);
    }
    jadar = jadar.filter((i) => !merki[i]);
  }

  const flatarReits = reiturM * reiturM;
  const eps = einfoldunM / reiturM;
  const nidur: (Holf & { y: number; x: number })[] = [];
  for (let k = 2; k < svaedi.length; k += 1) {
    framvinda?.(0.7 + (0.3 * (k - 1)) / svaedi.length);
    if (staerd[k]! * flatarReits < lagmarkM2) continue;
    const allar = lykkjur(merki, W, k, svaedi[k]!).sort((a, b) => shoelaceArea(b) - shoelaceArea(a));
    const adVegg = (reitir: number[], inn: 1 | -1) =>
      leggjaAdVeggjum(reitir.map((v, n) => (n % 2 === 0 ? minX : minY) + v * reiturM), butar, inn).map((v, n) => (v - (n % 2 === 0 ? minX : minY)) / reiturM);
    let utlina = adVegg(einfalda(allar[0]!, eps), 1);
    for (const eyja of allar.slice(1)) {
      if (shoelaceArea(eyja) * flatarReits >= lagmarkM2) utlina = skeraUr(utlina, adVegg(einfalda(eyja, eps), -1));
    }
    if (utlina.length < 6) continue;
    const punktar = utlina.map((v, n) => ((n % 2 === 0 ? minX : minY) + v * reiturM) * st.dpm);
    const xs = utlina.filter((_, n) => n % 2 === 0);
    const ys = utlina.filter((_, n) => n % 2 === 1);
    nidur.push({ punktar, m2: shoelaceArea(utlina) * flatarReits, x: Math.min(...xs), y: Math.min(...ys) });
  }
  return nidur.sort((a, b) => a.y - b.y || a.x - b.x).map(({ punktar, m2 }) => ({ punktar, m2 }));
}

/** Hliðar útlínunnar lagðar að veggflötunum sem þær fylgja (metrar). `inn` = 1 ef rýmið er innan útlínunnar, −1 ef hún er
 * eyja. Horn færist aldrei meira en 15 cm; hlið án veggjar (op) heldur línunni sinni. */
function leggjaAdVeggjum(p: number[], butar: Butur[], inn: 1 | -1): number[] {
  const n = p.length / 2;
  let tvofalt = 0;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    tvofalt += p[2 * i]! * p[2 * j + 1]! - p[2 * j]! * p[2 * i + 1]!;
  }
  const snuningur = (tvofalt > 0 ? 1 : -1) * inn;
  type Lina = { x: number; y: number; dx: number; dy: number; fest: boolean };
  const linur: Lina[] = [];
  for (let i = 0; i < n; i += 1) {
    const [ax, ay, bx, by] = [p[2 * i]!, p[2 * i + 1]!, p[2 * ((i + 1) % n)]!, p[2 * ((i + 1) % n) + 1]!];
    const l = Math.hypot(bx - ax, by - ay) || 1e-9;
    const [dx, dy] = [(bx - ax) / l, (by - ay) / l];
    let lina: Lina = { x: ax, y: ay, dx, dy, fest: false };
    let mest = Math.min(0.2, l * 0.5);
    if (l >= 0.2) {
      for (const s of butar) {
        const sl = Math.hypot(s.bx - s.ax, s.by - s.ay);
        if (sl < 0.1) continue;
        const [ex, ey] = [(s.bx - s.ax) / sl, (s.by - s.ay) / sl];
        if (Math.abs(dx * ey - dy * ex) > 0.1) continue;
        // Veggflöturinn sem snýr að rýminu
        const att = Math.sign(-ey * -dy * snuningur + ex * dx * snuningur) || 1;
        const [nx, ny] = [-ey * att, ex * att];
        const fra = (x: number, y: number) => (x - s.ax) * nx + (y - s.ay) * ny - s.r;
        if (Math.abs(fra(ax, ay)) > 0.08 || Math.abs(fra(bx, by)) > 0.08) continue;
        const [u, v] = [(ax - s.ax) * ex + (ay - s.ay) * ey, (bx - s.ax) * ex + (by - s.ay) * ey];
        const sameiginlegt = Math.min(sl, Math.max(u, v)) - Math.max(0, Math.min(u, v));
        if (sameiginlegt <= mest) continue;
        mest = sameiginlegt;
        lina = { x: s.ax + nx * s.r, y: s.ay + ny * s.r, dx: ex, dy: ey, fest: true };
      }
    }
    linur.push(lina);
  }
  return Array.from({ length: n }, (_, i) => {
    const [x, y] = [p[2 * i]!, p[2 * i + 1]!];
    const [a, b] = [linur[(i + n - 1) % n]!, linur[i]!];
    if (!a.fest && !b.fest) return [x, y];
    const kross = a.dx * b.dy - a.dy * b.dx;
    let nytt: [number, number];
    if (Math.abs(kross) > 0.3) {
      const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / kross;
      nytt = [a.x + a.dx * t, a.y + a.dy * t];
    } else {
      const l = b.fest ? b : a;
      const t = (x - l.x) * l.dx + (y - l.y) * l.dy;
      nytt = [l.x + l.dx * t, l.y + l.dy * t];
    }
    return Math.hypot(nytt[0] - x, nytt[1] - y) <= 0.15 ? nytt : [x, y];
  }).flat();
}

/** Sýnilegu veggirnir á borðinu sem hindranir (borðhnit). */
export function veggirTilHolfa(objects: BoardObject[]): HolfVeggur[] {
  return objects.flatMap((o) => (!o.hidden && erVeggur(o) ? [{ p: heimsPunktar(o), t: o.strokeWidth, tegund: veggTegundAf(o) }] : []));
}

/** Hólfin sem rýmis-hlutir — sama snið og fjölhyrningsrými úr tólinu, merkt `ur: "veggir"` svo endurreikningur
 * skipti aðeins þeim út og snerti aldrei rými sem teiknuð eru í höndunum. */
export function rymiUrHolfum(holf: Holf[], still: { color: string; opacity: number; counted: boolean }, nyttId: () => string): RectObject[] {
  return holf.flatMap((h) => {
    const box = polygonBox(h.punktar);
    if (!box) return [];
    return [
      {
        id: nyttId(),
        type: "rect" as const,
        ...box,
        fill: fillAlpha(still.color, still.opacity),
        stroke: still.color,
        strokeWidth: 2,
        cornerRadius: 0,
        rotation: 0,
        opacity: 1,
        locked: false,
        hidden: false,
        name: DEFAULT_ROOM_NAME,
        isRoom: true,
        groupId: nyttId(),
        roomCounted: still.counted,
        roomOpacity: still.opacity,
        roomGataCount: 0,
        ur: "veggir" as const,
      },
    ];
  });
}
