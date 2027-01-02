import { test } from "node:test";
import assert from "node:assert/strict";
import { gervitaeki, LYKILL } from "./tuya-gervi.mjs";
import { gildin, lotulykill, opnaSkeyti, skipta, SKEYTI, tuyaTaeki } from "./tuya.mjs";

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
  await assert.rejects(tengja(await gervitaeki(t, { hegdun: { olaesilegt: true } })).lesa(), /skildist ekki/);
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
// Viðmiðin eru búin til með öðru dulkóðunarsafni (Python), svo villa í okkar kóða getur ekki falið sig í gervitækinu.
// Númerið í haus skeytisins hækkar við hvert skeyti og verður stundum 0x7b, sama bæti og slaufusviginn sem JSON byrjar á.
test("föst viðmiðunarskeyti opnast rétt", () => {
  const LK = Buffer.from("0123456789abcdef"), rod = (n, fra = 0) => Buffer.from(Array.from({ length: n }, (_, i) => i + fra));
  const b = Buffer.from("00006699000000000007000000080000005f000102030405060708090a0bfd3fc41d2d5a0e36e826071ac0facb2d00d7568125c338240306899c838991587235ebcccadfb4e50e46d3ff5c57260307127a0c0e0a6144328bb202261eac2fcd3384367b2a162c70888b87515c4649b0defe00009966", "hex");
  const [[skeyti], rest] = skipta(Buffer.concat([b, b.subarray(0, 30)])), { teg, efni } = opnaSkeyti(skeyti, LK);
  assert.deepEqual([teg, rest.length, gildin(efni)], [8, 30, { 20: false }]);
  assert.equal(lotulykill(LK, rod(16), rod(16, 100)).toString("hex"), "995ba0797218575a8c42637ebce7cc51");
  assert.deepEqual(SKEYTI, { hefja: 3, svar: 4, stadfesta: 5, breytt: 8, hjartslattur: 9, stilla: 13, lesa: 16 });
});
