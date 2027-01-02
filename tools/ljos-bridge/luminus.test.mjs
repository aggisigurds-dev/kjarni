import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { luminusKerfi } from "./luminus.mjs";
import { gervitaeki, LYKILL } from "./tuya-gervi.mjs";

const HVITT = { 20: true, 21: "white", 24: "001e00180000", 26: 0 };
const malning = (b) => [...Buffer.from(b, "base64")];
/** Tveir borðar sem heita það sama og eitt tæki sem er hvergi á netinu. */
async function heimili(t, x = {}) {
  const a = await gervitaeki(t, { dps: { ...HVITT }, lykill: LYKILL }), b = await gervitaeki(t, { dps: { ...HVITT, 24: "03e803e80000" }, lykill: "ffffffffffffffff" });
  const mappa = mkdtempSync(join(tmpdir(), "luminus-")), leitir = [];
  const tk = (id, lykill, nafn = "Eldhús", flokkur = "dd") => ({ id, nafn, flokkur, vara: "borði", lykill });
  writeFileSync(join(mappa, "lyklar.json"), JSON.stringify([tk("bbb2", "ffffffffffffffff"), tk("aaa1", LYKILL), tk("ccc3", "0000000000000000", "Gamall borði"), tk("ddd4", "1111111111111111", "Rofi", "kg")]));
  let finnast = [`127.0.0.1:${a.gatt}`, `127.0.0.1:${b.gatt}`];
  let nu = 1_000_000;
  const k = luminusKerfi(mappa, { skanna: async () => { leitir.push(1); return finnast; }, frestur: 300, nuna: () => nu, ...x });
  t.after(() => k.loka());
  return { a, b, k, mappa, leitir, lida: (ms) => { nu += ms; }, finnast: (l) => { finnast = l; } };
}

