import assert from "node:assert/strict";
import { test } from "node:test";
import { rescaleObject } from "./geometry";
import { addCorner, labelPoint, localCorners, mjukHorn, polygonBox, rectAreaPx, shoelaceArea } from "./room-polygon";
import { listRooms, roomAreaPx } from "./rooms";
import { useBoardStore } from "./store";
import type { RectObject } from "./types";

// L-laga stofa: 10 × 10 ferningur með 6 × 6 skorinn úr horninu = 64.
const L = [0, 0, 10, 0, 10, 4, 4, 4, 4, 10, 0, 10];

function innan(points: number[], x: number, y: number) {
  let inni = false;
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const [ax, ay, bx, by] = [points[i]!, points[i + 1]!, points[j]!, points[j + 1]!];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inni = !inni;
  }
  return inni;
}

test("shoelace: L-laga rými, óháð stefnu; umgjörðin geymir hlutföll", () => {
  assert.equal(shoelaceArea(L), 64);
  const ofugt: number[] = [];
  for (let i = L.length - 2; i >= 0; i -= 2) ofugt.push(L[i]!, L[i + 1]!);
  assert.equal(shoelaceArea(ofugt), 64);
  const box = polygonBox(L.map((v, i) => v + (i % 2 ? 200 : 100)))!;
  assert.deepEqual([box.x, box.y, box.width, box.height], [100, 200, 10, 10]);
  assert.ok(Math.abs(rectAreaPx(box) - 64) < 1e-9);
  assert.deepEqual(localCorners(box), L);
  // Teygt rými (Transformer / teikningin kvörðuð) heldur löguninni.
  assert.ok(Math.abs(rectAreaPx({ ...box, width: 20, height: 30 }) - 64 * 6) < 1e-9);
  assert.equal(polygonBox([0, 0, 5, 5, 10, 10]), null);
  assert.equal(polygonBox([0, 0, 5, 5]), null);
});

test("merkingin lendir innan rýmisins, líka þegar þungamiðjan er fyrir utan", () => {
  const u = [0, 0, 30, 0, 30, 30, 20, 30, 20, 5, 10, 5, 10, 30, 0, 30];
  for (const points of [L, u]) {
    const p = labelPoint(points);
    assert.ok(innan(points, p.x, p.y), JSON.stringify(p));
  }
});

test("smellir: bæta við, hornrétta lítillega, neita skurði, loka á fyrsta horni eða tvísmelli", () => {
  assert.deepEqual(mjukHorn({ x: 0, y: 0 }, { x: 100, y: 3 }), { x: 100, y: 0 });
  assert.deepEqual(mjukHorn({ x: 0, y: 0 }, { x: 100, y: 30 }), { x: 100, y: 30 });
  assert.deepEqual(mjukHorn({ x: 0, y: 0 }, { x: 100, y: 3 }, true), { x: 100, y: 3 });
  let points: number[] = [];
  for (const [x, y] of [[0, 0], [100, 0], [100, 100]] as const) {
    const r = addCorner(points, { x, y }, 8);
    assert.equal(r.kind, "added");
    points = r.points;
  }
  assert.equal(addCorner(points, { x: 50, y: -50 }, 8).kind, "crossing");
  assert.equal(addCorner(points, { x: 3, y: 2 }, 8).kind, "closed");
  assert.equal(addCorner(points, { x: 101, y: 99 }, 8).kind, "closed");
  assert.equal(addCorner([0, 0], { x: 1, y: 1 }, 8).kind, "ignored");
});

test("borðið: fjölhyrningsrými verður eitt rými sem telst með kössum og lifir kvörðun", () => {
  const s = () => useBoardStore.getState();
  s().replaceBoard({ name: "próf", objects: [], camera: { x: 0, y: 0, scale: 1 }, pixelsPerMeter: 10, grid: true, snap: true });
  s().startRoomPoly();
  assert.equal(s().tool, "roomPoly");
  for (let i = 0; i < L.length; i += 2) assert.equal(s().addRoomCorner(L[i]! * 10, L[i + 1]! * 10, 8), "added");
  s().undo(); // tekur síðasta hornið, ekki söguna
  assert.equal(s().roomCorners.length, L.length - 2);
  s().addRoomCorner(0, 100, 8);
  assert.equal(s().addRoomCorner(1, 1, 8), "closed");
  assert.equal(s().tool, "select");
  assert.equal(s().roomCorners.length, 0);
  const rooms = listRooms(s().objects);
  assert.equal(rooms.length, 1);
  assert.deepEqual(s().selectedIds, rooms[0]!.ids);
  assert.ok(Math.abs(roomAreaPx(s().objects, rooms[0]!.ids) / 100 - 64) < 1e-6); // 64 m² við 10 díla á metra
  const rect = s().objects[0] as RectObject;
  const stor = rescaleObject(rect, { x: 0, y: 0, width: 100, height: 100 }, { x: 0, y: 0, width: 200, height: 200 }) as RectObject;
  assert.ok(Math.abs(rectAreaPx(stor) - 4 * rectAreaPx(rect)) < 1e-6);
  s().setRoomExcluded(rooms[0]!.key, true);
  assert.equal(listRooms(s().objects)[0]!.excluded, true);
});

test("borðið: skipt um tól lokar nothæfu rými, annars hverfa hornin; Hætta skrifar ekkert", () => {
  const s = () => useBoardStore.getState();
  s().replaceBoard({ name: "próf", objects: [], camera: { x: 0, y: 0, scale: 1 }, pixelsPerMeter: null, grid: true, snap: true });
  s().startRoomPoly();
  s().addRoomCorner(0, 0, 8);
  s().addRoomCorner(50, 0, 8);
  s().setTool("select");
  assert.equal(s().objects.length, 0);
  assert.equal(s().roomCorners.length, 0);
  s().startRoomPoly();
  for (const [x, y] of [[0, 0], [50, 0], [50, 50]] as const) s().addRoomCorner(x, y, 8);
  s().setTool("calibrate");
  assert.equal(s().tool, "calibrate");
  assert.equal(listRooms(s().objects).length, 1);
  s().startRoomPoly();
  for (const [x, y] of [[0, 0], [50, 0], [50, 50]] as const) s().addRoomCorner(x, y, 8);
  s().cancelRoomPoly();
  assert.equal(listRooms(s().objects).length, 1);
});
