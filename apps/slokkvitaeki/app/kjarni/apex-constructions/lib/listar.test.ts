import assert from "node:assert/strict";
import { test } from "node:test";
import { breytaRod } from "./listar";
import { flokkurSkjals, heitiSkjals } from "./skjol";

test("röð í lista er fundin eftir innihaldi, líka þegar annað tæki hefur breytt listanum", () => {
  const [leyfi, asbest, vedur] = ["Leyfi", "Asbest", "Veður"].map((heiti) => ({ heiti, hver: "" })), ny = { heiti: "Asbest", hver: "Jón" };
  assert.deepEqual(breytaRod([leyfi, asbest, vedur], { fyrri: asbest, ny }), [leyfi, ny, vedur]);
  assert.deepEqual(breytaRod([asbest, vedur], { fyrri: { hver: "", heiti: "Asbest" }, ny }), [ny, vedur]); // hitt tækið tók Leyfi út
  assert.deepEqual(breytaRod([leyfi, asbest], { fyrri: asbest, ny: null }), [leyfi]);
  assert.deepEqual(breytaRod([leyfi], { fyrri: null, ny }), [leyfi, ny]);
  assert.equal(breytaRod([leyfi, vedur], { fyrri: asbest, ny }), null); // ekki lengur til: ekkert er skrifað
  assert.equal(breytaRod([leyfi, vedur], { fyrri: asbest, ny: null }), null);
  for (const fyrri of [asbest, null]) assert.deepEqual(breytaRod([leyfi, ny], { fyrri, ny }), [leyfi, ny]); // svarið týndist og sama breyting er send aftur
});
test("heiti skjals með „ · “ heldur flokknum sínum", () => {
  for (const [flokkur, heiti, geymt] of [["Myndir", "Stofan", "Stofan"], ["Myndir", "Stofan · kvöld", "Myndir · Stofan · kvöld"], ["Þrívídd", "Stofan · kvöld", "Þrívídd · Stofan · kvöld"], ["", "Stofan · kvöld", "Myndir · Stofan · kvöld"]]) {
    assert.equal(heitiSkjals("mynd", flokkur, heiti), geymt);
    assert.deepEqual(flokkurSkjals({ heiti: geymt, tegund: "mynd" }), { flokkur: flokkur || "Myndir", heiti });
  }
});
