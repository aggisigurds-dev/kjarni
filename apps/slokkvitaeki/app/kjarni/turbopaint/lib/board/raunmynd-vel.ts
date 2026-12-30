// Raunmyndavélin: teiknar senuna úr raunmynd-sena.ts með mjúkum skuggum í vafranum (three r128 af cdnjs, sú sama og hinar
// þrívíddirnar nota). Aðferðin er uppsöfnun: standi myndavélin kyrr er sama mynd teiknuð aftur og aftur, í hvert sinn með
// sólina, einn stað á himninum og eitt loftljós á örlítið nýjum stað, og meðaltalið birt. Þannig fást mjúkir skuggar, skygging
// í krókum og sléttar brúnir án sérstakra síuskrefa. Á hreyfingu er teiknuð ein fljótleg mynd.

import type { Efni, Kassi3, Sena, Sjonarhorn, SjonarhornId, Skilti } from "./raunmynd-sena";
import { saekjaThree, type Three } from "./three-hleda";

const SLOD = "/turbopaint/3d/";
/* oxlint-disable no-explicit-any */
type Hlutur3 = any;

const hledslur = new Map<string, Promise<void>>();
function skrifta(src: string): Promise<void> {
  let p = hledslur.get(src);
  if (!p) {
    p = new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => res();
      s.onerror = () => {
        hledslur.delete(src);
        rej(new Error("Náði ekki í " + src));
      };
      document.head.appendChild(s);
    });
    hledslur.set(src, p);
  }
  return p;
}

interface Efnislysing {
  litur: string;
  hrjuft: number;
  malmur?: number;
  mynd?: string;
  /** Metrar sem ein flís myndarinnar þekur. */
  flis?: number;
  speglun?: number;
}
const EFNI: Record<Exclude<Efni, "gler" | "ljos" | "litur">, Efnislysing> = {
  malbik: { litur: "#8d8c8a", hrjuft: 0.95, mynd: "malbik", flis: 4.2 },
  golf: { litur: "#b9bcc0", hrjuft: 0.42, mynd: "golf", flis: 5, speglun: 0.5 },
  parket: { litur: "#cdb48f", hrjuft: 0.5, mynd: "parket", flis: 1.7, speglun: 0.4 },
  motta: { litur: "#2a2c2f", hrjuft: 0.95 },
  veggur: { litur: "#e9e7e1", hrjuft: 0.9 },
  klaedning: { litur: "#a9adb1", hrjuft: 0.42, malmur: 0.35, mynd: "bylgja", flis: 0.6, speglun: 0.6 },
  sokkull: { litur: "#8f8f8c", hrjuft: 0.9 },
  thak: { litur: "#6d7379", hrjuft: 0.6, malmur: 0.2, mynd: "bylgja", flis: 1.2, speglun: 0.35 },
  loft: { litur: "#d6d8d8", hrjuft: 0.75 },
  hvitt: { litur: "#eeeeec", hrjuft: 0.45, speglun: 0.4 },
  dokkt: { litur: "#26292d", hrjuft: 0.5, speglun: 0.4 },
  gra: { litur: "#5d6369", hrjuft: 0.55, malmur: 0.2 },
  ljosgra: { litur: "#c3c7ca", hrjuft: 0.5, malmur: 0.15 },
  stal: { litur: "#b7bcc1", hrjuft: 0.28, malmur: 0.85, speglun: 1 },
  vidur: { litur: "#b98f5c", hrjuft: 0.6 },
  gult: { litur: "#e5b51d", hrjuft: 0.6 },
  raudt: { litur: "#b3161d", hrjuft: 0.38, speglun: 0.5 },
  blatt: { litur: "#1f57a8", hrjuft: 0.4, speglun: 0.5 },
  hurd: { litur: "#6c757d", hrjuft: 0.42, malmur: 0.3, speglun: 0.5 },
  steypa: { litur: "#a5a5a1", hrjuft: 0.9 },
  rekki: { litur: "#3a4a63", hrjuft: 0.45, malmur: 0.4, speglun: 0.5 },
};

/** Van der Corput: jafndreifð röð, betri en slembitölur því fáar myndir duga. */
function vdc(n: number, g: number): number {
  let v = 0, d = 1;
  while (n) {
    d *= g;
    v += (n % g) / d;
    n = Math.floor(n / g);
  }
  return v;
}

export interface Raunmyndavel {
  sjonarhorn: (id: SjonarhornId) => void;
  staerd: (b: number, h: number) => void;
  /** Stór mynd frá sama sjónarhorni, tilbúin til að vista. */
  mynd: (b: number, h: number, framvinda?: (p: number) => void) => Promise<Blob>;
  /** Draga, klípa og skruna: px á skjánum. */
  draga: (dx: number, dy: number) => void;
  hlidra: (dx: number, dy: number) => void;
  adra: (hlutfall: number) => void;
  eyda: () => void;
  /** Tölur fyrir próf: hve langt uppsöfnunin er komin. */
  stada: () => { syni: number; alls: number; thrihyrningar: number; kort: string };
}

