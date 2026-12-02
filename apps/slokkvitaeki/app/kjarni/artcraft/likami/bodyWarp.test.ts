import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BODY_MESH_GRID,
  bodyDisplacementField,
  buildRowMap,
  DEFAULT_TUNE,
  deriveBodyFrame,
  hitBreast,
  horizontalRowMap,
  overlayYCover,
  scaleBreastRadius,
  measureSilhouette,
  normalizeTune,
  POSE,
  setBreastCup,
  warpBody,
  warpSource,
  type BodyTune,
  type Landmark,
  type Pixels,
  type SilhouetteMask,
} from "./bodyWarp.ts";

const W = 200;
const H = 400;

/** Standandi manneskja séð að framan, í 200×400 mynd. */
function standingPerson(): Landmark[] {
  const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  const set = (i: number, x: number, y: number) => (lm[i] = { x, y, visibility: 0.99 });
  set(POSE.nose, 0.5, 0.16);
  set(POSE.leftEar, 0.54, 0.15);
  set(POSE.rightEar, 0.46, 0.15);
  set(POSE.leftShoulder, 0.6, 0.25);
  set(POSE.rightShoulder, 0.4, 0.25);
  set(POSE.leftHip, 0.56, 0.5);
  set(POSE.rightHip, 0.44, 0.5);
  set(POSE.leftKnee, 0.55, 0.7);
  set(POSE.rightKnee, 0.45, 0.7);
  set(POSE.leftAnkle, 0.55, 0.92);
  set(POSE.rightAnkle, 0.45, 0.92);
  return lm;
}

/** Gríma: búkur er rétthyrningur x∈[0.36, 0.64), y∈[0.2, 0.6). */
function torsoMask(): SilhouetteMask {
  const data = new Float32Array(W * H);
  for (let y = Math.round(0.2 * H); y < Math.round(0.6 * H); y++) {
    for (let x = Math.round(0.36 * W); x < Math.round(0.64 * W); x++) data[y * W + x] = 1;
  }
  return { data, width: W, height: H };
}

function torsoImage(): Pixels {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) data[i * 4 + 3] = 255;
  const mask = torsoMask();
  for (let i = 0; i < W * H; i++) {
    if (mask.data[i] > 0) data.fill(255, i * 4, i * 4 + 3);
  }
  return { data, width: W, height: H };
}

function whiteInRow(img: Pixels, y: number): number {
  let n = 0;
  for (let x = 0; x < img.width; x++) if (img.data[(y * img.width + x) * 4] > 128) n++;
  return n;
}

function rowsEqual(a: Pixels, ay: number, b: Pixels, by: number): boolean {
  const w = a.width * 4;
  for (let i = 0; i < w; i++) if (a.data[ay * w + i] !== b.data[by * w + i]) return false;
  return true;
}

test("normalizeTune clamps every slider and only lets legs grow", () => {
  assert.deepEqual(normalizeTune({ waist: -5, hips: 3, legs: -1, head: Number.NaN }), {
    ...DEFAULT_TUNE,
    waist: -1,
    hips: 1,
    legs: 0,
    head: 0,
  });
});

test("deriveBodyFrame needs both shoulders and both hips", () => {
  const lm = standingPerson();
  lm[POSE.leftHip] = { ...lm[POSE.leftHip], visibility: 0.1 };
  assert.equal(deriveBodyFrame(lm), null);
});

test("deriveBodyFrame places the bands top-to-bottom on the actual body", () => {
  const frame = deriveBodyFrame(standingPerson());
  assert.ok(frame);
  const { shoulders, bust, waist, hips } = frame.bands;
  assert.ok(shoulders.y < bust.y && bust.y < waist.y && waist.y < hips.y);
  assert.ok(waist.y > frame.shoulderY && waist.y < frame.hipY, "waist sits between shoulders and hips");
  assert.ok(frame.legs && frame.legs.from > frame.hipY && frame.legs.to === 0.92);
  assert.ok(frame.head && Math.abs(frame.head.x - 0.5) < 1e-9);
});

test("deriveBodyFrame leaves legs off when the knees are out of frame", () => {
  const lm = standingPerson();
  lm[POSE.leftKnee] = { ...lm[POSE.leftKnee], visibility: 0 };
  assert.equal(deriveBodyFrame(lm)?.legs, null);
});

