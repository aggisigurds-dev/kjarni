/** Líkamsmótun — formbreyting á líkama út frá liðum sem MediaPipe finnur í
 * vafranum (sjá pose.ts). Hrein stærðfræði, ekkert DOM: prófanleg í node, og
 * nákvæmlega sama breyting keyrir á litlu forsýninni og á upprunalegu
 * upplausninni við vistun, því líkaminn er geymdur í hlutfallshnitum (0..1).
 *
 * Ólíkt gömlu forstillingunum í Móta (studio/adjust.ts → warpBody), sem toga
 * alltaf fasta rönd á miðri myndinni um miðju myndarinnar, eru bönd hér sett
 * á raunverulegar axlir/mitti/mjaðmir og miðlínu líkamans, og dofna út
 * lárétt svo bakgrunnur fjarri líkamanum hreyfist ekki. */

export type Pixels = { data: Uint8ClampedArray; width: number; height: number };

/** MediaPipe NormalizedLandmark: x sem hlutfall af breidd, y af hæð. */
export type Landmark = { x: number; y: number; visibility?: number };

/** Persónugríma frá PoseLandmarker (0..1 líkur per pixel, row-major). */
export type SilhouetteMask = { data: Float32Array; width: number; height: number };

/** BlazePose landmark indices sem notaðir eru hér. */
export const POSE = {
  nose: 0,
  leftEar: 7,
  rightEar: 8,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHand: 19,
  rightHand: 20,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

/** Sleðagildi, -1..1 (neikvætt = mjórra/minna). `legs` er 0..1 (bara lengja). */
export type BodyTune = {
  waist: number;
  hips: number;
  bust: number;
  shoulders: number;
  slim: number;
  legs: number;
  head: number;
  /** Handleggir einir — mitti/mjaðmir hreyfa þá ekki. */
  arms: number;
  /** Læri (breidd), neðan mjaðma. */
  thighs: number;
};

export const DEFAULT_TUNE: BodyTune = {
  waist: 0,
  hips: 0,
  bust: 0,
  shoulders: 0,
  slim: 0,
  legs: 0,
  head: 0,
  arms: 0,
  thighs: 0,
};

export type BandName = "shoulders" | "bust" | "waist" | "hips";
/** y = hlutfall af hæð; half = hálf breidd líkamans í hlutfalli af breidd. */
export type Band = { y: number; half: number };

/** Einn brjósthringur: miðja og radíus sem hlutfall af myndbreidd/hæð. */
export type BreastCup = { x: number; y: number; r: number };
export type BreastSide = "left" | "right";
export type BreastCups = Record<BreastSide, BreastCup>;
export type BreastHit = { side: BreastSide; mode: "move" | "resize" };

type ArmSegment = { a: Landmark; b: Landmark; rx: number; ry: number };

export type BodyFrame = {
  arms?: ArmSegment[];
  shoulderY: number;
  hipY: number;
  /** hipY - shoulderY, sem hlutfall af hæð — viðmiðunarlengd fyrir bönd. */
  torso: number;
  /** Miðlína líkamans (axlir → mjaðmir → ökklar), raðað eftir y. */
  center: Array<{ y: number; x: number }>;
  bands: Record<BandName, Band>;
  /** Fótleggjasvæðið sem teygt er (y-hlutföll), eða null ef hné sjást ekki. */
  legs: { from: number; to: number } | null;
  /** Höfuðmiðja og radíus (r sem hlutfall af breidd), eða null. */
  head: { x: number; y: number; r: number } | null;
  /** Læraband, eða null ef hné sjást ekki. */
  thighs: Band | null;
  /** Tveir hringir á brjóstkassa — færanlegir og stækkanlegir. */
  breasts: BreastCups;
  /** Létt / venjulegt / plús — styrkur 3D-hringjanna. */
  bustStyle?: BustStyle;
  /** true/óskilgreint = bakgrunnur læstur (þröngt REACH). false = bakgrunnur fylgir. */
  lockBackground?: boolean;
};

export type BustStyle = "lite" | "normal" | "plus";
/** Brjóst-útgáfur: Létt er hóflegt, Plús þenur meira út á við. */
export const BUST_STYLE: Record<BustStyle, { strength: number; lateral: number; lift: number; r: number }> = {
  lite: { strength: 0.28, lateral: 0.1, lift: 0.06, r: 0.85 },
  normal: { strength: 0.46, lateral: 0.18, lift: 0.1, r: 1 },
  plus: { strength: 0.62, lateral: 0.26, lift: 0.14, r: 1.28 },
};

const STRENGTH = {
  waist: 0.28,
  hips: 0.24,
  bust: 0.46,
  shoulders: 0.15,
  slim: 0.14,
  arms: 0.22,
  thighs: 0.22,
} as const;
/** Lóðrétt breidd hvers bands, sem hlutfall af búklengd. */
const SIGMA: Record<BandName, number> = { shoulders: 0.09, bust: 0.12, waist: 0.12, hips: 0.13 };
/** Lárétt dofnun per band. Mitti/mjaðmir deyja rétt utan búkbrúnarinnar
 *  svo hangandi handleggir hreyfist ekki með (gamla FAR=2,6 dró hendur inn). */
const REACH: Record<BandName, { near: number; far: number }> = {
  shoulders: { near: 0.95, far: 1.65 },
  bust: { near: 0.88, far: 1.35 },
  waist: { near: 0.8, far: 1.2 },
  hips: { near: 0.86, far: 1.28 },
};
const ARM_NEAR = 0.25;
const ARM_FAR = 1.45;
const THIGH_REACH = { near: 0.85, far: 1.3 };
const HEAD_STRENGTH = 0.22;
const HEAD_NEAR = 1;
const HEAD_FAR = 1.8;
/** 3D-hvel: sterkast í miðju, deyr á brún hringsins. Út á við frá bringumiðju. */
const BUST_NEAR = 0.12;
const BUST_FAR = 1.1;
const UNLOCK_FAR = 1.45;
/** Hámarks teygja á fótleggjasvæðinu (18%). */
const LEG_STRENGTH = 0.18;
/** Samanlagður samdráttur á einum stað. Varpanin u ↦ u/(1+Σcₖ·Hₖ) helst
 *  vaxandi ef 1 − Σ|cₖ|·max(H + r·|H′|) > 0; fyrir smoothstep frá NEAR til FAR
 *  er það hámark ≈ 2.35, svo Σ|cₖ| < 0.425. 0.38 skilur eftir öryggisbil. */
const MAX_SHRINK = 0.38;

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

function clampTuneValue(n: unknown, lo: number): number {
  const v = typeof n === "number" && Number.isFinite(n) ? n : 0;
  return Math.round(clamp(v, lo, 1) * 100) / 100;
}

export function normalizeTune(raw: Partial<BodyTune> | null | undefined): BodyTune {
  const src = raw || {};
  return {
    waist: clampTuneValue(src.waist, -1),
    hips: clampTuneValue(src.hips, -1),
    bust: clampTuneValue(src.bust, -1),
    shoulders: clampTuneValue(src.shoulders, -1),
    slim: clampTuneValue(src.slim, -1),
    legs: clampTuneValue(src.legs, 0),
    head: clampTuneValue(src.head, -1),
    arms: clampTuneValue(src.arms, -1),
    thighs: clampTuneValue(src.thighs, -1),
  };
}

export function tuneIsIdentity(t: BodyTune): boolean {
  return (
    t.waist === 0 &&
    t.hips === 0 &&
    t.bust === 0 &&
    t.shoulders === 0 &&
    t.slim === 0 &&
    t.legs === 0 &&
    t.head === 0 &&
    t.arms === 0 &&
    t.thighs === 0
  );
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function falloff(r: number, near: number, far: number): number {
  return 1 - smoothstep(near, far, r);
}

function visible(l: Landmark | undefined): l is Landmark {
  return !!l && Number.isFinite(l.x) && Number.isFinite(l.y) && (l.visibility ?? 1) >= 0.5;
}

/** Ytri brúnir persónugrímunnar á línu y, mælt út frá x (bæði hlutföll).
 *  Meðaltal þriggja lína svo stakir pixlar á brúninni skipti ekki máli.
 *  null ef x lendir ekki á persónunni. */
export function measureSilhouette(
  mask: SilhouetteMask,
  yNorm: number,
  xNorm: number,
): { left: number; right: number } | null {
  const { width: w, height: h, data } = mask;
  const cy = Math.round(yNorm * h - 0.5);
  const cx = Math.round(xNorm * w - 0.5);
  if (cy < 0 || cy >= h || cx < 0 || cx >= w) return null;
  const rows = [Math.max(0, cy - 1), cy, Math.min(h - 1, cy + 1)];
  const at = (x: number) => (data[rows[0] * w + x] + data[rows[1] * w + x] + data[rows[2] * w + x]) / 3;
  if (at(cx) < 0.5) return null;
  let left = cx;
  while (left > 0 && at(left - 1) >= 0.5) left--;
  let right = cx;
  while (right < w - 1 && at(right + 1) >= 0.5) right++;
  return { left: left / w, right: (right + 1) / w };
}

/** Miðlína líkamans á hæð y (línuleg brúun, föst utan enda). */
export function centerAt(center: BodyFrame["center"], y: number): number {
  if (y <= center[0].y) return center[0].x;
  for (let i = 1; i < center.length; i++) {
    const a = center[i - 1];
    const b = center[i];
    if (y <= b.y) return a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x);
  }
  return center[center.length - 1].x;
}

/** Breytir 33 BlazePose-liðum (+ valfrjálsri grímu) í líkamsramma. null ef
 *  axlir og mjaðmir sjást ekki — t.d. engin manneskja, eða bara andlit. */
export function deriveBodyFrame(landmarks: Landmark[], mask?: SilhouetteMask | null): BodyFrame | null {
  const ls = landmarks[POSE.leftShoulder];
  const rs = landmarks[POSE.rightShoulder];
  const lh = landmarks[POSE.leftHip];
  const rh = landmarks[POSE.rightHip];
  if (!visible(ls) || !visible(rs) || !visible(lh) || !visible(rh)) return null;

  const shoulderX = (ls.x + rs.x) / 2;
  const shoulderY = (ls.y + rs.y) / 2;
  const hipX = (lh.x + rh.x) / 2;
  const hipY = (lh.y + rh.y) / 2;
  const torso = hipY - shoulderY;
  const shoulderHalf = Math.abs(ls.x - rs.x) / 2;
  const hipHalf = Math.abs(lh.x - rh.x) / 2;
  // Liggjandi/öfug manneskja eða hrein hliðarmynd — böndin myndu lenda vitlaust.
  if (torso < 0.03 || shoulderHalf < 0.01) return null;

  const la = landmarks[POSE.leftAnkle];
  const ra = landmarks[POSE.rightAnkle];
  const anklesVisible = visible(la) && visible(ra);
  const kneesVisible = visible(landmarks[POSE.leftKnee]) && visible(landmarks[POSE.rightKnee]);
  const ankleY = anklesVisible ? Math.min(1, (la.y + ra.y) / 2) : 1;

  const center: BodyFrame["center"] = [
    { y: shoulderY, x: shoulderX },
    { y: hipY, x: hipX },
  ];
  if (anklesVisible && ankleY > hipY + 0.02) center.push({ y: ankleY, x: (la.x + ra.x) / 2 });

  const arms: ArmSegment[] = [];
  for (const side of ["left", "right"] as const) {
    const joints = ["Shoulder", "Elbow", "Wrist", "Hand"] as const;
    for (let i = 0; i < joints.length - 1; i++) {
      const a = landmarks[POSE[`${side}${joints[i]}`]];
      const b = landmarks[POSE[`${side}${joints[i + 1]}`]];
      if (!visible(a) || !visible(b)) continue;
      arms.push({
        a, b,
        rx: Math.max(0.04, shoulderHalf * [0.9, 0.78, 0.7][i]),
        ry: torso * [0.22, 0.2, 0.18][i],
      });
    }
  }

  // Mat út frá liðum (axlarliðir eru innan við axlarbrún, mjaðmaliðir vel
  // innan við mjaðmalínu) — leiðrétt með grímunni hér fyrir neðan þegar hún er til.
  const waistHalf = Math.max(hipHalf * 1.45, shoulderHalf * 0.68);
  const bands: Record<BandName, Band> = {
    shoulders: { y: shoulderY + 0.04 * torso, half: shoulderHalf * 1.18 },
    bust: { y: shoulderY + 0.3 * torso, half: shoulderHalf * 0.86 },
    waist: { y: shoulderY + 0.66 * torso, half: waistHalf },
    hips: { y: hipY + 0.1 * torso, half: Math.max(hipHalf * 1.75, waistHalf * 1.08) },
  };
  if (mask) {
    for (const name of Object.keys(bands) as BandName[]) {
      const band = bands[name];
      const cx = centerAt(center, band.y);
      const edges = measureSilhouette(mask, band.y, cx);
      if (!edges) continue;
      // A connected silhouette can include a hand or arm pressed against the torso.
      if (armBounds(arms, band.y).some(([left, right]) => left < edges.right && right > edges.left)) continue;
      const measured = (cx - edges.left + (edges.right - cx)) / 2;
      // Of víð mæling = handleggir/flík; of þröng = gat. 1.85× liðir nær
      // yfir raunverulegan búk (liðir eru innar) en ekki hangandi hendur.
      if (measured >= band.half * 0.6 && measured <= band.half * 1.85) band.half = measured;
    }
  }

  const lk = landmarks[POSE.leftKnee];
  const rk = landmarks[POSE.rightKnee];
  const legsFrom = hipY + 0.1 * torso;
  const legs = kneesVisible && ankleY - legsFrom > 0.05 ? { from: legsFrom, to: ankleY } : null;
  const thighs: Band | null =
    kneesVisible && lk && rk
      ? {
          y: (hipY + (lk.y + rk.y) / 2) / 2,
          half: Math.max(hipHalf * 1.55, bands.hips.half * 0.72),
        }
      : null;

  const le = landmarks[POSE.leftEar];
  const re = landmarks[POSE.rightEar];
  const nose = landmarks[POSE.nose];
  let head: BodyFrame["head"] = null;
  if (visible(le) && visible(re) && Math.abs(le.x - re.x) > 0.005) {
    head = { x: (le.x + re.x) / 2, y: (le.y + re.y) / 2, r: Math.abs(le.x - re.x) * 0.8 };
  } else if (visible(nose)) {
    head = { x: nose.x, y: nose.y, r: shoulderHalf * 0.55 };
  }

  const bustY = bands.bust.y;
  const bustCx = centerAt(center, bustY);
  const spread = bands.bust.half * 0.52;
  const cupR = clamp(bands.bust.half * 0.68, 0.035, 0.16);
  const breasts: BreastCups = {
    left: { x: bustCx + spread, y: bustY, r: cupR },
    right: { x: bustCx - spread, y: bustY, r: cupR },
  };

  return { shoulderY, hipY, torso, center, bands, legs, head, arms, thighs, breasts };
}

export function clampBreastCup(cup: BreastCup, frame: BodyFrame): BreastCup {
  const y0 = frame.shoulderY + 0.06 * frame.torso;
  const y1 = Math.max(y0 + 0.04, frame.bands.waist.y - 0.06 * frame.torso);
  const y = clamp(cup.y, y0, y1);
  const cx = centerAt(frame.center, y);
  const maxOff = Math.max(frame.bands.bust.half * 1.2, 0.055);
  const rMax = clamp(frame.bands.bust.half * 1.4, 0.05, 0.22);
  return {
    x: clamp(cup.x, cx - maxOff, cx + maxOff),
    y,
    r: clamp(cup.r, 0.028, rMax),
  };
}

export function setBreastCup(frame: BodyFrame, side: BreastSide, cup: BreastCup): BodyFrame {
  return { ...frame, breasts: { ...frame.breasts, [side]: clampBreastCup(cup, frame) } };
}

/** Stækka út frá gripfjarlægð — hornið er utan hringsins (kassi), svo
 *  fjarlægð bendils má ekki leysa r af við fyrstu hreyfingu. */
export function scaleBreastRadius(startR: number, grabDist: number, nowDist: number): number {
  return startR * (nowDist / Math.max(1e-6, grabDist));
}

/** Hlutfall overlay-hæðar af birtri mynd. < 1 þegar fótleggir hafa lengt úttakið —
 *  brjóstkassinn situr enn á sömu línu, svo hringirnir mega ekki teygjast niður. */
export function overlayYCover(sourceHeight: number, displayHeight: number): number {
  if (sourceHeight <= 0 || displayHeight <= sourceHeight) return 1;
  return sourceHeight / displayHeight;
}

/** Grip í skjápixlum: hringurinn er hringur (r × breidd), ekki sporbaugur í 0..1.
 *  Miðjan er alltaf færa — hornið er stækka, líka þótt 44 px fari inn á diskinn. */
export function hitBreast(
  breasts: BreastCups,
  nx: number,
  ny: number,
  overlayW: number,
  overlayH: number,
  handlePx = 22,
): BreastHit | null {
  const px = nx * overlayW;
  const py = ny * overlayH;
  const handle = Math.max(10, handlePx);
  let resize: { hit: BreastHit; dist: number } | null = null;
  let move: { hit: BreastHit; dist: number; radius: number } | null = null;
  for (const side of ["left", "right"] as const) {
    const c = breasts[side];
    const cx = c.x * overlayW;
    const cy = c.y * overlayH;
    const radius = Math.max(2, c.r * overlayW);
    const distCenter = Math.hypot(px - cx, py - cy);
    const hx = cx + radius * Math.SQRT1_2;
    const hy = cy + radius * Math.SQRT1_2;
    const distHandle = Math.hypot(px - hx, py - hy);
    if (distHandle <= handle && (!resize || distHandle < resize.dist)) resize = { hit: { side, mode: "resize" }, dist: distHandle };
    if (distCenter <= radius * 1.08 && (!move || distCenter < move.dist)) move = { hit: { side, mode: "move" }, dist: distCenter, radius };
  }
  if (move && resize) return move.dist <= move.radius * 0.72 ? move.hit : resize.hit;
  return move?.hit ?? resize?.hit ?? null;
}

/** Upprunahnit fyrir 3D-þenslu/samdrátt tveggja brjósthringja (andhverfa sýnataka). */
export function breastSource(
  x: number,
  y: number,
  breasts: BreastCups,
  amount: number,
  width: number,
  height: number,
  midlineX: number,
  style: BustStyle = "normal",
): { x: number; y: number } {
  if (amount === 0) return { x, y };
  const st = BUST_STYLE[style] ?? BUST_STYLE.normal;
  let px = x;
  let py = y;
  for (const side of ["right", "left"] as const) {
    const c = breasts[side];
    const cx = c.x * width - 0.5;
    const cy = c.y * height - 0.5;
    const R = Math.max(2, c.r * width) * st.r;
    const dx = px - cx;
    const dy = py - cy;
    const dist = Math.hypot(dx, dy);
    const u = dist / R;
    if (u >= BUST_FAR) continue;
    const t = falloff(u, BUST_NEAR, BUST_FAR);
    const uClamped = Math.min(1, u);
    const z = Math.sqrt(Math.max(0, 1 - uClamped * uClamped));
    const s = clamp(1 + amount * st.strength * (0.32 + 0.68 * z) * t, 0.55, 1.7);
    const outward = Math.sign(cx - midlineX) || (side === "left" ? 1 : -1);
    px = cx + dx / s - amount * st.lateral * t * R * outward;
    py = cy + dy / s + amount * st.lift * t * R;
  }
  return { x: px, y: py };
}

/** Fyrir hverja úttakslínu: hvaða upprunalínu (pixel-miðju hnit) á að sækja.
 *  Fótleggir lengjast með mjúkri teygju milli klofs og ökkla, svo fætur og
 *  gólf halda lögun sinni og engin skörp skil verða í teygjunni. */
export function buildRowMap(srcHeight: number, frame: BodyFrame, tune: BodyTune): Float32Array {
  const legs = frame.legs;
  if (!legs || tune.legs <= 0) {
    const map = new Float32Array(srcHeight);
    for (let i = 0; i < srcHeight; i++) map[i] = i;
    return map;
  }
  const y0 = legs.from * srcHeight;
  const y1 = legs.to * srcHeight;
  const ramp = Math.max(1, Math.min(0.12 * frame.torso * srcHeight, (y1 - y0) / 2));
  const extra = LEG_STRENGTH * tune.legs;
  const cum = new Float64Array(srcHeight + 1);
  for (let i = 0; i < srcHeight; i++) {
    const y = i + 0.5;
    const w = smoothstep(y0, y0 + ramp, y) * (1 - smoothstep(y1 - ramp, y1, y));
    cum[i + 1] = cum[i] + 1 + extra * w;
  }
  const outHeight = Math.max(1, Math.round(cum[srcHeight]));
  const map = new Float32Array(outHeight);
  let i = 0;
  for (let o = 0; o < outHeight; o++) {
    // Ekki skalað að heiltölu-hæðinni: línur fyrir ofan teygjuna eiga að
    // lenda nákvæmlega á sjálfum sér (engin endursýnataka = engin móða).
    const target = o + 0.5;
    while (i < srcHeight - 1 && cum[i + 1] < target) i++;
    map[o] = Math.min(srcHeight - 1, i + (target - cum[i]) / (cum[i + 1] - cum[i]) - 0.5);
  }
  return map;
}

function armBounds(arms: ArmSegment[], y: number): Array<[number, number]> {
  const spans: Array<[number, number]> = [];
  for (const { a, b, rx, ry } of arms) {
    if (y + ry < Math.min(a.y, b.y) || y - ry > Math.max(a.y, b.y)) continue;
    const dy = b.y - a.y;
    const start = dy === 0 ? 0 : clamp((y - ry - a.y) / dy, 0, 1);
    const end = dy === 0 ? 1 : clamp((y + ry - a.y) / dy, 0, 1);
    const x0 = a.x + start * (b.x - a.x);
    const x1 = a.x + end * (b.x - a.x);
    spans.push([Math.min(x0, x1) - rx, Math.max(x0, x1) + rx]);
  }
  return spans;
}

function protectedSource(x: number, sx: number, arms: Array<[number, number]>, fade: number) {
  // Pin the arm and fade out the warp before its edge. Also keep inverse
  // sampling on the same side of the arm to avoid pulling it into the torso.
  let distance = Infinity;
  for (const [left, right] of arms) {
    distance = Math.min(distance, Math.max(left - x, x - right, 0));
  }
  if (distance < 1) return x;
  const delta = (sx - x) * smoothstep(1, fade, distance);
  return x + clamp(delta, 1 - distance, distance - 1);
}

function armScaleX(x: number, arms: Array<[number, number]>, c: number): number {
  if (c === 0 || arms.length === 0) return x;
  let sx = x;
  for (const [left, right] of arms) {
    const mid = (left + right) / 2;
    const half = Math.max(1.5, (right - left) / 2);
    const r = Math.abs(sx - mid) / half;
    if (r >= ARM_FAR) continue;
    const s = 1 + c * falloff(r, ARM_NEAR, ARM_FAR);
    sx = mid + (sx - mid) / clamp(s, 0.5, 1.6);
  }
  return sx;
}

type Term = { c: number; half: number; near: number; far: number };

/** Allt sem þarf til að reikna láréttu böndin á tiltekinni rasterstærð. */
type BandPlan = {
  width: number;
  height: number;
  arms: ArmSegment[];
  armC: number;
  fade: number;
  center: Array<{ y: number; x: number }>;
  bands: Array<{ name: BandName; y: number; sigma: number; half: number; c: number; near: number; far: number }>;
  slim: { c: number; from0: number; from1: number; to0: number; to1: number; far: number; halves: Array<{ y: number; half: number }> } | null;
};

function planBands(frame: BodyFrame, tune: BodyTune, width: number, height: number): BandPlan {
  const torsoPx = frame.torso * height;
  const toPx = (b: Band) => ({ y: b.y * height - 0.5, half: Math.max(2, b.half * width) });
  const farMul = frame.lockBackground === false ? UNLOCK_FAR : 1;
  const bands: BandPlan["bands"] = [];
  for (const name of ["shoulders", "bust", "waist", "hips"] as BandName[]) {
    // Brjóstkassi er 3D-hringir, ekki lárétt band — bandið togaði hendur og bringuskil.
    if (name === "bust") continue;
    const c = tune[name] * STRENGTH[name];
    if (c === 0) continue;
    const px = toPx(frame.bands[name]);
    const reach = REACH[name];
    bands.push({ name, y: px.y, half: px.half, sigma: SIGMA[name] * torsoPx, c, near: reach.near, far: reach.far * farMul });
  }
  if (tune.thighs !== 0 && frame.thighs) {
    const px = toPx(frame.thighs);
    bands.push({
      name: "hips",
      y: px.y,
      half: px.half,
      sigma: 0.14 * torsoPx,
      c: tune.thighs * STRENGTH.thighs,
      near: THIGH_REACH.near,
      far: THIGH_REACH.far * farMul,
    });
  }
  let slim: BandPlan["slim"] = null;
  if (tune.slim !== 0) {
    const s = frame.shoulderY * height;
    const h = frame.hipY * height;
    slim = {
      c: tune.slim * STRENGTH.slim,
      from0: s - 0.05 * torsoPx,
      from1: s + 0.2 * torsoPx,
      to0: h + 0.25 * torsoPx,
      to1: h + 0.6 * torsoPx,
      far: 1.45 * farMul,
      halves: (["shoulders", "bust", "waist", "hips"] as BandName[]).map((n) => toPx(frame.bands[n])),
    };
  }
  return {
    width,
    height,
    arms: frame.arms ?? [],
    armC: tune.arms * STRENGTH.arms,
    fade: Math.max(4, width * frame.bands.waist.half * 0.55),
    center: frame.center.map((p) => ({ y: p.y * height - 0.5, x: p.x * width - 0.5 })),
    bands,
    slim,
  };
}

function interpolateHalf(halves: Array<{ y: number; half: number }>, y: number): number {
  if (y <= halves[0].y) return halves[0].half;
  for (let i = 1; i < halves.length; i++) {
    if (y <= halves[i].y) {
      const a = halves[i - 1];
      const b = halves[i];
      return a.half + ((y - a.y) / (b.y - a.y)) * (b.half - a.half);
    }
  }
  return halves[halves.length - 1].half;
}

/** Virk bönd á línu y (pixel-miðju hnit). */
function termsAt(plan: BandPlan, y: number): Term[] {
  const terms: Term[] = [];
  for (const b of plan.bands) {
    const d = (y - b.y) / b.sigma;
    const g = Math.exp(-0.5 * d * d);
    if (g > 1e-3) terms.push({ c: b.c * g, half: b.half, near: b.near, far: b.far });
  }
  if (plan.slim) {
    const s = plan.slim;
    const g = smoothstep(s.from0, s.from1, y) * (1 - smoothstep(s.to0, s.to1, y));
    if (g > 1e-3) terms.push({ c: s.c * g, half: interpolateHalf(s.halves, y), near: 0.9, far: s.far });
  }
  const shrink = terms.reduce((sum, t) => sum + Math.min(0, t.c), 0);
  if (shrink < -MAX_SHRINK) {
    const k = -MAX_SHRINK / shrink;
    for (const t of terms) if (t.c < 0) t.c *= k;
  }
  return terms;
}

function sourceX(x: number, cx: number, terms: Term[]): number {
  const dx = x - cx;
  const a = Math.abs(dx);
  let scale = 1;
  for (const t of terms) scale += t.c * falloff(a / t.half, t.near, t.far);
  return cx + dx / clamp(scale, 0.5, 1.6);
}

function mapX(x: number, cx: number, terms: Term[], arms: Array<[number, number]>, plan: BandPlan): number {
  const sx = sourceX(x, cx, terms);
  const pinned = protectedSource(x, sx, arms, plan.fade);
  if (plan.armC === 0) return pinned;
  return armScaleX(pinned, arms, plan.armC);
}

/** Ytri brún handleggsvörpunarinnar (ARM_FAR × hálf breidd) mæld frá miðju. */
function armReachFromCenter(cx: number, arms: Array<[number, number]>): number {
  let reach = 0;
  for (const [left, right] of arms) {
    const half = Math.max(1.5, (right - left) / 2);
    const mid = (left + right) / 2;
    const pad = half * ARM_FAR;
    reach = Math.max(reach, Math.abs(cx - (mid - pad)), Math.abs(mid + pad - cx));
  }
  return reach;
}

/** Lárétta vörpunin á einni línu: úttaks-x → upprunalegt x (pixel-miðja).
 *  Þvinguð til að vera vaxandi, svo engin samsetning sleða getur nokkurn
 *  tíma "brotið" myndina saman (sami pixill tvisvar, speglun). */
export function horizontalRowMap(frame: BodyFrame, tune: BodyTune, width: number, height: number, y: number): Float32Array {
  return rowMapFromPlan(planBands(frame, tune, width, height), y);
}

function rowMapFromPlan(plan: BandPlan, y: number): Float32Array {
  const map = new Float32Array(plan.width);
  const terms = termsAt(plan, y);
  const arms = armBounds(plan.arms, (y + 0.5) / plan.height).map(([l, r]): [number, number] => [l * plan.width - 0.5, r * plan.width - 0.5]);
  if (terms.length === 0 && plan.armC === 0) {
    for (let x = 0; x < plan.width; x++) map[x] = x;
    return map;
  }
  const cx = centerAt(plan.center, y);
  let prev = -Infinity;
  for (let x = 0; x < plan.width; x++) {
    const sx = Math.max(prev, mapX(x, cx, terms, arms, plan));
    map[x] = sx;
    prev = sx;
  }
  return map;
}

/** Fótleggjalengd inni í sömu rammahæð — höfuð helst, læri teygjast, gólf þjappast. */
function inPlaceLegY(y: number, height: number, frame: BodyFrame, tune: BodyTune): number {
  const legs = frame.legs;
  if (!legs || tune.legs <= 0) return y;
  const y0 = legs.from * height;
  const y1 = Math.max(y0 + 1, legs.to * height);
  if (y <= y0) return y;
  const span = y1 - y0;
  const stretched = span * (1 + LEG_STRENGTH * tune.legs);
  const yEnd = Math.min(height, y0 + stretched);
  if (y <= yEnd) return y0 + ((y - y0) / Math.max(1e-6, yEnd - y0)) * span;
  const srcRemain = height - y1;
  const outRemain = height - yEnd;
  if (outRemain <= 0) return y1;
  return y1 + (y - yEnd) * (srcRemain / outRemain);
}

/** Andhverft úttakshnit → upprunahnit (pixel-miðja), án þess að breyta rammahæð.
 *  Sama röð og warpBody: fótleggir, brjóst, höfuð, svo lárétt bönd/hendur. */
export function warpSource(
  frame: BodyFrame,
  tuneIn: BodyTune,
  width: number,
  height: number,
  x: number,
  y: number,
): { x: number; y: number } {
  const tune = normalizeTune(tuneIn);
  if (tuneIsIdentity(tune)) return { x, y };

  let px = x;
  let py = inPlaceLegY(y, height, frame, tune);
  const plan = planBands(frame, tune, width, height);
  const bustStyle = frame.bustStyle ?? "normal";

  if (tune.bust !== 0) {
    const mapped = breastSource(px, py, frame.breasts, tune.bust, width, height, centerAt(plan.center, py), bustStyle);
    px = mapped.x;
    py = mapped.y;
  }

  if (frame.head && tune.head !== 0) {
    const hx = frame.head.x * width - 0.5;
    const hy = frame.head.y * height - 0.5;
    const hr = Math.max(2, frame.head.r * width);
    const dx = px - hx;
    const dy = py - hy;
    const d = Math.hypot(dx, dy);
    const zone = hr * HEAD_FAR;
    if (d < zone) {
      const s = 1 + tune.head * HEAD_STRENGTH * falloff(d / hr, HEAD_NEAR, HEAD_FAR);
      px = hx + dx / s;
      py = hy + dy / s;
    }
  }

  const terms = termsAt(plan, py);
  const arms = armBounds(plan.arms, (py + 0.5) / height).map(
    ([l, r]): [number, number] => [l * width - 0.5, r * width - 0.5],
  );
  if (terms.length || plan.armC !== 0) {
    px = mapX(px, centerAt(plan.center, py), terms, arms, plan);
  }
  return { x: px, y: py };
}

/** 128×128 mesh eins og Myndvinnsla: úttak UV → hliðrun í upprunamynd (0..1). */
export const BODY_MESH_GRID = 128;

export function bodyDisplacementField(frame: BodyFrame, tuneIn: BodyTune, aspect: number, gridSize = BODY_MESH_GRID): Float32Array {
  const tune = normalizeTune(tuneIn);
  const stride = gridSize + 1;
  const field = new Float32Array(stride * stride * 2);
  if (tuneIsIdentity(tune)) return field;
  const height = gridSize;
  const width = Math.max(16, Math.round(gridSize * Math.max(0.2, aspect)));
  for (let gy = 0; gy < stride; gy++) {
    for (let gx = 0; gx < stride; gx++) {
      const x = (gx / gridSize) * width - 0.5;
      const y = (gy / gridSize) * height - 0.5;
      const src = warpSource(frame, tune, width, height, x, y);
      const i = (gy * stride + gx) * 2;
      field[i] = (src.x + 0.5) / width - gx / gridSize;
      field[i + 1] = (src.y + 0.5) / height - gy / gridSize;
    }
  }
  return field;
}

function sample(src: Pixels, x: number, y: number, out: Uint8ClampedArray, o: number): void {
  const maxX = src.width - 1;
  const maxY = src.height - 1;
  const xx = clamp(x, 0, maxX);
  const yy = clamp(y, 0, maxY);
  const x0 = Math.floor(xx);
  const y0 = Math.floor(yy);
  const x1 = Math.min(maxX, x0 + 1);
  const y1 = Math.min(maxY, y0 + 1);
  const fx = xx - x0;
  const fy = yy - y0;
  const d = src.data;
  const i00 = (y0 * src.width + x0) * 4;
  const i10 = (y0 * src.width + x1) * 4;
  const i01 = (y1 * src.width + x0) * 4;
  const i11 = (y1 * src.width + x1) * 4;
  const w00 = (1 - fx) * (1 - fy);
  const w10 = fx * (1 - fy);
  const w01 = (1 - fx) * fy;
  const w11 = fx * fy;
  out[o] = d[i00] * w00 + d[i10] * w10 + d[i01] * w01 + d[i11] * w11;
  out[o + 1] = d[i00 + 1] * w00 + d[i10 + 1] * w10 + d[i01 + 1] * w01 + d[i11 + 1] * w11;
  out[o + 2] = d[i00 + 2] * w00 + d[i10 + 2] * w10 + d[i01 + 2] * w01 + d[i11 + 2] * w11;
  out[o + 3] = d[i00 + 3] * w00 + d[i10 + 3] * w10 + d[i01 + 3] * w01 + d[i11 + 3] * w11;
}

/** Keyrir alla líkamsmótunina á `src` og skilar nýrri mynd. Hæðin vex ef
 *  fótleggir eru lengdir; breiddin helst. Virkar eins á forsýn og á fullri
 *  upplausn — sama `frame`, bara annar `src`. */
export function warpBody(src: Pixels, frame: BodyFrame, tuneIn: BodyTune): Pixels {
  const tune = normalizeTune(tuneIn);
  const { width, height } = src;
  if (tuneIsIdentity(tune)) return { data: new Uint8ClampedArray(src.data), width, height };

  const rowMap = buildRowMap(height, frame, tune);
  const outHeight = rowMap.length;
  const out = new Uint8ClampedArray(width * outHeight * 4);
  const plan = planBands(frame, tune, width, height);

  const head =
    frame.head && tune.head !== 0
      ? {
          x: frame.head.x * width - 0.5,
          y: frame.head.y * height - 0.5,
          r: Math.max(2, frame.head.r * width),
          c: tune.head * HEAD_STRENGTH,
        }
      : null;
  const headZone = head ? head.r * HEAD_FAR : 0;
  const bustStyle = frame.bustStyle ?? "normal";
  const breasts = tune.bust !== 0 ? frame.breasts : null;
  const breastPx = breasts
    ? ([breasts.left, breasts.right] as const).map((c) => ({
        x: c.x * width - 0.5,
        y: c.y * height - 0.5,
        r: Math.max(2, c.r * width) * BUST_STYLE[bustStyle].r * BUST_FAR,
      }))
    : [];

  const rowBytes = width * 4;
  for (let o = 0; o < outHeight; o++) {
    const y = rowMap[o];
    const rowBase = o * rowBytes;
    const terms = termsAt(plan, y);
    const nearHead = head !== null && Math.abs(y - head.y) < headZone;
    const nearBreast = breastPx.some((c) => Math.abs(y - c.y) < c.r);

    // Hraðleið: flestar línur breytast ekki lárétt — heil lína er þá afrituð
    // (eða brúuð lóðrétt milli tveggja lína innan fótleggjateygjunnar).
    copyRow(src, y, out, rowBase);
    const arms = armBounds(plan.arms, (y + 0.5) / height).map(([l, r]): [number, number] => [l * width - 0.5, r * width - 0.5]);
    if (terms.length === 0 && !nearHead && !nearBreast && plan.armC === 0) continue;

    // Aðeins innan áhrifasvæðis bandanna (og höfuðsins) þarf að reikna.
    const cx = centerAt(plan.center, y);
    let reach = 0;
    for (const t of terms) reach = Math.max(reach, t.half * t.far);
    if (plan.armC !== 0) reach = Math.max(reach, armReachFromCenter(cx, arms));
    let x0 = Math.max(0, Math.floor(cx - reach));
    let x1 = Math.min(width - 1, Math.ceil(cx + reach));
    if (terms.length === 0 && plan.armC === 0) {
      x0 = width;
      x1 = -1;
    }
    let prev = -Infinity;
    for (let x = x0; x <= x1; x++) {
      const sx = Math.max(prev, mapX(x, cx, terms, arms, plan));
      prev = sx;
      sample(src, sx, y, out, rowBase + x * 4);
    }

    if (nearHead && head) {
      const hx0 = Math.max(0, Math.floor(head.x - headZone));
      const hx1 = Math.min(width - 1, Math.ceil(head.x + headZone));
      for (let x = hx0; x <= hx1; x++) {
        const dx = x - head.x;
        const dy = y - head.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d >= headZone) continue;
        const s = 1 + head.c * falloff(d / head.r, HEAD_NEAR, HEAD_FAR);
        const px = head.x + dx / s;
        const py = head.y + dy / s;
        const headTerms = termsAt(plan, py);
        const sx = headTerms.length ? sourceX(px, centerAt(plan.center, py), headTerms) : px;
        sample(src, sx, py, out, rowBase + x * 4);
      }
    }

    if (nearBreast && breasts) {
      const cxMid = centerAt(plan.center, y);
      let bx0 = width;
      let bx1 = -1;
      for (const c of breastPx) {
        if (Math.abs(y - c.y) >= c.r) continue;
        bx0 = Math.min(bx0, Math.max(0, Math.floor(c.x - c.r)));
        bx1 = Math.max(bx1, Math.min(width - 1, Math.ceil(c.x + c.r)));
      }
      for (let x = bx0; x <= bx1; x++) {
        const mapped = breastSource(x, y, breasts, tune.bust, width, height, cxMid, bustStyle);
        const bTerms = termsAt(plan, mapped.y);
        const bArms = armBounds(plan.arms, (mapped.y + 0.5) / height).map(
          ([l, r]): [number, number] => [l * width - 0.5, r * width - 0.5],
        );
        const sx = bTerms.length || plan.armC !== 0 ? mapX(mapped.x, centerAt(plan.center, mapped.y), bTerms, bArms, plan) : mapped.x;
        sample(src, sx, mapped.y, out, rowBase + x * 4);
      }
    }
  }
  return { data: out, width, height: outHeight };
}

/** Lína y (má vera brot) úr src yfir í out — bein afritun á heiltölu-línu,
 *  annars lóðrétt línuleg brúun milli tveggja nágrannalína. */
function copyRow(src: Pixels, y: number, out: Uint8ClampedArray, outBase: number): void {
  const rowBytes = src.width * 4;
  const yy = clamp(y, 0, src.height - 1);
  const y0 = Math.floor(yy);
  const fy = yy - y0;
  const a = y0 * rowBytes;
  if (fy < 1e-4 || y0 >= src.height - 1) {
    out.set(src.data.subarray(a, a + rowBytes), outBase);
    return;
  }
  const b = a + rowBytes;
  const d = src.data;
  const gy = 1 - fy;
  for (let i = 0; i < rowBytes; i++) out[outBase + i] = d[a + i] * gy + d[b + i] * fy;
}
