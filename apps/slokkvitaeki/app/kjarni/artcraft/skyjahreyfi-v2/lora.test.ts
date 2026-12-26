import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyLoraTrigger,
  isAllowedLoraUrl,
  LORA_PRESET_IDS,
  LORA_PRESETS,
  resolveLoraInput,
} from "./lora.ts";

test("preset ids stay in sync with the preset list", () => {
  assert.deepEqual(
    LORA_PRESETS.map((item) => item.id),
    [...LORA_PRESET_IDS],
  );
});

test("LightX2V, Instagirl and Instareal presets ship HuggingFace high+low pairs", () => {
  const light = LORA_PRESETS.find((item) => item.id === "lightx2v");
  const insta = LORA_PRESETS.find((item) => item.id === "instagirl");
  const real = LORA_PRESETS.find((item) => item.id === "instareal");
  assert.ok(light?.high?.includes("Wan2.2-Distill-Loras"));
  assert.ok(light?.low?.includes("low_noise"));
  assert.ok(insta?.high?.endsWith("Instagirlv2.0_hinoise.safetensors"));
  assert.ok(insta?.low?.endsWith("Instagirlv2.0_lownoise.safetensors"));
  assert.ok(real?.high?.endsWith("Instareal_high.safetensors"));
  assert.ok(real?.low?.endsWith("Instareal_low.safetensors"));
  assert.equal(real?.trigger, "Instareal");
  assert.equal(real?.defaultScale, 0.8);
  assert.ok(isAllowedLoraUrl(light.high ?? ""));
  assert.ok(isAllowedLoraUrl(light.low ?? ""));
  assert.ok(isAllowedLoraUrl(real?.high ?? ""));
  assert.ok(isAllowedLoraUrl(real?.low ?? ""));
});

test("resolveLoraInput uses the Instareal pair at 0.8 scale", () => {
  const input = resolveLoraInput({ preset: "instareal" });
  assert.ok(input.lora_weights_transformer?.endsWith("Instareal_high.safetensors"));
  assert.ok(input.lora_weights_transformer_2?.endsWith("Instareal_low.safetensors"));
  assert.equal(input.lora_scale_transformer, 0.8);
  assert.equal(input.lora_scale_transformer_2, 0.8);
});

test("applyLoraTrigger prepends Instareal once", () => {
  assert.equal(
    applyLoraTrigger("sharp focus, natural lighting", "instareal"),
    "Instareal, sharp focus, natural lighting",
  );
  assert.equal(
    applyLoraTrigger("Instareal, already there", "instareal"),
    "Instareal, already there",
  );
  assert.equal(applyLoraTrigger("no trigger needed", "lightx2v"), "no trigger needed");
  assert.equal(applyLoraTrigger("no trigger needed", "none"), "no trigger needed");
});

test("resolveLoraInput uses the LightX2V pair by default when that preset is chosen", () => {
  const input = resolveLoraInput({ preset: "lightx2v" });
  assert.ok(input.lora_weights_transformer?.includes("high_noise"));
  assert.ok(input.lora_weights_transformer_2?.includes("low_noise"));
  assert.equal(input.lora_scale_transformer, 1);
});

test("none preset sends scales but no weight URLs", () => {
  const input = resolveLoraInput({ preset: "none" });
  assert.equal(input.lora_weights_transformer, undefined);
  assert.equal(input.lora_weights_transformer_2, undefined);
});

test("custom preset rejects non-HuggingFace URLs", () => {
  const input = resolveLoraInput({
    preset: "custom",
    customHigh: "https://evil.example/payload.safetensors",
    customLow: "https://huggingface.co/org/model/resolve/main/ok.safetensors",
  });
  assert.equal(input.lora_weights_transformer, undefined);
  assert.equal(input.lora_weights_transformer_2, "https://huggingface.co/org/model/resolve/main/ok.safetensors");
});

test("isAllowedLoraUrl only accepts https HuggingFace safetensors", () => {
  assert.equal(isAllowedLoraUrl("http://huggingface.co/a/b/resolve/main/x.safetensors"), false);
  assert.equal(isAllowedLoraUrl("https://huggingface.co/a/b/resolve/main/x.bin"), false);
  assert.equal(isAllowedLoraUrl("https://huggingface.co/a/b/resolve/main/x.safetensors"), true);
});