test("measureSilhouette finds both outer edges of the person on a row", () => {
  const edges = measureSilhouette(torsoMask(), 0.4, 0.5);
  assert.ok(edges);
  assert.ok(Math.abs(edges.left - 0.36) < 0.01);
  assert.ok(Math.abs(edges.right - 0.64) < 0.01);
  assert.equal(measureSilhouette(torsoMask(), 0.4, 0.05), null, "starting off the person → nothing to measure");
});

test("deriveBodyFrame snaps the waist width to the measured silhouette", () => {
  const withoutMask = deriveBodyFrame(standingPerson());
  const withMask = deriveBodyFrame(standingPerson(), torsoMask());
  assert.ok(withoutMask && withMask);
  assert.ok(Math.abs(withMask.bands.waist.half - 0.14) < 0.01);
  assert.notEqual(withoutMask.bands.waist.half, withMask.bands.waist.half);
});

test("warpBody with every slider at zero returns the image untouched", () => {
  const frame = deriveBodyFrame(standingPerson(), torsoMask());
  assert.ok(frame);
  const src = torsoImage();
  const out = warpBody(src, frame, DEFAULT_TUNE);
  assert.deepEqual(out.data, src.data);
  assert.equal(out.height, H);
});

for (const extreme of [-1, 1]) {
  test(`horizontal mapping never folds the image, all sliders at ${extreme}`, () => {
    const frame = deriveBodyFrame(standingPerson(), torsoMask());
    assert.ok(frame);
    const tune: BodyTune = { ...DEFAULT_TUNE, waist: extreme, hips: extreme, bust: extreme, shoulders: extreme, slim: extreme, legs: 1, head: extreme };
    for (let y = 0; y < H; y++) {
      const map = horizontalRowMap(frame, tune, W, H, y);
      for (let x = 1; x < W; x++) {
        assert.ok(map[x] >= map[x - 1], `row ${y}: x=${x} maps to ${map[x]} < ${map[x - 1]}`);
      }
    }
  });
}

test("slimming the waist pulls the body edges in — and only there", () => {
  const frame = deriveBodyFrame(standingPerson(), torsoMask());
  assert.ok(frame);
  const src = torsoImage();
  // Merki á bakgrunni lengst til vinstri, utan áhrifasvæðisins.
  for (let y = 0; y < H; y++) src.data.set([255, 0, 0, 255], (y * W + 5) * 4);
  const out = warpBody(src, frame, { ...DEFAULT_TUNE, waist: -1 });
  const waistRow = Math.round(frame.bands.waist.y * H);
  assert.ok(whiteInRow(out, waistRow) < whiteInRow(src, waistRow) - 8, "waist is narrower");
  const topRow = Math.round(0.21 * H);
  assert.ok(rowsEqual(out, topRow, src, topRow), "chest top, far from the waist band, is untouched");
  for (let y = 0; y < H; y++) {
    const i = (y * W + 5) * 4;
    assert.deepEqual([...out.data.slice(i, i + 4)], [255, 0, 0, 255], `background marker moved at row ${y}`);
  }
});

test("longer legs adds height inside the leg zone only", () => {
  const frame = deriveBodyFrame(standingPerson(), torsoMask());
  assert.ok(frame?.legs);
  const src = torsoImage();
  // Gólf: blátt neðst svo hægt sé að sjá að það færðist niður óbreytt.
  for (let y = Math.round(0.96 * H); y < H; y++) {
    for (let x = 0; x < W; x++) src.data.set([0, 0, 255, 255], (y * W + x) * 4);
  }
  const map = buildRowMap(H, frame, { ...DEFAULT_TUNE, legs: 1 });
  const out = warpBody(src, frame, { ...DEFAULT_TUNE, legs: 1 });
  assert.equal(out.height, map.length);
  assert.ok(out.height > H + 20 && out.height < H + 32, `height ${out.height}`);
  const firstStretched = Math.floor(frame.legs.from * H);
  for (let y = 0; y < firstStretched; y++) {
    assert.equal(map[y], y);
    assert.ok(rowsEqual(out, y, src, y), `row ${y} above the legs changed`);
  }
  assert.ok(rowsEqual(out, out.height - 1, src, H - 1), "floor at the bottom moved down intact");
});

