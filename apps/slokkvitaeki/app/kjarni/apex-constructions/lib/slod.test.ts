import assert from "node:assert/strict";
import { test } from "node:test";
import { flokkurSkjals, heitiSkjals } from "./skjol";
import { lesaSlod } from "./slod";

test("hlekkur: https bætist við, og annað en vefslóð er ekki hlekkur", () => {
  assert.equal(lesaSlod(" www.daemi.is/vara?nr=1 "), "https://www.daemi.is/vara?nr=1");
  assert.equal(lesaSlod("https://daemi.is/a b"), "https://daemi.is/a%20b");
  assert.equal(lesaSlod("/kjarni/turbopaint?bord=x"), "/kjarni/turbopaint?bord=x");
  for (const t of ["", "javascript:alert(1)", "JAVASCRIPT:alert(1)//a.is", "data:text/html,x", "//daemi.is", "/\\daemi.is", "bara texti", "https://", "nafn@daemi.is"]) assert.equal(lesaSlod(t), null, t);
});
test("skjal fær nýtt heiti og heldur flokknum", () => {
  assert.equal(heitiSkjals("mynd", "Þrívídd", " Stofan "), "Þrívídd · Stofan");
  assert.equal(heitiSkjals("mynd", "Myndir", "Stofan"), "Stofan");
  assert.equal(heitiSkjals("teikning", "", "Grunnmynd"), "Grunnmynd");
  assert.deepEqual(flokkurSkjals({ tegund: "skjal", heiti: heitiSkjals("skjal", "Skissur", "Bað") }), { flokkur: "Skissur", heiti: "Bað" });
});
