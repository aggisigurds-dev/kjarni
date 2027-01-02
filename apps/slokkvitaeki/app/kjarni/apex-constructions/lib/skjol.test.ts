import assert from "node:assert/strict";
import test from "node:test";
import type { Skjal } from "./gerdir";
import { flokkaSkjol, flokkurSkjals } from "./skjol";

const skjal = (radnr: number, heiti: string, tegund: Skjal["tegund"] = "mynd"): Skjal => ({ id: String(radnr), tegund, heiti, slod: `v/${radnr}`, mime: "image/png", radnr });

test("flokkur skjals: það sem stendur fyrir framan punktinn, annars tegundin", () => {
  assert.deepEqual(flokkurSkjals(skjal(1, "Þrívídd · Stofan")), { flokkur: "Þrívídd", heiti: "Stofan" });
  assert.deepEqual(flokkurSkjals(skjal(1, "Framhlið")), { flokkur: "Myndir", heiti: "Framhlið" });
  assert.deepEqual(flokkurSkjals(skjal(1, "Grunnmynd", "teikning")), { flokkur: "Teikningar", heiti: "Grunnmynd" });
  // Ekkert öðrum megin við punktinn: heitið stendur óbreytt.
  for (const h of [" · Stofan", "Þrívídd · "]) assert.deepEqual(flokkurSkjals(skjal(1, h)), { flokkur: "Myndir", heiti: h });
  assert.equal(flokkurSkjals(skjal(1, "A · B · C")).heiti, "B · C");
});

test("skjöl í flokkum: röðin fylgir fyrsta skjalinu og ekkert týnist", () => {
  const inn = [skjal(30, "Grunnmynd", "teikning"), skjal(20, "Þrívídd · Eldhús"), skjal(10, "Þrívídd · Yfirlit"), skjal(40, "Mál", "skjal"), skjal(15, "Framhlið")];
  const ut = flokkaSkjol(inn);
  assert.deepEqual(ut.map((f) => [f.flokkur, f.skjol.map((x) => x.stutt)]), [["Þrívídd", ["Yfirlit", "Eldhús"]], ["Myndir", ["Framhlið"]], ["Teikningar", ["Grunnmynd"]], ["Skjöl", ["Mál"]]]);
  assert.equal(ut.flatMap((f) => f.skjol).length, inn.length);
  assert.deepEqual(flokkaSkjol([]), []);
});
