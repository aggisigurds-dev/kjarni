import assert from "node:assert/strict";
import test from "node:test";
import { hreintForskeyti } from "./klippipunktur.ts";

// Wan 2.2: I0 P2 B1 P4 B3 P6 B5 … (annar hver rammi er B-rammi).
const wan = [0, 2, 1, 4, 3, 6, 5, 8, 7];

test("án klippingar haldast allir rammar", () => {
  assert.equal(hreintForskeyti(wan, Number.POSITIVE_INFINITY), wan.length);
});

test("klippt á P-ramma: B-ramminn á undan fylgir með", () => {
  assert.equal(hreintForskeyti(wan, 4), 5); // rammar 0–4
});

test("klippt á B-ramma: rúnnað niður á næsta heila forskeyti", () => {
  // Rammi 3 þarf ramma 4, sem má ekki sýna: forskeytið endar á ramma 2.
  assert.equal(hreintForskeyti(wan, 3), 3); // rammar 0–2
});

test("engir B-rammar: klippt nákvæmlega", () => {
  assert.equal(hreintForskeyti([0, 1, 2, 3, 4], 2), 3);
});

test("klippt fyrir fyrsta ramma skilar engu", () => {
  assert.equal(hreintForskeyti(wan, -1), 0);
});