test("bigger head grows a disk at the head and leaves the corners alone", () => {
  const frame = deriveBodyFrame(standingPerson());
  assert.ok(frame?.head);
  const src: Pixels = { data: new Uint8ClampedArray(W * H * 4), width: W, height: H };
  const hx = frame.head.x * W - 0.5;
  const hy = frame.head.y * H - 0.5;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      src.data[i + 3] = 255;
      if ((x - hx) ** 2 + (y - hy) ** 2 < 8 ** 2) src.data.fill(255, i, i + 3);
    }
  }
  const count = (img: Pixels) => {
    let n = 0;
    for (let i = 0; i < img.data.length; i += 4) if (img.data[i] > 128) n++;
    return n;
  };
  const bigger = warpBody(src, frame, { ...DEFAULT_TUNE, head: 1 });
  const smaller = warpBody(src, frame, { ...DEFAULT_TUNE, head: -1 });
  assert.ok(count(bigger) > count(src) * 1.2);
  assert.ok(count(smaller) < count(src) * 0.85);
  assert.ok(rowsEqual(bigger, 0, src, 0) && rowsEqual(bigger, H - 1, src, H - 1));
});

test("waist shaping pins arms and hands on both sides of the torso", () => {
  const landmarks = standingPerson();
  for (const [side, x] of [["left", 0.66], ["right", 0.34]] as const) {
    landmarks[POSE[`${side}Elbow`]] = { x, y: 0.37 };
    landmarks[POSE[`${side}Wrist`]] = { x, y: 0.45 };
    landmarks[POSE[`${side}Hand`]] = { x, y: 0.5 };
  }
  const frame = deriveBodyFrame(landmarks, torsoMask())!;
  const waistRow = Math.round(frame.bands.waist.y * H);
  for (const waist of [-1, 1]) {
    const tune = { ...DEFAULT_TUNE, waist };
    const map = horizontalRowMap(frame, tune, W, H, waistRow);
    for (const x of [68, 132]) assert.equal(map[x], x);
    assert.notEqual(map[111], 111, "the waist can still move");
    for (let x = 1; x < map.length; x++) assert.ok(map[x] >= map[x - 1]);
    const image = torsoImage();
    for (const x of [68, 132]) image.data[(waistRow * W + x) * 4] = 151;
    const output = warpBody(image, frame, tune);
    for (const x of [68, 132]) assert.equal(output.data[(waistRow * W + x) * 4], 151);
  }
});

test("waist leaves far hanging-arm pixels alone even without elbow landmarks", () => {
  const frame = deriveBodyFrame(standingPerson(), torsoMask());
  assert.ok(frame);
  const src = torsoImage();
  const waistRow = Math.round(frame.bands.waist.y * H);
  const armX = 40;
  src.data[(waistRow * W + armX) * 4] = 151;
  const out = warpBody(src, frame, { ...DEFAULT_TUNE, waist: -1 });
  assert.equal(out.data[(waistRow * W + armX) * 4], 151);
  assert.ok(whiteInRow(out, waistRow) < whiteInRow(src, waistRow) - 8, "waist still narrows");
});

test("arms slider moves the arm capsules; waist still pins them", () => {
  const landmarks = standingPerson();
  for (const [side, x] of [
    ["left", 0.66],
    ["right", 0.34],
  ] as const) {
    landmarks[POSE[`${side}Elbow`]] = { x, y: 0.37 };
    landmarks[POSE[`${side}Wrist`]] = { x, y: 0.45 };
    landmarks[POSE[`${side}Hand`]] = { x, y: 0.5 };
  }
  const frame = deriveBodyFrame(landmarks, torsoMask())!;
  const waistRow = Math.round(frame.bands.waist.y * H);
  const armMap = horizontalRowMap(frame, { ...DEFAULT_TUNE, arms: -1 }, W, H, waistRow);
  assert.notEqual(armMap[68], 68, "arm slider moves the arm");
  const waistMap = horizontalRowMap(frame, { ...DEFAULT_TUNE, waist: -1 }, W, H, waistRow);
  assert.equal(waistMap[68], 68, "waist still pins the arm");
  for (let x = 1; x < armMap.length; x++) assert.ok(armMap[x] >= armMap[x - 1]);
  const both = horizontalRowMap(frame, { ...DEFAULT_TUNE, waist: -1, arms: -1 }, W, H, waistRow);
  assert.ok(Math.abs(both[68] - armMap[68]) < 1, "waist+arms keeps the arm slider, does not leak torso warp into the arm");
  const tiny = horizontalRowMap(frame, { ...DEFAULT_TUNE, waist: -1, arms: -0.05 }, W, H, waistRow);
  assert.ok(Math.abs(tiny[68] - 68) < 3, "a tiny arms slider does not let waist pull the arm");
});

