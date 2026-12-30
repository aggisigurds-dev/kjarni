import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_KLING4_SETTINGS,
  KLING4_ANDLITSSETNING,
  kling4Kostnadur,
  kling4Prompt,
  normalizeKling4Settings,
} from "./kling4Stillingar.ts";

test("stillingar Kling 4.0 halda sig innan marka", () => {
  assert.deepEqual(normalizeKling4Settings(null), DEFAULT_KLING4_SETTINGS);
  assert.equal(normalizeKling4Settings({ duration: 99 }).duration, 20);
  assert.equal(normalizeKling4Settings({ gerd: "full", duration: 99 }).duration, 30);
  // Skipt úr 4.0 í Flash: lengdin fer niður í það sem Flash leyfir.
  assert.equal(normalizeKling4Settings({ gerd: "flash", duration: 30 }).duration, 20);
  assert.equal(normalizeKling4Settings({ duration: 1 }).duration, 3);
  assert.equal(normalizeKling4Settings({ duration: Number.NaN }).duration, 5);
  assert.equal(normalizeKling4Settings({ gerd: "annad" as never }).gerd, "flash");
  assert.equal(normalizeKling4Settings({ upplausn: "4k" as never }).upplausn, "720p");
});

test("kostnaður fylgir gerð, upplausn og lengd", () => {
  assert.equal(kling4Kostnadur({ gerd: "flash", upplausn: "1080p", duration: 5 }), 0.47);
  assert.equal(kling4Kostnadur({ gerd: "full", upplausn: "720p", duration: 5 }), 0.79);
  assert.equal(kling4Kostnadur({ gerd: "full", upplausn: "1080p", duration: 10 }), 2.35);
});

test("andlitssetningin bætist við einu sinni og aðeins þegar beðið er um hana", () => {
  assert.equal(kling4Prompt({ prompt: "  hún brosir ", haldaAndliti: false }), "hún brosir");
  const med = kling4Prompt({ prompt: "hún brosir", haldaAndliti: true });
  assert.equal(med, `hún brosir. ${KLING4_ANDLITSSETNING}`);
  assert.equal(kling4Prompt({ prompt: med, haldaAndliti: true }), med);
  assert.equal(kling4Prompt({ prompt: "   ", haldaAndliti: true }), "");
});
