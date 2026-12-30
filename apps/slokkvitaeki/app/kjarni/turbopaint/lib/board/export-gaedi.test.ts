import assert from "node:assert/strict";
import { test } from "node:test";
import { fulltHlutfall } from "./export-board";

const A1 = { dilar: 5316, breidd: 580, flotur: 580 * 821 }; // A1 í yfirsýn á 1600 px skjá
const ut = { width: 580, height: 821 };

test("teikning í yfirsýn fer út í eigin upplausn, ekki skjásins", () => {
  assert.equal(Math.round(ut.width * fulltHlutfall([A1], ut, 4, 80e6)), 5316);
});
test("2× gefur hálfa upplausn teikningarinnar — áfram hægt að fá minni skrá", () => {
  assert.equal(Math.round(ut.width * fulltHlutfall([A1], ut, 2, 80e6)), 2658);
});
test("smámynd á borðinu blæs útflutninginn ekki út", () => {
  assert.equal(fulltHlutfall([{ dilar: 4000, breidd: 20, flotur: 400 }], ut, 4, 80e6), 4);
});
test("þök: 14.000 dílar á kant og flatarmál, en valin upplausn notandans lækkar aldrei hér", () => {
  const r = fulltHlutfall([{ ...A1, dilar: 90000 }], ut, 4, 40e6);
  assert.ok(ut.width * ut.height * r * r <= 40e6 * 1.001);
  assert.equal(fulltHlutfall([A1], { width: 5000, height: 5000 }, 4, 40e6), 4);
});