function paintDisk(img: Pixels, x: number, y: number, r: number) {
  for (let py = 0; py < img.height; py++) {
    for (let px = 0; px < img.width; px++) {
      if ((px - x) ** 2 + (py - y) ** 2 <= r * r) img.data.fill(255, (py * img.width + px) * 4, (py * img.width + px) * 4 + 3);
    }
  }
}

function whiteCount(img: Pixels) {
  let n = 0;
  for (let i = 0; i < img.data.length; i += 4) if (img.data[i] > 128) n++;
  return n;
}

test("deriveBodyFrame places two breast cups left and right of the chest", () => {
  const frame = deriveBodyFrame(standingPerson())!;
  assert.ok(frame.breasts.left.x > frame.breasts.right.x);
  assert.ok(Math.abs(frame.breasts.left.y - frame.bands.bust.y) < 1e-9);
  assert.ok(frame.breasts.left.r > 0.03 && frame.breasts.left.r < 0.16);
  const mid = 0.5;
  assert.ok(frame.breasts.left.x > mid && frame.breasts.right.x < mid);
});

test("hitBreast prefers move in the cup centre even when the handle is large", () => {
  const frame = deriveBodyFrame(standingPerson())!;
  const c = frame.breasts.left;
  assert.deepEqual(hitBreast(frame.breasts, c.x, c.y, W, H, 22), { side: "left", mode: "move" });
  const hx = c.x + c.r * Math.SQRT1_2;
  const hy = (c.y * H + c.r * W * Math.SQRT1_2) / H;
  assert.deepEqual(hitBreast(frame.breasts, hx, hy, W, H, 22), { side: "left", mode: "resize" });
  assert.equal(hitBreast(frame.breasts, 0.05, 0.05, W, H, 22), null);
});

test("scaleBreastRadius keeps r if the pointer stays on the grab point", () => {
  assert.equal(scaleBreastRadius(0.06, 17, 17), 0.06);
  assert.ok(Math.abs(scaleBreastRadius(0.06, 17, 34) - 0.12) < 1e-12);
  assert.ok(scaleBreastRadius(0.06, 17, 8.5) < 0.06);
});

test("overlay shrinks vertically when legs lengthen the preview", () => {
  const frame = deriveBodyFrame(standingPerson())!;
  assert.equal(overlayYCover(H, H), 1);
  const outH = buildRowMap(H, frame, { ...DEFAULT_TUNE, legs: 1 }).length;
  assert.ok(outH > H);
  const cover = overlayYCover(H, outH);
  assert.ok(cover < 1 && cover === H / outH);
  const visualY = frame.breasts.left.y * cover;
  const outputY = (frame.breasts.left.y * H) / outH;
  assert.ok(Math.abs(visualY - outputY) < 1e-12);
});

test("bust slider inflates the cups in 3D and leaves the corners alone", () => {
  const frame = deriveBodyFrame(standingPerson())!;
  const src: Pixels = { data: new Uint8ClampedArray(W * H * 4), width: W, height: H };
  for (let i = 3; i < src.data.length; i += 4) src.data[i] = 255;
  const lx = frame.breasts.left.x * W;
  const ly = frame.breasts.left.y * H;
  paintDisk(src, lx, ly, 5);
  const bigger = warpBody(src, frame, { ...DEFAULT_TUNE, bust: 1 });
  const smaller = warpBody(src, frame, { ...DEFAULT_TUNE, bust: -1 });
  assert.ok(whiteCount(bigger) > whiteCount(src) * 1.15, "inflate grows the cup");
  assert.ok(whiteCount(smaller) < whiteCount(src) * 0.9, "deflate shrinks the cup");
  assert.ok(rowsEqual(bigger, 0, src, 0) && rowsEqual(bigger, H - 1, src, H - 1));
});

