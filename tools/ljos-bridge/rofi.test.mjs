import { test } from "node:test";
import assert from "node:assert/strict";
import { rofi } from "./rofi.mjs";

const L = (id, x = {}) => ({ id, name: id, room: null, on: true, bri: 50, reachable: true, color: "#FFC27A", canColor: false, canWhite: true, ...x });
function kerfi(forskeyti, ljos, { tof = 0, bilud = false } = {}) {
  const sent = [];
  return { heiti: forskeyti, forskeyti, tengt: () => true, sent, ljos, lesid: 0,
    async listi() { this.lesid++; if (bilud) throw new Error("svarar ekki"); return ljos.map((l) => ({ ...l })); },
    async stilla(id, b) { sent.push([id, b]); await new Promise((r) => setTimeout(r, tof)); const l = ljos.find((x) => x.id === id); Object.assign(l, { on: b.on ?? l.on, bri: b.bri ?? l.bri }); } };
}
const heimili = (x) => { const i = kerfi("i:", [L("a"), L("b", { on: false }), L("c", { reachable: false }), L("d", { canWhite: false })], x), h = kerfi("h:", [L("1")]), l = kerfi("l:", [L("x"), L("y", { on: false })]); return { i, h, l, r: rofi([i, h, l], { bil: 5 }) }; };
const ids = (k) => k.sent.map(([id]) => id).sort().join();

