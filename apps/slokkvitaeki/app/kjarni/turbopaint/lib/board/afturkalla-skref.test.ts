import assert from "node:assert/strict";
import { test } from "node:test";
import { afturkallaSkref } from "./afturkalla-skref";
import { useBoardStore } from "./store";
import type { BoardObject } from "./types";

const bord = () => useBoardStore.getState();
const x = () => bord().objects[0]!.x;
const faera = () => bord().updateObjects(["a"], (o) => ({ ...o, x: o.x + 1 }));
const byrja = () =>
  bord().replaceBoard({ name: "p", objects: [{ id: "a", type: "rect", x: 0, y: 0, width: 1, height: 1, rotation: 0, opacity: 1, locked: false, hidden: false } as BoardObject], camera: { x: 0, y: 0, scale: 1 }, pixelsPerMeter: 100, grid: false, snap: false });

test("tekur breytinguna til baka, einu sinni", () => {
  byrja();
  faera();
  const aftur = afturkallaSkref();
  assert.equal(aftur(), true);
  assert.equal(x(), 0);
  assert.equal(aftur(), false);
});

test("nýrri breyting er látin standa, líka þegar sagan er full", () => {
  byrja();
  for (let i = 0; i < 200; i += 1) faera();
  const aftur = afturkallaSkref();
  const fjoldi = bord().past.length;
  faera();
  assert.equal(bord().past.length, fjoldi, "sagan er full: fjöldinn segir ekkert");
  assert.equal(aftur(), false);
  assert.equal(x(), 201);
});
