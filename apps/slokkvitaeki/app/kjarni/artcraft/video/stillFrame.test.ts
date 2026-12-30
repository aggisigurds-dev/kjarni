import assert from "node:assert/strict";
import { test } from "node:test";
import { STILL_FRAME_TYPE, stillFrameFilename } from "./stillFrame.ts";

test("still frames download as PNG named after clip and timestamp", () => {
  assert.equal(STILL_FRAME_TYPE, "image/png");
  assert.equal(stillFrameFilename("kjole.mp4", 1, 3.2), "kjole-rammi-01-3s20.png");
  assert.equal(stillFrameFilename("skyjahreyfi-v2-mynd", 2, 0), "skyjahreyfi-v2-mynd-rammi-02-0s00.png");
  assert.equal(stillFrameFilename("Kjóll sumar.jpg", 1, 1.05), "Kjóll-sumar-rammi-01-1s05.png");
});