test("takki 1 og 2 kveikja á öllu sem næst í, í öllum kerfum, með réttri birtu og tóni", async () => {
  for (const [n, bri, white] of [[1, 100, "neutral"], [2, 20, "warm"]]) {
    const { i, h, l, r } = heimili();
    await r.takki(n);
    assert.deepEqual([ids(i), ids(h), ids(l)], ["a,b,d", "1", "x,y"]);
    assert.deepEqual(i.sent.find(([id]) => id === "b")[1], { on: true, bri, white });
    assert.deepEqual(i.sent.find(([id]) => id === "d")[1], { on: true, bri }, "pera án hvíts tóns fær hann ekki");
  }
});
test("takki 3: aðeins ljósaborðarnir loga, á 1%, og þeir kvikna áður en hitt slokknar", async () => {
  const { i, h, l, r } = heimili({ tof: 5 }), rod = [];
  for (const k of [i, h, l]) { const f = k.stilla.bind(k); k.stilla = (id, b) => { rod.push(k.forskeyti); return f(id, b); }; }
  await r.takki(3);
  assert.deepEqual(l.sent.map(([, b]) => b), [{ on: true, bri: 1, white: "warm" }, { on: true, bri: 1, white: "warm" }]);
  assert.deepEqual([ids(i), ids(h)], ["a,b,d", "1"]);
  assert.ok(i.sent.every(([, b]) => b.on === false));
  assert.ok(rod.lastIndexOf("l:") < rod.indexOf("i:"));
});
test("takki 4 slekkur á öllu sem logar, og óþekktur takki gerir ekkert", async () => {
  const { i, h, l, r } = heimili();
  await r.takki(9); assert.equal(i.sent.length, 0);
  await r.takki(4);
  assert.deepEqual([ids(i), ids(h), ids(l)], ["a,b,d", "1", "x,y"]);
});
test("kerfi sem svarar ekki stöðvar ekki hin", async () => {
  const { h, l, r } = heimili({ bilud: true });
  await r.takki(4);
  assert.deepEqual([ids(h), ids(l)], ["1", "x,y"]);
});
test("sé ýtt þrisvar hratt gildir fyrsti og síðasti takkinn, ekki allt þar á milli", async () => {
  const { h, r } = heimili({ tof: 20 });
  const a = r.takki(1); await new Promise((x) => setTimeout(x, 5)); r.takki(3); await r.takki(2); await a;
  assert.deepEqual(h.sent.map(([, b]) => b.bri), [100, 20]);
});
test("snúningur breytir aðeins ljósum sem loga, hverju miðað við sína birtu, og fer aldrei út fyrir 1 til 100", async () => {
  const { i, h, l, r } = heimili(); i.ljos[0].bri = 95; h.ljos[0].bri = 5;
  await r.snua(100);
  assert.deepEqual([i.ljos[0].bri, h.ljos[0].bri, l.ljos[0].bri], [100, 15, 60]);
  assert.ok(!ids(i).includes("b") && !ids(l).includes("y"));
  await r.snua(-1000);
  assert.deepEqual([i.ljos[0].bri, h.ljos[0].bri], [1, 1]);
  assert.ok([...i.ljos, ...h.ljos].filter((x) => x.id !== "b" && x.id !== "c").every((x) => x.on), "snúningur slekkur ekki");
});
test("mörg skeyti í einum snúningi: staðan lesin einu sinni og fá skeyti til ljósanna", async () => {
  const { h, r } = heimili({ tof: 2 });
  await Promise.all(Array.from({ length: 20 }, () => r.snua(15)));
  assert.equal(h.ljos[0].bri, 80); assert.equal(h.lesid, 1); assert.ok(h.sent.length <= 3, `${h.sent.length} skeyti`);
});
test("takki á meðan snúið er: takkinn ræður", async () => {
  const { h, r } = heimili({ tof: 3 });
  const s = r.snua(200); await r.takki(2); await s;
  assert.equal(h.ljos[0].bri, 20);
});
test("kerfi sem kann hópskipanir fær öll sín ljós í einni skipun", async () => {
  const { i, h, r } = heimili(), hopar = []; i.stillaMorg = async (par) => { hopar.push(par.map(([id, b]) => [id, b.bri])); };
  await r.takki(2);
  assert.deepEqual(hopar, [[["a", 20], ["b", 20], ["d", 20]]]);
  assert.deepEqual([ids(i), ids(h)], ["", "1"]);
});
test("snúið strax eftir ýtingu: birtan er talin frá stemningunni, ekki því sem var á undan", async () => {
  const { h, r } = heimili({ tof: 10 }); h.ljos[0].bri = 90;
  const a = r.takki(2); await r.snua(100); await a;
  assert.equal(h.ljos[0].bri, 30);
});
// Mælt á IKEA-perunum 02.01.2027: ný birta sést ekki á stöðinni fyrr en eftir 4 til 5 sekúndur.
test("perurnar segja seint frá birtunni: snúningur eftir ýtingu telur samt frá því sem takkinn setti", async () => {
  const { h, r } = heimili(); h.ljos[0].bri = 90;
  const sein = h.ljos.map((l) => ({ ...l })); h.listi = async () => sein.map((l) => ({ ...l }));
  await r.takki(2); await r.snua(100);
  assert.equal(h.ljos[0].bri, 30);
});
test("ljós sem sleppti skipuninni fær hana aftur, en ljós sem einhver breytti á meðan er látið í friði", async () => {
  const i = kerfi("i:", [L("lata", { bri: 37 }), L("gott", { bri: 37 }), L("breytt", { on: false, bri: 37 })]), r = rofi([i], { bil: 5, eftirlit: 30 });
  const f = i.stilla.bind(i); let sleppt = false;
  i.stilla = async (id, b) => { if (id === "lata" && !sleppt) { sleppt = true; i.sent.push([id, b]); return; } return f(id, b); };
  await r.takki(4);
  i.ljos[2].on = true; // einhver kveikti með IKEA-fjarstýringu
  await new Promise((x) => setTimeout(x, 150));
  assert.deepEqual(i.ljos.map((l) => l.on), [false, false, true]);
  assert.equal(i.sent.filter(([id]) => id === "lata").length, 2);
  assert.equal(i.sent.filter(([id]) => id === "gott").length, 1);
});
test("ný ýting eða snúningur stöðvar eftirlitið", async () => {
  for (const naest of ["takki", "snua"]) {
    const i = kerfi("i:", [L("a")]), r = rofi([i], { bil: 5, eftirlit: 60 });
    i.stilla = async (id, b) => { i.sent.push([id, b]); }; // svarar aldrei
    await r.takki(2); i.sent.length = 0;
    await (naest === "takki" ? r.takki(4) : r.snua(20));
    await new Promise((x) => setTimeout(x, 100));
    assert.ok(i.sent.every(([, b]) => b.bri !== 20), `${naest}: ${JSON.stringify(i.sent)}`);
  }
});
// Kom upp í prófi á raunverulegum ljósum: eftirlitið stillti ljós aftur sem höfðu verið sett til baka í millitíðinni.
test("ljós sem svaraði í fyrstu er ekki elt þó það fari aftur í fyrra horf", async () => {
  const i = kerfi("i:", [L("a", { bri: 1 }), L("lata", { bri: 1 })]), r = rofi([i], { bil: 5, eftirlit: 40 }), f = i.stilla.bind(i);
  i.stilla = async (id, b) => { if (id === "lata") { i.sent.push([id, b]); return; } return f(id, b); };
  await r.takki(1); await new Promise((x) => setTimeout(x, 40));
  i.ljos[0].bri = 1; // dimmað með IKEA-fjarstýringu eftir fyrstu athugun
  await new Promise((x) => setTimeout(x, 300));
  assert.equal(i.ljos[0].bri, 1);
  assert.equal(i.sent.filter(([id]) => id === "lata").length, 3, "sú sem svarar aldrei er reynd tvisvar í viðbót og svo ekki meir");
});
test("ljós sem er stillt á síðunni eftir ýtingu er látið í friði, og hringurinn telur frá því", async () => {
  const i = kerfi("i:", [L("a", { bri: 1 }), L("b", { bri: 1 })]), r = rofi([i], { bil: 5, eftirlit: 40 });
  await r.takki(1);
  r.handvirkt("i:a"); i.ljos[0].bri = 1;
  await new Promise((x) => setTimeout(x, 120));
  assert.equal(i.ljos[0].bri, 1);
  await r.snua(50);
  assert.deepEqual(i.ljos.map((l) => l.bri), [6, 100]);
});
test("ljós sem svaraði og einhver breytti svo strax með fjarstýringu er ekki elt", async () => {
  const i = kerfi("i:", [L("a"), L("b", { bri: 10 })]), r = rofi([i], { bil: 5, eftirlit: 200 });
  await r.takki(4); await new Promise((x) => setTimeout(x, 90));
  i.ljos[0].on = true; // kveikt aftur innan eftirlitstímans
  await new Promise((x) => setTimeout(x, 400));
  assert.equal(i.ljos[0].on, true);
});
test("ýtt ofan í snúning: skipun sem er á leiðinni lendir ekki ofan á stemningunni", async () => {
  const { h, r } = heimili({ tof: 0 }), f = h.stilla.bind(h); let fyrsta = true;
  h.stilla = async (id, b) => { if (fyrsta) { fyrsta = false; await new Promise((x) => setTimeout(x, 40)); } return f(id, b); };
  void r.snua(200); await new Promise((x) => setTimeout(x, 15));
  await r.takki(2); await new Promise((x) => setTimeout(x, 60));
  assert.equal(h.ljos[0].bri, 20);
});
// Mælt í svefnherberginu: pera sem kviknar getur staðnæmst í birtu sem er hvorki sú gamla né sú sem beðið var um.
test("pera sem var slökkt og kviknar í rangri birtu fær skipunina aftur", async () => {
  const i = kerfi("i:", [L("a", { on: false, bri: 37 })]), r = rofi([i], { bil: 5, eftirlit: 40 }), f = i.stilla.bind(i); let fyrsta = true;
  i.stilla = async (id, b) => { await f(id, b); if (fyrsta) { fyrsta = false; i.ljos[0].bri = 50; } };
  await r.takki(1); await new Promise((x) => setTimeout(x, 150));
  assert.equal(i.ljos[0].bri, 100);
});
test("kerfi sem svarar ekki í miðjum snúningi tefur takkana mest um tvær sekúndur", async () => {
  const { i, h, l } = heimili(), r = rofi([i, h, l], { bil: 5, eftirlit: 10 }), f = h.stilla.bind(h); let hangir = true;
  h.stilla = (id, b) => { if (!hangir) return f(id, b); hangir = false; return new Promise((x) => setTimeout(x, 4000)); };
  void r.snua(200); await new Promise((x) => setTimeout(x, 30));
  const t0 = performance.now(); void r.takki(4);
  for (let i = 0; i < 400 && !l.sent.some(([, b]) => b.on === false); i++) await new Promise((x) => setTimeout(x, 10));
  assert.ok(l.sent.some(([, b]) => b.on === false) && performance.now() - t0 < 3000, `${Math.round(performance.now() - t0)} ms`);
});
