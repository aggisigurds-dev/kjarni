import { test } from "node:test";
import assert from "node:assert/strict";
import { iPlex, lesaWiki, myndaLykill, samaOsk, stadaOskar, vantarTexti, type SafnNofn, type Tillaga } from "./osk.ts";

const mynd = (nafn: string, ar: number | null): Tillaga => ({ lykill: `${nafn}${ar}`, tegund: "mynd", nafn, ar, mynd: null, undir: null, slod: null });
const thattur = (nafn: string): Tillaga => ({ ...mynd(nafn, null), tegund: "thattur" });
const SAFN: SafnNofn = {
  thattaNofn: ["Dæmið", "Prufan (2022)"], thattaListi: [["Dæmið", 1980], ["Prufan (2022)", 2022]],
  myndaNofn: [["Dæmi 2", 1990], ["Amélie", 2001], ["Sandur", 1984], ["Ártalslaus", null]],
};

test("mynd finnst í Plex á heiti og ári, með eins árs skekkju", () => {
  assert.equal(iPlex(mynd("Dæmi 2", 1991), SAFN), "ja");
  assert.equal(iPlex(mynd("Amelie", 2001), SAFN), "ja");
  assert.equal(iPlex(mynd("Ártalslaus", 1999), SAFN), "ja");
  assert.equal(iPlex(mynd("Sandur", 2021), SAFN), "nei");
  assert.equal(iPlex(thattur("Prufan"), SAFN), "ja");
  assert.equal(iPlex(mynd("Dæmið", null), SAFN), "nei");
});

test("endurgerður þáttur með sama heiti telst ekki kominn í Plex", () => {
  assert.equal(iPlex({ ...thattur("Dæmið"), ar: 2024 }, SAFN), "nei");
  assert.equal(iPlex({ ...thattur("Dæmið"), ar: 1980 }, SAFN), "ja");
});

test("vanti árin úr Plex er svarið ómælt, ekki nei", () => {
  assert.equal(iPlex(thattur("Dæmið"), { thattaNofn: ["Dæmið"] }), "omaelt");
  assert.equal(iPlex(thattur("Annað"), { thattaNofn: ["Dæmið"] }), "nei");
  assert.equal(iPlex(mynd("Dæmi 2", 1990), { thattaNofn: [] }), "omaelt");
  assert.equal(iPlex(mynd("Dæmi 2", 1990), null), "omaelt");
  assert.equal(iPlex(mynd("千と千尋", 2001), SAFN), "omaelt");
});

test("sama ósk úr leit og af iTunes-lista, en ekki endurgerð eða heiti án latneskra stafa", () => {
  assert.equal(samaOsk({ ...mynd("Sandur", 2021), lykill: "m:Q1" }, { ...mynd("Sandur", 2021), lykill: "m:sandur|2021" }), true);
  assert.equal(samaOsk(mynd("Sandur", 1984), mynd("Sandur", 2021)), false);
  assert.equal(samaOsk(mynd("Sandur", 1996), thattur("Sandur")), false);
  assert.equal(samaOsk(mynd("千と千尋", 2001), mynd("天気の子", 2001)), false);
  assert.notEqual(myndaLykill("千と千尋", 2001), myndaLykill("天気の子", 2001));
});

test("þættir sem vantar: staðan kemur úr samstillingunni og hverfur þegar allt er komið", () => {
  const osk: Tillaga = { ...mynd("Dæmið", 2020), lykill: "v:7", tegund: "vantar" };
  const seriur = [{ s: 1, ep: "E01", n: 1 }, { s: 2, ep: "E01–E20", n: 20 }, { s: 3, ep: "E05–E07", n: 3 }, { s: 4, ep: "E02", n: 1 }];
  assert.deepEqual(stadaOskar(osk, SAFN, [{ id: 7, vantar: 25, utanPlex: 0, vantarSeriur: seriur }]), { plex: "nei", texti: "Vantar S04: E02, S03: E05–E07 og 21 eldri þátt" });
  assert.equal(stadaOskar(osk, SAFN, [{ id: 7, vantar: 0, utanPlex: 0, vantarSeriur: [] }]).plex, "ja");
  assert.deepEqual(stadaOskar(osk, SAFN, [{ id: 7, vantar: 0, utanPlex: 10, vantarSeriur: [] }]), { plex: "nei", texti: "Allt til á diski, en Plex sér ekki 10 þætti" });
  assert.equal(samaOsk(osk, { ...osk, lykill: "v:8", ar: 2021 }), false);
  assert.equal(samaOsk(osk, { ...osk }), true);
  assert.equal(stadaOskar(osk, SAFN, []).plex, "omaelt");
  assert.equal(samaOsk(osk, { ...thattur("Dæmið"), ar: 2020 }), false);
  assert.equal(vantarTexti(seriur.slice(0, 1)), "S01: E01");
  assert.equal(vantarTexti(seriur.slice(1).concat({ s: 5, ep: "E01", n: 1 })), "S05: E01, S04: E02 og 23 eldri þætti");
});

test("Wikipedia-svar: röð, ár og leikstjóri", () => {
  const svar = lesaWiki({ query: { pages: [
    { index: 2, title: "Fear (1954 film)", description: "1954 film" },
    { index: 1, title: "Paddington (film)", description: "2014 film by Paul King", pageprops: { wikibase_item: "Q15" } },
    { index: 3, title: "Next Goal Wins (2023 film)", description: "Film by Taika Waititi" },
    { index: 4, title: "Klaus (2019 animated film)", description: "Animated film" },
    { index: 5, title: "A Tale (2003 South Korean film)" },
  ] } });
  assert.deepEqual(svar.map((x) => [x.nafn, x.ar, x.undir]), [["Paddington", 2014, "Paul King"], ["Fear", 1954, null], ["Next Goal Wins", 2023, "Taika Waititi"], ["Klaus", 2019, null], ["A Tale", 2003, null]]);
  assert.deepEqual(lesaWiki({}), []);
});
