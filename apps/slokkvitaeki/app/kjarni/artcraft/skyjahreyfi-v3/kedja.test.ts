import assert from "node:assert/strict";
import test from "node:test";
import { butarEftir, clampKedjuLengd, kedjuAaetlun, kedjuLengd, KEDJA_MAX_BUTAR, saumaPunktar } from "./kedja.ts";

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

test("framhald miðar við mælda lengd bútanna, ekki valda vél", () => {
  // Einn A14B-bútur (6,25 sek) til, markið 15 sek, haldið áfram á hraðlíkani (121 rammi).
  const komid = kedjuLengd([100 / 16], 16);
  assert.equal(butarEftir(15, komid, 1, 121, 16), 2);
  // Tveir hraðlíkansbútar ná 15 sek: ekkert vantar.
  assert.equal(butarEftir(15, kedjuLengd([121 / 16, 121 / 16], 16), 2, 121, 16), 0);
  // Engir bútar: sama og full áætlun.
  assert.equal(butarEftir(15, 0, 0, 121, 16), kedjuAaetlun(15, 121, 16).butar);
  // Þakið telur þá sem þegar eru til.
  assert.equal(butarEftir(60, 5, 11, 81, 16), 1);
});
