// Það sem hægt er að raða inn í húsið. Hver hlutur er smíðaður úr kössum í réttri stærð (metrar).
// Miðjan er á gólfi í (0, 0), bakið snýr í −z og framhliðin í +z. IKEA-málin eru af vörusíðum IKEA.
import type { Staerd } from "./rumfraedi";
import type { Efni, Smidur } from "./smidur";

export interface Vara extends Staerd {
  heiti: string;
  flokkur: string;
  h: number;
  /** Breiddin er stillanleg. */
  teygja?: boolean;
  /** Dýptin eða hæðin er líka stillanleg: hlutur sem er til en ekki vara með föstum málum. */
  frjalst?: ("d" | "h")[];
  /** Hangir á vegg: neðri brún. */
  hangir?: number;
  ath?: string;
  gera: (s: Smidur, b: number, h: number, d: number) => void;
}

/** Skápur með framhliðum: radir = [hæðarhlutfall, fjöldi hurða] neðan frá. */
function skapur(s: Smidur, b: number, h: number, d: number, y: number, radir: [number, number][], hald = true) {
  s.kassi(b, h, d - 0.03, 0, y, -0.015, "hvitt");
  s.kassi(b - 0.004, h - 0.004, 0.01, 0, y + 0.002, d / 2 - 0.025, "skuggi", { linur: false }); // dökk rifa á milli hurða
  let n = y;
  for (const [hl, fj] of radir) {
    const fh = h * hl, fb = b / fj, lodrett = fh > 0.6;
    for (let i = 0; i < fj; i++) {
      const x = -b / 2 + fb * (i + 0.5);
      s.kassi(fb - 0.006, fh - 0.006, 0.02, x, n + 0.003, d / 2 - 0.01, "front");
      if (hald) s.kassi(lodrett ? 0.012 : Math.min(0.16, fb * 0.4), lodrett ? 0.18 : 0.012, 0.022, lodrett ? x + (i % 2 ? -1 : 1) * (fb / 2 - 0.05) : x, lodrett ? n + Math.min(fh * 0.5, 1) : n + fh - 0.06, d / 2 + 0.01, "stal");
    }
    n += fh;
  }
}
const hillur = (dalkar: number, radir: number): Vara["gera"] => (s, b, h, d) => {
  const t = 0.035;
  s.kassi(b, h, 0.01, 0, 0, -d / 2 + 0.005, "skuggi");
  for (let i = 0; i <= dalkar; i++) s.kassi(t, h, d, -b / 2 + t / 2 + ((b - t) * i) / dalkar, 0, 0, "hvitt");
  for (let j = 0; j <= radir; j++) s.kassi(b, t, d, 0, ((h - t) * j) / radir, 0, "hvitt");
};
const lina = (auka?: "vaskur" | "hella"): Vara["gera"] => (s, b, _h, d) => {
  s.kassi(b - 0.02, 0.08, d - 0.09, 0, 0, -0.02, "skuggi");
  const fj = Math.max(1, Math.round(b / 0.6)), fb = b / fj;
  for (let i = 0; i < fj; i++) s.fyrir(-b / 2 + fb * (i + 0.5), 0, 0, () => skapur(s, fb, 0.8, d - 0.02, 0.08, i % 2 ? [[0.5, 1], [0.5, 1]] : [[0.4, 1], [0.4, 1], [0.2, 1]]));
  s.kassi(b, 0.04, d + 0.01, 0, 0.88, 0.005, "bordplata");
  if (auka === "vaskur") {
    s.kassi(0.56, 0.006, 0.44, 0, 0.918, 0.01, "stal");
    s.kassi(0.46, 0.008, 0.34, 0, 0.918, 0.03, "skuggi");
    s.kassi(0.03, 0.26, 0.03, 0, 0.92, -0.2, "stal");
    s.kassi(0.025, 0.025, 0.18, 0, 1.16, -0.12, "stal");
  }
  if (auka === "hella") {
    s.kassi(0.58, 0.008, 0.5, 0, 0.92, 0, "skjar");
    s.kassi(0.56, 0.5, 0.02, 0, 0.3, d / 2 + 0.002, "skjar");
    s.kassi(0.46, 0.02, 0.03, 0, 0.74, d / 2 + 0.02, "stal");
  }
};
const rum: Vara["gera"] = (s, b, h, d) => {
  s.kassi(b, 0.28, d, 0, 0.06, 0, "hvitt");
  s.kassi(b, h, 0.05, 0, 0, -d / 2 + 0.025, "hvitt");
  s.kassi(b - 0.06, 0.2, d - 0.1, 0, 0.34, 0.02, "lin");
  s.kassi(b - 0.02, 0.07, d * 0.66, 0, 0.5, d * 0.15, "ull");
  const n = b > 1.3 ? 2 : 1;
  for (let i = 0; i < n; i++) s.kassi((b - 0.2) / n - 0.08, 0.13, 0.42, n === 1 ? 0 : (i ? 1 : -1) * (b / 4), 0.53, -d / 2 + 0.32, "pudi");
};
const sofi = (armar: boolean): Vara["gera"] => (s, b, h, d) => {
  const q = 0.95, z = -d / 2; // djúpt bak, armarnir ná fram í d
  s.kassi(b, 0.4, q, 0, 0.04, z + q / 2, "sofi");
  s.kassi(b, h - 0.04, 0.24, 0, 0.04, z + 0.12, "sofi");
  const n = Math.max(2, Math.round((b - 0.4) / 0.85)), pb = (b - 0.4) / n;
  for (let i = 0; i < n; i++) {
    const x = -b / 2 + 0.2 + pb * (i + 0.5);
    s.kassi(pb - 0.02, 0.16, q - 0.28, x, 0.42, z + 0.24 + (q - 0.28) / 2, "pudi");
    s.kassi(pb - 0.04, 0.34, 0.16, x, 0.56, z + 0.3, "pudi");
  }
  for (const a of [-1, 1]) {
    s.kassi(0.2, 0.6, q, a * (b / 2 - 0.1), 0.04, z + q / 2, "sofi");
    if (!armar) continue;
    s.kassi(0.95, 0.4, d - q, a * (b / 2 - 0.475), 0.04, z + q + (d - q) / 2, "sofi");
    s.kassi(0.9, 0.16, d - q, a * (b / 2 - 0.475), 0.42, z + q + (d - q) / 2, "pudi");
  }
};
const faetur = (s: Smidur, b: number, h: number, d: number, t: number, inn: number, efni: Efni = "hvitt") => {
  for (const a of [-1, 1]) for (const c of [-1, 1]) s.kassi(t, h, t, a * (b / 2 - inn), 0, c * (d / 2 - inn), efni);
};
const matstoll = (s: Smidur, x: number, z: number, snu: number, efni: Efni = "birki", fotur: Efni = "hvitt") => s.fyrir(x, z, snu, () => {
  s.kassi(0.44, 0.04, 0.44, 0, 0.44, 0, efni);
  s.kassi(0.44, 0.4, 0.03, 0, 0.48, -0.21, efni);
  faetur(s, 0.44, 0.44, 0.44, 0.035, 0.03, fotur);
});
const heill = (radir: [number, number][], hald = true): Vara["gera"] => (s, b, h, d) => skapur(s, b, h, d, 0, radir, hald);

