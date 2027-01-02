import { test } from "node:test";
import assert from "node:assert/strict";
import { gervitaeki, LYKILL } from "./tuya-gervi.mjs";
import { tuyaTaeki } from "./tuya.mjs";

const tengja = (g, x = {}) => tuyaTaeki({ ip: "127.0.0.1", gatt: g.gatt, lykill: LYKILL, frestur: 400, ...x });

test("staðan er lesin og skipun breytir henni, allt á einu sambandi", async (t) => {
  const g = await gervitaeki(t), d = tengja(g);
  assert.deepEqual(await d.lesa(), { 20: true, 21: "white" });
  await d.setja({ 20: false });
  assert.deepEqual(g.skipanir, [{ 20: false }]);
  assert.equal((await d.lesa())[20], false);
  assert.equal(g.tengingar, 1);
});
test("rangur lykill, þögult tæki og tæki sem er ekki til: villa, ekkert hangir", async (t) => {
  const g = await gervitaeki(t);
  await assert.rejects(tengja(g, { lykill: "fedcba9876543210" }).lesa());
  await assert.rejects(tengja(await gervitaeki(t, { hegdun: { thegir: true } })).lesa(), /svarar ekki/);
  await assert.rejects(tengja({ gatt: 1 }).lesa());
  await assert.rejects(tengja(await gervitaeki(t, { hegdun: { hafnar: true } })).setja({ 20: true }), /hafnaði skipuninni/);
});
test("samband sem slitnaði í millitíðinni er opnað aftur án villu", async (t) => {
  const g = await gervitaeki(t), d = tengja(g);
  await d.lesa();
  for (const s of g.opin) s.destroy();
  await d.setja({ 20: false });
  assert.deepEqual([g.skipanir, g.tengingar], [[{ 20: false }], 2]);
});
test("mörg erindi í einu fara hvert á eftir öðru", async (t) => {
  const g = await gervitaeki(t), d = tengja(g);
  await Promise.all([d.lesa(), d.setja({ 20: false }), d.lesa(), d.setja({ 20: true }), d.lesa()]);
  assert.deepEqual([g.skipanir, g.tengingar], [[{ 20: false }, { 20: true }], 1]);
});
test("sambandinu er haldið lifandi á meðan það er notað og lokað þegar enginn notar það", async (t) => {
  const g = await gervitaeki(t), d = tengja(g, { slag: 25, hvild: 600, frestur: 3000 });
  const tharTil = async (f) => { for (let i = 0; i < 300 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(f(), `${g.slog} slög, ${g.opin.size} opin`); };
  await d.lesa();
  await tharTil(() => g.slog >= 2 && g.opin.size === 1);
  await tharTil(() => g.opin.size === 0);
  assert.deepEqual(await d.lesa(), { 20: true, 21: "white" });
});
