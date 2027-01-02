import assert from "node:assert/strict";
import { test } from "node:test";
import { EFNI, LIDIR, UPPSKRIFTIR } from "./snidmat";
import { lesaTolu, tala, kr, krUm } from "./tolur";

test("sniðmátið vísar aðeins í efni og uppskriftir sem eru til", () => {
  const efni = new Set(EFNI.map((e) => e.id)), upp = new Map(UPPSKRIFTIR.map((u) => [u.id, u]));
  assert.equal(efni.size, EFNI.length);
  assert.equal(upp.size, UPPSKRIFTIR.length);
  for (const u of UPPSKRIFTIR) for (const r of u.linur) assert.ok(efni.has(r.efni_id), `${u.id}: ${r.efni_id}`);
  for (const l of LIDIR) {
    for (const id of [l.uppskrift_id, ...(l.valkostir ?? [])]) if (id) assert.equal(upp.get(id)?.eining, l.eining, `${l.heiti}: ${id}`);
    if (l.valkostir) assert.ok(l.valkostir.includes(l.uppskrift_id!));
  }
});

test("engin vinnustund í sniðmáti er staðfest fyrir fram", () => assert.ok(UPPSKRIFTIR.every((u) => u.klst == null)));

test("íslenskar tölur lesnar og skrifaðar", () => {
  assert.equal(lesaTolu("7.989"), 7989);
  assert.equal(lesaTolu("7.989,50 kr"), 7989.5);
  assert.equal(lesaTolu("0,45"), 0.45);
  assert.equal(lesaTolu("1.5"), 1.5);
  assert.equal(lesaTolu("1234"), 1234);
  assert.equal(lesaTolu("0.125"), 0.125);
  assert.equal(lesaTolu("0.350"), 0.35);
  assert.equal(lesaTolu("12.500"), 12500);
  assert.equal(lesaTolu("1.234.567"), 1234567);
  assert.equal(lesaTolu(""), null);
  assert.equal(lesaTolu("abc"), null);
  assert.equal(lesaTolu("1.2.3"), null);
  assert.equal(tala(1234.5, 2), "1.234,5");
  assert.equal(tala(1000), "1.000");
  assert.equal(tala(-1500), "−1.500");
  assert.equal(tala(-0.2), "0");
  assert.equal(kr(1234), "1.234 kr");
});

test("upphæðir í yfirliti: nákvæmar undir 100.000 kr, annars í þúsundum", () => {
  assert.deepEqual([847, 0, 99999.4, 99999.6, 100499, 1234567, -847].map(krUm), ["847 kr", "0 kr", "99.999 kr", "100.000 kr", "100.000 kr", "1.235.000 kr", "−847 kr"]);
});
