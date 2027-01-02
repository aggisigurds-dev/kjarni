import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { einsOgNu, gildStemning, INNBYGGDAR, SJALFGEFINN_ROFI, yfirlit } from "../../apps/slokkvitaeki/app/ljos/stemning.ts";
import { hvitLitur } from "./sameiginlegt.mjs";
import { stemningaskra } from "./stemningaskra.mjs";

const ny = () => join(mkdtempSync(join(tmpdir(), "stemn-")), "stemningar.json"), A = { id: "s:a", nafn: "Bíó", ljos: { "i:1": { on: true, bri: 5, white: "warm" }, "l:x": { on: false } } };

test("engin skrá: engar eigin stemningar og rofinn eins og hann kemur", () => {
  assert.deepEqual(stemningaskra(ny()).lesa(), { stemningar: [], rofi: SJALFGEFINN_ROFI, nofn: {} });
});
test("stemning er vistuð, endurnefnd, uppfærð og henni eytt", () => {
  const slod = ny(), s = stemningaskra(slod);
  assert.deepEqual(s.vista({ ...A, nafn: "  Bíó  ", ny: true }).stemningar, [A]);
  assert.deepEqual(s.vista({ ...A, nafn: "Bíókvöld", ljos: { "i:1": { on: true, bri: 9 } } }).stemningar, [{ ...A, nafn: "Bíókvöld", ljos: { "i:1": { on: true, bri: 9 } } }]);
  assert.deepEqual(stemningaskra(slod).lesa().stemningar.map((x) => x.nafn), ["Bíókvöld"], "lifir endurræsingu");
  assert.deepEqual(s.eyda("s:a").stemningar, []);
  assert.match(s.vista(A).villa, /ekki lengur til/, "sími með gamlan lista vekur ekki eydda stemningu upp");
});
test("ógildri stemningu er hafnað með ástæðu og ekkert skrifast", () => {
  const slod = ny(), s = stemningaskra(slod); s.vista({ ...A, ny: true });
  const fyrir = readFileSync(slod, "utf8");
  for (const [x, v] of [[{ nafn: " " }, /vantar nafn/], [{ nafn: "x".repeat(41) }, /of langt/], [{ id: "party" }, /Ógild/], [{ id: "slokkva" }, /Ógild/], [{ nafn: "kósý" }, /þegar til/], [{ ljos: {} }, /engin ljós/], [{ ljos: { "i:1": { on: true, bri: 0 } } }, /Ógild/], [{ ljos: { "m:1": { on: false } } }, /Ógild/], [{ id: "s:b", nafn: "bíó" }, /þegar til/]]) assert.match(s.vista({ ...A, ny: true, ...x }).villa, v, JSON.stringify(x));
  assert.equal(readFileSync(slod, "utf8"), fyrir);
});
test("takkar rofans: aðeins stemningar sem eru til, og eydd stemning skilar takkanum í upphaflegt horf", () => {
  const s = stemningaskra(ny()); s.vista({ ...A, ny: true });
  const val = { takkar: { 1: "s:a", 2: "party", 3: "nott", 4: "slokkva" }, hringur: { heiti: "Eldhús", ids: ["i:1", "l:x"] } };
  assert.deepEqual(s.rofi(val).rofi, val);
  for (const x of [{ takkar: { ...val.takkar, 1: "s:ekki-til" }, hringur: null }, { takkar: { 1: "dagur" }, hringur: null }, { ...val, hringur: { heiti: "Eldhús", ids: [] } }, { ...val, hringur: { heiti: "", ids: ["i:1"] } }, null]) assert.match(s.rofi(x).villa, /Ógilt/);
  assert.deepEqual(s.eyda("s:a").rofi, { ...val, takkar: { ...val.takkar, 1: "dagur" } });
});
test("nafn á ljósi eða rofa: vistast, og tómt nafn tekur það af", () => {
  const s = stemningaskra(ny());
  assert.deepEqual(s.nefna("i:1", " Loftljós ").nofn, { "i:1": "Loftljós" });
  assert.deepEqual(s.nefna("i:1", "").nofn, {});
  for (const [i, n] of [["m:1", "x"], ["i:1", "x".repeat(41)], [7, "x"], ["i:1", null]]) assert.match(s.nefna(i, n).villa, /Ógilt/);
});
test("skemmd skrá er aldrei skrifuð yfir", () => {
  for (const t of ["{", "[]", '{"stemningar":[{"id":"x"}],"rofi":null,"nofn":{}}']) {
    const slod = ny(); writeFileSync(slod, t); const s = stemningaskra(slod);
    assert.throws(() => s.lesa()); assert.throws(() => s.vista({ ...A, ny: true }));
    assert.equal(readFileSync(slod, "utf8"), t);
  }
});
test("ljós eins og það er núna verður að skipun sem setur það í sama horf", () => {
  const l = (x) => ({ on: true, bri: 30, color: "#FFC27A", canColor: false, canWhite: true, ...x });
  assert.deepEqual(einsOgNu(l({ on: false })), { on: false });
  for (const [k, white] of [[2700, "warm"], [3300, "neutral"], [4000, "cool"]]) assert.deepEqual(einsOgNu(l({ color: hvitLitur(k), canColor: true })), { on: true, bri: 30, white }, "hvítt ljós verður ekki að litaljósi");
  assert.deepEqual(einsOgNu(l({ color: "#ff0000", canColor: true })), { on: true, bri: 30, color: "#ff0000" });
  assert.deepEqual(einsOgNu(l({ color: "#FFD9A0", canWhite: false })), { on: true, bri: 30 });
  const ljos = Object.fromEntries([l({}), l({ on: false }), l({ color: "#00ff00", canColor: true })].map((x, i) => [`i:${i}`, einsOgNu(x)]));
  assert.deepEqual(gildStemning({ id: "s:1", nafn: "x", ljos }).gildi.ljos, ljos);
});
test("innbyggðu stemningarnar: aðeins perur sem kunna liti fá lit", () => {
  for (const x of INNBYGGDAR) for (const canColor of [true, false]) { const b = x.ljos({ id: "i:1", canColor }); assert.ok(!b.color || canColor, x.nafn); assert.ok(!(b.color && b.white), x.nafn); }
});
test("spjaldið sem síminn fær: meðalbirta þeirra sem loga, litur ef einhver er, og ekkert um einstök ljós", () => {
  assert.deepEqual(yfirlit({ ...A, ljos: { a: { on: true, bri: 10, white: "warm" }, b: { on: true, bri: 30, color: "#00ff00" }, c: { on: false } } }), { id: "s:a", nafn: "Bíó", fjoldi: 3, bri: 20, litur: "#00ff00" });
  assert.deepEqual(yfirlit({ ...A, ljos: { c: { on: false } } }), { id: "s:a", nafn: "Bíó", fjoldi: 1, bri: 0, litur: "#FFC27A" });
});
test("innbyggðri stemningu er breytt: hún heldur sínum stað og tökkum, og fer aftur í upphaflegt horf", () => {
  const s = stemningaskra(ny()), K = { ...A, id: "kvold", nafn: "Kvöld" };
  assert.deepEqual(s.vista(K).stemningar, [K]); assert.equal(s.vista({ ...K, nafn: "Rólegt" }).stemningar[0].nafn, "Rólegt");
  assert.deepEqual(s.eyda("kvold"), { stemningar: [], rofi: SJALFGEFINN_ROFI, nofn: {} });
  s.rofi({ takkar: { ...SJALFGEFINN_ROFI.takkar, 1: "kosy" }, hringur: null }); s.vista({ ...K, id: "kosy", nafn: "Kósý" });
  assert.equal(s.eyda("kosy").rofi.takkar[1], "kosy", "takkinn heldur stemningunni sem er enn til");
});
test("hlýjasti tónninn, eins og kertaljós, lifir vistun", () => {
  const l = { on: true, bri: 1, color: hvitLitur(2202), canColor: false, canWhite: true };
  assert.deepEqual(einsOgNu(l), { on: true, bri: 1, white: "candle" }); assert.equal(gildStemning({ ...A, ljos: { "i:1": einsOgNu(l) } }).gildi.ljos["i:1"].white, "candle");
});
test("litaljós í hlýjasta lit Kósý 10% kemur til baka í þeim lit, ekki sem hvítt ljós", () => {
  const l = { id: "l:x", canColor: true, canWhite: true }, b = INNBYGGDAR.find((x) => x.id === "kosy10").ljos(l);
  assert.deepEqual(einsOgNu({ ...l, on: true, bri: b.bri, color: b.color }), b);
});