test("án lykla er kerfið ótengt", () => {
  assert.equal(luminusKerfi(join(tmpdir(), "ekki-til")).tengt(), false);
});
test("borðarnir finnast sjálfir á netinu, hvor með sínum lykli, og eru eitt ljós af því þeir heita það sama", async (t) => {
  const { k, mappa, leitir } = await heimili(t);
  assert.equal(k.tengt(), true);
  assert.deepEqual(await k.listi(), [{ id: "aaa1", name: "Ljósaborðar", room: "Eldhús", on: true, bri: 3, reachable: true, color: "#FFC27A", canColor: true, canWhite: true }]);
  await k.listi();
  assert.equal(leitir.length, 1);
  assert.ok(!readFileSync(join(mappa, "stadir.json"), "utf8").includes(LYKILL));
});
test("báðir borðarnir fá sömu skipun, á því sniði sem þeir nota, og verða eins", async (t) => {
  const { a, b, k } = await heimili(t);
  await k.listi();
  await k.stilla("aaa1", { on: true, bri: 1 });
  await k.stilla("aaa1", { on: true, bri: 20, white: "warm" });
  await k.stilla("aaa1", { on: false });
  await k.stilla("aaa1", { on: true, color: "#ff0000" });
  await k.stilla("aaa1", { on: true, bri: 50 });
  const s = a.skipanir.map((x) => (x[61] ? { ...x, 61: malning(x[61]) } : x));
  assert.deepEqual(s, [
    { 20: true, 21: "white", 61: [0, 0, 0, 20, 0, 0, 10, 0, 24] }, // tónninn heldur sér
    { 20: true, 21: "white", 61: [0, 0, 0, 20, 0, 0, 200, 0, 0] },
    { 20: false },
    { 20: true, 21: "colour", 61: [0, 2, 0, 20, 0, 0, 0, 3, 232, 0, 200] }, // birtan heldur sér
    { 20: true, 21: "colour", 61: [0, 2, 0, 20, 0, 0, 0, 3, 232, 1, 244] }, // og svo liturinn
  ]);
  assert.deepEqual(b.skipanir, a.skipanir);
  const l = await k.listi();
  assert.deepEqual(l.map((x) => [x.color, x.bri]), [["#ff0000", 50]]);
});
test("logi annar borðinn logar ljósið, og birtan er hans", async (t) => {
  const { a, k } = await heimili(t); a.dps[20] = false;
  const [l] = await k.listi();
  assert.deepEqual([l.on, l.bri], [true, 100]);
});
test("detti annar út virkar hinn áfram, síðan tefst ekki og hann kemur sjálfur aftur, líka á nýrri tölu", async (t) => {
  const h = await heimili(t), { a, b, k } = h;
  await k.listi();
  const a2 = await gervitaeki(t, { dps: { ...HVITT }, lykill: LYKILL });
  await a.slokkva();
  let [l] = await k.listi();
  assert.deepEqual([l.id, l.reachable, l.bri], ["aaa1", true, 100], "auðkennið heldur sér, annars týndist staðurinn á teikningunni");
  const t0 = performance.now(), tengingar = a.tengingar;
  await k.listi();
  assert.ok(performance.now() - t0 < 200); assert.equal(a.tengingar, tengingar, "ekki reynt aftur strax");
  await k.stilla("aaa1", { on: false });
  assert.deepEqual(b.skipanir, [{ 20: false }]);
  h.finnast([`127.0.0.1:${a2.gatt}`, `127.0.0.1:${b.gatt}`]); h.lida(11 * 60_000);
  await k.listi(); await k.leitad();
  await k.stilla("aaa1", { on: true });
  assert.deepEqual([a2.skipanir, a2.tengingar], [[{ 20: true }], 1]);
});
test("detti báðir út sést það á síðunni og skipun mistekst", async (t) => {
  const { a, b, k } = await heimili(t);
  await k.listi(); await a.slokkva(); await b.slokkva();
  const [l] = await k.listi();
  assert.deepEqual([l.reachable, l.bri], [false, 3], "síðasta þekkta staða");
  await assert.rejects(k.stilla("aaa1", { on: false }));
});
test("dauður borði tefur hvorki lestur né skipun, heldur er reyndur til hliðar", async (t) => {
  const h = await heimili(t, { frestur: 400 }), { a, b, k } = h;
  await k.listi(); a.hegdun.thegir = true; await k.listi(); // tekur við tengingu en svarar ekki, eins og borði úr sambandi
  for (const n of [1, 2]) {
    h.lida(31_000);
    const t0 = performance.now();
    await k.listi(); await k.stilla("aaa1", { on: n === 1 });
    assert.ok(performance.now() - t0 < 750, // mest hálf sekúnda á hálfrar mínútu fresti
       `${Math.round(performance.now() - t0)} ms`);
  }
  assert.deepEqual(b.skipanir, [{ 20: true }, { 20: false }]);
  a.hegdun.thegir = false;
  for (let i = 0; i < 100 && a.skipanir.length === 0; i++) { h.lida(31_000); await k.listi(); await new Promise((r) => setTimeout(r, 20)); await k.stilla("aaa1", { on: true }); }
  assert.ok(a.skipanir.length, "kemur aftur þegar hann svarar");
});
test("borði sem datt út og er kominn aftur er með í fyrstu ýtingu", async (t) => {
  const h = await heimili(t, { frestur: 300 }), { a, b, k } = h;
  await k.listi(); a.hegdun.thegir = b.hegdun.thegir = true; await k.listi();
  a.hegdun.thegir = b.hegdun.thegir = false; h.lida(8 * 3600_000); // enginn notaði ljósin í átta tíma
  const [l] = await k.listi();
  assert.equal(l.reachable, true);
  await k.stilla(l.id, { on: true, bri: 1 });
  assert.deepEqual([a.skipanir.length, b.skipanir.length], [1, 1]);
});
test("borði sem var ekki í sambandi við fyrstu leit finnst síðar", async (t) => {
  const h = await heimili(t), { a, b, k } = h;
  h.finnast([`127.0.0.1:${a.gatt}`]); await k.listi(); await k.leitad();
  h.finnast([`127.0.0.1:${a.gatt}`, `127.0.0.1:${b.gatt}`]); h.lida(11 * 60_000); await k.listi(); await k.leitad();
  await k.stilla("aaa1", { on: false });
  assert.deepEqual([a.skipanir.length, b.skipanir.length], [1, 1]);
});
test("röng lyklaskrá eða staðaskrá fellir ekkert", async (t) => {
  for (const x of ['{"taeki":[]}', "null", "[null, 7]", '[{"id":"a"']) {
    const mappa = mkdtempSync(join(tmpdir(), "luminus-")); writeFileSync(join(mappa, "lyklar.json"), x);
    assert.equal(luminusKerfi(mappa).tengt(), false, x);
  }
  const { k, mappa } = await heimili(t); writeFileSync(join(mappa, "stadir.json"), "null");
  assert.equal((await k.listi()).length, 1);
});
test("finnist enginn borði er það villa en ekki tómur listi", async (t) => {
  const h = await heimili(t); h.finnast([]);
  await assert.rejects(h.k.listi(), /enginn borði/);
  await assert.rejects(h.k.listi(), /enginn borði/); assert.equal(h.leitir.length, 1, "netið er ekki skannað í hverjum lestri");
  h.finnast([`127.0.0.1:${h.b.gatt}`]); h.lida(61_000);
  assert.deepEqual((await h.k.listi()).map((x) => [x.id, x.reachable]), [["aaa1", true]]);
});
test("óþekkt auðkenni er villa og ekkert er sent", async (t) => {
  const { a, k } = await heimili(t); await k.listi();
  await assert.rejects(k.stilla("zzz", { on: true }), /fannst ekki/); assert.equal(a.skipanir.length, 0);
});
