import { test } from "node:test";
import assert from "node:assert/strict";
import { iPlex, lesaWiki, myndaLykill, samaOsk, type SafnNofn, type Tillaga } from "./osk.ts";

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