export const VORUR: Record<string, Vara> = {
  lina: { heiti: "Neðri skápar með borðplötu", flokkur: "Eldhús", b: 1.2, d: 0.62, h: 0.92, teygja: true, ath: "METOD 60 cm djúpir, 80 cm skápur á 8 cm fótum", gera: lina() },
  linaVaskur: { heiti: "Neðri skápar með vaski", flokkur: "Eldhús", b: 1.2, d: 0.62, h: 0.92, teygja: true, ath: "METOD, vaskur í miðju", gera: lina("vaskur") },
  linaHella: { heiti: "Neðri skápar með ofni og hellu", flokkur: "Eldhús", b: 1.2, d: 0.62, h: 0.92, teygja: true, ath: "METOD, ofn og hella í miðju", gera: lina("hella") },
  harskapur: { heiti: "METOD hár skápur 60 × 220", flokkur: "Eldhús", b: 0.6, d: 0.6, h: 2.28, ath: "228 cm með 8 cm fótum", gera: (s, b, h, d) => { s.kassi(b - 0.02, 0.08, d - 0.07, 0, 0, -0.02, "skuggi"); skapur(s, b, h - 0.08, d, 0.08, [[0.64, 1], [0.36, 1]]); } },
  kaeliskapur: { heiti: "Ísskápur, frístandandi", flokkur: "Eldhús", b: 0.6, d: 0.66, h: 1.86, gera: heill([[0.36, 1], [0.64, 1]]) },
  veggskapur: { heiti: "METOD veggskápur, 80 hár", flokkur: "Eldhús", b: 0.8, d: 0.37, h: 2.25, teygja: true, hangir: 1.45, ath: "37 cm djúpur, neðri brún í 145 cm", gera: (s, b, _h, d) => skapur(s, b, 0.8, d, 1.45, [[1, Math.max(1, Math.round(b / 0.5))]]) },
  skagi: { heiti: "Eldhúseyja eða skagi", flokkur: "Eldhús", b: 1.2, d: 0.7, h: 0.92, teygja: true, gera: (s, b, _h, d) => {
    s.kassi(b - 0.04, 0.08, d - 0.1, 0, 0, 0, "skuggi");
    skapur(s, b - 0.02, 0.8, d - 0.04, 0.08, [[1, Math.max(1, Math.round(b / 0.6))]]);
    s.kassi(b - 0.02, 0.8, 0.02, 0, 0.08, -d / 2 + 0.02, "front");
    s.kassi(b, 0.04, d, 0, 0.88, 0, "bordplata");
  } },

  pax100: { heiti: "PAX 100 × 236", flokkur: "Skápar", b: 1, d: 0.6, h: 2.36, ath: "58 cm grind, um 60 með hurðum", gera: heill([[1, 2]]) },
  pax75: { heiti: "PAX 75 × 236", flokkur: "Skápar", b: 0.75, d: 0.6, h: 2.36, gera: heill([[1, 2]]) },
  pax50: { heiti: "PAX 50 × 236", flokkur: "Skápar", b: 0.5, d: 0.6, h: 2.36, gera: heill([[1, 1]]) },
  pax100l: { heiti: "PAX 100 × 201", flokkur: "Skápar", b: 1, d: 0.6, h: 2.01, gera: heill([[1, 2]]) },
  malm6: { heiti: "MALM kommóða, 6 skúffur", flokkur: "Skápar", b: 0.8, d: 0.48, h: 1.23, gera: heill([[0.19, 1], [0.19, 1], [0.19, 1], [0.19, 1], [0.24, 2]], false) },
  kallax24: { heiti: "KALLAX 77 × 147", flokkur: "Skápar", b: 0.77, d: 0.39, h: 1.47, gera: hillur(2, 4) },
  kallax44: { heiti: "KALLAX 147 × 147", flokkur: "Skápar", b: 1.47, d: 0.39, h: 1.47, gera: hillur(4, 4) },
  kallax22: { heiti: "KALLAX 77 × 77", flokkur: "Skápar", b: 0.77, d: 0.39, h: 0.77, gera: hillur(2, 2) },
  billy: { heiti: "BILLY 80 × 202", flokkur: "Skápar", b: 0.8, d: 0.28, h: 2.02, gera: hillur(1, 6) },
  besta180: { heiti: "BESTÅ sjónvarpsbekkur 180", flokkur: "Skápar", b: 1.8, d: 0.42, h: 0.38, gera: heill([[1, 3]], false) },

  sjonvarp: { heiti: "BESTÅ 180 með 65″ sjónvarpi", flokkur: "Stofa", b: 1.8, d: 0.42, h: 1.3, gera: (s, b, _h, d) => {
    skapur(s, b, 0.38, d, 0, [[1, 3]], false);
    s.kassi(0.5, 0.03, 0.22, 0, 0.38, 0, "dokkt");
    s.kassi(0.06, 0.12, 0.05, 0, 0.4, 0, "dokkt");
    s.kassi(1.45, 0.83, 0.05, 0, 0.47, 0, "skjar");
  } },
  usofi: { heiti: "U-sófi, 4 m", flokkur: "Stofa", b: 4, d: 1.85, h: 0.82, teygja: true, gera: sofi(true) },
  sofi3: { heiti: "Þriggja sæta sófi", flokkur: "Stofa", b: 2.28, d: 0.95, h: 0.83, teygja: true, gera: sofi(false) },
  stoll: { heiti: "Hægindastóll", flokkur: "Stofa", b: 0.82, d: 0.85, h: 0.9, gera: (s, b, h, d) => {
    s.kassi(b, 0.38, d, 0, 0.05, 0, "sofi");
    s.kassi(b, h - 0.05, 0.2, 0, 0.05, -d / 2 + 0.1, "sofi");
    s.kassi(b - 0.3, 0.14, d - 0.24, 0, 0.4, 0.1, "pudi");
    for (const a of [-1, 1]) s.kassi(0.14, 0.56, d, a * (b / 2 - 0.07), 0.05, 0, "sofi");
  } },
  sofabord: { heiti: "LACK sófaborð 90 × 55", flokkur: "Stofa", b: 0.9, d: 0.55, h: 0.45, gera: (s, b, h, d) => {
    s.kassi(b, 0.05, d, 0, h - 0.05, 0, "front");
    faetur(s, b, h - 0.05, d, 0.05, 0.025);
    s.kassi(b - 0.1, 0.01, d - 0.1, 0, 0.16, 0, "hvitt");
  } },
  matbord: { heiti: "Matborð 180 × 90 og 6 stólar", flokkur: "Stofa", b: 1.8, d: 0.9, h: 0.75, umgjord: 1.55, gera: (s, b, h, d) => {
    s.kassi(b, 0.04, d, 0, h - 0.04, 0, "front");
    faetur(s, b, h - 0.04, d, 0.06, 0.08);
    for (const x of [-0.56, 0, 0.56]) { matstoll(s, x, -0.55, 0); matstoll(s, x, 0.55, Math.PI); }
  } },
  planta: { heiti: "Planta í potti", flokkur: "Stofa", b: 0.45, d: 0.45, h: 1.2, gera: (s) => {
    s.kassi(0.32, 0.3, 0.32, 0, 0, 0, "hvitt", { kringlott: true });
    for (let i = 0; i < 9; i++) s.kassi(0.16, 0.5, 0.02, Math.cos(i * 2.4) * 0.11, 0.35 + (i % 3) * 0.14, Math.sin(i * 2.4) * 0.11, "grodur", { snu: [0.35 * Math.sin(i * 2.4), i * 2.4, 0.35], linur: false });
  } },

  hornsofi: { heiti: "Hornsófi, ljósbrúnt tau", flokkur: "Stofa", b: 2.85, d: 2.6, h: 0.82, teygja: 0.1, ath: "Skammleggurinn er vinstra megin þegar horft er á sófann", gera: (s, b, h, d) => {
    const q = 0.92, bak = 0.22, x0 = -b / 2, z0 = -d / 2;
    s.kassi(b, 0.38, q, 0, 0.05, z0 + q / 2, "tau");
    s.kassi(q, 0.38, d - q, x0 + q / 2, 0.05, z0 + q + (d - q) / 2, "tau");
    s.kassi(b, h - 0.05, bak, 0, 0.05, z0 + bak / 2, "tau");
    s.kassi(bak, h - 0.05, d - bak, x0 + bak / 2, 0.05, bak / 2, "tau");
    s.kassi(0.18, 0.56, q - bak, b / 2 - 0.09, 0.05, z0 + bak + (q - bak) / 2, "tau");
    s.kassi(q - bak, 0.56, 0.18, x0 + bak + (q - bak) / 2, 0.05, d / 2 - 0.09, "tau");
    const setur = (lengd: number, set: (i: number, l: number) => void) => { const n = Math.max(1, Math.round(lengd / 0.8)); for (let i = 0; i < n; i++) set(i, lengd / n); };
    const fra = x0 + bak, til = b / 2 - 0.18, nidur = z0 + q, endi = d / 2 - 0.18;
    setur(til - fra, (i, l) => { s.kassi(l - 0.02, 0.14, q - bak, fra + l * (i + 0.5), 0.43, z0 + bak + (q - bak) / 2, "taupudi"); s.kassi(l - 0.06, 0.34, 0.14, fra + l * (i + 0.5), 0.55, z0 + bak + 0.08, "taupudi"); });
    setur(endi - nidur, (i, l) => { s.kassi(q - bak, 0.14, l - 0.02, fra + (q - bak) / 2, 0.43, nidur + l * (i + 0.5), "taupudi"); s.kassi(0.14, 0.34, l - 0.06, fra + 0.08, 0.55, nidur + l * (i + 0.5), "taupudi"); });
  } },
  glerbord: { heiti: "Glerborð 180 með krómfótum og 6 bambusstólum", flokkur: "Stofa", b: 1.8, d: 0.9, h: 0.75, umgjord: 1.55, ath: "180 cm samandregið", gera: (s, b, h, d) => {
    s.kassi(b, 0.015, d, 0, h - 0.015, 0, "hvittgler");
    s.kassi(b - 0.16, 0.05, d - 0.16, 0, h - 0.065, 0, "krom");
    faetur(s, b, h - 0.015, d, 0.06, 0.08, "krom");
    for (const x of [-0.56, 0, 0.56]) { matstoll(s, x, -0.55, 0, "bambus", "bambus"); matstoll(s, x, 0.55, Math.PI, "bambus", "bambus"); }
  } },
  hringbord: { heiti: "Hringborð, svart gler", flokkur: "Stofa", b: 0.55, d: 0.55, h: 0.45, teygja: 0.05, gera: (s, b) => {
    const h = 0.3 + b * 0.27; // stærra borð er hærra, svo þau ganga hvert inn undir annað
    s.kassi(b, 0.02, b, 0, h - 0.02, 0, "svartgler", { kringlott: true });
    for (let i = 0; i < 3; i++) s.kassi(0.025, h - 0.02, 0.025, Math.cos(i * 2.094) * b * 0.36, 0, Math.sin(i * 2.094) * b * 0.36, "dokkt");
  } },
  skenkur: { heiti: "Hvítur háglans skenkur, 3 hurða, með 65″ sjónvarpi", flokkur: "Stofa", b: 1.8, d: 0.42, h: 1.38, teygja: 0.1, gera: (s, b, _h, d) => {
    skapur(s, b, 0.46, d, 0, [[1, 3]], false);
    s.kassi(0.5, 0.03, 0.22, 0, 0.46, 0, "dokkt");
    s.kassi(0.06, 0.1, 0.05, 0, 0.48, 0, "dokkt");
    s.kassi(1.45, 0.83, 0.05, 0, 0.55, 0, "skjar");
  } },
  tre: { heiti: "Tré í potti", flokkur: "Stofa", b: 0.5, d: 0.5, h: 1.9, gera: (s) => {
    s.kassi(0.36, 0.34, 0.36, 0, 0, 0, "hvitt", { kringlott: true });
    s.kassi(0.045, 1.05, 0.045, 0, 0.3, 0, "borkur", { kringlott: true });
    for (let i = 0; i < 34; i++) {
      const v = i * 2.4, q = 0.06 + 0.2 * Math.sin(((i + 1) / 35) * Math.PI), y = 0.95 + (i / 34) * 0.78;
      s.kassi(0.13, 0.26, 0.012, Math.cos(v) * q, y, Math.sin(v) * q, "grodur", { snu: [0.7 * Math.sin(v), v, 0.7 * Math.cos(v)], linur: false });
    }
  } },

  rum180: { heiti: "Rúm 180 × 200", flokkur: "Svefn og skrifborð", b: 1.84, d: 2.07, h: 0.95, gera: rum },
  rum160: { heiti: "Rúm 160 × 200", flokkur: "Svefn og skrifborð", b: 1.64, d: 2.07, h: 0.95, gera: rum },
  rum120: { heiti: "Rúm 120 × 200", flokkur: "Svefn og skrifborð", b: 1.24, d: 2.07, h: 0.9, gera: rum },
  rum90: { heiti: "Rúm 90 × 200", flokkur: "Svefn og skrifborð", b: 0.94, d: 2.07, h: 0.9, gera: rum },
  skrifbord: { heiti: "Skrifborð 140 × 65", flokkur: "Svefn og skrifborð", b: 1.4, d: 0.65, h: 0.73, teygja: true, gera: (s, b, h, d) => {
    s.kassi(b, 0.05, d, 0, h - 0.05, 0, "front");
    s.kassi(0.05, h - 0.05, d, -b / 2 + 0.025, 0, 0, "hvitt");
    s.fyrir(b / 2 - 0.19, 0, 0, () => skapur(s, 0.38, h - 0.05, d, 0, [[0.5, 1], [0.25, 1], [0.25, 1]], false));
  } },

  thvottavel: { heiti: "Þvottavél eða þurrkari", flokkur: "Bað og þvottur", b: 0.6, d: 0.6, h: 0.85, gera: (s, b, h, d) => {
    s.kassi(b, h, d, 0, 0, 0, "front");
    s.kassi(0.42, 0.015, 0.42, 0, 0.4125, d / 2, "stal", { kringlott: true, snu: [Math.PI / 2, 0, 0] });
    s.kassi(0.36, 0.02, 0.36, 0, 0.41, d / 2 + 0.005, "dokkt", { kringlott: true, snu: [Math.PI / 2, 0, 0] });
    s.kassi(0.3, 0.05, 0.01, 0.1, 0.74, d / 2, "skuggi");
  } },
  badkar: { heiti: "Baðkar 170 × 70", flokkur: "Bað og þvottur", b: 1.7, d: 0.7, h: 0.57, gera: (s, b, h, d) => {
    s.kassi(b, h - 0.06, d, 0, 0, 0, "postulin");
    for (const a of [-1, 1]) { s.kassi(b, 0.06, 0.07, 0, h - 0.06, a * (d / 2 - 0.035), "postulin"); s.kassi(0.09, 0.06, d, a * (b / 2 - 0.045), h - 0.06, 0, "postulin"); }
    s.kassi(b - 0.18, 0.01, d - 0.14, 0, h - 0.05, 0, "vatn");
  } },
  sturta: { heiti: "Sturta 90 × 90", flokkur: "Bað og þvottur", b: 0.9, d: 0.9, h: 2, gera: (s, b, h, d) => {
    s.kassi(b, 0.04, d, 0, 0, 0, "postulin");
    s.kassi(b, h, 0.012, 0, 0, d / 2 - 0.006, "gler");
    s.kassi(0.012, h, d, b / 2 - 0.006, 0, 0, "gler");
    s.kassi(0.03, 1.1, 0.03, 0, 0.95, -d / 2 + 0.05, "stal");
    s.kassi(0.22, 0.02, 0.22, 0, 2, -d / 2 + 0.22, "stal", { kringlott: true });
  } },
  sturtaGler: { heiti: "Sturta með gleri fyrir framan", flokkur: "Bað og þvottur", b: 1.7, d: 0.85, h: 2, teygja: 0.1, ath: "Jafn breið og herbergið, glerið er 110 cm", gera: (s, b, h, d) => {
    const g = Math.min(1.1, b - 0.5);
    s.kassi(b, 0.02, d, 0, 0, 0, "postulin");
    s.kassi(g, h, 0.012, b / 2 - g / 2, 0.02, d / 2 - 0.006, "gler");
    s.kassi(g, 0.02, 0.025, b / 2 - g / 2, h, d / 2 - 0.006, "krom");
    s.kassi(0.02, h, 0.025, b / 2 - g, 0.02, d / 2 - 0.006, "krom");
    s.kassi(0.03, 1.1, 0.03, b / 2 - 0.05, 0.98, 0, "krom");
    s.kassi(0.26, 0.025, 0.025, b / 2 - 0.16, 2.06, 0, "krom");
    s.kassi(0.24, 0.02, 0.24, b / 2 - 0.28, 2.03, 0, "krom", { kringlott: true });
    s.kassi(0.07, 0.07, 0.26, b / 2 - 0.05, 0.98, 0, "krom");
  } },
  klosett: { heiti: "Klósett", flokkur: "Bað og þvottur", b: 0.38, d: 0.66, h: 0.8, gera: (s, b, h, d) => {
    s.kassi(b, h, 0.17, 0, 0, -d / 2 + 0.085, "postulin");
    s.kassi(0.26, 0.38, 0.4, 0, 0, 0.02, "postulin");
    s.kassi(0.37, 0.05, 0.48, 0, 0.38, 0.08, "front", { kringlott: true });
  } },
  handlaug: { heiti: "Handlaug með skáp, 60", flokkur: "Bað og þvottur", b: 0.6, d: 0.46, h: 0.86, teygja: true, gera: (s, b, _h, d) => {
    skapur(s, b, 0.5, d, 0.28, [[0.5, 1], [0.5, 1]], false);
    s.kassi(b, 0.08, d, 0, 0.78, 0, "postulin");
    s.kassi(b - 0.16, 0.006, d - 0.18, 0, 0.858, 0.02, "skuggi");
    s.kassi(0.03, 0.14, 0.03, 0, 0.86, -d / 2 + 0.06, "stal");
    s.kassi(b - 0.05, 0.75, 0.02, 0, 1.15, -d / 2 + 0.01, "vatn");
  } },

  fataskapur: { heiti: "Fataskápur, þín mál", flokkur: "Fyrir í húsinu", b: 1.5, d: 0.6, h: 2.2, teygja: true, frjalst: ["d", "h"], ath: "Þú slærð inn breidd, dýpt og hæð", gera: (s, b, h, d) => skapur(s, b, h, d, 0, [[1, Math.max(1, Math.round(b / 0.5))]]) },
  ofn: { heiti: "Ofn á vegg", flokkur: "Fyrir í húsinu", b: 1, d: 0.1, h: 0.72, hangir: 0.12, teygja: true, frjalst: ["d", "h"], ath: "Þú slærð inn breidd, dýpt og hæð", gera: (s, b, h, d) => {
    const n = Math.max(2, Math.round(b / 0.06));
    s.kassi(b, h - 0.12, Math.max(0.01, d - 0.03), 0, 0.12, -0.015, "hvitt");
    for (let i = 0; i < n; i++) s.kassi((b / n) * 0.62, h - 0.16, 0.03, -b / 2 + (b / n) * (i + 0.5), 0.14, d / 2 - 0.015, "front");
    s.kassi(0.03, 0.12, 0.03, b / 2 - 0.05, 0, 0, "stal");
  } },

  veggur: { heiti: "Nýr veggur", flokkur: "Breytingar á húsinu", b: 1, d: 0.1, h: 2.6, teygja: true, frjalst: ["d"], ath: "Veggur sem kemur til greina", gera: (s, b, h, d) => s.kassi(b, h, d, 0, 0, 0, "nyr") },
  kassi: { heiti: "Frjáls kassi, 60 djúpur", flokkur: "Breytingar á húsinu", b: 0.6, d: 0.6, h: 0.9, teygja: true, frjalst: ["d", "h"], ath: "Til að taka frá pláss", gera: (s, b, h, d) => s.kassi(b, h, d, 0, 0, 0, "nyr") },
};
