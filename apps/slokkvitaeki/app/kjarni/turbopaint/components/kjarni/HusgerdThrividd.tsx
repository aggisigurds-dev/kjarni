"use client";

// Þrívídd hamsins „Hús og breytingar" (Agnar 25.12.2026: „svona hálfgert 3d af húsinu"): húsið með hallandi þaki, bitum,
// brunaveggjum í lit eftir flokki, milliloftum og hurðaropum í réttri hæð — og rofi á milli „Í dag" og „Eftir
// breytingu". Hús í 3D (Hus3D) er áfram sýnin fyrir tæki og innveggi; hér ræður hæðin. Allt er í metrum (husgerd-3d.ts).

import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { getAssetBlob } from "../../lib/board/assets";
import {
  BILAR,
  EI_LITIR,
  HUS_UTLIT,
  bilTexti,
  butarLinu,
  eiHeiti,
  eiSamantekt,
  haedarmal,
  hornABordi,
  lesaHusid,
  loftMal,
  rymstiStadur,
  tala,
  type EiFlokkur,
  type HusObj,
} from "../../lib/board/husgerd";
import { BIL_SNID, bitar3D, midjaHuss, thak3D, utveggir3D, veggir3D } from "../../lib/board/husgerd-3d";
import { saekjaThree, type Three } from "../../lib/board/three-hleda";
import type { BoardObject, ImageObject } from "../../lib/board/types";

const BAKGRUNNUR = 0xe8e6e1;

/** Gólfið: sá hluti teikningarinnar sem húsið nær yfir, sem strigi. */
async function golfMynd(objects: BoardObject[], hus: HusObj, hamark: number): Promise<HTMLCanvasElement | null> {
  const cx = hus.x + hus.width / 2, cy = hus.y + hus.height / 2;
  const plan = objects.find((o): o is ImageObject => o.type === "image" && !o.hidden && cx >= o.x && cx <= o.x + o.width && cy >= o.y && cy <= o.y + o.height);
  const blob = plan ? getAssetBlob(plan.assetId) : null;
  if (!plan || !blob) return null;
  const bmp = await createImageBitmap(blob);
  const kx = bmp.width / plan.width, ky = bmp.height / plan.height;
  const s = Math.min(1, hamark / Math.max(hus.width * kx, hus.height * ky));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(hus.width * kx * s));
  c.height = Math.max(1, Math.round(hus.height * ky * s));
  const x = c.getContext("2d");
  if (x) {
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    x.imageSmoothingQuality = "high";
    x.drawImage(bmp, (hus.x - plan.x) * kx, (hus.y - plan.y) * ky, hus.width * kx, hus.height * ky, 0, 0, c.width, c.height);
  }
  bmp.close();
  return c;
}

/** Miði í fastri skjástærð. */
function midaStrigi(linur: string[], litur: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  let x = c.getContext("2d")!;
  const letur = (i: number) => `${i ? 600 : 800} ${i ? 30 : 34}px system-ui, sans-serif`;
  const b = Math.max(...linur.map((l, i) => ((x.font = letur(i)), x.measureText(l).width)));
  c.width = Math.ceil(b) + 44;
  c.height = 22 + linur.length * 42;
  x = c.getContext("2d")!;
  x.fillStyle = "rgba(255,255,255,.95)";
  x.strokeStyle = litur;
  x.lineWidth = 5;
  x.beginPath();
  x.roundRect(3, 3, c.width - 6, c.height - 6, 14);
  x.fill();
  x.stroke();
  x.textAlign = "center";
  x.textBaseline = "middle";
  linur.forEach((l, i) => {
    x.font = letur(i);
    x.fillStyle = i ? "#292524" : litur;
    x.fillText(l, c.width / 2, 33 + i * 42);
  });
  return c;
}

interface Sjonarhorn {
  theta: number;
  phi: number;
  fjarl: number;
  x: number;
  y: number;
  z: number;
}

