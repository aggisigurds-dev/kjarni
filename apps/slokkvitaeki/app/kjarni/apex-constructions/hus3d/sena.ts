// Sviðið sjálft: húsið, húsgögnin, myndavélin og fingurnir. Veit ekkert um React eða vistun: Thrividd.tsx ræður því.
import type { Three } from "../../turbopaint/lib/board/three-hleda";
import type { Eigidmal, Ferningur, Hlutur, Husgrunnur, Op, Punktur, Rumpunktur, Utgafa, Veggur3d } from "./gerdir";
import { bilMilli, breidd, dreginLina, dypt, erMal, flatarmal, golflistar, inniI, leggjaAd, malpunktur, midja, samaLina, sillan, stadarkassi, veggbutar, veggirNu } from "./rumfraedi";
import type { Opidmal } from "./malin";
import { malHussins } from "./leidretting";
import { losa, Smidur, verkfaeri, type Efni, type Verkfaeri } from "./smidur";
import { VORUR } from "./vorur";

export type Hamur = "yfirlit" | "ofan" | "inni";
/** Hvað sést á myndinni. Haldið er utan um það í Thrividd.tsx. */
export interface Synt { nofn: boolean; m2: boolean; mal: boolean; husgogn: boolean; hair: boolean }
/** Það sem sviðið lætur vita af. */
export interface Bod {
  valid: (id: string | null) => void;
  /** Hluturinn er á ferð undir fingrinum: null þegar honum er sleppt. */
  dregid: (h: Hlutur | null) => void;
  faerdur: (id: string, h: Hlutur) => void;
  herbergi: (id: string) => void;
  /** Fjöldi punkta sem eru komnir, og málið á myndinni þegar þeir eru orðnir tveir. */
  maelt: (punktar: number, mal?: Opidmal) => void;
}
export interface Flokkar { herb: string; fjoldi: string; mal: string; butur: string; maeling: string; eigin: string }
interface Merki { el: HTMLElement; v: Three; tegund: "herb" | "mal" | "maeling" | "eigin"; br?: number; ha?: number; mal?: Opidmal; lina?: Three }
interface Syn { snu: number; halla: number; fjarl: number; x: number; y: number; z: number }

/** Í yfirliti og ofan frá eru veggirnir lækkaðir svo sjáist ofan í herbergin. */
/** Þykktin á steyptum svalakanti. */
const STEYPA = 0.15;
const LAGT = 1.15, GRUNNT = 0.14, AUGNHAED = 1.6, SYN = 42, SYN_INNI = 68;
/** Plássið sem takkarnir taka efst og neðst á myndinni (px). */
const EFRI = 64, NEDRI = 58, THRONGT = 350; // mjórri mynd en þetta: takkarnir uppi fara í tvær raðir
const tala = (n: number, s = 2) => n.toFixed(s).replace(".", ","), cm = (m: number) => `${tala(m * 100, 1).replace(",0", "")} cm`;
const UT: Record<string, Punktur> = { upp: [0, -1], nidur: [0, 1], haegri: [1, 0], vinstri: [-1, 0] };

