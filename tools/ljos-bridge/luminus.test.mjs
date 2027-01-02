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
test("borðarnir finnast sjálfir á netinu, hvor með sínum lykli, og þekkjast í sundur þó þeir heiti það sama", async (t) => {
  const { k, mappa, leitir } = await heimili(t);
  assert.equal(k.tengt(), true);
  const l = await k.listi();
  assert.deepEqual(l.map((x) => [x.id, x.name, x.room, x.on, x.bri, x.reachable, x.canColor, x.canWhite]), [["aaa1", "Ljósaborði 1", "Eldhús", true, 3, true, true, true], ["bbb2", "Ljósaborði 2", "Eldhús", true, 100, true, true, true]]);
  assert.deepEqual(l.map((x) => x.color), ["#FFC27A", "#EEF3FF"], "hlýtt og kalt hvítt");
  await k.listi();
  assert.equal(leitir.length, 1);
  assert.ok(!readFileSync(join(mappa, "stadir.json"), "utf8").includes(LYKILL));
});
test("birta, hvítur tónn og litur fara sem ein skipun á því sniði sem borðinn notar", async (t) => {
  const { a, k } = await heimili(t);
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
    { 20: true, 21: "colour", 61: [0, 1, 0, 20, 0, 0, 0, 3, 232, 0, 200] }, // birtan heldur sér
    { 20: true, 21: "colour", 61: [0, 1, 0, 20, 0, 0, 0, 3, 232, 1, 244] }, // og svo liturinn
  ]);
  const [l] = await k.listi();
  assert.deepEqual([l.color, l.bri], ["#ff0000", 50]);
});
test("borði sem dettur út tefur ekki síðuna og kemur sjálfur aftur, líka á nýrri tölu", async (t) => {
  const h = await heimili(t), { a, b, k } = h;
  await k.listi();
  const b2 = await gervitaeki(t, { dps: { ...HVITT }, lykill: "ffffffffffffffff" });
  await b.slokkva();
  let l = await k.listi();
  assert.deepEqual(l.map((x) => x.reachable), [true, false]);
  assert.equal(l[1].bri, 100, "síðasta þekkta staða");
  const t0 = performance.now(), tengingar = b.tengingar;
  l = await k.listi();
  assert.ok(performance.now() - t0 < 100); assert.equal(b.tengingar, tengingar, "ekki reynt aftur strax");
  await assert.rejects(k.stilla("bbb2", { on: false }));
  h.finnast([`127.0.0.1:${a.gatt}`, `127.0.0.1:${b2.gatt}`]); h.lida(11 * 60_000);
  await k.listi(); await k.leitad();
  assert.deepEqual((await k.listi()).map((x) => x.reachable), [true, true]);
  assert.equal(b2.tengingar, 1);
});
test("finnist enginn borði er það villa en ekki tómur listi", async (t) => {
  const h = await heimili(t); h.finnast([]);
  await assert.rejects(h.k.listi(), /enginn borði/);
  await assert.rejects(h.k.listi(), /enginn borði/); assert.equal(h.leitir.length, 1, "netið er ekki skannað í hverjum lestri");
  h.finnast([`127.0.0.1:${h.b.gatt}`]); h.lida(61_000);
  assert.deepEqual((await h.k.listi()).map((x) => x.name), ["Ljósaborði 2"], "númerið fylgir borðanum");
});
test("óþekkt auðkenni er villa og ekkert er sent", async (t) => {
  const { a, k } = await heimili(t); await k.listi();
  await assert.rejects(k.stilla("zzz", { on: true }), /fannst ekki/); assert.equal(a.skipanir.length, 0);
});
