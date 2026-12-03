import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isAllowedLoraUrl,
  LORA_PRESETS,
  resolveLoraInput,
} from "./lora.ts";

test("LightX2V and Instagirl presets ship HuggingFace high+low pairs", () => {
  const light = LORA_PRESETS.find((item) => item.id === "lightx2v");
  const insta = LORA_PRESETS.find((item) => item.id === "instagirl");
  assert.ok(light?.high?.includes("Wan2.2-Distill-Loras"));
  assert.ok(light?.low?.includes("low_noise"));
  assert.ok(insta?.high?.endsWith("Instagirlv2.0_hinoise.safetensors"));
  assert.ok(insta?.low?.endsWith("Instagirlv2.0_lownoise.safetensors"));
  assert.ok(isAllowedLoraUrl(light.high ?? ""));
  assert.ok(isAllowedLoraUrl(light.low ?? ""));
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
