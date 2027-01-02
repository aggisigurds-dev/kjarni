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
function skapur(s: Smidur, b: number, h: number, d: number, y: number, radir: [number, number][], hald: boolean | "grip" = true) {
  s.kassi(b, h, d - 0.03, 0, y, -0.015, "hvitt");
  s.kassi(b - 0.004, h - 0.004, 0.01, 0, y + 0.002, d / 2 - 0.025, "skuggi", { linur: false }); // dökk rifa á milli hurða
  let n = y;
  for (const [hl, fj] of radir) {
    const fh = h * hl, fb = b / fj, rauf = hald === "grip" ? 0.022 : 0.006, lodrett = fh > 0.6;
    for (let i = 0; i < fj; i++) {
      const x = -b / 2 + fb * (i + 0.5);
      s.kassi(fb - 0.006, fh - rauf, 0.02, x, n + 0.003, d / 2 - 0.01, "front");
      if (hald === true) s.kassi(lodrett ? 0.012 : Math.min(0.16, fb * 0.4), lodrett ? 0.18 : 0.012, 0.022, lodrett ? x + (i % 2 ? -1 : 1) * (fb / 2 - 0.05) : x, lodrett ? n + Math.min(fh * 0.5, 1) : n + fh - 0.06, d / 2 + 0.01, "stal");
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
const lina = (auka?: "vaskur" | "hella" | "hellubord"): Vara["gera"] => (s, b, _h, d) => {
  s.kassi(b - 0.02, 0.08, d - 0.09, 0, 0, -0.02, "skuggi");
  const fj = Math.max(1, Math.round(b / 0.8)), fb = b / fj;
  for (let i = 0; i < fj; i++) s.fyrir(-b / 2 + fb * (i + 0.5), 0, 0, () => skapur(s, fb, 0.8, d - 0.02, 0.08, [[0.5, 1], [0.5, 1]], "grip"));
  s.kassi(b, 0.04, d + 0.01, 0, 0.88, 0.005, "bordplata");
  if (auka === "vaskur") {
    s.kassi(0.56, 0.006, 0.44, 0, 0.918, 0.01, "stal");
    s.kassi(0.46, 0.008, 0.34, 0, 0.918, 0.03, "skuggi");
    s.kassi(0.03, 0.26, 0.03, 0, 0.92, -0.2, "stal");
    s.kassi(0.025, 0.025, 0.18, 0, 1.16, -0.12, "stal");
  }
  if (auka === "hella" || auka === "hellubord") s.kassi(0.58, 0.008, 0.5, 0, 0.92, 0, "skjar");
  if (auka === "hella") {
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
const matstoll = (s: Smidur, x: number, z: number, snu: number) => s.fyrir(x, z, snu, () => {
  s.kassi(0.44, 0.04, 0.44, 0, 0.44, 0, "birki");
  s.kassi(0.44, 0.4, 0.03, 0, 0.48, -0.21, "birki");
  faetur(s, 0.44, 0.44, 0.44, 0.035, 0.03);
});
/** Viðarstóll með bogadregnu baki og rimlum. */
const rimlastoll = (s: Smidur, x: number, z: number, snu: number) => s.fyrir(x, z, snu, () => {
  s.kassi(0.47, 0.03, 0.44, 0, 0.42, 0, "bambus");
  s.kassi(0.41, 0.035, 0.38, 0, 0.45, 0.01, "taupudi", { linur: false });
  for (const a of [-1, 1]) { s.kassi(0.032, 0.42, 0.032, a * 0.2, 0, 0.18, "bambus", { kringlott: true }); s.kassi(0.032, 0.72, 0.032, a * 0.22, 0, -0.16, "bambus", { kringlott: true }); }
  for (let i = 0; i < 7; i++) { // baugurinn efst: bútar eftir hálfhring aftan við setuna
    const v = Math.PI * (0.08 + 0.84 * (i / 6)), r = 0.25;
    s.kassi(0.125, 0.03, 0.03, -Math.cos(v) * r, 0.72, -Math.sin(v) * r * 0.72 - 0.06, "bambus", { snu: [0, Math.PI / 2 - v, 0], linur: false });
    if (i > 0 && i < 6) s.kassi(0.014, 0.28, 0.014, -Math.cos(v) * r * 0.92, 0.44, -Math.sin(v) * r * 0.68 - 0.05, "bambus", { kringlott: true, linur: false });
  }
});
const thvottavel: Vara["gera"] = (s, b, h, d) => {
  s.kassi(b, h, d, 0, 0, 0, "front");
  s.kassi(0.42, 0.015, 0.42, 0, 0.4125, d / 2, "stal", { kringlott: true, snu: [Math.PI / 2, 0, 0] });
  s.kassi(0.36, 0.02, 0.36, 0, 0.41, d / 2 + 0.005, "dokkt", { kringlott: true, snu: [Math.PI / 2, 0, 0] });
  s.kassi(0.3, 0.05, 0.01, 0.1, 0.74, d / 2, "skuggi");
};
/** Hár eldhússkápur á sökkli. */
const har = (radir: [number, number][]): Vara["gera"] => (s, b, h, d) => { s.kassi(b - 0.02, 0.08, d - 0.07, 0, 0, -0.02, "skuggi"); skapur(s, b, h - 0.08, d, 0.08, radir, "grip"); };
const heill = (radir: [number, number][], hald = true): Vara["gera"] => (s, b, h, d) => skapur(s, b, h, d, 0, radir, hald);

export const VORUR: Record<string, Vara> = {
  lina: { heiti: "Neðri skápar með borðplötu", flokkur: "Eldhús", b: 1.2, d: 0.62, h: 0.92, teygja: true, ath: "METOD 60 cm djúpir, 80 cm skápur á 8 cm fótum", gera: lina() },
  linaVaskur: { heiti: "Neðri skápar með vaski", flokkur: "Eldhús", b: 1.2, d: 0.62, h: 0.92, teygja: true, ath: "METOD, vaskur í miðju", gera: lina("vaskur") },
  linaHella: { heiti: "Neðri skápar með ofni og hellu", flokkur: "Eldhús", b: 1.2, d: 0.62, h: 0.92, teygja: true, ath: "METOD, ofn og hella í miðju", gera: lina("hella") },
  linaHellubord: { heiti: "Neðri skápar með helluborði", flokkur: "Eldhús", b: 1.2, d: 0.62, h: 0.92, teygja: true, ath: "Helluborð í miðju, ofninn er annars staðar", gera: lina("hellubord") },
  haiskapur: { heiti: "Hár skápur með innbyggðum ísskáp, 60 × 250", flokkur: "Eldhús", b: 0.6, d: 0.6, h: 2.5, gera: har([[0.33, 1], [0.497, 1], [0.173, 1]]) },
  hafrystir: { heiti: "Hár skápur með innbyggðum frysti, 60 × 250", flokkur: "Eldhús", b: 0.6, d: 0.6, h: 2.5, gera: har([[0.33, 1], [0.497, 1], [0.173, 1]]) },
  haofn: { heiti: "Hár skápur með ofni og örbylgjuofni, 60 × 250", flokkur: "Eldhús", b: 0.6, d: 0.6, h: 2.5, ath: "Hvítir ofnar um miðjan skápinn, örbylgjuofninn fyrir ofan", gera: (s, b, h, d) => {
    har([[0.083, 1], [0.165, 1], [0.434, 1], [0.145, 1], [0.173, 1]])(s, b, h, d);
    const ofn = (y: number, hh: number) => {
      s.kassi(b - 0.008, hh, 0.03, 0, y, d / 2 + 0.005, "front");
      s.kassi(b - 0.14, hh * 0.55, 0.008, 0, y + hh * 0.12, d / 2 + 0.022, "skjar");
      s.kassi(b - 0.14, 0.014, 0.03, 0, y + hh * 0.78, d / 2 + 0.035, "stal");
    };
    ofn(0.685, 0.595);
    ofn(1.285, 0.45);
  } },
  harskapur: { heiti: "METOD hár skápur 60 × 220", flokkur: "Eldhús", b: 0.6, d: 0.6, h: 2.28, ath: "228 cm með 8 cm fótum", gera: (s, b, h, d) => { s.kassi(b - 0.02, 0.08, d - 0.07, 0, 0, -0.02, "skuggi"); skapur(s, b, h - 0.08, d, 0.08, [[0.64, 1], [0.36, 1]]); } },
  kaeliskapur: { heiti: "Ísskápur, frístandandi", flokkur: "Eldhús", b: 0.6, d: 0.66, h: 1.86, gera: heill([[0.36, 1], [0.64, 1]]) },
  veggskapur100: { heiti: "METOD veggskápur, 100 hár", flokkur: "Eldhús", b: 0.8, d: 0.37, h: 2.45, teygja: true, hangir: 1.45, ath: "37 cm djúpur, án handfanga, neðri brún í 145 cm. Flísar og ljós undir", gera: (s, b, _h, d) => {
    skapur(s, b, 1, d, 1.45, [[1, Math.max(1, Math.round(b / 0.8))]], "grip");
    s.kassi(b, 0.53, 0.012, 0, 0.92, -d / 2 + 0.006, "front", { linur: false });
    s.kassi(b - 0.04, 0.012, 0.03, 0, 1.436, -d / 2 + 0.08, "ljos", { linur: false });
  } },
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
  speglaskapur: { heiti: "Fataskápur með speglarennihurðum", flokkur: "Skápar", b: 1.5, d: 0.66, h: 2.36, teygja: true, frjalst: ["d", "h"], ath: "PAX með rennihurðum er 66 cm djúpur", gera: (s, b, h, d) => {
    s.kassi(b, h, d - 0.07, 0, 0, -0.035, "hvitt");
    const n = b > 2.2 ? 3 : 2, fb = b / n, hh = h - 0.06;
    for (let i = 0; i < n; i++) {
      const x = -b / 2 + fb * (i + 0.5), z = d / 2 - (i % 2 ? 0.05 : 0.02);
      s.kassi(fb, hh, 0.012, x, 0.03, z, "spegill", { linur: false });
      for (const a of [-1, 1]) s.kassi(0.03, hh, 0.028, x + a * (fb / 2 - 0.015), 0.03, z, "hvitt");
      for (let k = 0; k <= 4; k++) s.kassi(fb, 0.025, 0.026, x, 0.03 + ((hh - 0.025) * k) / 4, z, "hvitt");
    }
  } },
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

  hornsofi: { heiti: "Hornsófi, ljósbrúnt tau", flokkur: "Stofa", b: 2.85, d: 2.6, h: 0.82, teygja: true, ath: "Skammleggurinn er vinstra megin þegar horft er á sófann", gera: (s, b, h, d) => {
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
  glerbord: { heiti: "Glerborð 180 með krómfótum og 8 bambusstólum", flokkur: "Stofa", b: 1.8, d: 0.9, h: 0.75, umgjord: 1.55, ath: "180 cm samandregið", gera: (s, b, h, d) => {
    s.kassi(b, 0.015, d, 0, h - 0.015, 0, "hvittgler");
    s.kassi(b - 0.16, 0.05, d - 0.16, 0, h - 0.065, 0, "krom");
    faetur(s, b, h - 0.015, d, 0.06, 0.08, "krom");
    for (const x of [-0.56, 0, 0.56]) { rimlastoll(s, x, -0.55, 0); rimlastoll(s, x, 0.55, Math.PI); }
    for (const a of [-1, 1]) rimlastoll(s, a * (b / 2 + 0.06), 0, (-a * Math.PI) / 2);
  } },
  ljosasol: { heiti: "Gyllt geislaljós í loft", flokkur: "Stofa", b: 0.72, d: 0.72, h: 2.4, hangir: 1.66, gera: (s) => {
    const y = 2.02, n = 70;
    s.kassi(0.012, 1.9, 0.012, 0, y, 0, "loftstong", { linur: false });
    s.kassi(0.09, 0.09, 0.09, 0, y - 0.045, 0, "ljos", { kringlott: true });
    for (let i = 0; i < n; i++) { // geislarnir dreifast jafnt á kúlu
      const dy = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - dy * dy), v = i * 2.39996, dx = r * Math.cos(v), dz = r * Math.sin(v), L = i % 2 ? 0.34 : 0.28, m = 0.03 + L / 2;
      s.kassi(0.008, L, 0.008, dx * m, y + dy * m - L / 2, dz * m, "gull", { linur: false, snu: [Math.atan2(dz, dy), 0, -Math.asin(dx)] });
    }
  } },
  skrautarinn: { heiti: "Skrautarinn, hvítur", flokkur: "Stofa", b: 1.24, d: 0.46, h: 1.12, gera: (s, b, h, d) => {
    const z = -d / 2;
    s.kassi(b, 0.07, d, 0, 0, 0, "hvitt");
    s.kassi(b - 0.2, h - 0.12, 0.03, 0, 0.07, z + 0.015, "hvitt");
    for (const a of [-1, 1]) { s.kassi(0.22, 0.78, 0.2, a * (b / 2 - 0.16), 0.07, z + 0.12, "hvitt"); s.kassi(0.12, 0.56, 0.012, a * (b / 2 - 0.16), 0.19, z + 0.224, "front"); }
    s.kassi(b - 0.1, 0.2, 0.22, 0, 0.84, z + 0.12, "hvitt");
    s.kassi(b - 0.36, 0.1, 0.012, 0, 0.89, z + 0.234, "front");
    s.kassi(b - 0.04, 0.04, 0.26, 0, h - 0.08, z + 0.13, "hvitt");
    s.kassi(b, 0.04, 0.3, 0, h - 0.04, z + 0.15, "hvitt");
    for (const [x, y, zz, v] of [[-0.12, 0.12, 0.2, 0.1], [0.08, 0.12, 0.24, -0.2], [-0.02, 0.2, 0.2, 0.3]]) s.kassi(0.09, 0.34, 0.09, x, y - 0.17, z + zz, "pallur", { kringlott: true, snu: [0, v, Math.PI / 2] });
  } },
  skelstoll: { heiti: "Hvítur skelstóll með viðarfótum", flokkur: "Stofa", b: 0.62, d: 0.6, h: 0.82, gera: (s) => {
    s.kassi(0.46, 0.035, 0.42, 0, 0.42, 0.03, "hvitt");
    for (let i = 0; i <= 20; i++) { const v = (Math.PI * i) / 20, bak = Math.sin(v); s.kassi(0.055, 0.17 + 0.2 * bak, 0.025, -Math.cos(v) * 0.27, 0.43, -bak * 0.22, "hvitt", { linur: false, snu: [0, Math.PI / 2 - v, 0] }); }
    for (const a of [-1, 1]) for (const c of [-1, 1]) s.kassi(0.03, 0.43, 0.03, a * 0.2, 0, c * 0.18, "birki", { kringlott: true, snu: [-c * 0.14, 0, a * 0.14] });
  } },
  klukka: { heiti: "Veggklukka", flokkur: "Stofa", b: 0.54, d: 0.1, h: 2.45, hangir: 1.95, gera: (s, b, _h, d) => {
    s.kassi(b, 0.03, b, 0, 2.185, -d / 2 + 0.02, "dokkt", { kringlott: true, snu: [Math.PI / 2, 0, 0] });
    s.kassi(0.2, 0.014, 0.008, 0.08, 2.2, -d / 2 + 0.042, "hvitt", { linur: false });
    s.kassi(0.012, 0.13, 0.008, 0, 2.2, -d / 2 + 0.042, "hvitt", { linur: false });
  } },
  vegghilla: { heiti: "Svört vegghilla, þrjú borð", flokkur: "Stofa", b: 0.66, d: 0.2, h: 1.8, hangir: 1.2, teygja: true, gera: (s, b, h, d) => {
    for (const y of [1.22, 1.45, 1.68]) s.kassi(b, 0.02, d, 0, y, 0, "dokkt");
    for (const a of [-1, 1]) s.kassi(0.012, h - 1.2, 0.012, a * (b / 2 - 0.05), 1.2, -d / 2 + 0.01, "dokkt", { linur: false });
  } },
  hringbord: { heiti: "Hringborð, svart gler", flokkur: "Stofa", b: 0.55, d: 0.55, h: 0.45, teygja: true, gera: (s, b) => {
    const h = 0.3 + b * 0.27; // stærra borð er hærra, svo þau ganga hvert inn undir annað
    s.kassi(b, 0.02, b, 0, h - 0.02, 0, "svartgler", { kringlott: true });
    for (let i = 0; i < 3; i++) s.kassi(0.025, h - 0.02, 0.025, Math.cos(i * 2.094) * b * 0.36, 0, Math.sin(i * 2.094) * b * 0.36, "dokkt");
  } },
  skenkur: { heiti: "Hvítur háglans skenkur, 3 hurða, með 65″ sjónvarpi", flokkur: "Stofa", b: 1.8, d: 0.42, h: 1.38, teygja: true, gera: (s, b, _h, d) => {
    skapur(s, b, 0.46, d, 0, [[1, 3]], false);
    s.kassi(0.5, 0.03, 0.22, 0, 0.46, 0, "dokkt");
    s.kassi(0.06, 0.1, 0.05, 0, 0.48, 0, "dokkt");
    s.kassi(1.45, 0.83, 0.05, 0, 0.55, 0, "skjar");
  } },
  palmi: { heiti: "Pálmi í potti", flokkur: "Stofa", b: 0.5, d: 0.5, h: 1.8, gera: (s) => {
    s.kassi(0.36, 0.34, 0.36, 0, 0, 0, "hvitt", { kringlott: true });
    for (let i = 0; i < 11; i++) {
      const v = i * 2.4, hh = 1.05 + (i % 4) * 0.16, ut = 0.2 + (i % 3) * 0.1;
      // Stilkur upp úr pottinum og blað sem sveigist út og niður í fjórum bútum.
      s.fyrir(0, 0, v, () => {
        s.kassi(0.014, hh - 0.25, 0.014, 0, 0.3, 0.05, "grodur", { linur: false, snu: [0.1, 0, 0] });
        for (let k = 0; k < 4; k++) s.kassi(0.17 - k * 0.03, 0.012, 0.19, 0, hh + [0.06, 0.1, 0.06, -0.06][k], 0.1 + ut * 0.2 + k * 0.13, "grodur", { linur: false, snu: [[-0.5, 0, 0.45, 0.9][k], 0, 0] });
      });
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

  thvottavel: { heiti: "Þvottavél eða þurrkari", flokkur: "Bað og þvottur", b: 0.6, d: 0.6, h: 0.85, gera: thvottavel },
  thvottabord: { heiti: "Þvottaborð með vél, vaski og efri skápum", flokkur: "Bað og þvottur", b: 2.4, d: 0.62, h: 2.15, teygja: true, ath: "Vélin er vinstra megin þegar horft er á borðið", gera: (s, b, _h, d) => {
    const v = -b / 2;
    s.kassi(b, 0.04, d, 0, 0.88, 0, "front");
    s.fyrir(v + 0.43, 0, 0, () => thvottavel(s, 0.6, 0.85, d - 0.04));
    s.kassi(0.42, 0.6, 0.4, v + 1.01, 0, 0, "dokkt");
    s.fyrir(v + 1.7, 0, 0, () => skapur(s, 0.8, 0.74, d - 0.04, 0.14, [[1, 2]]));
    s.kassi(0.5, 0.006, 0.4, v + 1.7, 0.918, 0.02, "stal");
    s.kassi(0.42, 0.008, 0.32, v + 1.7, 0.918, 0.03, "skuggi");
    s.kassi(0.025, 0.24, 0.025, v + 1.7, 0.92, -0.2, "stal");
    s.kassi(0.02, 0.02, 0.16, v + 1.7, 1.14, -0.13, "stal");
    s.fyrir(0, -d / 2 + 0.175, 0, () => skapur(s, b, 0.7, 0.35, 1.45, [[1, Math.max(2, Math.round(b / 0.45))]]));
  } },
  vinnubord: { heiti: "Vinnuborð með hillum fyrir ofan", flokkur: "Bað og þvottur", b: 1.2, d: 0.6, h: 1.84, teygja: true, frjalst: ["d"], gera: (s, b, _h, d) => {
    s.kassi(b, 0.04, d, 0, 0.88, 0, "front");
    s.kassi(0.03, 0.88, d, b / 2 - 0.015, 0, 0, "hvitt");
    s.kassi(0.45, 0.66, 0.4, 0, 0, 0, "dokkt");
    for (const y of [1.45, 1.8]) s.kassi(b, 0.025, 0.28, 0, y, -d / 2 + 0.14, "hvitt");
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
  sturtaGler: { heiti: "Sturta með gleri fyrir framan", flokkur: "Bað og þvottur", b: 1.6, d: 0.85, h: 2, teygja: true, ath: "Glerið er 90 cm", gera: (s, b, h, d) => {
    const g = Math.min(0.9, b - 0.5);
    s.kassi(0.07, 0.008, d - 0.1, b / 2 - 0.08, 0.004, 0, "krom"); // niðurfallsrenna
    s.kassi(0.02, 0.02, d, b / 2 - g + 0.02, h - 0.04, 0, "krom");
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
  klosettHangir: { heiti: "Upphengt klósett með skáp fyrir ofan", flokkur: "Bað og þvottur", b: 0.72, d: 0.74, h: 2.36, ath: "Innbyggður kassi, 115 cm hár og 20 cm djúpur", gera: (s, b, _h, d) => {
    const z = -d / 2;
    s.kassi(b, 1.15, 0.2, 0, 0, z + 0.1, "flis");
    s.kassi(0.24, 0.16, 0.01, 0, 0.84, z + 0.205, "front");
    s.kassi(0.34, 0.28, 0.26, 0, 0.12, z + 0.33, "postulin", { linur: false });
    s.kassi(0.36, 0.28, 0.4, 0, 0.12, z + 0.5, "postulin", { kringlott: true });
    s.kassi(0.36, 0.035, 0.24, 0, 0.4, z + 0.34, "front", { linur: false });
    s.kassi(0.38, 0.035, 0.44, 0, 0.4, z + 0.5, "front", { kringlott: true });
    s.fyrir(-b / 2 + 0.22, z + 0.16, 0, () => skapur(s, 0.42, 0.98, 0.32, 1.38, [[1, 1]], false));
  } },
  handlaug: { heiti: "Handlaug með skáp, 60", flokkur: "Bað og þvottur", b: 0.6, d: 0.46, h: 0.86, teygja: true, gera: (s, b, _h, d) => {
    skapur(s, b, 0.5, d, 0.28, [[0.5, 1], [0.5, 1]], false);
    s.kassi(b, 0.08, d, 0, 0.78, 0, "postulin");
    s.kassi(b - 0.16, 0.006, d - 0.18, 0, 0.858, 0.02, "skuggi");
    s.kassi(0.03, 0.14, 0.03, 0, 0.86, -d / 2 + 0.06, "stal");
    s.kassi(b - 0.08, 0.85, 0.02, 0, 1.12, -d / 2 + 0.01, "spegill");
    for (const a of [-1, 1]) s.kassi(0.035, 0.7, 0.006, a * (b / 2 - 0.1), 1.195, -d / 2 + 0.024, "ljos", { linur: false });
  } },

  hurdaskapur: { heiti: "Hár skápur, 2 × 3 hurðir", flokkur: "Skápar", b: 1, d: 0.35, h: 2.2, teygja: true, frjalst: ["d", "h"], ath: "Sex hvítar hurðir. Þú slærð inn breidd, dýpt og hæð", gera: (s, b, h, d) => skapur(s, b, h, d, 0, [[1 / 3, 2], [1 / 3, 2], [1 / 3, 2]], false) },
  skoskapur: { heiti: "Skóskápur, grunnur", flokkur: "Skápar", b: 1, d: 0.15, h: 1.03, teygja: true, frjalst: ["d", "h"], ath: "50 cm einingar hlið við hlið, þrjú hólf í hverri. Þú slærð inn breidd, dýpt og hæð", gera: (s, b, h, d) => {
    const fj = Math.max(1, Math.round(b / 0.5)), fb = b / fj;
    for (let i = 0; i < fj; i++) s.fyrir(-b / 2 + fb * (i + 0.5), 0, 0, () => skapur(s, fb, h - 0.015, d, 0, [[1 / 3, 1], [1 / 3, 1], [1 / 3, 1]], "grip"));
    s.kassi(b, 0.015, d, 0, h - 0.015, 0, "hvitt");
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