export default function HusgerdThrividd({ objects, pixelsPerMeter, titill, onClose }: { objects: BoardObject[]; pixelsPerMeter: number | null; titill: string; onClose: () => void }) {
  const gamur = useRef<HTMLDivElement>(null);
  const h = useMemo(() => lesaHusid(objects), [objects]);
  const breytingar = h.loft.some((l) => l.husgerd.stada !== "til") || h.veggir.some((v) => v.husgerd.nu !== v.husgerd.verdur) || h.op.some((o) => (o.husgerd.stada ?? "til") !== "til") || h.bilar.length > 0;
  const [eftir, setEftir] = useState(true);
  const [thak, setThak] = useState(false);
  const [villa, setVilla] = useState<string | null>(null);
  const [hledst, setHledst] = useState(true);
  const syn = useRef<Sjonarhorn | null>(null);
  const stilla = useRef<((hvad: "ska" | "ofan" | "holf") => void) | null>(null);
  const vista = useRef<(() => void) | null>(null);
  const loka = useRef(onClose);
  loka.current = onClose;

  useEffect(() => {
    const el = gamur.current;
    const hus = h.hus;
    const ppm = pixelsPerMeter;
    if (!el || !hus || !ppm) return;
    let lifir = true;
    let hreinsa = () => {};
    void (async () => {
      try {
        const T = await saekjaThree();
        const golf = await golfMynd(objects, hus, 3072);
        if (!lifir) return;
        const m = midjaHuss(hus);
        const W = hus.width / ppm, D = hus.height / ppm, r = hus.husgerd;
        const staerst = Math.max(W, D);
        const teiknari = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
        teiknari.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        teiknari.setClearColor(BAKGRUNNUR);
        const canvas: HTMLCanvasElement = teiknari.domElement;
        canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab";
        canvas.setAttribute("aria-label", "Þrívíddarmynd af húsinu");
        el.appendChild(canvas);
        const svid = new T.Scene();
        svid.add(new T.HemisphereLight(0xffffff, 0xbdb8ae, 0.85));
        const sol = new T.DirectionalLight(0xffffff, 0.55);
        sol.position.set(-0.6, 1.5, 0.9);
        svid.add(sol);
        const losa: { dispose: () => void }[] = [];
        const efni = (litur: string | number, gegn = 1, auka = {}) => {
          const e = new T.MeshLambertMaterial({ color: litur, transparent: gegn < 1, opacity: gegn, depthWrite: gegn >= 1, side: T.DoubleSide, ...auka });
          losa.push(e);
          return e;
        };
        const mesh = (punktar: Float32Array, e: Three, rod = 0) => {
          const g = new T.BufferGeometry();
          g.setAttribute("position", new T.BufferAttribute(punktar, 3));
          g.computeVertexNormals();
          losa.push(g);
          const o = new T.Mesh(g, e);
          o.renderOrder = rod;
          svid.add(o);
          return o;
        };
        const linur = (punktar: Float32Array, litur: string | number, gegn = 1) => {
          const g = new T.BufferGeometry();
          g.setAttribute("position", new T.BufferAttribute(punktar, 3));
          const e = new T.LineBasicMaterial({ color: litur, transparent: gegn < 1, opacity: gegn });
          losa.push(g, e);
          svid.add(new T.LineSegments(g, e));
        };
        /** Lóðrétt plata úr marghyrningi á borðinu: neðri og efri brún í metrum. */
        const plata = (horn: number[], nedri: number, efri: number, e: Three, rod = 0) => {
          const f = new T.Shape();
          for (let i = 0; i + 1 < horn.length; i += 2) {
            const x = (horn[i] - m.x) / ppm, z = (horn[i + 1] - m.y) / ppm;
            if (i) f.lineTo(x, -z);
            else f.moveTo(x, -z);
          }
          const g = new T.ExtrudeGeometry(f, { depth: efri - nedri, bevelEnabled: false });
          losa.push(g);
          const o = new T.Mesh(g, e);
          o.rotation.x = -Math.PI / 2;
          o.position.y = nedri;
          o.renderOrder = rod;
          svid.add(o);
          const br = new T.EdgesGeometry(g, 30);
          const be = new T.LineBasicMaterial({ color: e.color, transparent: true, opacity: 0.9 });
          losa.push(br, be);
          const l = new T.LineSegments(br, be);
          l.rotation.x = -Math.PI / 2;
          l.position.y = nedri;
          svid.add(l);
        };

        // Gólf: teikningin sjálf, á ljósri plötu sem nær út fyrir húsið
        {
          const g = new T.PlaneGeometry(W, D);
          const tx = golf ? new T.CanvasTexture(golf) : null;
          if (tx) {
            tx.anisotropy = 8;
            losa.push(tx);
          }
          const e = new T.MeshBasicMaterial({ map: tx, color: tx ? 0xffffff : 0xd6d3cc });
          const o = new T.Mesh(g, e);
          o.rotation.x = -Math.PI / 2;
          svid.add(o);
          const lodG = new T.PlaneGeometry(W + 16, D + 16), lodE = new T.MeshBasicMaterial({ color: 0xd9d5cc });
          const lod = new T.Mesh(lodG, lodE);
          lod.rotation.x = -Math.PI / 2;
          lod.position.y = -0.06;
          svid.add(lod);
          losa.push(g, e, lodG, lodE);
        }

        // Skel hússins: útveggir hálfgagnsæir svo innri hlutinn sjáist, línurnar teikna formið
        const skel = efni(0xf5f2ec, 0.32);
        for (const p of utveggir3D(hus, ppm, m)) mesh(p, skel, 5);
        const t3 = thak3D(hus, ppm);
        linur(t3.linur, 0x44403c);
        const b3 = bitar3D(hus, ppm);
        if (thak) {
          mesh(t3.fletir, efni(0x94a3b8, 0.28), 8);
          const vid = efni(0xc8924f);
          for (const p of b3.bitar) mesh(p, vid);
          if (b3.sulur.length) {
            const g = new T.BoxGeometry(0.22, 1, 0.22);
            losa.push(g);
            for (const s of b3.sulur) {
              const o = new T.Mesh(g, vid);
              o.scale.y = s.haed;
              o.position.set(s.x, s.haed / 2, s.z);
              svid.add(o);
            }
          }
        }

        // Verkstæðið á gólfinu
        if (h.holf) plata(hornABordi(h.holf), 0.02, 0.06, efni(h.holf.stroke || HUS_UTLIT.holf.stroke, 0.24), 1);

        // Veggir í lit eftir flokki
        const veggE = new Map<string, Three>();
        const veggEfni = (f: EiFlokkur) => {
          const k = String(f);
          if (!veggE.has(k)) veggE.set(k, f ? efni(EI_LITIR[f], 0.86, { depthWrite: true }) : efni(0xe7e2d8, 0.75, { depthWrite: true }));
          return veggE.get(k);
        };
        for (const v of veggir3D(h.veggir, hus, ppm, m)) mesh(v.punktar, veggEfni(eftir ? v.verdur : v.nu), 2);

        // Loft: það sem er fyrir grátt, nýtt grænt, og það sem fer sést aðeins í „Í dag"
        const midar: { o: Three; hlutfall: number; hh: number; rod: number }[] = [];
        /** `rod`: lægri tala = mikilvægari miði; hann heldur sínum stað og hinir víkja (greidaMida). */
        const midi = (texti: string[], litur: string, x: number, y: number, z: number, rod: number) => {
          const c = midaStrigi(texti, litur);
          const tx = new T.CanvasTexture(c);
          tx.minFilter = T.LinearFilter;
          const e = new T.SpriteMaterial({ map: tx, depthTest: false, sizeAttenuation: false });
          const o = new T.Sprite(e);
          o.position.set(x, y, z);
          o.center.set(0.5, 0);
          o.renderOrder = 20;
          svid.add(o);
          losa.push(tx, e);
          midar.push({ o, hlutfall: c.width / c.height, hh: (texti.length === 1 ? 26 : 43) * (rod > 3 ? 0.92 : 1), rod });
        };
        const mjor = (el.clientWidth || 800) < 640;
        for (const l of h.loft) {
          const g = l.husgerd;
          if (eftir ? g.stada === "burt" : g.stada === "nytt") continue;
          const pallur = g.hlutverk === "milliloft";
          const litur = !pallur ? "#57534e" : g.stada === "nytt" ? "#0f766e" : g.stada === "burt" ? "#9f1239" : "#64748b";
          plata(hornABordi(l), g.golf - g.thykkt, g.golf, efni(litur, pallur ? 0.62 : 0.4), 3);
          const mal = loftMal(l, hus, ppm);
          const cx = (l.x + l.width / 2 - m.x) / ppm, cz = (l.y + l.height / 2 - m.y) / ppm;
          // Í mjóum glugga fær aðeins nýja milliloftið miða; hitt stendur í spjaldinu
          if (pallur && mjor && g.stada === "til") continue;
          if (pallur) {
            const yfir = mal.yfir ? (mal.yfir.undirBitum ?? mal.yfir.milliBita) : null;
            midi([`${l.name} ${tala(mal.m2, 0)} m²`, `undir ${tala(mal.undir)} m${yfir ? ` · ofan á ${bilTexti(yfir)}` : ""}`], litur, cx, g.golf + 0.2, cz, g.stada === "til" ? 3 : 0);
          } else if (!mjor) midi([l.name, `hæð undir ${tala(mal.undir)} m`], litur, cx, g.golf + 0.2, cz, 5);
        }

        // Hurðarop: blár flötur í réttri hæð, nýjar hurðir grænar eins og nýtt milliloft
        const opE = efni(HUS_UTLIT.op.stroke, 0.7, { depthWrite: true }), nyE = efni("#0f766e", 0.78, { depthWrite: true });
        for (const o of h.op) {
          const stada = o.husgerd.stada ?? "til";
          if (stada === (eftir ? "burt" : "nytt")) continue;
          for (const b of butarLinu(o)) {
            const L = Math.hypot(b.bx - b.ax, b.by - b.ay) / ppm;
            const g = new T.BoxGeometry(L, o.husgerd.haed, 0.34);
            losa.push(g);
            const k = new T.Mesh(g, stada === "nytt" ? nyE : opE);
            const x = ((b.ax + b.bx) / 2 - m.x) / ppm, z = ((b.ay + b.by) / 2 - m.y) / ppm;
            k.position.set(x, o.husgerd.haed / 2, z);
            k.rotation.y = -Math.atan2(b.by - b.ay, b.bx - b.ax);
            k.renderOrder = 6;
            svid.add(k);
            if (L >= 2 && !mjor) midi([`${tala(L, 1)} × ${tala(o.husgerd.haed)} m`], stada === "nytt" ? "#0f766e" : "#0369a1", x, o.husgerd.haed + 0.1, z, 4);
          }
        }

        // Bílar í réttri stærð: aðeins í „Eftir breytingu"
        if (eftir) {
          const ruda = efni(0x1e293b), dekk = efni(0x1c1917), lakk = [0xc3c8d0, 0x475569, 0x8c8577, 0x274060].map((l) => efni(l));
          h.bilar.forEach((b, i) => {
            const t = BILAR[b.husgerd.tegund], sn = BIL_SNID[b.husgerd.tegund];
            const bill = new T.Group();
            const skera = (p: [number, number][], br: number, e: Three) => {
              const f = new T.Shape();
              p.forEach(([u, v], k) => (k ? f.lineTo((0.5 - u) * t.lengd, v * t.haed) : f.moveTo((0.5 - u) * t.lengd, v * t.haed)));
              const g = new T.ExtrudeGeometry(f, { depth: br, bevelEnabled: false });
              losa.push(g);
              const o = new T.Mesh(g, e);
              o.position.z = -br / 2;
              bill.add(o);
            };
            skera(sn.hus, t.breidd * 0.96, lakk[i % lakk.length]);
            skera(sn.rudur, t.breidd * 0.97, ruda);
            const hg = new T.CylinderGeometry(sn.radius, sn.radius, 0.28, 20);
            losa.push(hg);
            for (const u of sn.hjol) for (const hl of [-1, 1]) {
              const o = new T.Mesh(hg, dekk);
              o.rotation.x = Math.PI / 2;
              o.position.set((0.5 - u) * t.lengd, sn.radius, hl * (t.breidd / 2 - 0.14));
              bill.add(o);
            }
            const hornin = hornABordi(b);
            bill.position.set(((hornin[0] + hornin[4]) / 2 - m.x) / ppm, 0.05, ((hornin[1] + hornin[5]) / 2 - m.y) / ppm);
            bill.rotation.y = -((b.husgerd.stefna + (b.rotation || 0)) * Math.PI) / 180;
            svid.add(bill);
          });
        }
        if (h.holf) {
          const c = rymstiStadur(hornABordi(h.holf));
          midi([h.holf.name], h.holf.stroke || HUS_UTLIT.holf.stroke, (c.x - m.x) / ppm, 0.2, (c.y - m.y) / ppm, 2);
        }

        // Lofthæðin: lóðrétt mál frá gólfi upp undir bita (eða þak) við vegg, við súluröð og í mæni
        const malE = efni(0x1c1917), malG = new T.CylinderGeometry(0.05, 0.05, 1, 8), endi = new T.CylinderGeometry(0.28, 0.28, 0.04, 20);
        losa.push(malG, endi);
        const mal = haedarmal(h, ppm);
        mal.forEach((q, i) => {
          const x = (q.x - m.x) / ppm, z = (q.y - m.y) / ppm;
          const s = new T.Mesh(malG, malE);
          s.scale.y = q.haed;
          s.position.set(x, q.haed / 2, z);
          svid.add(s);
          for (const y of [0.09, q.haed]) {
            const e = new T.Mesh(endi, malE);
            e.position.set(x, y, z);
            svid.add(e);
          }
          midi([`${tala(q.haed)} m${i === mal.length - 1 && q.undirBita ? " undir bita" : ""}`], "#1c1917", x, q.haed + 0.1, z, 1);
        });

        // ── Myndavél: draga = snúa · hjól / klípa = nær og fjær · hægri eða shift = færa ──
        const vel = new T.PerspectiveCamera(38, 1, 0.1, staerst * 20);
        const mid = new T.Vector3();
        let s: Sjonarhorn;
        /** Minnsta fjarlægð þar sem allur kassinn (b × d, upp í mæni) sést innan myndarinnar. */
        const passar = (theta: number, phi: number, k: { x: number; z: number; b: number; d: number }) => {
          const att = new T.Vector3(Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta));
          const c = new T.Vector3(k.x, 1, k.z), p = new T.Vector3();
          let laust = 3, fast = staerst * 5;
          for (let i = 0; i < 24; i++) {
            const f = (laust + fast) / 2;
            vel.position.copy(c).addScaledVector(att, f);
            vel.lookAt(c);
            vel.updateMatrixWorld(true);
            vel.matrixWorldInverse.copy(vel.matrixWorld).invert();
            let inni = true;
            for (const sx of [-0.5, 0.5]) for (const sz of [-0.5, 0.5]) for (const y of [0, r.vegghaed]) {
              p.set(k.x + sx * k.b, y, k.z + sz * k.d).applyMatrix4(vel.matrixWorldInverse);
              const naer = p.z > -1;
              p.applyMatrix4(vel.projectionMatrix);
              if (naer || Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.9) inni = false;
            }
            if (inni) fast = f;
            else laust = f;
          }
          return fast;
        };
        const horn = (hvad: "ska" | "ofan" | "holf"): Sjonarhorn => {
          const k = hvad === "holf" && h.holf
            ? { x: (h.holf.x + h.holf.width / 2 - m.x) / ppm, z: (h.holf.y + h.holf.height / 2 - m.y) / ppm, b: h.holf.width / ppm, d: h.holf.height / ppm }
            : { x: 0, z: 0, b: W, d: D };
          const phi = hvad === "ofan" ? 0.02 : hvad === "holf" ? 0.86 : 0.95;
          // Upprétt mynd (sími): langt hús snýr þá inn í myndina svo það fylli skjáinn
          const upprett = (el.clientWidth || 800) < (el.clientHeight || 500);
          const horn = hvad === "ofan" ? (upprett && k.b > k.d ? [Math.PI / 2] : [0]) : upprett ? [-0.42, -0.8, -1.15] : [-0.4];
          const [theta, fjarl] = horn.map((t) => [t, passar(t, phi, k)]).sort((a, b) => a[1] - b[1])[0];
          return { theta, phi, fjarl, x: k.x, y: 1, z: k.z };
        };
        const beita = () => {
          s.phi = Math.min(1.53, Math.max(0.02, s.phi));
          s.fjarl = Math.min(staerst * 5, Math.max(3, s.fjarl));
          mid.set(s.x, s.y, s.z);
          vel.position.set(s.x + s.fjarl * Math.sin(s.phi) * Math.sin(s.theta), s.y + s.fjarl * Math.cos(s.phi), s.z + s.fjarl * Math.sin(s.phi) * Math.cos(s.theta));
          vel.lookAt(mid);
          syn.current = s;
          teikna();
        };
        /** Miðarnir skarast aldrei: sá mikilvægari heldur stað sínum, hinir færast upp eða niður — eða víkja sé hvergi laust. */
        const v3 = new T.Vector3();
        const greidaMida = () => {
          const b = el.clientWidth || 800, hh = el.clientHeight || 500, k = mjor ? 0.92 : 1.05;
          vel.updateMatrixWorld();
          vel.matrixWorldInverse.copy(vel.matrixWorld).invert();
          const komnir: number[][] = [];
          for (const q of [...midar].sort((x, y) => x.rod - y.rod)) {
            v3.copy(q.o.position).project(vel);
            const h1 = q.hh * k, b1 = h1 * q.hlutfall, x0 = ((v3.x + 1) / 2) * b, y = ((1 - v3.y) / 2) * hh;
            // Miði við jaðar myndarinnar færist inn svo textinn klippist ekki
            const x = x0 > 0 && x0 < b ? Math.min(b - b1 / 2 - 4, Math.max(b1 / 2 + 4, x0)) : x0;
            const laus = [0, -0.55, 0.55, -1.1, 1.1, -1.7, 1.7, ...(q.rod < 3 ? [-2.4, 2.4, -3.2] : [])].find((f) => {
              const y0 = y - h1 + f * h1;
              return !komnir.some(([ax, ay, aw, ah]) => Math.abs(ax - x) < (aw + b1) / 2 + 3 && y0 < ay + ah + 2 && y0 + h1 > ay - 2);
            });
            q.o.visible = laus != null && v3.z < 1;
            if (laus == null) continue;
            q.o.center.set(0.5 - (x - x0) / b1, laus);
            komnir.push([x, y - h1 + laus * h1, b1, h1]);
          }
        };
        let raf = 0;
        const teikna = () => {
          if (raf) return;
          raf = requestAnimationFrame(() => {
            raf = 0;
            if (!lifir) return;
            greidaMida();
            teiknari.render(svid, vel);
          });
        };
        const staerd = () => {
          const b = el.clientWidth || 800, hh = el.clientHeight || 500;
          teiknari.setSize(b, hh);
          vel.aspect = b / hh;
          vel.updateProjectionMatrix();
          const k = (2 * Math.tan(((vel.fov / 2) * Math.PI) / 180)) / hh;
          for (const o of midar) o.o.scale.set(k * o.hh * (mjor ? 0.92 : 1.05) * o.hlutfall, k * o.hh * (mjor ? 0.92 : 1.05), 1);
          teikna();
        };
        staerd();
        s = syn.current ?? horn(h.holf ? "holf" : "ska");
        beita();
        stilla.current = (hvad) => {
          s = horn(hvad);
          beita();
        };

        vista.current = () => {
          teiknari.render(svid, vel);
          canvas.toBlob((blob) => {
            if (!blob) return;
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = `${titill} - 3D ${eftir ? "eftir breytingu" : "í dag"}.png`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 10000);
          }, "image/png");
        };

        const bendlar = new Map<number, { x: number; y: number; faera: boolean }>();
        let klipa = 0;
        const faera = (dx: number, dy: number) => {
          const kv = (s.fjarl / (canvas.clientHeight || 500)) * 0.8;
          const c = Math.cos(s.theta), si = Math.sin(s.theta);
          s.x += (-dx * c - dy * si) * kv;
          s.z += (dx * si - dy * c) * kv;
        };
        const nidur = (e: PointerEvent) => {
          canvas.setPointerCapture(e.pointerId);
          bendlar.set(e.pointerId, { x: e.clientX, y: e.clientY, faera: e.button === 2 || e.shiftKey });
          klipa = 0;
          canvas.style.cursor = "grabbing";
        };
        const hreyfa = (e: PointerEvent) => {
          const p = bendlar.get(e.pointerId);
          if (!p) return;
          const dx = e.clientX - p.x, dy = e.clientY - p.y;
          p.x = e.clientX;
          p.y = e.clientY;
          if (bendlar.size >= 2) {
            const [a, c] = [...bendlar.values()];
            const nuna = Math.hypot(a.x - c.x, a.y - c.y);
            if (klipa) s.fjarl *= klipa / Math.max(1, nuna);
            klipa = nuna;
            faera(dx / 2, dy / 2);
          } else if (p.faera) faera(dx, dy);
          else {
            s.theta -= dx * 0.006;
            s.phi -= dy * 0.006;
          }
          beita();
        };
        const upp = (e: PointerEvent) => {
          bendlar.delete(e.pointerId);
          klipa = 0;
          canvas.style.cursor = "grab";
        };
        const hjol = (e: WheelEvent) => {
          e.preventDefault();
          s.fjarl *= e.deltaY > 0 ? 1.1 : 0.91;
          beita();
        };
        const samhengi = (e: Event) => e.preventDefault();
        canvas.addEventListener("pointerdown", nidur);
        canvas.addEventListener("pointermove", hreyfa);
        canvas.addEventListener("pointerup", upp);
        canvas.addEventListener("pointercancel", upp);
        canvas.addEventListener("wheel", hjol, { passive: false });
        canvas.addEventListener("contextmenu", samhengi);
        const ro = new ResizeObserver(staerd);
        ro.observe(el);
        el.dataset.husgerd3d = JSON.stringify({ veggir: h.veggir.length, loft: h.loft.length, op: h.op.length, bilar: eftir ? h.bilar.length : 0, bitar: thak ? b3.bitar.length : 0, midar: midar.length, golf: !!golf, eftir });
        setHledst(false);
        hreinsa = () => {
          if (raf) cancelAnimationFrame(raf);
          ro.disconnect();
          stilla.current = null;
          vista.current = null;
          for (const x of losa) x.dispose();
          teiknari.dispose();
          teiknari.forceContextLoss?.();
          canvas.remove();
        };
        if (!lifir) hreinsa();
      } catch (err) {
        if (lifir) setVilla(err instanceof Error ? err.message : "Þrívíddin opnaðist ekki.");
      }
    })();
    return () => {
      lifir = false;
      hreinsa();
    };
  }, [h, objects, pixelsPerMeter, eftir, thak, titill]);

  // Lyklaborðið er gripið á meðan glugginn er opinn, svo flýtilyklar borðsins undir (Delete, W …) kvikni ekki.
  useEffect(() => {
    const lykill = (e: KeyboardEvent) => {
      if (e.key === "Tab" || e.key === "Enter" || e.key === " ") return;
      e.stopImmediatePropagation();
      if (e.key === "Escape") loka.current();
    };
    window.addEventListener("keydown", lykill, true);
    return () => window.removeEventListener("keydown", lykill, true);
  }, []);

  const ei = pixelsPerMeter ? eiSamantekt(h, pixelsPerMeter) : [];
  const skyring = new Map<EiFlokkur, { lengd: number; m2: number }>();
  for (const g of ei) {
    const f = eftir ? g.verdur : g.nu;
    if (!f) continue;
    const x = skyring.get(f) ?? { lengd: 0, m2: 0 };
    skyring.set(f, { lengd: x.lengd + g.lengd, m2: x.m2 + g.m2 });
  }
  const takki = "min-h-10 rounded-md px-3 text-[13px] font-semibold";
  const af = "bg-white/10 text-stone-100 hover:bg-white/20", a = "bg-[#FE653F] text-[#1a0d08]";

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#14120f]" role="dialog" aria-modal="true" aria-label="Húsið í þrívídd">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2 text-stone-100">
        <h2 className="order-1 min-w-0 flex-1 truncate text-[14px] font-bold">{titill}</h2>
        <div className="order-3 flex w-full flex-wrap gap-2 sm:order-2 sm:w-auto">
          {breytingar ? (
            <div className="flex gap-1" role="group" aria-label="Staða hússins">
              <button type="button" aria-pressed={!eftir} className={`${takki} ${eftir ? af : a}`} onClick={() => setEftir(false)}>
                Í dag
              </button>
              <button type="button" aria-pressed={eftir} className={`${takki} ${eftir ? a : af}`} onClick={() => setEftir(true)}>
                Eftir breytingu
              </button>
            </div>
          ) : null}
          <button type="button" aria-pressed={thak} className={`${takki} ${thak ? a : af}`} onClick={() => setThak((v) => !v)}>
            Þak
          </button>
          <button type="button" className={`${takki} ${af}`} onClick={() => stilla.current?.("ska")}>
            Allt húsið
          </button>
          {h.holf ? (
            <button type="button" className={`${takki} ${af}`} onClick={() => stilla.current?.("holf")}>
              {h.holf.name}
            </button>
          ) : null}
          <button type="button" className={`${takki} ${af}`} onClick={() => stilla.current?.("ofan")}>
            Ofan frá
          </button>
          <button type="button" className={`${takki} ${af}`} onClick={() => vista.current?.()}>
            Vista mynd
          </button>
        </div>
        <button type="button" aria-label="Loka þrívídd" className="order-2 flex size-10 items-center justify-center rounded-md text-stone-200 hover:bg-white/10 sm:order-3" onClick={onClose}>
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div ref={gamur} className="relative min-h-0 flex-1">
        {hledst && !villa ? <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-stone-400">Byggi húsið…</p> : null}
        {villa ? <p className="p-6 text-sm text-red-300">{villa}</p> : null}
        {!hledst && !villa && skyring.size ? (
          <ul className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-lg bg-white/92 px-3 py-2 text-[12.5px] font-semibold text-stone-900 shadow">
            {[...skyring.entries()].sort((x, y) => x[0] - y[0]).map(([f, v]) => (
              <li key={f} className="flex items-center gap-2 py-0.5">
                <span className="h-2 w-6 rounded-full" style={{ background: EI_LITIR[f] }} aria-hidden="true" />
                <span className="w-12">{eiHeiti(f)}</span>
                <span className="tabular-nums">
                  {tala(v.lengd, 0)} m · {tala(v.m2, 0)} m²
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