export class Sena {
  private v: Verkfaeri;
  private teiknari: Three;
  private svid: Three;
  private auga: Three;
  private sol: Three;
  private himinn: Three;
  private fast: Three;
  private golf: Three[] = [];
  private loft: Three;
  private veggir: Three;
  /** Gólflistarnir: utan við veggina svo mæling grípi í vegginn sjálfan. */
  private listar: Three;
  private utveggir: { inni: Three; har: Three; lagur: Three; grunnur: Three; ut: Punktur; m: Punktur }[] = [];
  private innveggir: { inni: Three; har: Three; lagur: Three }[] = [];
  private butar: Ferningur[] = [];
  private innbu: Three;
  private smidad = new Map<string, { lykill: string; g: Three; h: Hlutur }>();
  private utlina: Three;
  private malLinur: Three;
  private malEfni: Three;
  private maeling: Three;
  /** Það sem færist þegar mál er leiðrétt, lýst upp. */
  private ljos: Three;
  private ljosefni: Three;
  /** Málin sem notandinn vistaði. Þau eiga við húsið eins og það er í dag. */
  private eiginLinur: Three;
  private eiginEfni: Three;
  private eigin: Record<string, Eigidmal> = {};
  private golfefni: Three[] = [];
  private loftefni: Three;
  private veggjalitur: Three;
  private merki: Merki[] = [];
  private punktar: Three[] = [];
  private hus: Husgrunnur | null = null;
  private grunnur: Husgrunnur | null = null;
  private utgafa: Utgafa = "idag";
  private val: Record<string, string> = {};
  private oskir: Record<string, number> = {};
  private hamur: Hamur = "yfirlit";
  private syna: Synt = { nofn: true, m2: true, mal: false, husgogn: true, hair: false };
  private maelir = false;
  private valid: string | null = null;
  /** Þangað sem myndavélin er að fljúga. Smellur á miðri leið byggir á lokastöðunni, annars frysi húsið skakkt. */
  private mark: Syn | null = null;
  private syn: Syn = { snu: 0.5, halla: 0.72, fjarl: 20, x: 0, y: 0, z: 0 };
  /** Notandinn hefur sjálfur fært sjónarhornið: það stendur þótt myndin breyti um stærð. */
  private hreyfd = false;
  private inni = { x: 0, z: 0, snu: 0, halla: -0.06 };
  private rammi = 0;
  private hreyfing = 0;
  private dautt = false;
  private fingur = new Map<number, { x: number; y: number }>();
  private snerting: { x0: number; y0: number; hreyft: boolean; takki: number; skift: boolean; lina?: Rumpunktur } | null = null;
  /** Staðurinn sem málið byrjar á, óréttur. */
  private fyrri: Rumpunktur | null = null;
  private linurammi = 0;
  private drag: { dx: number; dz: number; id: string; h: Hlutur; fyrir: Hlutur } | null = null;
  private vakt: ResizeObserver;
  private haett = new AbortController();
  private kyrrt = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private T: Three, private strigi: HTMLCanvasElement, private merkjalag: HTMLElement, private flokkar: Flokkar, private bod: Bod) {
    this.v = verkfaeri(T);
    const r = (this.teiknari = new T.WebGLRenderer({ canvas: strigi, antialias: true }));
    r.outputEncoding = T.sRGBEncoding;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    r.shadowMap.autoUpdate = false;
    this.svid = new T.Scene();
    this.auga = new T.PerspectiveCamera(SYN, 1, 0.05, 150);
    this.himinn = new T.HemisphereLight("#ffffff", "#e2dcd2", 0.7);
    const sol = (this.sol = new T.DirectionalLight("#fff4e2", 0.5));
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    sol.shadow.bias = -0.0006;
    sol.shadow.normalBias = 0.02;
    [this.fast, this.loft, this.veggir, this.innbu, this.malLinur, this.maeling, this.eiginLinur, this.ljos, this.listar] = Array.from({ length: 9 }, () => new T.Group());
    [this.eiginEfni, this.malEfni] = ["#8f3f00", "#0b2146"].map((l) => new T.MeshBasicMaterial({ color: new T.Color(l).convertSRGBToLinear(), depthTest: false }));
    this.ljosefni = new T.MeshBasicMaterial({ color: "#f2a900", transparent: true, opacity: 0.55, depthTest: false });
    this.utlina = new T.LineSegments(this.v.kantar, new T.LineBasicMaterial({ color: "#f2a900", depthTest: false }));
    this.utlina.renderOrder = 9;
    this.utlina.visible = false;
    this.svid.add(this.himinn, sol, sol.target, this.fast, this.loft, this.veggir, this.innbu, this.malLinur, this.maeling, this.eiginLinur, this.ljos, this.listar, this.utlina);
    this.golfefni = golfefni(T);
    this.loftefni = this.v.efni.loft.clone();
    this.loftefni.side = T.BackSide; // flatt loft sést aðeins neðan frá
    this.veggjalitur = this.v.efni.veggur.color.clone();
    this.hlusta();
    this.vakt = new ResizeObserver(() => this.staerd());
    this.vakt.observe(strigi);
  }

  eyda() {
    this.dautt = true;
    cancelAnimationFrame(this.rammi);
    cancelAnimationFrame(this.hreyfing);
    this.haett.abort();
    this.vakt.disconnect();
    losa(this.svid);
    for (const m of this.golfefni) { m.map?.dispose(); m.dispose(); }
    this.loftefni.dispose();
    for (const m of Object.values(this.v.efni)) m.dispose();
    for (const g of [this.v.teningur, this.v.sivalningur, this.v.kantar, this.v.strik, this.utlina.material, this.eiginEfni, this.malEfni, this.ljosefni]) g.dispose();
    this.sol.shadow.map?.dispose();
    this.teiknari.dispose();
    this.merkjalag.replaceChildren();
  }

  /* ── Húsið ─────────────────────────────────────────────────────────────────────────────────────────────────── */

  /** `grunnur` er húsið eins og það er geymt: sjónarhornið stendur þótt veggur færist í því. */
  setjaHus(hus: Husgrunnur, utgafa: Utgafa, val: Record<string, string>, grunnur: Husgrunnur) {
    const breytt = hus !== this.hus, nytt = grunnur !== this.grunnur;
    this.grunnur = grunnur;
    this.hus = hus;
    this.utgafa = utgafa;
    this.val = val;
    if (breytt) { this.smidaFast(); this.setjaSol(); }
    this.smidaVeggi();
    this.innbu.visible = this.syna.husgogn && utgafa === "idag";
    if (nytt) { this.hreyfd = false; this.stilla(this.heildarsyn()); }
    this.merkja();
    this.skuggar();
  }
  private smidaFast() {
    const { T } = this, hus = this.hus!, [x0, z0, x1, z1] = hus.plata, litur = (l?: string) => new T.Color(l ?? "#ffffff").convertSRGBToLinear();
    this.v.efni.veggur.color.copy(hus.litir?.veggur ? litur(hus.litir.veggur) : this.veggjalitur);
    this.golfefni[0].color.copy(litur(hus.litir?.golf));
    this.golfefni[1].color.copy(litur(hus.litir?.flisar));
    losa(this.fast);
    losa(this.loft);
    this.golf = [];
    const s = new Smidur(this.v, false);
    s.kassi(x1 - x0, 0.3, z1 - z0, (x0 + x1) / 2, -0.31, (z0 + z1) / 2, "skuggi");
    for (const { r: [a, b, c, d], haed = 1.1, handrid, golf, kantur } of hus.svalir ?? []) {
      s.kassi(c - a, 0.22, d - b, (a + c) / 2, -0.28, (b + d) / 2, kantur ?? "skuggi");
      this.fast.add(this.flotur([[a, b], [c, b], [c, d], [a, d]], this.golfefni[golf === "hnota" ? 3 : 2], -0.05));
      for (const [hx0, hz0, hx1, hz1] of handrid) {
        const L = Math.hypot(hx1 - hx0, hz1 - hz0), n = Math.max(1, Math.round(L / 0.95)), x = hx0 !== hx1;
        if (kantur === "steypa") {
          const brun = haed - 0.18, mx = (hx0 + hx1) / 2, mz = (hz0 + hz1) / 2;
          s.kassi(x ? L + STEYPA : STEYPA, brun + 0.28, x ? STEYPA : L + STEYPA, mx, -0.28, mz, "steypa");
          s.kassi(0.045, L, 0.045, mx, haed - 0.0225 - L / 2, mz, "hvitt", { kringlott: true, snu: x ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0] });
          for (let i = 0; i <= n; i++) s.kassi(0.03, haed - 0.02 - brun, 0.03, hx0 + ((hx1 - hx0) * i) / n, brun, hz0 + ((hz1 - hz0) * i) / n, "hvitt", { kringlott: true });
          continue;
        }
        for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; s.kassi(x ? L / n - 0.05 : 0.03, haed - 0.14, x ? 0.03 : L / n - 0.05, hx0 + (hx1 - hx0) * t, 0.02, hz0 + (hz1 - hz0) * t, "hvitt"); }
        s.kassi(x ? L + 0.06 : 0.09, 0.05, x ? 0.09 : L + 0.06, (hx0 + hx1) / 2, haed - 0.1, (hz0 + hz1) / 2, "birki");
      }
    }
    if (hus.stigi) { const q = hus.stigi; for (let i = 0; i < q.threp; i++) s.kassi(q.breidd, 0.05, 0.3, q.x, -0.24 - i * q.dy, q.z + i * q.dz, "pallur"); }
    this.fast.add(s.ljuka(), this.flotur([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], this.golfefni[0], 0));
    for (const h of hus.herbergi) {
      const g = this.flotur(h.p, this.golfefni[h.flisar ? 1 : 0], 0.004);
      g.userData.herb = h.id;
      this.golf.push(g);
      this.fast.add(g);
    }
    const l = new Smidur(this.v, false);
    // Loftið nær út fyrir veggina svo sólin leki ekki inn með brúninni.
    if (!hus.loft) l.kassi(x1 - x0 + 0.8, 0.3, z1 - z0 + 0.8, (x0 + x1) / 2, hus.lofthaed - 0.004, (z0 + z1) / 2, "loft");
    else {
      const { maenir, haed, herb } = hus.loft, e = hus.lofthaed, th = 0.2;
      for (const [za, ya, zb, yb] of [[z0, e, maenir, haed], [maenir, haed, z1, e]]) { // neðra borðið liggur á milli þakbrúnar og mænis
        const h = Math.atan2(yb - ya, zb - za), L = Math.hypot(yb - ya, zb - za) + 0.8;
        l.kassi(x1 - x0 + 0.8, th, L, (x0 + x1) / 2, (ya + yb) / 2 + (Math.cos(h) * th) / 2 - th / 2, (za + zb) / 2 - (Math.sin(h) * th) / 2, "loft", { snu: [-h, 0, 0] });
      }
      for (const q of hus.herbergi) if (!herb.includes(q.id)) this.loft.add(this.flotur(q.p, this.loftefni, e - 0.004));
    }
    this.loft.add(l.ljuka());
    this.loft.visible = this.hamur === "inni";
  }
  private flotur(p: Punktur[], efni: Three, y: number): Three {
    const { T } = this, f = new T.Mesh(new T.ShapeGeometry(new T.Shape(p.map(([x, z]) => new T.Vector2(x, -z)))), efni);
    f.rotation.x = -Math.PI / 2;
    f.position.y = y;
    f.receiveShadow = true;
    f.userData.efni = efni.name;
    return f;
  }
  private smidaVeggi() {
    const { T } = this, hus = this.hus!, nu = veggirNu(hus, this.utgafa, this.val);
    for (const g of this.veggir.children) losa(g);
    this.veggir.clear();
    this.utveggir = [];
    this.innveggir = [];
    this.butar = veggbutar(nu);
    const inni = hus.loft ? hus.loft.haed + 0.1 : hus.lofthaed; // undir hallandi lofti ná veggirnir upp í gegn og loftið sker þá
    const smid = (listi: Veggur3d[], haed: number) => { const s = new Smidur(this.v, false); for (const v of listi) smidaVegg(s, v, haed, Math.max(haed, hus.lofthaed)); const g = new T.Group(); g.add(s.ljuka()); this.veggir.add(g); return g; };
    for (const v of nu.filter((x) => x.ytri)) {
      const [x0, z0, x1, z1] = v.r;
      this.utveggir.push({ inni: smid([v], inni), har: smid([v], hus.lofthaed), lagur: smid([v], LAGT), grunnur: smid([v], GRUNNT), ut: UT[v.ytri!], m: [(x0 + x1) / 2, (z0 + z1) / 2] });
    }
    const inn = nu.filter((x) => !x.ytri);
    this.innveggir.push({ inni: smid(inn, inni), har: smid(inn, hus.lofthaed), lagur: smid(inn, LAGT) });
    losa(this.listar);
    if (hus.golflistar) {
      const s = new Smidur(this.v, false);
      for (const [a, b, c, d] of golflistar(nu, hus.herbergi)) s.kassi(c - a, hus.golflistar, d - b, (a + c) / 2, 0.004, (b + d) / 2, "hvitt");
      this.listar.add(s.ljuka());
    }
    this.veggjasyn();
  }
  /** Útveggurinn sem snýr að þér lækkar niður í gólf, hinir standa, og innveggir ná upp í borðhæð. Með „Háir veggir" standa þeir allir. */
  private veggjasyn() {
    let breytt = false;
    const syna = (g: Three, a: boolean) => { if (g.visible !== a) { g.visible = a; breytt = true; } };
    const e = this.auga.position, { hair } = this.syna;
    for (const u of this.utveggir) {
      const snyr = (e.x - u.m[0]) * u.ut[0] + (e.z - u.m[1]) * u.ut[1] > e.y * 0.22;
      const q = this.hamur === "inni" ? "inni" : hair ? "har" : this.hamur === "ofan" ? "lagur" : snyr ? "grunnur" : "har";
      for (const k of ["inni", "har", "lagur", "grunnur"] as const) syna(u[k], k === q);
    }
    for (const u of this.innveggir) { syna(u.inni, this.hamur === "inni"); syna(u.har, this.hamur !== "inni" && hair); syna(u.lagur, this.hamur !== "inni" && !hair); }
    if (breytt) this.teiknari.shadowMap.needsUpdate = true;
  }
  /** Inni: síðdegissól úr suðvestri, lágt á lofti svo hún nái inn um gluggana. Utan frá: vinnuljós frá þeirri hlið sem snýr að þér. */
  private setjaSol() {
    const hus = this.hus!, [x0, z0, x1, z1] = hus.plata, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, inni = this.hamur === "inni";
    const a = inni ? ((hus.nordur + 225) * Math.PI) / 180 : Math.PI + 0.5, haed = inni ? 0.5 : 0.98, R = 22, geisli = Math.hypot(x1 - x0, z1 - z0) / 2 + 4;
    this.sol.position.set(mx + Math.sin(a) * Math.cos(haed) * R, Math.sin(haed) * R, mz - Math.cos(a) * Math.cos(haed) * R);
    this.sol.target.position.set(mx, 0, mz);
    Object.assign(this.sol.shadow.camera, { left: -geisli, right: geisli, top: geisli, bottom: -geisli, near: 1, far: R * 2 });
    this.sol.shadow.camera.updateProjectionMatrix();
    this.sol.intensity = inni ? 0.6 : 0.46;
    this.sol.shadow.normalBias = inni ? 0.002 : 0.02;
    this.himinn.intensity = inni ? 0.98 : 0.7;
    this.himinn.groundColor.set(inni ? "#c4b9a8" : "#e2dcd2"); // loftið aðeins dekkra en veggirnir
    this.svid.background = new this.T.Color(inni ? "#c4dff0" : "#e3edf7"); // bakgrunnurinn fer ólínulega beint á skjáinn í r128
  }

  /* ── Húsgögnin ─────────────────────────────────────────────────────────────────────────────────────────────── */

  setjaInnbu(nu: Record<string, Hlutur>) {
    for (const [id, s] of this.smidad) if (!nu[id]) { losa(s.g); this.innbu.remove(s.g); this.smidad.delete(id); }
    for (const [id, h] of Object.entries(nu)) {
      const lykill = [h.t, h.b, h.d, h.h, this.hus?.lofthaed].join(":"), fyrra = this.smidad.get(id);
      if (fyrra?.lykill === lykill) { fyrra.h = h; this.stadsetja(fyrra); continue; }
      if (fyrra) { losa(fyrra.g); this.innbu.remove(fyrra.g); }
      const vara = VORUR[h.t], s = new Smidur(this.v);
      vara.gera(s, breidd(h, vara), this.haedVoru(h), dypt(h, vara));
      const g = s.ljuka();
      g.userData.id = id;
      const nytt = { lykill, g, h };
      this.smidad.set(id, nytt);
      this.stadsetja(nytt);
      this.adlaga(nytt);
      this.innbu.add(g);
    }
    this.ramma();
    this.skuggar();
  }
  private haedVoru(h: Hlutur) { const v = VORUR[h.t]; return h.t === "veggur" ? (this.hus?.lofthaed ?? 2.5) : h.h ? (v.hangir ?? 0) + h.h : v.h; }
  private stadsetja(s: { g: Three; h: Hlutur }) {
    s.g.position.set(s.h.x, 0.006, s.h.z);
    s.g.rotation.y = (s.h.r * Math.PI) / 180;
  }
  /** Ofan frá eru veggirnir lágir: háir hlutir lækka með þeim, annars virðast þeir standa út fyrir húsið. Efri skápar verða glærir svo borðið sjáist. */
  private adlaga(s: { g: Three; h: Hlutur }) {
    const ofan = this.hamur === "ofan", uppi = ofan && (VORUR[s.h.t].hangir ?? 0) > 1;
    s.g.scale.y = ofan && !this.syna.hair ? Math.min(1, LAGT / this.haedVoru(s.h)) : 1;
    s.g.traverse((o: Three) => { if (o.isMesh) { o.visible = o.userData.efni !== "loftstong" || this.hamur === "inni"; o.material = this.v.efni[uppi ? "gler" : (o.userData.efni as Efni)]; o.castShadow = !o.material.transparent; } });
  }
  velja(id: string | null) { this.valid = id; this.ramma(); this.teikna(); }
  private ramma() {
    const s = this.valid ? this.smidad.get(this.valid) : undefined;
    this.utlina.visible = !!s && this.hamur !== "inni";
    if (!s) return;
    const v = VORUR[s.h.t], h = this.haedVoru(s.h) * s.g.scale.y;
    this.utlina.scale.set(breidd(s.h, v) + 0.04, h + 0.02, dypt(s.h, v) + 0.04);
    this.utlina.position.set(s.h.x, h / 2, s.h.z);
    this.utlina.rotation.y = s.g.rotation.y;
  }
  /** Leggur hlut að veggjum og öðrum hlutum í kring. */
  leggja(h: Hlutur, id: string | null): Hlutur {
    const bil = (x: Hlutur) => [VORUR[x.t].hangir ?? 0, this.haedVoru(x)], [a, b] = bil(h);
    // Efri skápur leggst ekki að bekknum undir sér, aðeins að því sem er í sömu hæð.
    const adrir = [...this.smidad].filter(([i, s]) => { const [c, d] = bil(s.h); return i !== id && c < b && d > a; }).map(([, s]) => stadarkassi(s.h, VORUR[s.h.t]));
    return leggjaAd(h, VORUR[h.t], [...this.butar, ...adrir]);
  }
  /** Staður innan hússins og svalanna, svo hlutur týnist ekki langt úti. */
  innan(x: number, z: number): Punktur {
    const hus = this.hus!, r = [hus.plata, ...(hus.svalir ?? []).map((s) => s.r)], mork = (k: number) => [Math.min(...r.map((q) => q[k])), Math.max(...r.map((q) => q[k + 2]))], [a, b] = mork(0), [c, d] = mork(1);
    return [Math.min(b, Math.max(a, x)), Math.min(d, Math.max(c, z))];
  }
  /** Staðurinn sem nýr hlutur lendir á: miðja myndarinnar, innan húss. */
  lending(): Punktur {
    const [x0, z0, x1, z1] = this.hus!.plata, i = this.inni, k = Math.cos(i.snu) * 2, q = Math.sin(i.snu) * 2;
    const [x, z] = this.hamur === "inni" ? [i.x - q, i.z - k] : [this.syn.x, this.syn.z];
    return [Math.min(x1 - 0.5, Math.max(x0 + 0.5, x)), Math.min(z1 - 0.5, Math.max(z0 + 0.5, z))];
  }

  /* ── Merkingar, mál og mæling ──────────────────────────────────────────────────────────────────────────────── */

  setjaSyna(s: Synt) {
    const haed = s.hair !== this.syna.hair;
    this.syna = s;
    this.innbu.visible = s.husgogn && this.utgafa === "idag";
    if (haed) {
      for (const x of this.smidad.values()) this.adlaga(x);
      this.ramma();
      if (this.hus && this.hamur !== "inni" && !this.hreyfd) this.fljuga(this.heildarsyn()); // háir veggir þurfa meira pláss efst
    }
    this.merkja();
    this.skuggar();
  }
  setjaOskir(f: Record<string, number>) { this.oskir = f; this.merkja(); this.teikna(); }
  setjaEiginMal(m: Record<string, Eigidmal>) { this.eigin = m; this.merkja(); this.teikna(); }
  setjaMaeli(a: boolean) { this.maelir = a; this.hreinsaMaelingu(); this.strigi.style.cursor = a ? "crosshair" : ""; }
  private merkja() {
    const { T, hus } = this;
    if (!hus) return;
    for (const m of this.merki) if (m.tegund !== "maeling") m.el.remove();
    this.merki = this.merki.filter((m) => m.tegund === "maeling");
    losa(this.malLinur);
    losa(this.eiginLinur);
    const nytt = (tegund: "herb" | "mal" | "eigin", [x, y, z]: Rumpunktur, mal: Opidmal | undefined, texti: string, ...auka: HTMLElement[]) => {
      const el = Object.assign(document.createElement("span"), { className: this.flokkar[mal?.tegund === "op" || mal?.tegund === "butur" ? "butur" : tegund] });
      el.append(texti, ...auka);
      this.merkjalag.append(el);
      this.merki.push({ el, v: new T.Vector3(x, y, z), tegund, mal });
    };
    // Eigin mál koma fyrst: önnur merki víkja fyrir þeim.
    const mitt = (q: { a: Rumpunktur; b: Rumpunktur }) => [0, 1, 2].map((i) => (q.a[i] + q.b[i]) / 2) as Rumpunktur, eigin = this.syna.mal && this.utgafa === "idag" ? Object.entries(this.eigin).filter(([, q]) => erMal(q)) : [];
    for (const [id, q] of eigin) {
      this.eiginLinur.add(...this.mallina(q.a, q.b, this.eiginEfni));
      nytt("eigin", mitt(q), { a: q.a, b: q.b, m: bilMilli(q.a, q.b), heiti: q.texti, eigid: { id, q } }, q.texti && !q.afHusi ? `${q.texti} ` : "", Object.assign(document.createElement("b"), { textContent: cm(q.m) }));
    }
    for (const h of hus.herbergi) {
      const [x, z] = midja(h), n = this.oskir[h.id], { nofn, m2 } = this.syna;
      if (!nofn && !m2 && !n) continue;
      nytt("herb", [x, this.syna.hair ? hus.lofthaed : 0.3, z], undefined, nofn ? h.heiti : "", ...(m2 ? [Object.assign(document.createElement("small"), { textContent: `${tala(h.m2 || flatarmal(h.p), 1)} m²` })] : []), ...(n ? [Object.assign(document.createElement("b"), { className: this.flokkar.fjoldi, textContent: String(n) })] : []));
    }
    if (!this.syna.mal) return;
    // Lengd sem notandinn leiðrétti stendur í hans lit, ekki tvisvar.
    for (const q of malHussins(hus, veggirNu(hus, this.utgafa, this.val))) {
      if (eigin.some(([, e]) => samaLina(e, q))) continue;
      const smatt = q.tegund === "op" || q.tegund === "butur", linur = this.mallina(q.a, q.b, this.malEfni, 0.019).slice(0, smatt ? 1 : 3);
      this.malLinur.add(...linur);
      nytt("mal", mitt(q), q, cm(q.m).slice(0, -3));
      if (smatt) { linur[0].scale.z = Math.max(0.3, 1 - 0.03 / q.m); this.merki[this.merki.length - 1].lina = linur[0]; } // bil á milli búta á sama vegg
    }
  }
  private strik(a: number[], b: number[], efni: Three): Three {
    const { T } = this, l = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(...a), new T.Vector3(...b)]), efni);
    l.renderOrder = 8;
    return l;
  }
  /** Mállína með þverstriki á báðum endum, nógu breið til að sjást úr fjarlægð. */
  private mallina(a: Rumpunktur, b: Rumpunktur, efni: Three, br = 0.022): Three[] {
    const { T } = this, lina = (p: Three, q: Three) => {
      const m = new T.Mesh(new T.BoxGeometry(br, br, Math.max(0.001, p.distanceTo(q))), efni);
      m.position.copy(p).lerp(q, 0.5);
      m.lookAt(q);
      m.renderOrder = 8;
      return m;
    };
    const p = new T.Vector3(...a), q = new T.Vector3(...b), att = q.clone().sub(p).normalize(), thver = Math.abs(att.y) > 0.7 ? new T.Vector3(0.06, 0, 0) : br < 0.02 ? new T.Vector3(att.z * 0.06, 0, -att.x * 0.06) : new T.Vector3(0, 0.06, 0);
    return [lina(p, q), ...[p, q].map((x) => lina(x.clone().sub(thver), x.clone().add(thver)))];
  }
  /** Staðurinn undir fingrinum og hve langt hann grípur í næstu brún: 16 px með mús, 26 px með fingri, aldrei meira en 25 cm. */
  private undirFingri(e: PointerEvent): { p: Rumpunktur; grip: number } | null {
    const h = this.hitti(e, [this.veggir, this.innbu, this.fast]).find((x) => x.object.isMesh && x.object.userData.efni !== "gler" && x.object.material !== this.v.efni.gler);
    if (!h) return null;
    const metrar = (2 * h.distance * Math.tan((this.auga.fov * Math.PI) / 360)) / (this.strigi.clientHeight || 1);
    return { p: h.point.toArray(), grip: Math.min(0.25, metrar * (e.pointerType === "mouse" ? 16 : 26)) };
  }
  private gripid(): [Veggur3d[], Ferningur[]] {
    return [veggirNu(this.hus!, this.utgafa, this.val), this.innbu.visible ? [...this.smidad.values()].map((s) => stadarkassi(s.h, { ...VORUR[s.h.t], umgjord: undefined })) : []];
  }
  /** Línan frá fyrri staðnum að fingrinum. Svarið er null þegar hún er engin. */
  private linaAd(e: PointerEvent, fra: Rumpunktur): [Rumpunktur, Rumpunktur] | null {
    const f = this.undirFingri(e);
    if (!f) return null;
    if (this.hamur === "ofan") f.p[1] = fra[1]; // háir hlutir eru lækkaðir ofan frá, svo hæðin segir ekkert þar
    const l = dreginLina(fra, f.p, ...this.gripid(), f.grip).map((p) => p.map((n) => Math.round(n * 1000) / 1000)) as [Rumpunktur, Rumpunktur];
    return bilMilli(...l) < 0.01 ? null : l;
  }
  private maelipunktur(e: PointerEvent) {
    if (this.punktar.length === 2) return; // beðið er eftir rétta málinu: snerting má ekki henda því sem er slegið inn
    if (this.fyrri && this.punktar.length) { const l = this.linaAd(e, this.fyrri); if (l) this.ljukaLinu(l); return; }
    const f = this.undirFingri(e);
    if (!f) return;
    this.fyrri = f.p;
    this.synaLinu([malpunktur(f.p, ...this.gripid(), f.grip)]);
    this.bod.maelt(1);
  }
  private synaLinu(p: Rumpunktur[]) { this.punktar = p.map((q) => new this.T.Vector3(...q)); this.synaMaelingu(); this.teikna(); }
  private ljukaLinu([a, b]: [Rumpunktur, Rumpunktur]) { this.synaLinu([a, b]); this.bod.maelt(2, { a, b, m: bilMilli(a, b) }); }
  /** Gulu punktarnir, og strikið og talan á milli þeirra þegar báðir eru komnir. */
  private synaMaelingu() {
    const { T } = this, [a, b] = this.punktar, gult = new T.MeshBasicMaterial({ color: "#f2a900", depthTest: false });
    this.hreinsaStrik();
    for (const p of this.punktar) {
      const k = new T.Mesh(new T.SphereGeometry(0.045, 14, 10), gult);
      k.position.copy(p);
      k.renderOrder = 9;
      this.maeling.add(k);
    }
    if (!b) return;
    const el = Object.assign(document.createElement("span"), { className: this.flokkar.maeling, textContent: cm(a.distanceTo(b)) });
    this.maeling.add(this.strik(a.toArray(), b.toArray(), new T.LineBasicMaterial({ color: "#f2a900", depthTest: false })));
    this.merkjalag.append(el);
    this.merki.push({ el, v: a.clone().lerp(b, 0.5), tegund: "maeling" });
  }
  /** Opnar mál sem er á myndinni til leiðréttingar. */
  opnaMal(q: Opidmal) {
    this.hreinsaMaelingu();
    this.punktar = [q.a, q.b].map((p) => new this.T.Vector3(...p));
    this.synaMaelingu();
    this.bod.valid(null);
    this.bod.maelt(2, q);
    if (this.hamur !== "inni") this.fljuga(this.ofarlega(q, this.mark ?? this.syn));
    this.teikna();
  }
  /** Málið undir fingrinum. Merkin eru smá, svo fingur fær 44 px reit í kringum hvert þeirra. */
  private malUndir(e: { clientX: number; clientY: number; pointerType: string }): Opidmal | undefined {
    if (this.utgafa !== "idag") return; // leiðrétt mál eiga við húsið eins og það er í dag
    const lagm = e.pointerType === "mouse" ? 0 : 44;
    return this.merki.filter((m) => m.mal && m.el.style.visibility === "visible").map((m) => {
      const r = m.el.getBoundingClientRect(), x = Math.abs(e.clientX - (r.left + r.right) / 2), y = Math.abs(e.clientY - (r.top + r.bottom) / 2);
      return { mal: m.mal, inni: x <= Math.max(r.width, lagm) / 2 && y <= Math.max(r.height, lagm) / 2, d: Math.hypot(x, y) };
    }).filter((m) => m.inni).sort((p, q) => p.d - q.d)[0]?.mal;
  }
  /** Lýsir upp það sem færist verði málið vistað. */
  lysa(kassar: Ferningur[]) {
    losa(this.ljos);
    const h = this.hamur === "inni" || this.syna.hair ? (this.hus?.lofthaed ?? 2.5) : LAGT;
    for (const [a, b, c, d] of kassar) {
      const m = new this.T.Mesh(new this.T.BoxGeometry(c - a + 0.03, h, d - b + 0.03), this.ljosefni);
      m.position.set((a + c) / 2, h / 2, (b + d) / 2);
      m.renderOrder = 7;
      this.ljos.add(m);
    }
    this.teikna();
  }
  private hreinsaStrik() {
    losa(this.maeling);
    for (const m of this.merki) if (m.tegund === "maeling") m.el.remove();
    this.merki = this.merki.filter((m) => m.tegund !== "maeling");
  }
  hreinsaMaelingu() {
    this.punktar = [];
    this.fyrri = null;
    this.hreinsaStrik();
    this.bod.maelt(0);
    this.teikna();
  }
  private radaMerkjum() {
    const W = this.strigi.clientWidth, H = this.strigi.clientHeight, tekid: [number, number, number, number][] = [], p = new this.T.Vector3();
    const [pa, pb] = this.punktar.map((q) => q.toArray() as Rumpunktur), opid = pb && { a: pa, b: pb }; // málið sem er opið stendur gult, ekki tvisvar
    const herb = this.hamur === "inni" ? this.hus!.herbergi.find((h) => inniI([this.inni.x, this.inni.z], h.p))?.id : undefined; // inni: aðeins málin í herberginu sem staðið er í
    for (const m of this.merki) {
      p.copy(m.v).project(this.auga);
      let x = ((p.x + 1) / 2) * W, y = ((1 - p.y) / 2) * H, sest = !(opid && m.mal && samaLina(m.mal, opid)) && p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 && (this.hamur !== "inni" || m.tegund === "maeling" || (m.tegund !== "herb" && (m.tegund === "eigin" || m.mal?.herb === herb) && this.sest(m.v)));
      if (sest && m.tegund !== "maeling") {
        m.br ||= m.el.offsetWidth;
        m.ha ||= m.el.offsetHeight;
        const b = (m.br || 50) / 2 + 1, h = (m.ha || 24) / 2 + 1;
        // Rekist merki á annað færist lengdin eftir strikinu sínu og hin upp eða niður, áður en það víkur.
        const stadir: Punktur[] = m.tegund !== "mal" || !m.mal ? (m.tegund === "eigin" ? [0, 1, -1, 2, -2] : [0, 0.5, -0.5, 1, -1]).map((f) => [x, y + f * 2 * h]) : [0.5, 0.35, 0.65, 0.2, 0.8].map((t) => {
          const [a, c] = [m.mal!.a, m.mal!.b];
          p.set(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t).project(this.auga);
          return p.z < 1 ? [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H] : [-1, -1];
        });
        const laust = stadir.find(([q, r]) => q > 0 && q < W && r > 0 && r < H && !tekid.some((u) => Math.abs(u[0] - q) < u[1] + b && Math.abs(u[2] - r) < u[3] + h));
        if (!laust && m.tegund !== "eigin") sest = false; else { [x, y] = laust ?? stadir[0]; tekid.push([x, b, y, h]); }
      }
      m.el.style.visibility = sest ? "visible" : "hidden";
      if (m.lina) m.lina.visible = sest;
      if (sest) m.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
    }
  }

  /** Sést punkturinn þaðan sem staðið er, eða er veggur á milli? */
  private sest(p: Three): boolean {
    const att = p.clone().sub(this.auga.position), L = att.length(), r = new this.T.Raycaster(this.auga.position, att.normalize(), 0.05, Math.max(0.06, L - 0.12));
    return !r.intersectObjects(this.veggir.children.filter((g: Three) => g.visible), true).some((h: Three) => h.object.isMesh && h.object.userData.efni !== "gler");
  }

  /* ── Myndavélin ────────────────────────────────────────────────────────────────────────────────────────────── */

  setjaHam(h: Hamur, stadur?: [number, number, number?]) {
    this.hamur = h;
    for (const s of this.smidad.values()) this.adlaga(s);
    this.hreyfd = false;
    cancelAnimationFrame(this.hreyfing);
    this.mark = null;
    this.auga.fov = h === "inni" ? SYN_INNI : SYN;
    this.auga.updateProjectionMatrix();
    this.loft.visible = h === "inni";
    this.eiginEfni.depthTest = this.malEfni.depthTest = h === "inni"; // inni sjást málin ekki í gegnum veggi
    if (this.hus) {
      this.setjaSol();
      const [x0, z0, x1, z1] = this.hus.plata, i = this.hus.inngangur ?? [(x0 + x1) / 2, (z0 + z1) / 2, 0];
      if (h === "inni") this.inni = { x: stadur?.[0] ?? i[0], z: stadur?.[1] ?? i[1], snu: stadur?.[2] ?? (stadur ? 0 : i[2]), halla: -0.06 };
      else this.fljuga(this.heildarsyn());
    }
    this.ramma();
    this.skuggar();
  }
  skoda(id: string) {
    const h = this.hus?.herbergi.find((x) => x.id === id);
    if (!h) return;
    const [x, z] = midja(h);
    if (this.hamur === "inni") return this.setjaHam("inni", [x, z, this.inni.snu]);
    const b = Math.max(...h.p.map((q) => q[0])) - Math.min(...h.p.map((q) => q[0])), d = Math.max(...h.p.map((q) => q[1])) - Math.min(...h.p.map((q) => q[1]));
    this.hreyfd = true;
    this.fljuga({ ...(this.mark ?? this.syn), x, y: 0, z, fjarl: (Math.hypot(b, d) * 0.75) / Math.tan(((SYN / 2) * Math.PI) / 180) / Math.min(1, this.hlutfall()) });
  }
  /** Reiturinn opnast neðst og hylur helming myndarinnar: málið færist í miðjuna á því sem sést fyrir ofan hann. */
  private ofarlega(q: { a: Rumpunktur; b: Rumpunktur }, s: Syn): Syn {
    const upp = (0.36 * s.fjarl * Math.tan(((SYN / 2) * Math.PI) / 180)) / Math.max(0.45, Math.cos(s.halla));
    this.hreyfd = true;
    return { ...s, x: (q.a[0] + q.b[0]) / 2 + upp * Math.sin(s.snu), y: 0, z: (q.a[2] + q.b[2]) / 2 + upp * Math.cos(s.snu) };
  }
  /** Flýgur að máli, séð utan frá eða ofan frá. */
  skodaMal(q: { a: Rumpunktur; b: Rumpunktur; m: number }) {
    const [x, , z] = [0, 1, 2].map((i) => (q.a[i] + q.b[i]) / 2);
    this.hreyfd = true;
    this.fljuga({ ...(this.mark ?? this.syn), x, y: 0, z, fjarl: Math.max(5, q.m * 3.2) / Math.min(1, this.hlutfall()) });
  }
  private hlutfall() { return (this.strigi.clientWidth || 1) / (this.strigi.clientHeight || 1); }
  /** Allt húsið með svölum í mynd, séð frá horninu eða beint ofan frá. */
  private heildarsyn(): Syn {
    const bein = this.rammaSyn(this.hamur === "ofan" ? 0 : 0.5);
    if (this.hamur !== "ofan") return bein;
    // Ílangt hús leggst á hliðina á breiðum skjá, með norður sem næst upp, þegar það stækkar myndina að ráði.
    const lagt = this.rammaSyn(Math.sin((this.hus!.nordur * Math.PI) / 180) < 0 ? Math.PI / 2 : -Math.PI / 2);
    return lagt.fjarl < bein.fjarl * 0.87 ? lagt : bein;
  }
  private rammaSyn(snu: number): Syn {
    const { T } = this, hus = this.hus!, halla = this.hamur === "ofan" ? 0.001 : 0.72;
    const r = [hus.plata, ...(hus.svalir ?? []).map((s) => s.r)], punktar: Three[] = [];
    for (const [a, b, c, d] of r) for (const x of [a, c]) for (const z of [b, d]) for (const y of [0, this.syna.hair && this.hamur !== "inni" ? hus.lofthaed : 1.1]) punktar.push(new T.Vector3(x, y, z));
    const att = new T.Vector3(Math.sin(halla) * Math.sin(snu), Math.cos(halla), Math.sin(halla) * Math.cos(snu)), haegri = new T.Vector3(Math.cos(snu), 0, -Math.sin(snu)), upp = new T.Vector3().crossVectors(att, haegri);
    const H = this.strigi.clientHeight || 1, efri = this.strigi.clientWidth < THRONGT ? EFRI + 50 : EFRI, halft = Math.tan(((SYN / 2) * Math.PI) / 180), th = halft * Math.max(0.5, 1 - (efri + NEDRI) / H), tb = halft * 0.94 * this.hlutfall(), m = new T.Vector3();
    for (const p of punktar) m.addScaledVector(p, 1 / punktar.length);
    let fjarl = 10;
    for (let i = 0; i < 6; i++) {
      // Jafnt bil báðum megin: fært um hálfan muninn á ystu punktum, svo er fjarlægðin reiknuð.
      const u = punktar.map((p) => { const q = p.clone().sub(m), d = fjarl - q.dot(att); return [q.dot(haegri) / d, q.dot(upp) / d]; });
      const mid = (k: number) => (Math.max(...u.map((x) => x[k])) + Math.min(...u.map((x) => x[k]))) / 2;
      m.addScaledVector(haegri, mid(0) * fjarl).addScaledVector(upp, mid(1) * fjarl);
      fjarl = Math.max(...punktar.map((p) => { const q = p.clone().sub(m); return q.dot(att) + Math.max(Math.abs(q.dot(haegri)) / tb, Math.abs(q.dot(upp)) / th); }));
    }
    m.addScaledVector(upp, ((efri - NEDRI) / H) * halft * fjarl); // miðjað á milli takkanna uppi og niðri
    return { snu, halla, fjarl, x: m.x, y: m.y, z: m.z };
  }
  private stilla(s: Syn) { this.syn = s; this.teikna(); }
  private fljuga(til: Syn, ms = 550) {
    cancelAnimationFrame(this.hreyfing);
    if (this.kyrrt) return this.stilla(til);
    this.mark = til;
    const fra = { ...this.syn }, t0 = performance.now();
    fra.snu = til.snu + Math.atan2(Math.sin(fra.snu - til.snu), Math.cos(fra.snu - til.snu));
    const skref = (nu: number) => {
      const t = Math.min(1, Math.max(0, (nu - t0) / ms)), k = t * t * (3 - 2 * t);
      this.stilla(Object.fromEntries((Object.keys(til) as (keyof Syn)[]).map((q) => [q, fra[q] + (til[q] - fra[q]) * k])) as unknown as Syn);
      if (t >= 1) this.mark = null;
      else this.hreyfing = requestAnimationFrame(skref);
    };
    this.hreyfing = requestAnimationFrame(skref);
  }
  private ganga(x: number, z: number) {
    cancelAnimationFrame(this.hreyfing);
    const fx = this.inni.x, fz = this.inni.z, t0 = performance.now(), ms = this.kyrrt ? 1 : 500;
    const skref = (nu: number) => {
      const t = Math.min(1, Math.max(0, (nu - t0) / ms)), k = t * t * (3 - 2 * t);
      this.inni.x = fx + (x - fx) * k;
      this.inni.z = fz + (z - fz) * k;
      this.teikna();
      if (t < 1) this.hreyfing = requestAnimationFrame(skref);
    };
    this.hreyfing = requestAnimationFrame(skref);
  }
  private beina() {
    const a = this.auga, s = this.syn;
    if (this.hamur === "inni") { a.position.set(this.inni.x, AUGNHAED, this.inni.z); a.rotation.set(this.inni.halla, this.inni.snu, 0, "YXZ"); return; }
    a.position.set(s.x + s.fjarl * Math.sin(s.halla) * Math.sin(s.snu), s.y + s.fjarl * Math.cos(s.halla), s.z + s.fjarl * Math.sin(s.halla) * Math.cos(s.snu));
    a.lookAt(s.x, s.y, s.z);
  }
  /** Hvert norðurörin á að benda á skjánum, í gráðum réttsælis frá „upp". */
  nordur(): number { return (this.hus?.nordur ?? 0) + ((this.hamur === "inni" ? this.inni.snu : this.syn.snu) * 180) / Math.PI; }
  eftirTeikningu: (() => void) | null = null;

  teikna() {
    if (this.rammi || this.dautt) return;
    this.rammi = requestAnimationFrame(() => {
      this.rammi = 0;
      if (this.dautt || !this.hus) return;
      this.beina();
      this.veggjasyn();
      this.auga.updateMatrixWorld();
      this.radaMerkjum(); // á undan myndinni: strik hverfur með tölunni sinni
      this.teiknari.render(this.svid, this.auga);
      this.eftirTeikningu?.();
    });
  }
  private skuggar() { this.teiknari.shadowMap.needsUpdate = true; this.teikna(); }
  private staerd() {
    const w = this.strigi.clientWidth, h = this.strigi.clientHeight;
    if (!w || !h) return;
    this.teiknari.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.teiknari.setSize(w, h, false);
    this.auga.aspect = w / h;
    this.auga.updateProjectionMatrix();
    for (const m of this.merki) m.br = m.ha = 0;
    if (this.hus && this.hamur !== "inni" && !this.hreyfd && !this.smidad.has(this.valid ?? "")) this.syn = this.heildarsyn();
    this.teikna();
  }

  /* ── Mús og fingur ─────────────────────────────────────────────────────────────────────────────────────────── */

  private geisli(e: { clientX: number; clientY: number }): Three {
    const { T } = this, r = this.strigi.getBoundingClientRect(), g = new T.Raycaster();
    this.beina();
    this.auga.updateMatrixWorld();
    g.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.auga);
    return g;
  }
  private hitti(e: PointerEvent, listi: Three[]): Three[] {
    const sest = (o: Three) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    return this.geisli(e).intersectObjects(listi, true).filter((h: Three) => h.object.isMesh && sest(h.object));
  }
  private hlutur(e: PointerEvent): string | null {
    const idar = this.hlutirUndir(e);
    if (this.hamur !== "ofan" || idar.length < 2) return idar[0] ?? null;
    // Ofan frá er efri skápur glær: fyrst er það sem stendur á gólfinu valið, og næsta snerting á sama stað tekur þann efri.
    const uppi = (id: string) => (VORUR[this.smidad.get(id)!.h.t].hangir ?? 0) > 1, rod = [...idar.filter((i) => !uppi(i)).slice(0, 1), ...idar.filter(uppi)];
    return rod[(rod.indexOf(this.valid ?? "") + 1) % rod.length];
  }
  /** Hlutirnir undir fingrinum, næsti fyrst, þar til veggur skyggir á. */
  private hlutirUndir(e: PointerEvent): string[] {
    const ut: string[] = [];
    for (const h of this.hitti(e, [this.innbu, this.veggir])) {
      let o = h.object;
      while (o && !o.userData.id) o = o.parent;
      if (!o) break;
      if (!ut.includes(o.userData.id)) ut.push(o.userData.id);
    }
    return ut;
  }
  private aGolfi(e: PointerEvent): Punktur | null {
    const { T } = this, p = this.geisli(e).ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3());
    return p ? [p.x, p.z] : null;
  }
  private hlusta() {
    const c = this.strigi, o = { signal: this.haett.signal };
    c.addEventListener("pointerdown", (e) => this.nidur(e), o);
    c.addEventListener("pointermove", (e) => this.faera(e), o);
    c.addEventListener("pointerup", (e) => this.upp(e), o);
    c.addEventListener("pointercancel", (e) => this.upp(e), o);
    c.addEventListener("webglcontextrestored", () => this.skuggar(), o); // skjákortið sleppti myndinni: teiknuð aftur
    c.addEventListener("contextmenu", (e) => e.preventDefault(), o);
    c.addEventListener("wheel", (e) => {
      if (this.hamur === "inni") return;
      e.preventDefault();
      this.staekka(Math.exp(Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120) * 0.0014));
    }, { ...o, passive: false });
  }
  private ljukaFlugi() { cancelAnimationFrame(this.hreyfing); if (this.mark) this.stilla(this.mark); this.mark = null; }
  /** Skref á skjánum (hægri, niður) sem skref á gólfinu, eftir því hvernig húsið snýr. */
  afSkja(dx: number, dz: number): [number, number] {
    const q = Math.round(this.syn.snu / (Math.PI / 2)), c = [1, 0, -1, 0][((q % 4) + 4) % 4], n = [0, 1, 0, -1][((q % 4) + 4) % 4];
    return [dx * c + dz * n, dz * c - dx * n];
  }
  private staekka(k: number) {
    this.ljukaFlugi();
    this.hreyfd = true;
    this.stilla({ ...this.syn, fjarl: Math.min(60, Math.max(2.2, this.syn.fjarl * k)) });
  }
  staekkaUmTakka(inn: boolean) { this.hreyfd = true; if (this.hamur !== "inni") { const s = this.mark ?? this.syn; this.fljuga({ ...s, fjarl: Math.min(60, Math.max(2.2, s.fjarl * (inn ? 0.72 : 1.39))) }, 250); } }
  private hlidra(dx: number, dy: number) {
    const s = this.syn, k = (2 * s.fjarl * Math.tan(((SYN / 2) * Math.PI) / 180)) / (this.strigi.clientHeight || 1), c = Math.cos(s.snu), n = Math.sin(s.snu), f = dy * k / Math.max(0.45, Math.cos(s.halla));
    this.hreyfd = true;
    this.stilla({ ...s, x: s.x - dx * k * c - f * n, z: s.z + dx * k * n - f * c });
  }
  private nidur(e: PointerEvent) {
    this.strigi.focus({ preventScroll: true });
    this.strigi.setPointerCapture(e.pointerId);
    this.fingur.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.fingur.size > 1) { this.haettaLinu(); if (this.snerting) this.snerting.hreyft = true; this.haettaDragi(); return; } // tveir fingur stækka og hliðra, líka þegar mælt er
    this.ljukaFlugi();
    this.snerting = { x0: e.clientX, y0: e.clientY, hreyft: false, takki: e.button, skift: e.shiftKey };
    if (this.maelir && this.punktar.length < 2 && !e.button && !e.shiftKey) this.snerting.lina = this.undirFingri(e)?.p;
    if (!this.valid || this.maelir || this.hamur === "inni" || e.button) return;
    const undir = this.hlutirUndir(e);
    if (!(this.hamur === "ofan" ? undir : undir.slice(0, 1)).includes(this.valid)) return;
    const p = this.aGolfi(e), s = this.smidad.get(this.valid);
    if (p && s) this.drag = { id: this.valid, dx: s.h.x - p[0], dz: s.h.z - p[1], h: s.h, fyrir: s.h };
  }
  /** Lína sem var verið að draga hverfur. */
  private haettaLinu() {
    cancelAnimationFrame(this.linurammi);
    this.linurammi = 0;
    if (!this.snerting?.lina) return;
    const dregin = this.snerting.hreyft;
    this.snerting.lina = undefined;
    if (dregin) this.hreinsaMaelingu();
  }
  private haettaDragi() {
    if (!this.drag) return;
    const s = this.smidad.get(this.drag.id);
    if (s && this.drag.h !== this.drag.fyrir) { s.h = { ...s.h, x: this.drag.fyrir.x, z: this.drag.fyrir.z }; this.stadsetja(s); }
    this.drag = null;
    this.bod.dregid(null);
    this.ramma();
    this.skuggar();
  }
  private faera(e: PointerEvent) {
    const f = this.fingur.get(e.pointerId), sn = this.snerting;
    if (!f && e.pointerType === "mouse" && !this.maelir) this.strigi.style.cursor = this.malUndir(e) ? "pointer" : "";
    if (!f || !sn) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    if (this.fingur.size === 2) {
      const [a, b] = [...this.fingur].map(([id, q]) => ({ id, ...q })), bil = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y), hinn = a.id === e.pointerId ? b : a;
      const fyrir = bil(f, hinn), nu = bil({ x: e.clientX, y: e.clientY }, hinn);
      if (this.hamur !== "inni") { if (fyrir > 20 && nu > 20) this.staekka(fyrir / nu); this.hlidra(dx / 2, dy / 2); }
      this.fingur.set(e.pointerId, { x: e.clientX, y: e.clientY });
      return;
    }
    if (!sn.hreyft && Math.hypot(e.clientX - sn.x0, e.clientY - sn.y0) < 7) return;
    sn.hreyft = true;
    this.fingur.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (sn.lina) { // línan eltir fingurinn, einu sinni í hverjum ramma
      cancelAnimationFrame(this.linurammi);
      this.linurammi = requestAnimationFrame(() => { const l = sn.lina && !this.dautt && this.linaAd(e, sn.lina); if (l) this.synaLinu(l); });
    } else if (this.drag) {
      const p = this.aGolfi(e), s = this.smidad.get(this.drag.id);
      if (!p || !s) return;
      const rada = (n: number) => Math.round(n * 50) / 50;
      const [x, z] = this.innan(rada(p[0] + this.drag.dx), rada(p[1] + this.drag.dz));
      s.h = this.drag.h = this.leggja({ ...s.h, x, z }, this.drag.id);
      this.stadsetja(s);
      this.bod.dregid(s.h);
      this.ramma();
      this.skuggar();
    } else if (this.hamur === "inni") {
      this.inni.snu += dx * 0.0042;
      this.inni.halla = Math.max(-1.2, Math.min(1.1, this.inni.halla + dy * 0.0036));
      this.teikna();
    } else if (this.hamur === "ofan" || sn.takki || sn.skift) this.hlidra(dx, dy);
    else { this.hreyfd = true; this.stilla({ ...this.syn, snu: this.syn.snu - dx * 0.006, halla: Math.min(1.45, Math.max(0.02, this.syn.halla - dy * 0.005)) }); }
  }
  private upp(e: PointerEvent) {
    const sn = this.snerting;
    this.fingur.delete(e.pointerId);
    if (this.fingur.size) return;
    this.snerting = null;
    cancelAnimationFrame(this.linurammi);
    if (sn?.lina && sn.hreyft) {
      const l = e.type === "pointerup" ? this.linaAd(e, sn.lina) : null;
      return l ? this.ljukaLinu(l) : this.hreinsaMaelingu();
    }
    if (this.drag) {
      const d = this.drag;
      if (e.type !== "pointerup") return this.haettaDragi();
      this.drag = null;
      this.bod.dregid(null);
      if (sn?.hreyft) return this.bod.faerdur(d.id, d.h);
    }
    if (!sn || sn.hreyft || e.type !== "pointerup" || sn.takki) return;
    if (this.maelir) return this.maelipunktur(e);
    if (this.punktar.length === 2) return; // talan sem verið er að slá inn má ekki týnast
    const mal = this.malUndir(e);
    if (mal) return this.opnaMal(mal);
    if (this.hamur === "inni") {
      const g = this.hitti(e, this.golf)[0], v = this.hitti(e, [this.veggir])[0];
      if (g && (!v || v.distance > g.distance - 0.05)) this.ganga(g.point.x, g.point.z);
      return;
    }
    const id = this.hlutur(e);
    if (id || this.valid) return this.bod.valid(id);
    const h = this.hitti(e, this.golf)[0]?.object.userData.herb;
    if (h) this.bod.herbergi(h);
  }
  /** Skref með örvum þegar gengið er um húsið. Skilar false þegar lykillinn á ekki við. */
  skref(dx: number, dz: number): boolean {
    if (this.hamur !== "inni") return false;
    const c = Math.cos(this.inni.snu) * 0.28, n = Math.sin(this.inni.snu) * 0.28;
    this.inni.x += dx * c + dz * n;
    this.inni.z += -dx * n + dz * c;
    this.teikna();
    return true;
  }
  /** Fyrir próf: hvar punktur í húsinu lendir á skjánum. */
  askja(x: number, y: number, z: number): Punktur {
    this.beina();
    this.auga.updateMatrixWorld();
    const p = new this.T.Vector3(x, y, z).project(this.auga), r = this.strigi.getBoundingClientRect();
    return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height];
  }
}

