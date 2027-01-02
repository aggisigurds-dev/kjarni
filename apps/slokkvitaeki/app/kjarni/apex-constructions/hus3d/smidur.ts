// Smíðar hluti úr kössum og sívalningum og steypir þeim saman í eitt net á hvert efni, svo sími ráði við heilt hús.
import type { Three } from "../../turbopaint/lib/board/three-hleda";

const LITIR = {
  veggur: ["#f4f3f0", 0.95], toppur: ["#2f4560", 1], farinn: ["#ffbf1f", 1, 0.5], hvitt: ["#fbfbfa", 0.6], front: ["#ffffff", 0.16], skuggi: ["#a9b0b6", 0.8],
  bordplata: ["#d3b183", 0.55], birki: ["#dcbd8e", 0.65], dokkt: ["#2a3138", 0.4], skjar: ["#11161c", 0.2], stal: ["#8e989f", 0.35], sofi: ["#dfe3e6", 0.95], pudi: ["#eef1f3", 0.95],
  ull: ["#7e9bb0", 1], lin: ["#fbfaf7", 0.95], gler: ["#a8d2e8", 0.08, 0.32], postulin: ["#ffffff", 0.2], vatn: ["#cfe6ef", 0.12], pallur: ["#a9805a", 0.9], grodur: ["#4f8757", 1], nyr: ["#6aaef0", 0.9],
  tau: ["#c3a581", 1], taupudi: ["#cfb492", 1], bambus: ["#d3b384", 0.6], krom: ["#c6ccd1", 0.12], hvittgler: ["#eef5f5", 0.05], svartgler: ["#17191c", 0.06],
  loft: ["#f6f5f2", 0.95], spegill: ["#c9d3d8", 0.06], flis: ["#b8ada0", 0.5], gull: ["#b8924a", 0.35], loftstong: ["#b8924a", 0.35], ljos: ["#fff3d6", 1], steypa: ["#8b98a7", 0.92],
} as const;
export type Efni = keyof typeof LITIR;

export interface Verkfaeri {
  T: Three;
  efni: Record<Efni, Three>;
  strik: Three;
  teningur: Three;
  sivalningur: Three;
  kantar: Three;
}
export function verkfaeri(T: Three): Verkfaeri {
  const efni = Object.fromEntries(Object.entries(LITIR).map(([k, [litur, roughness, opacity]]) => [k, new T.MeshStandardMaterial({
    color: new T.Color(litur).convertSRGBToLinear(), roughness, metalness: 0, ...(k === "ljos" ? { emissive: new T.Color(litur).convertSRGBToLinear(), emissiveIntensity: 0.9 } : {}), ...(opacity ? { transparent: true, opacity, depthWrite: false } : {}),
  })])) as Record<Efni, Three>;
  const kassi = new T.BoxGeometry(1, 1, 1);
  return {
    T, efni, teningur: kassi.toNonIndexed(), sivalningur: new T.CylinderGeometry(0.5, 0.5, 1, 28).toNonIndexed(), kantar: new T.EdgesGeometry(kassi),
    strik: new T.LineBasicMaterial({ color: new T.Color("#5d6f80").convertSRGBToLinear(), transparent: true, opacity: 0.42 }),
  };
}

interface Auka {
  kringlott?: boolean;
  snu?: [number, number, number];
  /** Kantlínur: gefa hvítu á hvítu lögun. */
  linur?: boolean;
}
export class Smidur {
  private stada: Three;
  private net = new Map<Efni, { p: number[]; n: number[] }>();
  private linur: number[] = [];

  constructor(private v: Verkfaeri, private medLinum = true) {
    this.stada = new v.T.Matrix4();
  }
  /** Kassi með miðju í x og z og neðri brún í y. */
  kassi(b: number, h: number, d: number, x: number, y: number, z: number, efni: Efni, { kringlott, snu, linur = this.medLinum }: Auka = {}) {
    const { T } = this.v;
    const m = new T.Matrix4().compose(new T.Vector3(x, y + h / 2, z), new T.Quaternion().setFromEuler(new T.Euler(...(snu ?? [0, 0, 0]))), new T.Vector3(b, h, d)).premultiply(this.stada);
    const g = (kringlott ? this.v.sivalningur : this.v.teningur).clone().applyMatrix4(m);
    let s = this.net.get(efni);
    if (!s) this.net.set(efni, (s = { p: [], n: [] }));
    for (const t of g.attributes.position.array) s.p.push(t);
    for (const t of g.attributes.normal.array) s.n.push(t);
    g.dispose();
    if (linur && !kringlott && Math.max(b, h, d) > 0.3) {
      const k = this.v.kantar.clone().applyMatrix4(m);
      for (const t of k.attributes.position.array) this.linur.push(t);
      k.dispose();
    }
  }
  /** Allt sem `f` smíðar færist í x, z og snýst um lóðréttan ás. */
  fyrir(x: number, z: number, snu: number, f: () => void) {
    const { T } = this.v, fyrri = this.stada;
    this.stada = fyrri.clone().multiply(new T.Matrix4().makeRotationY(snu).setPosition(x, 0, z));
    f();
    this.stada = fyrri;
  }
  ljuka(): Three {
    const { T, efni, strik } = this.v, hopur = new T.Group();
    const net = (p: number[], n?: number[]) => {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      if (n) g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
      return g;
    };
    for (const [e, { p, n }] of this.net) {
      const m = new T.Mesh(net(p, n), efni[e]);
      m.castShadow = !efni[e].transparent;
      m.receiveShadow = true;
      m.userData.efni = e;
      hopur.add(m);
    }
    if (this.linur.length) {
      const l = new T.LineSegments(net(this.linur), strik);
      l.userData.linur = true;
      hopur.add(l);
    }
    return hopur;
  }
}
/** Losar netin úr skjáminninu. Efnin eru sameiginleg og lifa áfram. */
export function losa(hopur: Three) {
  hopur.traverse((o: Three) => o.geometry?.dispose());
  hopur.clear();
}
