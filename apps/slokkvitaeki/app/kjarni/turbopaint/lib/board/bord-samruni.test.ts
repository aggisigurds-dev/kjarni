import assert from "node:assert/strict";
import { test } from "node:test";
import { jafnt, sameinaBord } from "./bord-samruni";
import type { BoardDocument, BoardObject } from "./types";

const hlutur = (id: string, x = 0) => ({ id, type: "rect", x, y: 0, name: id }) as unknown as BoardObject;
const bord = (objects: BoardObject[], extra: Partial<BoardDocument> = {}) =>
  ({ version: 2, name: "B", objects, camera: { x: 0, y: 0, scale: 1 }, pixelsPerMeter: null, grid: true, snap: true, assetIds: [], ...extra }) as BoardDocument;
const ids = (d: BoardDocument) => d.objects.map((o) => o.id).join(",");
const x = (d: BoardDocument, id: string) => (d.objects.find((o) => o.id === id) as { x: number } | undefined)?.x;

test("bæði tæki bæta við: báðir hlutir lifa", () => {
  const g = bord([hlutur("g")]);
  assert.equal(ids(sameinaBord(g, bord([hlutur("g"), hlutur("b")]), bord([hlutur("g"), hlutur("a")]))), "g,a,b");
});
test("hvort breytti sínum hlut: báðar breytingar gilda", () => {
  const ut = sameinaBord(bord([hlutur("1"), hlutur("2")]), bord([hlutur("1", 5), hlutur("2")]), bord([hlutur("1"), hlutur("2", 9)]));
  assert.deepEqual([x(ut, "1"), x(ut, "2")], [5, 9]);
});
test("sami hlutur beggja megin: þetta tæki ræður", () => {
  assert.equal(x(sameinaBord(bord([hlutur("1")]), bord([hlutur("1", 5)]), bord([hlutur("1", 9)])), "1"), 5);
});
test("eytt öðrum megin, óbreytt hinum megin: eytt", () => {
  const g = bord([hlutur("1"), hlutur("2")]);
  assert.equal(ids(sameinaBord(g, g, bord([hlutur("1")]))), "1");
  assert.equal(ids(sameinaBord(g, bord([hlutur("1")]), g)), "1");
});
test("eytt öðrum megin en breytt hinum megin: vinnan lifir", () => {
  const g = bord([hlutur("1"), hlutur("2")]);
  assert.equal(x(sameinaBord(g, bord([hlutur("1")]), bord([hlutur("1"), hlutur("2", 7)])), "2"), 7);
  assert.equal(x(sameinaBord(g, bord([hlutur("1"), hlutur("2", 7)]), bord([hlutur("1")])), "2"), 7);
});
test("lyklaröð jsonb og undefined teljast ekki breyting", () => {
  assert.ok(jafnt({ a: 1, b: { c: [1, 2], d: undefined } }, { b: { c: [1, 2] }, a: 1 }));
  assert.ok(!jafnt({ a: 1 }, { a: 1, b: null }));
  assert.ok(!jafnt([1, 2], [2, 1]));
});
test("nafn og kvarði fylgja þeim sem breytti", () => {
  const ut = sameinaBord(bord([]), bord([], { name: "Nýtt" }), bord([], { pixelsPerMeter: 40 }));
  assert.deepEqual([ut.name, ut.pixelsPerMeter], ["Nýtt", 40]);
});
test("ný röð hluta í skýinu heldur sér og myndir beggja eru í eignalistanum", () => {
  const m = (id: string) => ({ ...hlutur(id), type: "image", assetId: "e" + id, frumAssetId: "f" + id }) as unknown as BoardObject;
  const g = bord([hlutur("1"), hlutur("2")]);
  const ut = sameinaBord(g, bord([hlutur("1"), hlutur("2"), m("h")]), bord([hlutur("2"), hlutur("1"), m("s")]));
  assert.equal(ids(ut), "2,1,s,h");
  assert.deepEqual([ut.assetIds, ut.frumAssetIds], [["es", "eh"], ["fs", "fh"]]);
});
