import assert from "node:assert/strict";
import test from "node:test";
import {
  butarEftir,
  BREYTING_GILDIR_MS,
  gildBreyting,
  clampKedjuLengd,
  gildRod,
  kedjuAaetlun,
  kedjuLengd,
  KEDJA_MAX_BUTAR,
  lysingFyrirBut,
  markFyrirButa,
  saumaPunktar,
} from "./kedja.ts";

test("einn bútur dugar þegar markið er innan hans", () => {
  const a = kedjuAaetlun(5, 81, 16);
  assert.equal(a.butar, 1);
  assert.equal(a.heildarLengd, 81 / 16);
});

test("lengra mark bætir við bútum og heildarlengdin nær markinu", () => {
  for (const mark of [10, 15, 20, 30, 45]) {
    const a = kedjuAaetlun(mark, 121, 16);
    assert.ok(a.heildarLengd >= mark, `${mark}: ${a.heildarLengd}`);
    const einumFaerri = a.butLengd * (a.butar - 1);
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
  const komid = kedjuLengd([100 / 16]);
  assert.equal(butarEftir(15, komid, 1, 121, 16), 2);
  // Tveir hraðlíkansbútar ná 15 sek: ekkert vantar.
  assert.equal(butarEftir(15, kedjuLengd([121 / 16, 121 / 16]), 2, 121, 16), 0);
  // Engir bútar: sama og full áætlun.
  assert.equal(butarEftir(15, 0, 0, 121, 16), kedjuAaetlun(15, 121, 16).butar);
  // Þakið telur þá sem þegar eru til.
  assert.equal(butarEftir(60, 5, 11, 81, 16), 1);
});

test("gild röð sleppir tómum reitum og ógildum númerum en heldur endurtekningum", () => {
  const l = ["a", "", "c", "  ", "e", "f"];
  assert.deepEqual(gildRod([0, 1, 2, 3, 4, 9, -1, 0], l), [0, 2, 4, 0]);
  assert.deepEqual(gildRod([], l), []);
});

test("ein lýsing fer á alla búta", () => {
  for (let i = 0; i < 5; i++) assert.equal(lysingFyrirBut([2], i, 5), 2);
});

test("lýsingum er skipt í jafna kafla yfir bútana", () => {
  const rod = [0, 2, 4];
  const fyrir = (alls: number) => Array.from({ length: alls }, (_, i) => lysingFyrirBut(rod, i, alls));
  assert.deepEqual(fyrir(3), [0, 2, 4]);
  assert.deepEqual(fyrir(6), [0, 0, 2, 2, 4, 4]);
  assert.deepEqual(fyrir(4), [0, 0, 2, 4]);
  // Færri bútar en lýsingar: þær fyrstu komast að.
  assert.deepEqual(fyrir(2), [0, 2]);
  // Bútur umfram áætlun fær síðustu lýsinguna.
  assert.equal(lysingFyrirBut(rod, 7, 6), 4);
  assert.equal(lysingFyrirBut([], 0, 3), -1);
});

test("markFyrirButa gefur nákvæmlega þann fjölda búta", () => {
  for (const rammar of [81, 100, 121]) {
    for (let n = 1; n <= 6; n++) {
      assert.equal(kedjuAaetlun(markFyrirButa(n, rammar, 16), rammar, 16).butar, n, `${rammar} rammar, ${n} bútar`);
    }
  }
});

test("breyttur rammi: gildir aðeins fyrir sömu keðju, bút sem er til og nýlegan miða", () => {
  const nu = 1_000_000_000;
  const midi = { butur: 1, outT: 2.5, kedja: 42, timi: nu - 60_000 };
  assert.deepEqual(gildBreyting(midi, 3, 42, nu), { butur: 1, outT: 2.5 });
  assert.equal(gildBreyting(midi, 3, 43, nu), null); // önnur keðja
  assert.equal(gildBreyting(midi, 3, null, nu), null); // engin keðja vistuð
  assert.equal(gildBreyting(midi, 1, 42, nu), null); // búturinn er ekki til
  assert.equal(gildBreyting({ ...midi, timi: nu - BREYTING_GILDIR_MS - 1 }, 3, 42, nu), null); // of gamall
  assert.equal(gildBreyting({ ...midi, outT: -1 }, 3, 42, nu), null);
  assert.equal(gildBreyting({ ...midi, butur: 1.5 }, 3, 42, nu), null);
  assert.equal(gildBreyting(null, 3, 42, nu), null);
  assert.equal(gildBreyting("rusl", 3, 42, nu), null);
});
