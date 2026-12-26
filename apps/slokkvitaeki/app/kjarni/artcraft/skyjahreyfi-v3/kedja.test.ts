import assert from "node:assert/strict";
import test from "node:test";
import { clampKedjuLengd, kedjuAaetlun, KEDJA_MAX_BUTAR, saumaPunktar } from "./kedja.ts";

test("einn bútur dugar þegar markið er innan hans", () => {
  const a = kedjuAaetlun(5, 81, 16);
  assert.equal(a.butar, 1);
  assert.equal(a.heildarLengd, 81 / 16);
});

test("lengra mark bætir við bútum og heildarlengdin nær markinu", () => {
  for (const mark of [10, 15, 20, 30, 45]) {
    const a = kedjuAaetlun(mark, 121, 16);
    assert.ok(a.heildarLengd >= mark, `${mark}: ${a.heildarLengd}`);
    const einumFaerri = a.butLengd + (a.butar - 2) * (a.butLengd - 1 / 16);
    assert.ok(a.butar === 1 || einumFaerri < mark, `${mark}: einum bút of mikið`);
  }
});

test("15 sek á hraðlíkani (121 rammi, 16 fps) eru tveir bútar", () => {
  assert.equal(kedjuAaetlun(15, 121, 16).butar, 2);
});

test("þakið á fjölda búta heldur", () => {
  assert.equal(kedjuAaetlun(60, 81, 24).butar, KEDJA_MAX_BUTAR);
});

test("mark er klemmt og saumapunktar sleppa tvítekna rammanum", () => {
  assert.equal(clampKedjuLengd(1), 5);
  assert.equal(clampKedjuLengd(999), 60);
  assert.equal(clampKedjuLengd(Number.NaN), 15);
  const p = saumaPunktar(3, 16);
  assert.deepEqual(p.map((x) => x.inT), [0, 1 / 16, 1 / 16]);
});