/* ── Veggur með opum ─────────────────────────────────────────────────────────────────────────────────────────── */

function smidaVegg(s: Smidur, v: Veggur3d, haed: number, lofthaed: number) {
  const [x0, z0, x1, z1] = v.r, langsX = x1 - x0 >= z1 - z0, [a0, a1] = langsX ? [x0, x1] : [z0, z1], th = langsX ? z1 - z0 : x1 - x0, m = langsX ? (z0 + z1) / 2 : (x0 + x1) / 2;
  const H = Math.min(haed, v.haed ?? lofthaed), efni: Efni = v.farinn ? "farinn" : "veggur";
  const kubbur = (a: number, b: number, y0: number, y1: number, e: Efni, d = th, k = 0) => {
    const efst = Math.min(y1, H);
    if (b - a < 0.002 || efst - y0 < 0.002) return;
    s.kassi(langsX ? b - a : d, efst - y0, langsX ? d : b - a, langsX ? (a + b) / 2 : m + k, y0, langsX ? m + k : (a + b) / 2, e);
  };
  const butur = (a: number, b: number, y0: number, y1: number) => {
    kubbur(a, b, y0, y1, efni);
    if (y1 >= H && y0 < H && !v.farinn && b - a > 0.002) s.kassi(langsX ? b - a : th, 0.006, langsX ? th : b - a, langsX ? (a + b) / 2 : m, H, langsX ? m : (a + b) / 2, "toppur");
  };
  let t = a0;
  for (const o of [...(v.op ?? [])].sort((p, q) => p.a - q.a)) {
    butur(t, o.a, 0, H);
    butur(o.a, o.b, 0, Math.min(o.n, H));
    if (H > o.e) butur(o.a, o.b, o.e, H);
    if (!v.farinn && H > GRUNNT) smidaOp(s, o, kubbur, langsX, m, th, H);
    const q = o.n < H ? sillan(v, o) : null;
    if (q) s.kassi(q[2] - q[0], 0.035, q[3] - q[1], (q[0] + q[2]) / 2, o.n - 0.03, (q[1] + q[3]) / 2, "hvitt");
    t = o.b;
  }
  butur(t, a1, 0, H);
}
function smidaOp(s: Smidur, o: Op, kubbur: (a: number, b: number, y0: number, y1: number, e: Efni, d?: number, k?: number) => void, langsX: boolean, m: number, th: number, H: number) {
  if (o.t === "op" && !o.karmur) return;
  const L = o.b - o.a, kd = Math.min(th + 0.02, 0.2);
  if (o.t === "gluggi" || o.t === "renni") {
    const k = 0.05, renni = o.t === "renni", n = renni ? 3 : Math.max(1, Math.round(L / 0.85));
    for (const e of [o.a, o.b - k]) kubbur(e, e + k, o.n, o.e, "hvitt", kd);
    kubbur(o.a, o.b, o.e - k, o.e, "hvitt", kd);
    kubbur(o.a, o.b, o.n, o.n + (renni ? 0.03 : k), "hvitt", kd);
    for (let i = 1; i < n; i++) { const q = o.a + (L * i) / n; kubbur(q - 0.03, q + 0.03, o.n, o.e - 0.02, "hvitt", 0.07, renni ? (i % 2 ? 0.03 : -0.03) : 0); }
    kubbur(o.a + 0.02, o.b - 0.02, o.n + 0.025, o.e - 0.025, "gler", 0.012);
    return;
  }
  for (const e of [o.a, o.b - 0.04]) kubbur(e, e + 0.04, 0, o.e, "hvitt", th + 0.03);
  kubbur(o.a, o.b, o.e - 0.04, o.e, "hvitt", th + 0.03);
  if (o.t === "op") return;
  // Hurðablaðið stendur opið á lömum við annan endann.
  const fraA = o.lom !== "b", lamir = fraA ? o.a + 0.04 : o.b - 0.04, opnun = 1.25 * (o.inn ?? 1), lb = L - 0.08, h = Math.min(o.e - 0.06, H);
  const snu = (langsX ? 0 : -Math.PI / 2) + (fraA ? 0 : Math.PI) + (fraA ? -opnun : opnun) * (langsX ? 1 : -1);
  s.fyrir(langsX ? lamir : m, langsX ? m : lamir, snu, () => {
    s.kassi(lb, h, 0.04, lb / 2, 0.01, 0, o.gler ? "gler" : "front");
    if (o.gler) for (const x of [0.04, lb - 0.04]) s.kassi(0.08, h, 0.045, x, 0.01, 0, "hvitt");
    s.kassi(0.12, 0.02, 0.1, lb - 0.09, 1.02, 0, "stal");
  });
}

