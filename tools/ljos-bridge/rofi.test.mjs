import { test } from "node:test";
import assert from "node:assert/strict";
import { rofi } from "./rofi.mjs";
import { SJALFGEFINN_ROFI } from "../../apps/slokkvitaeki/app/ljos/stemning.ts";

const L = (id, x = {}) => ({ id, name: id, room: null, on: true, bri: 50, reachable: true, color: "#FFC27A", canColor: false, canWhite: true, ...x });
const TONN = { candle: "#FFB35C", warm: "#FFC27A", neutral: "#FFE2B8", cool: "#EEF3FF" };
function kerfi(forskeyti, ljos, { tof = 0, bilud = false } = {}) {
  const sent = [];
  return { heiti: forskeyti, forskeyti, tengt: () => true, sent, ljos, lesid: 0,
    async listi() { this.lesid++; if (bilud) throw new Error("svarar ekki"); return ljos.map((l) => ({ ...l })); },
    async stilla(id, b) { sent.push([id, b]); await new Promise((r) => setTimeout(r, tof)); const l = ljos.find((x) => x.id === id); Object.assign(l, { on: b.on ?? l.on, bri: b.bri ?? l.bri, color: b.color ?? TONN[b.white] ?? l.color }); } };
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
  for (let n = 0; n < 100 && i.ljos[0].on; n++) await new Promise((x) => setTimeout(x, 10));
  await new Promise((x) => setTimeout(x, 100));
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
  const thar = async (x) => { for (let n = 0; n < 300 && !x(); n++) await bid(10); }; await r.takki(1); await thar(() => i.lesid >= 3);
  i.ljos[0].bri = 1; // dimmað með IKEA-fjarstýringu eftir fyrstu athugun
  await thar(() => i.sent.filter(([id]) => id === "lata").length >= 3); await bid(200);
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
  await r.takki(1);
  for (let n = 0; n < 100 && i.ljos[0].bri !== 100; n++) await new Promise((x) => setTimeout(x, 10));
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
const bid = (ms) => new Promise((x) => setTimeout(x, ms)), skraMed = (x) => ({ lesa: () => ({ stemningar: [], rofi: SJALFGEFINN_ROFI, nofn: {}, ...x }) });
const BIO = { id: "s:bio", nafn: "Bíó", ljos: { "i:a": { on: true, bri: 7, white: "warm" }, "h:1": { on: false }, "i:d": { on: true, bri: 9, white: "warm" } } };
test("eigin stemning á takka: aðeins ljósin sem eru í henni breytast", async () => {
  const { i, h, l } = heimili(), r = rofi([i, h, l], { bil: 5, skra: skraMed({ stemningar: [BIO], rofi: { takkar: { ...SJALFGEFINN_ROFI.takkar, 1: "s:bio" }, hringur: null } }) });
  await r.takki(1);
  assert.deepEqual([ids(i), ids(h), ids(l)], ["a,d", "1", ""]);
  assert.deepEqual(i.sent.find(([id]) => id === "d")[1], { on: true, bri: 9 }, "pera án hvíts tóns fær hann ekki");
  await r.takki(2); assert.equal(i.ljos[0].bri, 20, "hinir takkarnir standa");
});
test("stemning af síðunni fer sömu leið og takkarnir, og óþekkt stemning gerir ekkert", async () => {
  const { i, r } = heimili();
  assert.equal(await r.stemning("kosy"), true); assert.equal(i.ljos[0].bri, 40);
  i.sent.length = 0; assert.equal(await r.stemning("s:ekki-til"), false); assert.equal(i.sent.length, 0);
});
test("skrá sem er ólæsileg eða vísar í eydda stemningu: takkinn gerir það sem hann gerði upphaflega", async () => {
  for (const skra of [{ lesa() { throw new Error("skemmd"); } }, skraMed({ rofi: { takkar: { ...SJALFGEFINN_ROFI.takkar, 2: "s:eydd" }, hringur: null } })]) {
    const { i, h, l } = heimili(), r = rofi([i, h, l], { bil: 5, skra }); await r.takki(2); assert.equal(i.ljos[0].bri, 20);
  }
});
test("hringurinn dimmar aðeins ljósin sem eru valin á hann", async () => {
  const { i, h, l } = heimili(), r = rofi([i, h, l], { bil: 5, skra: skraMed({ rofi: { ...SJALFGEFINN_ROFI, hringur: { heiti: "Eldhús", ids: ["l:x", "i:d"] } } }) });
  await r.snua(-200);
  assert.deepEqual([ids(i), ids(h), ids(l)], ["d", "", "x"]);
});

// Partý: litaljós skipta um lit og herbergin bylgjast. `hradi` styttir biðina í prófunum.
const veisla = (x) => { const i = kerfi("i:", [L("a", { room: "Stofa", bri: 33 }), L("b", { room: "Stofa", bri: 33 }), L("c", { room: "Eldhús", on: false }), L("d", { room: "Eldhús", on: false })]), l = kerfi("l:", [L("x", { canColor: true, bri: 53 })]), f = l.stilla.bind(l); l.litir = []; l.stilla = async (id, b) => { if (b.color) { l.litir.push(b.color); l.ljos[0].color = b.color; } else if (b.white) l.ljos[0].color = "#FFC27A"; return f(id, b); }; return { i, l, r: rofi([i, l], { bil: 5, eftirlit: 20, hradi: 50, ...x }) }; };
test("partý: litaljósin skipta um lit, perurnar fá aldrei lit, og allt fer til baka þegar það er stoppað", async () => {
  const { i, l, r } = veisla();
  assert.equal(await r.stemning("party"), true); assert.equal(r.hreyfing(), "party");
  await bid(400);
  assert.ok(new Set(l.litir).size >= 3, `${l.litir.length} litir`); assert.ok(l.litir.every((c, n) => c !== l.litir[n - 1]), "aldrei sami litur tvisvar í röð");
  assert.ok(i.sent.every(([, b]) => !b.color)); assert.ok(new Set(i.sent.map(([id]) => id)).size === 4, "öll herbergin eru með");
  await r.stoppa(); assert.equal(r.hreyfing(), null);
  await bid(60); const n = i.sent.length + l.sent.length; await bid(200);
  assert.equal(i.sent.length + l.sent.length, n, "ekkert sent eftir að það er stoppað");
  assert.deepEqual(i.ljos.map((x) => x.on && x.bri), [33, 33, false, false]); assert.deepEqual([l.ljos[0].bri, l.ljos[0].color], [53, "#FFC27A"]);
});
test("takki, hringur og skipun af síðunni stoppa partýið, og það truflar ekki það sem kemur á eftir", async () => {
  for (const f of [(r) => r.takki(4), (r) => r.stemning("slokkva"), async (r) => { r.handvirkt("i:a"); await r.takki(4); }, async (r) => { await r.snua(-20); await r.takki(4); }]) {
    const { i, l, r } = veisla(); await r.stemning("party"); await bid(80);
    await f(r); assert.equal(r.hreyfing(), null); await bid(150);
    assert.ok([...i.ljos, ...l.ljos].every((x) => !x.on), JSON.stringify(i.ljos.map((x) => x.on)));
  }
});
test("sami takki aftur stoppar partýið, og annað partý tekur við án þess að gleyma hvernig ljósin voru", async () => {
  const { i, r } = veisla({ skra: skraMed({ rofi: { takkar: { ...SJALFGEFINN_ROFI.takkar, 2: "party" }, hringur: null } }) });
  await r.takki(2); assert.equal(r.hreyfing(), "party"); await bid(80);
  await r.stemning("kerti"); assert.equal(r.hreyfing(), "kerti"); await bid(80);
  await r.takki(2); assert.equal(r.hreyfing(), "party"); await r.takki(2); assert.equal(r.hreyfing(), null);
  assert.deepEqual(i.ljos.map((x) => x.on && x.bri), [33, 33, false, false]);
});
test("partý hættir sjálft eftir þrjá tíma og skilar ljósunum", async () => {
  let t = 1e6; const { i, r } = veisla({ nuna: () => t }); await r.stemning("litir"); await bid(60); t += 3 * 3600_000 + 1;
  for (let n = 0; n < 200 && r.hreyfing(); n++) await bid(10);
  await bid(60); assert.equal(r.hreyfing(), null); assert.equal(i.ljos[0].bri, 33);
});
test("kerfi sem svarar hægt eða ekki stíflar ekki partýið, og skipanir hlaðast ekki upp", async () => {
  const { i, l, r } = veisla(); let opnar = 0, mest = 0; i.stillaMorg = async () => { mest = Math.max(mest, ++opnar); await bid(150); opnar--; throw new Error("svarar ekki"); };
  await r.stemning("party"); await bid(500); assert.ok(l.litir.length > 4, `${l.litir.length}`); assert.equal(mest, 1); await r.stoppa();
});
test("litirnir skipta aldrei svo hratt að það blikki: í mesta lagi tvisvar á sekúndu", async () => {
  const { HREYFINGAR } = await import("./party.mjs");
  for (const [id, h] of Object.entries(HREYFINGAR)) assert.ok(h.litir.bil >= 500 && h.perur.bil >= 1000, id);
});
test("síðan sér birtuna sem var beðið um strax, og raunstöðuna um leið og peran hefur svarað", async () => {
  const { i, r } = heimili(); r.handvirkt("i:a", { on: true, bri: 80 });
  const l = (x) => ({ ...L("i:a"), ...x });
  assert.equal(r.yfir(l({ bri: 50 })).bri, 80); assert.equal(r.yfir(l({ bri: 79 })).bri, 79);
  assert.equal(r.yfir(l({ on: false, bri: 79 })).on, false, "slökkt með fjarstýringu á eftir");
  r.handvirkt("i:a", { on: false }); assert.deepEqual([r.yfir(l({ bri: 50 })).on, r.yfir(l({ bri: 50 })).bri], [false, 50]);
  r.handvirkt("i:a"); assert.equal(r.yfir(l({})).on, true);
  await r.takki(2); assert.deepEqual(Object.keys(await r.nuverandi()).sort(), ["h:1", "i:a", "i:b", "i:d", "l:x", "l:y"]); assert.deepEqual((await r.nuverandi())["i:a"], { on: true, bri: 20, white: "warm" });
});
test("breytt innbyggð stemning gildir á takkanum, og ljós sem hún nefnir ekki fer eftir þeirri upphaflegu", async () => {
  const { i, h, l } = heimili(), r = rofi([i, h, l], { bil: 5, skra: skraMed({ stemningar: [{ id: "kvold", nafn: "Kvöld", ljos: { "i:a": { on: true, bri: 3, white: "warm" }, "i:b": { on: false } } }] }) });
  await r.takki(2);
  assert.deepEqual([i.ljos.find((x) => x.id === "a").bri, i.ljos.find((x) => x.id === "b").on, i.ljos.find((x) => x.id === "d").bri], [3, false, 20]);
});
test("stemning sem er vistuð strax eftir að ljós er stillt man bæði birtuna og tóninn", async () => {
  const { r } = heimili(); r.handvirkt("i:a", { bri: 7, on: true }); r.handvirkt("i:a", { white: "candle", on: true });
  assert.deepEqual((await r.nuverandi())["i:a"], { on: true, bri: 7, white: "candle" });
  assert.equal((await r.innihald("kvold"))["i:a"].bri, 20); assert.equal(await r.innihald("s:ekki-til"), null);
});
const stada = (k) => k.ljos.map((x) => [x.on, x.bri, x.color]);
test("eftir partý eru ljósin nákvæmlega eins og áður, líka birta og tónn þeirra sem voru slökkt", async () => {
  for (const haetta of [(r) => r.stoppa(), (r) => r.stemning("slokkva"), (r) => r.takki(4)]) {
    const { i, l, r } = veisla(); Object.assign(i.ljos[2], { bri: 15 }); Object.assign(l.ljos[0], { on: false, bri: 40, color: "#FFC27A" });
    const fyrir = [...stada(i), ...stada(l)]; await r.stemning("party"); await bid(80); await haetta(r); await bid(60);
    assert.deepEqual([...stada(i), ...stada(l)].map((x) => x.slice(1)), fyrir.map((x) => x.slice(1)), "næst þegar kveikt er á þeim"); assert.ok(!i.ljos[2].on && !l.ljos[0].on);
  }
});
test("svari stöðin ekki þegar partýið er stoppað er sagt frá því, og næsta tilraun skilar ljósunum", async () => {
  const { i, l, r } = veisla(), fyrir = [...stada(i), ...stada(l)], listi = i.listi; await r.stemning("party"); await bid(80);
  i.listi = async () => { throw new Error("svarar ekki"); };
  assert.equal(await r.stoppa(), null); assert.equal(r.hreyfing(), "party", "enn hægt að stoppa"); const n = l.litir.length; await bid(80); assert.equal(l.litir.length, n, "hreyfingin er hætt");
  i.listi = listi; assert.equal(await r.stoppa(), true); assert.equal(r.hreyfing(), null); await bid(60); assert.deepEqual([...stada(i), ...stada(l)], fyrir);
});
test("kerfi sem er dottið út fyrir fullt og allt heldur ekki partýinu opnu", async () => {
  const { i, l, r } = veisla(); await r.stemning("party"); await bid(40); l.listi = async () => { throw new Error("straumlaust"); };
  await r.stoppa(); assert.equal(await r.stoppa(), true); assert.equal(r.hreyfing(), null); assert.equal(i.ljos[0].bri, 33);
});
test("eitt ljós stillt á síðunni í miðju partýi: hin fara í fyrra horf og stillta ljósið fær sitt", async () => {
  const { i, l, r } = veisla(), fyrir = stada(i); await r.stemning("party"); await bid(80);
  await Promise.all(["a", "c"].map(async (id) => { const b = { on: true, bri: 80 }; await r.handvirkt(`i:${id}`, b); await i.stilla(id, b); }));
  await bid(150); assert.deepEqual(stada(i), [[true, 80, fyrir[0][2]], fyrir[1], [true, 80, fyrir[2][2]], fyrir[3]]); assert.deepEqual(stada(l), [[true, 53, "#FFC27A"]]);
});
test("partý strax á eftir stemningu man tóninn þó peran sé ekki búin að segja frá honum", async () => {
  const { i, r } = veisla(); for (const x of i.ljos) x.color = TONN.cool; const gamalt = i.ljos.map((x) => ({ ...x })); i.listi = async () => gamalt.map((x) => ({ ...x }));
  await r.takki(2); await r.stemning("kerti"); await r.stoppa(); await bid(60);
  assert.ok(i.ljos.every((x) => x.color === TONN.warm && x.bri === 20), JSON.stringify(stada(i)));
});
test("hringnum snúið í partýi: ljósin fara í fyrra horf og dimmast þaðan", async () => {
  const { i, l, r } = veisla(); await r.stemning("party"); await bid(80); await r.snua(-100); await bid(60);
  assert.equal(r.hreyfing(), null); assert.deepEqual([i.ljos[0].bri, l.ljos[0].bri, l.ljos[0].color, i.ljos[2].on], [23, 43, "#FFC27A", false]);
});
test("stemning sem ekkert ljós tekur við segir frá því, og síðan sýnir raunstöðuna", async () => {
  const { i, h, l, r } = heimili(); for (const k of [i, h, l]) k.stilla = async () => { throw new Error("hafnað"); };
  assert.equal(await r.stemning("kosy"), null); assert.equal(r.yfir({ ...L("i:a") }).bri, 50);
  const { i: a, h: b, l: c, r: q } = heimili(); b.stilla = c.stilla = i.stilla; a.stillaMorg = async () => { throw Object.assign(new Error("1 af 20"), { hluti: true }); };
  assert.equal(await q.stemning("kosy"), true, "ein pera sem klikkar er ekki allt húsið");
  const { i: x, h: y, l: z, r: t } = heimili(); for (const k of [x, y, z]) k.listi = async () => { throw new Error("svarar ekki"); }; assert.equal(await t.stemning("kosy"), null);
});
test("ljós sem er stillt um leið og stemning er að kvikna heldur því sem var beðið um", async () => {
  const { i, r } = heimili({ tof: 30 }), p = r.stemning("kosy"); await bid(5);
  await r.handvirkt("i:a", { bri: 80 }); await i.stilla("a", { bri: 80 }); await p; await bid(80); assert.equal(i.ljos[0].bri, 80);
});
test("partýskipun sem er enn á leiðinni þegar er stoppað hættir við það sem eftir er", async () => {
  const { i, r } = veisla(); let haett; i.stillaMorg = async (par, h) => { haett ??= h; }; await r.stemning("party"); assert.equal(haett(), false); await r.stoppa(); assert.equal(haett(), true);
});
// Upphafsstaðan gleymist ekki fyrr en ljósin hafa fengið hana, hvað sem kemur á milli.
const daud = (k) => { const f = k.listi; k.listi = async () => { throw new Error("svarar ekki"); }; return () => { k.listi = f; }; };
test("annað partý eða sami takki á meðan verið er að skila ljósunum tapar ekki hvernig þau voru", async () => {
  for (const [a, b] of [["kerti", 15], ["party", 15], ["kerti", 45]]) {
    const { i, l, r } = veisla(), fyrir = [...stada(i), ...stada(l)]; await r.stemning("party"); await bid(80);
    void r.stoppa(); await bid(b); await r.stemning(a); assert.equal(r.hreyfing(), a); await bid(60); await r.stoppa(); await bid(60); assert.deepEqual([...stada(i), ...stada(l)], fyrir, `${a} eftir ${b} ms`);
  }
});
test("slökkt úr partýi þegar stöðin svarar ekki: næsta tilraun skilur ljósin samt ekki eftir í partýbirtu", async () => {
  const { i, l, r } = veisla(), fyrir = [...stada(i), ...stada(l)]; await r.stemning("party"); await bid(80);
  const lifna = [daud(i), daud(l)]; assert.equal(await r.stemning("slokkva"), null); for (const f of lifna) f();
  await r.stemning("slokkva"); await bid(60); assert.deepEqual([...stada(i), ...stada(l)], fyrir.map(([, ...x]) => [false, ...x]));
});
test("nýtt partý sem kemst ekki af stað tekur ekki „Stoppa“ af því gamla", async () => {
  const { i, l, r } = veisla(), fyrir = [...stada(i), ...stada(l)]; await r.stemning("party"); await bid(80);
  const lifna = [daud(i), daud(l)]; assert.equal(await r.stemning("kerti"), null); assert.equal(r.hreyfing(), "party"); for (const f of lifna) f();
  assert.equal(await r.stoppa(), true); await bid(60); assert.deepEqual([...stada(i), ...stada(l)], fyrir);
});
test("slökkt tvisvar í röð úr partýi: ljósin muna samt sína birtu og tón", async () => {
  // Stöðin fær kveikju, tón og birtu hvert í sínu skeyti og hættir á milli ef önnur ýting tekur við, eins og í ikea.mjs.
  for (const ms of [5, 20, 35, 50, 70]) { const { i, l, r } = veisla(), fyrir = [...stada(i), ...stada(l)], f = i.stilla.bind(i); i.stillaMorg = async (par, haett) => { for (const k of ["on", "white", "bri"]) { await bid(10); if (haett()) return; for (const [id, b] of par) if (b[k] !== undefined) await f(id, { [k]: b[k] }); } }; await r.stemning("party"); await bid(80); void r.takki(4); await bid(ms); await r.takki(4); await bid(60); assert.deepEqual([...stada(i), ...stada(l)], fyrir.map(([, ...x]) => [false, ...x]), `${ms} ms`); }
});
test("eigin stemning með fáum ljósum úr partýi: hin ljósin fara í fyrra horf en standa ekki eftir í partýlit", async () => {
  const { i, l, r } = veisla({ skra: skraMed({ stemningar: [{ id: "s:bio", nafn: "Bíó", ljos: { "i:c": { on: true, bri: 5, white: "candle" } } }] }) }), fyrir = stada(i); await r.stemning("party"); await bid(80);
  await r.stemning("s:bio"); await bid(60); assert.deepEqual(stada(i), [fyrir[0], fyrir[1], [true, 5, TONN.candle], fyrir[3]]); assert.deepEqual(stada(l), [[true, 53, "#FFC27A"]]);
});
test("gömul upphafsstaða sem náðist aldrei að skila tekur ekki við af nýrri", async () => {
  let t = 1e6; const { i, l, r } = veisla({ nuna: () => t }); await r.stemning("party"); await bid(80); const lifna = [daud(i), daud(l)]; await r.stemning("slokkva"); for (const f of lifna) f();
  t += 61_000; for (const x of i.ljos) Object.assign(x, { on: true, bri: 66, color: TONN.warm }); await r.stemning("kerti"); await bid(60); await r.stoppa(); await bid(60); assert.deepEqual(i.ljos.map((x) => x.bri), [66, 66, 66, 66]);
});
test("staðan núna er ekki lesin fyrr en ljósunum hefur verið skilað", async () => {
  const { r } = veisla(); await r.stemning("party"); await bid(80); void r.stoppa(); await bid(5);
  assert.deepEqual(Object.entries(await r.nuverandi()).map(([, b]) => b.on && b.bri), [33, 33, false, false, 53]);
});
test("ljós stillt á síðunni bíður eftir að partýinu sé skilað þó stöðin sé sein", async () => {
  const { i, r } = veisla(); await r.stemning("party"); await bid(60); const f = i.stilla.bind(i); i.stilla = async (id, b) => { if (b.on === false) await bid(5300); return f(id, b); };
  await r.handvirkt("i:c", { on: true, bri: 80 }); await f("c", { on: true, bri: 80 }); await bid(700); assert.deepEqual([i.ljos[2].on, i.ljos[2].bri], [true, 80]);
});
test("ljós stillt tvisvar í miðju partýi: seinni stillingin gildir", async () => {
  const { i, r } = veisla(), stilla = async (b) => { await r.handvirkt("i:a", b); await i.stilla("a", b); }; await r.stemning("party"); await bid(80);
  const f = stilla({ on: true, bri: 30 }); await bid(10); await Promise.all([f, stilla({ on: true, bri: 70 })]); assert.equal(i.ljos[0].bri, 70);
});
test("partý sem tókst ekki að stoppa til fulls hverfur eftir mínútu og hreyfir ekki við ljósunum síðar", async () => {
  let t = 1e6; const { i, l, r } = veisla({ nuna: () => t }); await r.stemning("party"); await bid(80); const lifna = daud(l); assert.equal(await r.stoppa(), null); assert.equal(r.hreyfing(), "party"); lifna(); await bid(100); // eftirlitið eftir „Stoppa“ er búið
  t += 61_000; assert.equal(r.hreyfing(), null); Object.assign(i.ljos[2], { on: true, bri: 50 }); const n = i.sent.length; await r.handvirkt("i:a", { on: true, bri: 80 }); await bid(80); assert.equal(i.sent.length, n); assert.equal(i.ljos[2].on, true);
});
test("kerfi sem datt út í partýi: ljósin sem fengu nýja stemningu fara ekki aftur í gamalt horf", async () => {
  const { i, l, r } = veisla({ skra: skraMed({ stemningar: [{ id: "s:bio", nafn: "Bíó", ljos: { "i:a": { on: true, bri: 5 } } }] }) }); await r.stemning("party"); await bid(80); const lifna = daud(l);
  await r.stemning("bjart"); await bid(60); await r.stemning("s:bio"); await bid(60); assert.deepEqual(i.ljos.map((x) => x.on && x.bri), [5, 100, 100, 100]); lifna(); await r.stemning("s:bio"); await bid(60); assert.deepEqual(stada(l), [[true, 53, "#FFC27A"]], "borðinn fær sitt þegar hann svarar");
});
