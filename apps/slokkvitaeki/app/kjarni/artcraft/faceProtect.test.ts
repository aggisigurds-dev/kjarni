import assert from "node:assert/strict";
import { test } from "node:test";
import {
  blobOutputType,
  ellipseFromPoints,
  ellipsesFromFaces,
  faceProtectNotice,
  facesStillInPlace,
  sameFraming,
  ringFromConnections,
} from "./faceProtect.ts";

test("ellipseFromPoints uses the bounding oval of the ring", () => {
  const e = ellipseFromPoints([
    { x: 0.4, y: 0.2 },
    { x: 0.6, y: 0.2 },
    { x: 0.6, y: 0.5 },
    { x: 0.4, y: 0.5 },
  ]);
  assert.ok(e);
  assert.equal(e.cx, 0.5);
  assert.equal(e.cy, 0.35);
  assert.ok(Math.abs(e.rx - 0.1) < 1e-12);
  assert.equal(e.ry, 0.15);
});

test("ellipseFromPoints rejects empty or tiny clusters", () => {
  assert.equal(ellipseFromPoints([]), null);
  assert.equal(ellipseFromPoints([{ x: 0.5, y: 0.5 }]), null);
  assert.equal(
    ellipseFromPoints([
      { x: 0.5, y: 0.5 },
      { x: 0.5001, y: 0.5 },
      { x: 0.5, y: 0.5001 },
    ]),
    null,
  );
});

test("ringFromConnections walks the oval loop", () => {
  const landmarks = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];
  const ring = ringFromConnections(landmarks, [
    { start: 0, end: 1 },
    { start: 1, end: 2 },
    { start: 2, end: 3 },
    { start: 3, end: 0 },
  ]);
  assert.deepEqual(
    ring.map((p) => [p.x, p.y]),
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  );
});

test("ellipsesFromFaces falls back to all landmarks when oval walk is empty", () => {
  const faces = [
    [
      { x: 0.2, y: 0.2 },
      { x: 0.4, y: 0.2 },
      { x: 0.4, y: 0.45 },
      { x: 0.2, y: 0.45 },
    ],
  ];
  const ellipses = ellipsesFromFaces(faces, []);
  assert.equal(ellipses.length, 1);
  assert.ok(Math.abs(ellipses[0].cx - 0.3) < 1e-12);
});

test("blobOutputType keeps jpeg and webp instead of forcing png", () => {
  assert.equal(blobOutputType("image/jpeg").type, "image/jpeg");
  assert.equal(blobOutputType("image/jpg").type, "image/jpeg");
  assert.equal(blobOutputType("image/webp").type, "image/webp");
  assert.equal(blobOutputType("image/png").type, "image/png");
});

test("faceProtectNotice does not treat a failed lock as a successful protect", () => {
  const failed = faceProtectNotice({
    blob: new Blob(),
    faces: 0,
    error: "Gat ekki hlaðið MediaPipe",
  });
  assert.match(failed.error ?? "", /ekki varið/);
  assert.equal(failed.status, undefined);
  const ok = faceProtectNotice({ blob: new Blob(), faces: 2 });
  assert.match(ok.status ?? "", /2 andlit/);
  assert.equal(ok.error, undefined);
});

test("andlit sem færðist eða breytti stærð er ekki límt yfir", () => {
  const face = { cx: 0.5, cy: 0.3, rx: 0.1, ry: 0.14 };
  assert.deepEqual(facesStillInPlace([face], [{ cx: 0.51, cy: 0.31, rx: 0.1, ry: 0.14 }]), [face]);
  assert.deepEqual(facesStillInPlace([face], [{ cx: 0.6, cy: 0.3, rx: 0.1, ry: 0.14 }]), []);
  assert.deepEqual(facesStillInPlace([face], [{ cx: 0.5, cy: 0.3, rx: 0.2, ry: 0.28 }]), []);
  assert.deepEqual(facesStillInPlace([face], []), []);
  const other = { cx: 0.2, cy: 0.6, rx: 0.05, ry: 0.07 };
  assert.deepEqual(facesStillInPlace([face, other], [{ ...other }]), [other]);
});

test("sama snið: útvíkkuð eða skorin útkoma fær ekki andlitsvörn", () => {
  assert.equal(sameFraming({ width: 1000, height: 1500 }, { width: 2000, height: 3000 }), true);
  assert.equal(sameFraming({ width: 1000, height: 1500 }, { width: 1024, height: 1536 }), true);
  assert.equal(sameFraming({ width: 1000, height: 1500 }, { width: 1500, height: 1500 }), false);
  assert.equal(sameFraming({ width: 0, height: 10 }, { width: 10, height: 10 }), false);
});

test("skýring: færsla og annað snið eru ekki sögð heppnuð vörn", () => {
  const blob = new Blob([]);
  assert.match(faceProtectNotice({ blob, faces: 0, skipped: "moved" }).status ?? "", /ekki límt/);
  assert.match(faceProtectNotice({ blob, faces: 0, skipped: "reframed" }).status ?? "", /ekki varið/);
});
