import assert from "node:assert/strict";
import { test } from "node:test";
import { EXPORT_JPEG_QUALITY, MAX_NATIVE_SIDE } from "./nativePixels.ts";

test("þakið er ofan við dæmigerðar myndavélar svo þær séu ekki skornar niður", () => {
  assert.ok(MAX_NATIVE_SIDE >= 16384);
  assert.ok(MAX_NATIVE_SIDE >= 8064, "iPhone 48 MP");
  assert.equal(EXPORT_JPEG_QUALITY, 1);
});