test("moving a breast cup moves where the bulge happens", () => {
  const frame = deriveBodyFrame(standingPerson())!;
  const src: Pixels = { data: new Uint8ClampedArray(W * H * 4), width: W, height: H };
  for (let i = 3; i < src.data.length; i += 4) src.data[i] = 255;
  const origin = frame.breasts.left;
  paintDisk(src, origin.x * W, origin.y * H, 4);
  const moved = setBreastCup(frame, "left", { ...origin, x: origin.x + 0.08 });
  const atOld = warpBody(src, frame, { ...DEFAULT_TUNE, bust: 1 });
  const atNew = warpBody(src, moved, { ...DEFAULT_TUNE, bust: 1 });
  assert.ok(whiteCount(atOld) !== whiteCount(src));
  const oldX = Math.round(origin.x * W);
  const newX = Math.round(moved.breasts.left.x * W);
  const y = Math.round(origin.y * H);
  const whiteAt = (img: Pixels, x: number) => img.data[(y * W + x) * 4] > 128;
  assert.ok(whiteAt(atOld, oldX), "default cup still covers the mark");
  assert.equal(whiteAt(atNew, newX), false, "after the cup moves away the new centre is empty background");
});

test("plus bust style inflates more than lite", () => {
  const frame = deriveBodyFrame(standingPerson())!;
  const src: Pixels = { data: new Uint8ClampedArray(W * H * 4), width: W, height: H };
  for (let i = 3; i < src.data.length; i += 4) src.data[i] = 255;
  paintDisk(src, frame.breasts.left.x * W, frame.breasts.left.y * H, 5);
  const lite = warpBody(src, { ...frame, bustStyle: "lite" }, { ...DEFAULT_TUNE, bust: 1 });
  const plus = warpBody(src, { ...frame, bustStyle: "plus" }, { ...DEFAULT_TUNE, bust: 1 });
  assert.ok(whiteCount(plus) > whiteCount(lite), "plus grows the cup more than lite");
});

test("waist still does not pull hanging arms when bust is also on", () => {
  const landmarks = standingPerson();
  for (const [side, x] of [
    ["left", 0.66],
    ["right", 0.34],
  ] as const) {
    landmarks[POSE[`${side}Elbow`]] = { x, y: 0.37 };
    landmarks[POSE[`${side}Wrist`]] = { x, y: 0.45 };
    landmarks[POSE[`${side}Hand`]] = { x, y: 0.5 };
  }
  const frame = deriveBodyFrame(landmarks, torsoMask())!;
  const waistRow = Math.round(frame.bands.waist.y * H);
  const map = horizontalRowMap(frame, { ...DEFAULT_TUNE, waist: -1, bust: 1 }, W, H, waistRow);
  assert.equal(map[68], 68);
});

test("warpSource is identity when every slider is zero", () => {
  const frame = deriveBodyFrame(standingPerson())!;
  const src = warpSource(frame, DEFAULT_TUNE, W, H, 40.5, 120.5);
  assert.equal(src.x, 40.5);
  assert.equal(src.y, 120.5);
});

test("warpSource slims the waist toward the midline, not the arms", () => {
  const frame = deriveBodyFrame(standingPerson(), torsoMask())!;
  const y = frame.bands.waist.y * H - 0.5;
  const cx = 0.5 * W - 0.5;
  const left = cx - frame.bands.waist.half * W * 0.7;
  const slim = warpSource(frame, { ...DEFAULT_TUNE, waist: -1 }, W, H, left, y);
  assert.ok(slim.x < left, "output left of waist samples further out (inverse shrink)");
  const farArm = cx + W * 0.32;
  const arm = warpSource(frame, { ...DEFAULT_TUNE, waist: -1 }, W, H, farArm, y);
  assert.ok(Math.abs(arm.x - farArm) < 1.5, "pixels well outside the torso stay put");
});

test("bodyDisplacementField matches the PhotoEditor mesh and is zero at rest", () => {
  const frame = deriveBodyFrame(standingPerson())!;
  const rest = bodyDisplacementField(frame, DEFAULT_TUNE, W / H);
  assert.equal(rest.length, (BODY_MESH_GRID + 1) ** 2 * 2);
  assert.ok(rest.every((n) => n === 0));
  const slim = bodyDisplacementField(frame, { ...DEFAULT_TUNE, waist: -1 }, W / H);
  const waistRow = Math.round(frame.bands.waist.y * BODY_MESH_GRID);
  const mid = BODY_MESH_GRID / 2;
  const left = Math.round(mid - frame.bands.waist.half * BODY_MESH_GRID * 0.7);
  const i = (waistRow * (BODY_MESH_GRID + 1) + left) * 2;
  assert.ok(slim[i] < -0.002, "waist vertices pull source outward");
});