export async function raesaRaunmynd(canvas: HTMLCanvasElement, sena: Sena, opt: { framvinda?: (texti: string, hlutfall: number) => void; hamark?: number; syni?: number } = {}): Promise<Raunmyndavel> {
  const seg = opt.framvinda ?? (() => {});
  seg("Sæki þrívíddina", 0.02);
  const T: Three = await saekjaThree();
  await Promise.all([skrifta(SLOD + "GLTFLoader.js"), skrifta(SLOD + "meshopt_decoder.js")]);
  const gl = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  gl.setPixelRatio(1);
  gl.physicallyCorrectLights = true;
  gl.toneMapping = T.NoToneMapping;
  gl.outputEncoding = T.LinearEncoding;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.BasicShadowMap; // uppsöfnunin mýkir brúnirnar, síun í hverju sýni væri tvíverknaður
  gl.shadowMap.autoUpdate = false;
  gl.autoClear = false;
  const losa: { dispose: () => void }[] = [], g = <X extends { dispose: () => void }>(x: X): X => {
    losa.push(x);
    return x;
  };

  // ── Myndir og líkön ──
  const myndir = new T.TextureLoader(), saekjaMynd = (n: string): Promise<Hlutur3> => new Promise((res, rej) => myndir.load(`${SLOD}myndir/${n}.webp`, (t: Hlutur3) => res(g(t)), undefined, () => rej(new Error("Náði ekki í mynd " + n))));
  const lesari = new T.GLTFLoader();
  lesari.setMeshoptDecoder((window as unknown as { MeshoptDecoder: unknown }).MeshoptDecoder);
  const SMIDUD = new Set(["armur", "rampur", "dekkjaliggjandi", "dekkjarekki"]);
  const nofn = [...new Set(sena.likon.map((l) => l.nafn))].filter((n) => !SMIDUD.has(n));
  let komin = 0;
  const likon = new Map<string, { geo: Hlutur3; efni: Hlutur3; m: Hlutur3 }[]>();
  const [himinn, malbik, malbikN, golf, parket] = await Promise.all([
    ...["himinn", "malbik", "malbik_n", "golf", "parket"].map(saekjaMynd),
    ...nofn.map(async (n) => {
      const d = await new Promise<Hlutur3>((res, rej) => lesari.load(`${SLOD}${n}.glb`, res, undefined, () => rej(new Error("Náði ekki í hlutinn " + n))));
      const l: { geo: Hlutur3; efni: Hlutur3; m: Hlutur3 }[] = [];
      d.scene.updateMatrixWorld(true);
      d.scene.traverse((o: Hlutur3) => {
        if (!o.isMesh) return;
        g(o.geometry);
        g(o.material);
        const e = o.material, nafn = String(e.name).toLowerCase();
        if (e.map) e.map.anisotropy = 4;
        e.envMapIntensity = nafn === "lakk" ? 1.1 : e.metalness > 0.5 ? 1 : 0.45;
        if (nafn === "lakk") {
          e.color.set("#ffffff");
          e.roughness = 0.24;
          e.metalness = 0.12;
        }
        if (nafn === "ruda") {
          e.roughness = 0.06;
          e.envMapIntensity = 1.2;
        }
        l.push({ geo: o.geometry, efni: e, m: o.matrixWorld.clone() });
      });
      likon.set(n, l);
      seg("Sæki vélar og bíla", 0.05 + (0.75 * ++komin) / nofn.length);
    }),
  ]) as Hlutur3[];
  for (const t of [malbik, malbikN, golf, parket]) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
  }
  for (const t of [himinn, malbik, golf, parket]) t.encoding = T.sRGBEncoding;
  seg("Raða upp senunni", 0.85);

  // Bylgjujárn: normal-mynd reiknuð úr sínusprófíl, engin skrá
  const bylgja = (() => {
    const N = 64, d = new Uint8Array(4 * N * 4);
    for (let i = 0; i < N; i++) {
      const h = Math.cos((i / N) * 2 * Math.PI * 4) * 0.62, l = Math.hypot(h, 1);
      for (let x = 0; x < 4; x++) d.set([128, 128 + (127 * h) / l, 128 + 127 / l, 255], (i * 4 + x) * 4);
    }
    const t = g(new T.DataTexture(d, 4, N, T.RGBAFormat));
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  })();

  const efnin = new Map<string, Hlutur3>();
  /** Hex-litir eru sRGB en ljósin reikna línulega. */
  const lit = (hex: string) => new T.Color(hex).convertSRGBToLinear();
  function efni(n: Efni, net: boolean): Hlutur3 {
    const k = n + (net ? "|net" : "");
    let m = efnin.get(k);
    if (m) return m;
    if (n === "gler") m = new T.MeshStandardMaterial({ color: lit("#cfe0e6"), roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.4 });
    else if (n === "ljos") m = new T.MeshBasicMaterial({ color: new T.Color(5, 4.9, 4.7) });
    else if (n === "litur") m = new T.MeshStandardMaterial({ color: lit(sena.litur), roughness: 0.42, envMapIntensity: 0.45 });
    else {
      const e = EFNI[n];
      m = new T.MeshStandardMaterial({ color: lit(e.litur), roughness: e.hrjuft, metalness: e.malmur ?? 0, envMapIntensity: e.speglun ?? 0.25 });
      if (e.mynd && net) {
        const grunn = ({ malbik, golf, parket, bylgja } as Record<string, Hlutur3>)[e.mynd], rep = (t: Hlutur3) => {
          const c = g(t.clone());
          c.needsUpdate = true;
          c.repeat.set(1 / e.flis!, 1 / e.flis!);
          return c;
        };
        if (e.mynd === "bylgja") m.normalMap = rep(grunn);
        else m.map = rep(grunn);
        if (e.mynd === "malbik") m.normalMap = rep(malbikN);
      }
    }
    if (net) m.side = T.DoubleSide;
    g(m);
    efnin.set(k, m);
    return m;
  }

  // ── Senan ──
  const S = new T.Scene(), hopar = new Map<string, Hlutur3>(), hopur = (hluti: string, veggur?: number): Hlutur3 => {
    const k = hluti === "hatt" || hluti === "lagt" ? `${hluti}:${veggur}` : hluti;
    let q = hopar.get(k);
    if (!q) {
      q = new T.Group();
      hopar.set(k, q);
      S.add(q);
    }
    return q;
  };
  // Dekkið er smíðað hér: hundruð þeirra standa í rekkum og útflutt líkan í svo fáum flötum varð krumpað í nálægð
  let dekkid: { geo: Hlutur3; efni: Hlutur3 } | null = null;
  const dekk = () => {
    if (dekkid) return dekkid;
    const snid: [number, number, number][] = [[0.2, -0.078, 0], [0.262, -0.105, 0.05], [0.316, -0.092, 0.1], [0.332, -0.062, 0.17], [0.332, 0.062, 0.83], [0.316, 0.092, 0.9], [0.262, 0.105, 0.95], [0.2, 0.078, 1], [0.2, -0.078, 1]];
    const geo = g(new T.LatheGeometry(snid.map(([r, y]) => new T.Vector2(r, y)), 18)), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 30, snid[i % snid.length][2]);
    // Lathe snýst um y; öxull dekksins liggur eftir x eins og í rekkanum
    geo.rotateZ(Math.PI / 2);
    const c = document.createElement("canvas"), x = c.getContext("2d")!;
    c.width = 64;
    c.height = 256;
    x.fillStyle = "#2b2c2e";
    x.fillRect(0, 0, 64, 256);
    x.fillStyle = "#37383a";
    x.fillRect(0, 40, 64, 176);
    x.fillStyle = "#0c0c0d";
    for (const y of [78, 122, 166]) x.fillRect(0, y, 64, 12);
    x.lineWidth = 9;
    x.strokeStyle = "#111112";
    for (const [y0, y1, s] of [[36, 78, 16], [90, 122, -12], [134, 166, 12], [178, 220, -16]]) for (const d of [-64, 0, 64]) {
      x.beginPath();
      x.moveTo(d + 32, y0);
      x.lineTo(d + 32 + s, y1);
      x.stroke();
    }
    const t = g(new T.CanvasTexture(c));
    t.wrapS = T.RepeatWrapping;
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 8;
    return (dekkid = { geo, efni: g(new T.MeshStandardMaterial({ map: t, roughness: 0.82, envMapIntensity: 0.35, side: T.DoubleSide })) });
  };
  const kubbur = g(new T.BoxGeometry(1, 1, 1)), M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), SK = new T.Vector3(), E = new T.Euler(0, 0, 0, "YXZ");
  const fylki = (x: number, y: number, z: number, sn: number, sx = 1, sy = 1, sz = 1, halli = 0, velta = 0) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(halli, sn, velta)), SK.set(sx, sy, sz)).clone();
  const rod = (geo: Hlutur3, m: Hlutur3, fylkin: Hlutur3[], hop: Hlutur3, skuggi = true, litir?: string[]) => {
    const im = new T.InstancedMesh(geo, m, fylkin.length);
    fylkin.forEach((f, i) => {
      im.setMatrixAt(i, f);
      if (litir) im.setColorAt(i, new T.Color(litir[i]).convertSRGBToLinear());
    });
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = false;
    im.castShadow = skuggi;
    im.receiveShadow = true;
    hop.add(im);
    g(im);
  };
  {
    const l = new Map<string, Kassi3[]>();
    for (const k of sena.kassar) {
      const key = `${k.efni}|${k.hluti}|${k.veggur ?? ""}`;
      (l.get(key) ?? l.set(key, []).get(key)!).push(k);
    }
    for (const q of l.values()) rod(kubbur, efni(q[0].efni, false), q.map((k) => fylki(k.x, k.y, k.z, k.sn, k.b, k.h, k.d)), hopur(q[0].hluti, q[0].veggur), q[0].efni !== "gler" && q[0].efni !== "ljos");
  }
  {
    const l = new Map<string, { p: number[]; uv: number[]; n: (typeof sena.net)[number] }>();
    for (const n of sena.net) {
      const key = `${n.efni}|${n.hluti}|${n.veggur ?? ""}`, q = l.get(key) ?? { p: [], uv: [], n };
      for (const v of n.punktar) q.p.push(v);
      for (const v of n.uv) q.uv.push(v);
      l.set(key, q);
    }
    for (const { p, uv, n } of l.values()) {
      if (!p.length) continue;
      const geo = g(new T.BufferGeometry());
      geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      const m = new T.Mesh(geo, efni(n.efni, true));
      m.castShadow = n.efni !== "malbik";
      m.receiveShadow = true;
      m.frustumCulled = false;
      hopur(n.hluti, n.veggur).add(m);
    }
  }
  {
    const l = new Map<string, typeof sena.likon>();
    for (const k of sena.likon) {
      const key = `${k.nafn}|${k.hluti}|${k.veggur ?? ""}`;
      (l.get(key) ?? l.set(key, []).get(key)!).push(k);
    }
    for (const q of l.values()) {
      const n = q[0].nafn, h = hopur(q[0].hluti, q[0].veggur);
      if (n === "armur" || n === "rampur") {
        rod(kubbur, efni("raudt", false), q.map((k) => fylki(k.x, k.y, k.z, k.sn, k.skali![0], n === "armur" ? 0.1 : 0.05, k.skali![2], k.skali![1])), h);
        continue;
      }
      if (n === "dekkjaliggjandi") {
        const d = dekk();
        rod(d.geo, d.efni, q.map((k) => fylki(k.x, k.y, k.z, k.sn, 1, 1, 1, 0, Math.PI / 2)), h);
        continue;
      }
      if (n === "dekkjarekki") {
        // Grind með tveimur hillum og átta dekkjum á hvorri; hvert dekk snýr sínu mynstri svo þau verði ekki öll eins
        const d = dekk(), grind: Hlutur3[] = [], dekkin: Hlutur3[] = [], bita = new T.Matrix4();
        for (const k of q) {
          const rot = fylki(k.x, k.y, k.z, k.sn), setja = (l: Hlutur3[], ...a: Parameters<typeof fylki>) => l.push(bita.copy(rot).multiply(fylki(...a)).clone());
          for (const x of [-0.9, 0.9]) for (const z of [-0.29, 0.29]) setja(grind, x, 0.915, z, 0, 0.05, 1.83, 0.05);
          for (const [i, y] of [0.17, 1.07].entries()) {
            for (const z of [-0.2, 0.2]) setja(grind, 0, y, z, 0, 1.8, 0.06, 0.035);
            for (const x of [-0.9, 0.9]) setja(grind, x, y, 0, 0, 0.04, 0.05, 0.6);
            for (let j = 0; j < 8; j++) {
              const s = Math.sin((k.x * 13.7 + k.z * 7.3 + j * 3.1 + i * 5.9) * 9.1), st = 0.96 + 0.05 * Math.abs(s);
              setja(dekkin, -0.77 + j * 0.22, y + 0.02 + 0.285 * st, 0, 0, 1, st, st, s * 3);
            }
          }
        }
        rod(kubbur, efni("rekki", false), grind, h);
        rod(d.geo, d.efni, dekkin, h);
        continue;
      }
      for (const hl of likon.get(n) ?? []) {
        rod(hl.geo, hl.efni, q.map((k) => fylki(k.x, k.y, k.z, k.sn, ...(k.skali ?? [1, 1, 1])).multiply(hl.m)), h, true, String(hl.efni.name).toLowerCase() === "lakk" ? q.map((k) => k.litur ?? "#d9dcdf") : undefined);
      }
    }
  }
  for (const k of sena.skilti) {
    const t = g(new T.CanvasTexture(skiltamynd(k, sena.litur)));
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 8;
    const m = new T.Mesh(g(new T.PlaneGeometry(k.b, k.h)), g(new T.MeshStandardMaterial({ map: t, transparent: k.gerd !== "litur" && k.gerd !== "ljost", alphaTest: k.gerd === "litur" || k.gerd === "ljost" ? 0 : 0.35, roughness: 0.45, envMapIntensity: 0.3, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: k.gerd === "litur" ? 0.12 : 0 })));
    m.position.set(k.x, k.y, k.z);
    m.rotation.y = k.sn;
    m.receiveShadow = true;
    hopur(k.hluti, k.veggur).add(m);
    if (k.gerd === "litur") {
      const b = new T.Mesh(kubbur, efni("litur", false));
      b.scale.set(k.b + 0.06, k.h + 0.06, 0.06);
      b.position.set(k.x - Math.sin(k.sn) * 0.035, k.y, k.z - Math.cos(k.sn) * 0.035);
      b.rotation.y = k.sn;
      b.castShadow = true;
      hopur(k.hluti, k.veggur).add(b);
    }
  }
  const hvelfing = new T.Mesh(g(new T.SphereGeometry(400, 48, 24)), g(new T.MeshBasicMaterial({ map: himinn, side: T.BackSide, color: new T.Color(2.1, 2.1, 2.1), depthWrite: false })));
  hvelfing.frustumCulled = false;
  hvelfing.rotation.y = Math.atan2(sena.fram.x, sena.fram.z) + 0.9;
  S.add(hvelfing);

  // ── Speglun: himinn úti, björt vinnustofa inni ──
  const pm = g(new T.PMREMGenerator(gl));
  himinn.mapping = T.EquirectangularReflectionMapping;
  const umUti = g(pm.fromEquirectangular(himinn)).texture;
  himinn.mapping = T.UVMapping;
  const umInni = (() => {
    const s = new T.Scene(), herb = new T.Mesh(kubbur, new T.MeshBasicMaterial({ color: new T.Color(0.42, 0.42, 0.42), side: T.BackSide }));
    herb.scale.set(20, 8, 20);
    s.add(herb);
    const golfid = new T.Mesh(kubbur, new T.MeshBasicMaterial({ color: new T.Color(0.2, 0.2, 0.21) }));
    golfid.scale.set(20, 0.1, 20);
    golfid.position.y = -3.9;
    s.add(golfid);
    for (const x of [-6, -2, 2, 6]) {
      const l = new T.Mesh(kubbur, new T.MeshBasicMaterial({ color: new T.Color(9, 9, 8.8) }));
      l.scale.set(0.5, 0.1, 14);
      l.position.set(x, 3.8, 0);
      s.add(l);
    }
    const r = g(pm.fromScene(s, 0.02));
    s.traverse((o: Hlutur3) => o.material?.dispose());
    return r.texture;
  })();

  // ── Ljósin: alltaf jafnmörg svo litararnir (shaders) þýðist aðeins einu sinni ──
  const mork = sena.mork, midja = new T.Vector3((mork.x0 + mork.x1) / 2, 1.5, (mork.z0 + mork.z1) / 2), radius = Math.hypot(mork.x1 - mork.x0, mork.z1 - mork.z0) / 2 + 2;
  const SKUGGI = Math.min(2048, gl.capabilities.maxTextureSize);
  const stefnuljos = () => {
    const l = new T.DirectionalLight("#ffffff", 1);
    l.castShadow = true;
    l.shadow.mapSize.set(SKUGGI, SKUGGI);
    Object.assign(l.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 1, far: radius * 4 });
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.035;
    S.add(l, l.target);
    return l;
  };
  const sol = stefnuljos(), himinljos = stefnuljos(), lampi = new T.SpotLight("#fff4e2", 1, 40, 1.32, 1, 2), grunnljos = new T.HemisphereLight("#f3f6fb", "#a29a8c", 1);
  lampi.castShadow = true;
  lampi.shadow.mapSize.set(1024, 1024);
  lampi.shadow.camera.near = 0.08;
  lampi.shadow.bias = -0.0006;
  lampi.shadow.normalBias = 0.02;
  S.add(lampi, lampi.target, grunnljos);
  const F = sena.fram, solatt = new T.Vector3(F.x * 0.62 + F.z * 0.55, 0.95, F.z * 0.62 - F.x * 0.55).normalize();

  // ── Myndavél ──
  const cam = new T.PerspectiveCamera(42, 1, 0.08, 900), auga = new T.Vector3(), mark = new T.Vector3();
  let sj: Sjonarhorn = sena.sjonarhorn[0], B = 1, H = 1, syniKomin = 0, hreyfdist = 0, daut = false, ognun = 0, snert = false;
  const inni = () => sj.id === "salur" || sj.id === "afgreidsla";
  const LAMPAR = sena.ljos.length, SYNI = Math.max(1, Math.ceil((opt.syni ?? 120) / Math.max(1, LAMPAR))) * Math.max(1, LAMPAR);

  function synileiki() {
    for (const [k, q] of hopar) {
      const [hl, v] = k.split(":");
      if (hl === "alltaf") continue;
      if (hl === "lok") {
        q.visible = sj.lok;
        continue;
      }
      const w = sena.veggir[Number(v)], uti = (auga.x - w.x) * w.nx + (auga.z - w.z) * w.nz > 0, lagt = !sj.lok && uti;
      q.visible = hl === "lagt" ? lagt : !lagt;
    }
    S.environment = inni() ? umInni : umUti;
  }
  /** Færir myndavélina eftir sjónlínunni og hliðrar henni þar til öll viðmiðin eru í miðri mynd og fylla hana, hvernig sem
   * skjárinn er í laginu. */
  let linsa = 0;
  function passa(b: number, h: number) {
    linsa = 0;
    if (!sj.passa) return;
    const p = ((b < h && sj.passaMjo) || sj.passa).map((q) => new T.Vector3().fromArray(q)), v = new T.Vector3();
    const rammi = () => {
      myndavel(b, h);
      const x: number[] = [], y: number[] = [];
      for (const q of p) {
        v.copy(q).applyMatrix4(cam.matrixWorldInverse.copy(cam.matrixWorld).invert());
        if (v.z > -0.5) return null;
        v.applyMatrix4(cam.projectionMatrix);
        x.push(v.x);
        y.push(v.y);
      }
      return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) };
    };
    for (let umf = 0; umf < 5; umf++) {
      const fra = auga.clone().sub(mark), hreint = mark.clone();
      let lo = 0.15, hi = 4;
      for (let i = 0; i < 16; i++) {
        const k = (lo + hi) / 2;
        auga.copy(hreint).addScaledVector(fra, k);
        const r = rammi();
        if (r && r.x1 - r.x0 < 1.86 && r.y1 - r.y0 < 1.78 && (sj.lok || (r.y0 > -1.6 && r.y1 < 1.6))) hi = k;
        else lo = k;
      }
      auga.copy(hreint).addScaledVector(fra, hi);
      const r = rammi();
      if (!r) break;
      // Miðja viðmiðanna færist í miðja mynd; úti er augað kyrrt í sömu hæð og aðeins litið til hliðar
      const l = auga.distanceTo(mark), th = Math.tan((cam.fov * Math.PI) / 360) * l, dx = ((r.x0 + r.x1) / 2) * th * cam.aspect, dy = ((r.y0 + r.y1) / 2) * th;
      const til = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), upp = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      if (sj.lok) mark.addScaledVector(til, dx);
      else {
        // Eftir gólfinu, svo húsið haldi réttri hæð
        const inn = new T.Vector3(-til.z, 0, til.x).multiplyScalar(-1), f = til.clone().multiplyScalar(dx).addScaledVector(inn, dy / Math.max(0.35, Math.abs(upp.x * inn.x + upp.z * inn.z)));
        auga.add(f);
        mark.add(f);
      }
    }
    if (!sj.lok) return;
    auga.y = Math.min(2.6, Math.max(1.5, auga.y));
    // Úti situr húsið rétt neðan við miðja mynd: linsan færist upp (ekki myndavélin), svo lóðréttar línur haldast beinar
    const r = rammi();
    if (r) linsa = -((r.y0 + r.y1) / 2 + 0.24) / 2;
  }
  function myndavel(b: number, h: number, jx = 0, jy = 0) {
    cam.aspect = b / h;
    // Á mjóum skjá víkkar sjónarhornið svo húsið haldist í mynd
    cam.fov = sj.passa || cam.aspect >= 1.45 ? sj.fov : Math.min(96, (2 * Math.atan(Math.tan((sj.fov * Math.PI) / 360) * Math.min(2.1, (1.45 / cam.aspect) ** 0.85)) * 180) / Math.PI);
    cam.position.copy(auga);
    cam.lookAt(mark);
    if (jx || jy || linsa) cam.setViewOffset(b, h, jx, jy + linsa * h, b, h);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  function ljosin(n: number, fljott: boolean) {
    const D = radius * 2, uti = !inni(), PI = Math.PI;
    const a = fljott ? 0 : (vdc(n + 1, 2) - 0.5) * 0.055, b = fljott ? 0 : (vdc(n + 1, 3) - 0.5) * 0.055;
    const v = solatt.clone().add(new T.Vector3(a, 0, b)).normalize();
    sol.position.copy(midja).addScaledVector(v, D);
    sol.target.position.copy(midja);
    sol.color.setRGB(1, 0.93, 0.82);
    sol.intensity = (sj.lok ? 2.5 : 1.9) * PI;
    // Himinninn: jafndreifðar áttir á hvelfingunni, einsleitur ljómi
    const y = fljott ? 0.86 : 0.06 + 0.94 * vdc(n + 1, 5), f = fljott ? 2.2 : 2 * PI * ((n * 0.618034) % 1), r = Math.sqrt(Math.max(0, 1 - y * y));
    himinljos.position.copy(midja).add(new T.Vector3(Math.cos(f) * r * D, y * D, Math.sin(f) * r * D));
    himinljos.target.position.copy(midja);
    himinljos.color.setRGB(0.86, 0.93, 1);
    himinljos.intensity = (fljott ? 0.55 : uti ? (sj.lok ? 1.15 : 1.25) : 1.4) * PI;
    const l = LAMPAR ? sena.ljos[n % LAMPAR] : null;
    if (l) {
      const k = Math.floor(n / LAMPAR) + 1;
      lampi.position.set(l.x + (vdc(k, 2) - 0.5) * 1.3, l.y - 0.09, l.z + (vdc(k, 3) - 0.5) * 0.5);
      lampi.target.position.set(lampi.position.x + 0.001, 0, lampi.position.z);
      lampi.intensity = fljott ? 0 : (inni() ? 13 : sj.lok ? 12 : 5) * l.afl * LAMPAR;
    } else lampi.intensity = 0;
    grunnljos.intensity = (inni() ? (fljott ? 0.95 : 0.5) : fljott ? 0.8 : sj.lok ? 0.34 : 0.42) * PI;
    for (const q of [sol, himinljos, lampi]) {
      q.target.updateMatrixWorld();
      q.updateMatrixWorld();
    }
    gl.shadowMap.needsUpdate = true;
  }

  // ── Uppsöfnun ──
  const fleytt = !!gl.extensions.get("EXT_color_buffer_float"), gerd = fleytt ? T.FloatType : T.HalfFloatType;
  const markflotur = (b: number, h: number, type: Hlutur3, depth: boolean) => new T.WebGLRenderTarget(b, h, { type, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: depth, stencilBuffer: false, generateMipmaps: false });
  interface Fletir {
    sena: Hlutur3;
    a: Hlutur3;
    b: Hlutur3;
  }
  const fletir = (b: number, h: number): Fletir => ({ sena: markflotur(b, h, T.HalfFloatType, true), a: markflotur(b, h, gerd, false), b: markflotur(b, h, gerd, false) });
  const losaFleti = (f: Fletir | null) => f && [f.sena, f.a, f.b].forEach((q) => q.dispose());
  let R: Fletir | null = null;
  const blad = new T.Scene(), bladCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), bladGeo = g(new T.PlaneGeometry(2, 2));
  const vs = "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }";
  const blanda = g(new T.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader: vs, fragmentShader: "varying vec2 v; uniform sampler2D a, b; uniform float k; void main(){ vec3 n = min(texture2D(b, v).rgb, vec3(12.)); gl_FragColor = vec4(mix(texture2D(a, v).rgb, n, k), 1.); }", depthTest: false, depthWrite: false }));
  // Tónvörpun: ACES-nálgun (Hill) eins og í three, og sRGB
  const loka = g(new T.ShaderMaterial({ uniforms: { a: { value: null }, l: { value: 1 } }, vertexShader: vs, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 v; uniform sampler2D a; uniform float l;
    vec3 fit(vec3 x){ return (x*(x+0.0245786)-0.000090537)/(x*(0.983729*x+0.4329510)+0.238081); }
    void main(){ vec3 c = max(texture2D(a, v).rgb, 0.) * l / 0.6;
      c = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777) * c; c = fit(c);
      c = clamp(mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602) * c, 0., 1.);
      c = mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-0.055, step(0.0031308, c));
      float s = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453); gl_FragColor = vec4(c + (s-0.5)/255., 1.); }` }));
  const bladMesh = new T.Mesh(bladGeo, blanda);
  bladMesh.frustumCulled = false;
  blad.add(bladMesh);
  const lysing = () => (inni() ? (sj.id === "afgreidsla" ? 0.55 : 0.62) : sj.lok ? 0.5 : 0.56);
  let thrih = 0;
  function eittSyni(f: Fletir, b: number, h: number, n: number, fljott = false) {
    myndavel(b, h, fljott ? 0 : vdc(n + 1, 2) - 0.5, fljott ? 0 : vdc(n + 1, 3) - 0.5);
    ljosin(n, fljott);
    gl.setRenderTarget(f.sena);
    gl.clear();
    gl.info.autoReset = true;
    gl.render(S, cam);
    thrih = gl.info.render.triangles;
    if (fljott) return;
    bladMesh.material = blanda;
    blanda.uniforms.a.value = f.a.texture;
    blanda.uniforms.b.value = f.sena.texture;
    blanda.uniforms.k.value = 1 / (n + 1);
    gl.setRenderTarget(f.b);
    gl.render(blad, bladCam);
    [f.a, f.b] = [f.b, f.a];
  }
  function birta(texture: Hlutur3, a: Hlutur3 | null) {
    bladMesh.material = loka;
    loka.uniforms.a.value = texture;
    loka.uniforms.l.value = lysing();
    gl.setRenderTarget(a);
    gl.render(blad, bladCam);
  }

  const FYRST = Math.min(SYNI, Math.max(10, LAMPAR));
  let sidast = 0, uppteknir = false;
  function lykkja(t: number) {
    if (daut) return;
    ognun = requestAnimationFrame(lykkja);
    if (!R || uppteknir) return;
    const bil = t - sidast;
    sidast = t;
    if (hreyfdist) {
      if (hreyfdist === 1) {
        synileiki();
        eittSyni(R, B, H, 0, true);
        birta(R.sena.texture, null);
        syniKomin = 0;
      }
      hreyfdist = hreyfdist > 7 ? 0 : hreyfdist + 1;
      return;
    }
    if (syniKomin >= SYNI) return;
    // Hraðvirk skjákort taka fleiri sýni í hverjum ramma
    for (let k = 0, n = bil < 24 ? 3 : bil < 45 ? 2 : 1; k < n && syniKomin < SYNI; k++) eittSyni(R, B, H, syniKomin++);
    if (syniKomin >= FYRST) birta(R.a.texture, null);
    if (syniKomin >= SYNI) seg("", 1);
    else seg("Fínpússa myndina", syniKomin / SYNI);
  }
  const hreyfa = () => {
    hreyfdist = 1;
  };

  const vel: Raunmyndavel = {
    sjonarhorn(id) {
      snert = false;
      sj = sena.sjonarhorn.find((q) => q.id === id) ?? sena.sjonarhorn[0];
      auga.fromArray(sj.auga);
      mark.fromArray(sj.mark);
      if (B > 1) passa(B, H);
      hreyfa();
    },
    staerd(b, h) {
      const mest = opt.hamark ?? 1.5e6, k = Math.min(1, Math.sqrt(mest / Math.max(1, b * h)));
      B = Math.max(2, Math.round(b * k));
      H = Math.max(2, Math.round(h * k));
      gl.setSize(B, H, false);
      losaFleti(R);
      R = fletir(B, H);
      if (!snert) {
        auga.fromArray(sj.auga);
        mark.fromArray(sj.mark);
        passa(B, H);
      }
      hreyfa();
    },
    draga(dx, dy) {
      snert = true;
      if (inni()) {
        // Inni stendur maður kyrr og lítur í kringum sig
        const v = mark.clone().sub(auga), s = new T.Spherical().setFromVector3(v);
        s.theta += dx * 0.0032;
        s.phi = Math.min(2.5, Math.max(0.7, s.phi - dy * 0.0026));
        mark.copy(auga).add(v.setFromSpherical(s));
      } else {
        const v = auga.clone().sub(mark), s = new T.Spherical().setFromVector3(v);
        s.theta -= dx * 0.0052;
        s.phi = Math.min(sj.lok ? 1.62 : 1.38, Math.max(0.12, s.phi - dy * 0.0045));
        auga.copy(mark).add(v.setFromSpherical(s));
        auga.y = Math.max(0.5, auga.y);
      }
      hreyfa();
    },
    hlidra(dx, dy) {
      snert = true;
      const d = auga.distanceTo(mark) * 0.0013, v = mark.clone().sub(auga).setY(0).normalize(), til = new T.Vector3(-v.z, 0, v.x), f = til.multiplyScalar(-dx * d).addScaledVector(v, dy * d);
      auga.add(f);
      mark.add(f);
      hreyfa();
    },
    adra(k) {
      snert = true;
      if (inni()) {
        const v = mark.clone().sub(auga).setY(0).normalize().multiplyScalar((1 - k) * 6);
        auga.add(v);
        mark.add(v);
      } else {
        const v = auga.clone().sub(mark), l = Math.min(radius * 3.2, Math.max(4, v.length() * k));
        auga.copy(mark).add(v.setLength(l));
        auga.y = Math.max(0.5, auga.y);
      }
      hreyfa();
    },
    async mynd(b, h, framvinda) {
      uppteknir = true;
      const f = fletir(b, h), ut = markflotur(b, h, T.UnsignedByteType, false);
      try {
        synileiki();
        for (let n = 0; n < SYNI && !daut; n++) {
          eittSyni(f, b, h, n);
          if (n % 3 === 2) {
            framvinda?.(n / SYNI);
            gl.getContext().finish();
            await new Promise((r) => setTimeout(r, 0));
          }
        }
        birta(f.a.texture, ut);
        const px = new Uint8Array(b * h * 4);
        gl.readRenderTargetPixels(ut, 0, 0, b, h, px);
        const c = document.createElement("canvas");
        c.width = b;
        c.height = h;
        const x = c.getContext("2d")!, d = x.createImageData(b, h);
        for (let y = 0; y < h; y++) d.data.set(px.subarray((h - 1 - y) * b * 4, (h - y) * b * 4), y * b * 4);
        x.putImageData(d, 0, 0);
        return await new Promise<Blob>((res, rej) => c.toBlob((q) => (q ? res(q) : rej(new Error("Myndin varð ekki til"))), "image/jpeg", 0.93));
      } finally {
        losaFleti(f);
        ut.dispose();
        gl.setRenderTarget(null);
        uppteknir = false;
        hreyfa();
      }
    },
    eyda() {
      daut = true;
      cancelAnimationFrame(ognun);
      losaFleti(R);
      losa.forEach((q) => q.dispose());
      for (const l of [sol, himinljos, lampi]) l.shadow.map?.dispose();
      gl.dispose();
      gl.forceContextLoss?.();
    },
    stada: () => ({ syni: syniKomin, alls: SYNI, thrihyrningar: thrih, kort: String(gl.getContext().getParameter(gl.getContext().getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? 7937)) }),
  };
  vel.sjonarhorn(sena.sjonarhorn[0].id);
  seg("Teikna", 0.95);
  ognun = requestAnimationFrame(lykkja);
  return vel;
}

/** Skilti sem mynd: einkennislitur með hvítum stöfum, eða lausir stafir og númer á glærum grunni. */
function skiltamynd(k: Skilti, litur: string): HTMLCanvasElement {
  const c = document.createElement("canvas"), h = 256, b = Math.max(64, Math.min(2048, Math.round((k.b / k.h) * h)));
  c.width = b;
  c.height = h;
  const x = c.getContext("2d")!, plata = k.gerd === "litur" || k.gerd === "ljost";
  if (plata) {
    x.fillStyle = k.gerd === "litur" ? litur : "#f4f3ef";
    x.fillRect(0, 0, b, h);
  }
  const skrifa = (t: string, y: number, st: number, lit: string) => {
    let f = st;
    do x.font = `800 ${f}px "Arial Black", Arial, sans-serif`;
    while (x.measureText(t).width > b * 0.9 && (f -= 4) > 12);
    x.fillStyle = lit;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(t, b / 2, y);
  };
  const lit = k.gerd === "litur" ? "#ffffff" : k.gerd === "ljost" ? litur : k.ljosir ? "#f4f3ef" : "#23262a";
  skrifa(k.texti, k.undir ? h * 0.4 : h * 0.53, k.undir ? h * 0.52 : h * (k.gerd === "litur" ? 0.6 : 0.86), lit);
  if (k.undir) skrifa(k.undir, h * 0.78, h * 0.2, lit);
  return c;
}