/* ── Gólfefnin: hvít eik, flísar, pallur og viðarflísar á svalir ──────────────────────────────────────────────────────────── */

function golfefni(T: Three): Three[] {
  let fraei = 7;
  const slembi = () => (fraei = (fraei * 16807) % 2147483647) / 2147483647;
  const mynstur = (name: string, teikna: (x: CanvasRenderingContext2D, n: number) => void, metrar: number) => {
    const c = Object.assign(document.createElement("canvas"), { width: 1024, height: 1024 });
    teikna(c.getContext("2d")!, 1024);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(1 / metrar, 1 / metrar);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 8;
    return new T.MeshStandardMaterial({ name, map: t, roughness: 0.7 });
  };
  const bord = ([h, s, l]: number[], sveifla: number, fj: number) => (x: CanvasRenderingContext2D, n: number) => { // misjafnlega löng borð, `fj` hlið við hlið
    const br = n / fj;
    for (let i = 0; i < fj; i++) for (let y = -slembi() * n * 0.5; y < n; ) {
      const L = n * (0.45 + slembi() * 0.4);
      x.fillStyle = `hsl(${h} ${s}% ${l + (slembi() - 0.5) * sveifla}%)`;
      x.fillRect(i * br, y, br, L);
      x.strokeStyle = `hsl(${h} ${s}% ${l - 9}% / .3)`;
      x.lineWidth = 1;
      for (let k = 0; k < 4; k++) { const q = i * br + slembi() * br; x.beginPath(); x.moveTo(q, y); x.lineTo(q + 3, y + L); x.stroke(); }
      x.strokeStyle = `hsl(${h} ${s}% ${l - 24}% / .5)`;
      x.lineWidth = 2;
      x.strokeRect(i * br, y, br, L);
      y += L;
    }
  };
  const flisar = (x: CanvasRenderingContext2D, n: number) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      x.fillStyle = `hsl(30 6% ${80 + slembi() * 4}%)`;
      x.fillRect((i * n) / 4, (j * n) / 4, n / 4, n / 4);
      x.strokeStyle = "hsl(30 6% 93%)";
      x.lineWidth = 5;
      x.strokeRect((i * n) / 4, (j * n) / 4, n / 4, n / 4);
    }
  };
  const smellt = (x: CanvasRenderingContext2D, n: number) => { // 30 cm flísar: fjórir reitir, þrír rimlar í hverjum, til skiptis langsum og þversum
    const q = n / 8, b = q / 3;
    x.fillStyle = "hsl(24 30% 12%)";
    x.fillRect(0, 0, n, n);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) for (let k = 0; k < 3; k++) {
      const [x0, y0, w, h] = (i + j) % 2 ? [i * q + 3, j * q + k * b + 3, q - 6, b - 5] : [i * q + k * b + 3, j * q + 3, b - 5, q - 6];
      x.fillStyle = `hsl(${24 + slembi() * 5} ${36 + slembi() * 10}% ${30 + slembi() * 10}%)`;
      x.fillRect(x0, y0, w, h);
      x.fillStyle = "hsl(22 40% 18% / .22)";
      for (let l = 0; l < 4; l++) { const t = slembi(); if (w > h) x.fillRect(x0, y0 + t * h, w, 1.5); else x.fillRect(x0 + t * w, y0, 1.5, h); }
    }
  };
  return [mynstur("parket", bord([34, 24, 81], 5, 10), 2.4), mynstur("flisar", flisar, 2.4), mynstur("pallur", bord([28, 26, 56], 8, 15), 2.1), mynstur("hnota", smellt, 1.2)]; // parketborðin eru 24 cm breið, pallurinn 14 cm
}
