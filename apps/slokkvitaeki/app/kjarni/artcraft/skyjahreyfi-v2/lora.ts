/** LoRA-pör fyrir wan-video/wan-2.2-i2v-fast.
 *  Wan 2.2 er MoE: HIGH transformer (snemm-skref, hreyfing) og LOW transformer_2
 *  (seinni skref, smáatriði). Replicate tekur hvoru slóttina sem .safetensors URL.
 *
 *  Preset-slóðir eru harðkóðaðar hér — clientinn sendir aðeins preset-id nema
 *  „custom“, og þá aðeins HuggingFace .safetensors URL. */

export const LORA_PRESET_IDS = ["none", "instareal", "instagirl", "lightx2v", "custom"] as const;
export type LoraPresetId = (typeof LORA_PRESET_IDS)[number];

export type LoraPreset = {
  id: LoraPresetId;
  label: string;
  hint: string;
  high: string | null;
  low: string | null;
  defaultScale: number;
  /** Orð sem þarf að vera í promptinu. Sett sjálfkrafa fremst ef það vantar. */
  trigger?: string;
};

const HF = "https://huggingface.co";

export const LORA_PRESETS: readonly LoraPreset[] = [
  {
    id: "none",
    label: "Engin LoRA",
    hint: "Ekkert aukalíkan — hreint hraðlíkan. Mælt ef þú vilt bara hreyfingu, ekki stíl.",
    high: null,
    low: null,
    defaultScale: 1,
  },
  {
    id: "instareal",
    label: "Instareal (raunsæ húð)",
    hint: "Raunsæ húð og lýsing — beygir útlit, ekki upplausn. Trigger: Instareal (sett sjálfkrafa). Styrkur 0,8–1,0. Instara Fair Use: útkomu má nota; pallur er prófun — þú velur þetta sjálfur.",
    high: `${HF}/Instara/instareal-wan-2.2/resolve/main/Instareal_high.safetensors`,
    low: `${HF}/Instara/instareal-wan-2.2/resolve/main/Instareal_low.safetensors`,
    defaultScale: 0.8,
    trigger: "Instareal",
  },
  {
    id: "instagirl",
    label: "Instagirl v2",
    hint: "Portrett-stíll (húð, ljós, Instagram-áferð). Beygir útlit, ekki upplausn.",
    high: `${HF}/TheRaf7/instagirl-v2/resolve/main/Instagirlv2.0_hinoise.safetensors`,
    low: `${HF}/TheRaf7/instagirl-v2/resolve/main/Instagirlv2.0_lownoise.safetensors`,
    defaultScale: 0.8,
  },
  {
    id: "lightx2v",
    label: "LightX2V (hraðari, ekki skýrara)",
    hint: "4-skrefa distill — flýtir, gerir ekki 720p skýrara. Oft plastískt ofan á hraðlíkaninu.",
    high: `${HF}/lightx2v/Wan2.2-Distill-Loras/resolve/main/wan2.2_i2v_A14b_high_noise_lora_rank64_lightx2v_4step_1022.safetensors`,
    low: `${HF}/lightx2v/Wan2.2-Distill-Loras/resolve/main/wan2.2_i2v_A14b_low_noise_lora_rank64_lightx2v_4step_1022.safetensors`,
    defaultScale: 1,
  },
  {
    id: "custom",
    label: "Sérsniðin slóð",
    hint: "Límdu HuggingFace .safetensors URL — eitt fyrir HIGH og eitt fyrir LOW.",
    high: null,
    low: null,
    defaultScale: 1,
  },
];

export function isLoraPresetId(value: unknown): value is LoraPresetId {
  return typeof value === "string" && (LORA_PRESET_IDS as readonly string[]).includes(value);
}

export function loraPreset(id: LoraPresetId): LoraPreset {
  return LORA_PRESETS.find((item) => item.id === id) ?? LORA_PRESETS[0];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Setur trigger-orð LoRA-pars fremst í promptið ef það vantar. */
export function applyLoraTrigger(prompt: string, presetId?: unknown): string {
  const preset = isLoraPresetId(presetId) ? loraPreset(presetId) : null;
  const trigger = preset?.trigger?.trim();
  if (!trigger) return prompt;
  const found = new RegExp(`\\b${escapeRegExp(trigger)}\\b`, "i");
  if (found.test(prompt)) return prompt;
  const trimmed = prompt.trim();
  return trimmed ? `${trigger}, ${trimmed}` : trigger;
}

export function isAllowedLoraUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host !== "huggingface.co" && !host.endsWith(".huggingface.co")) return false;
    return parsed.pathname.toLowerCase().endsWith(".safetensors");
  } catch {
    return false;
  }
}

export function clampLoraScale(n: unknown, fallback = 1): number {
  const num = typeof n === "number" ? n : fallback;
  if (!Number.isFinite(num)) return fallback;
  return Math.min(2, Math.max(0, num));
}

export type LoraInput = {
  lora_weights_transformer?: string;
  lora_weights_transformer_2?: string;
  lora_scale_transformer: number;
  lora_scale_transformer_2: number;
};

export function resolveLoraInput(opts: {
  preset?: unknown;
  customHigh?: unknown;
  customLow?: unknown;
  scale?: unknown;
  scale2?: unknown;
}): LoraInput {
  const preset = isLoraPresetId(opts.preset) ? loraPreset(opts.preset) : loraPreset("none");
  const scale = clampLoraScale(opts.scale, preset.defaultScale);
  const scale2 = clampLoraScale(opts.scale2, preset.defaultScale);
  const high =
    preset.id === "custom"
      ? typeof opts.customHigh === "string" && isAllowedLoraUrl(opts.customHigh.trim())
        ? opts.customHigh.trim()
        : null
      : preset.high;
  const low =
    preset.id === "custom"
      ? typeof opts.customLow === "string" && isAllowedLoraUrl(opts.customLow.trim())
        ? opts.customLow.trim()
        : null
      : preset.low;
  const input: LoraInput = {
    lora_scale_transformer: scale,
    lora_scale_transformer_2: scale2,
  };
  if (high) input.lora_weights_transformer = high;
  if (low) input.lora_weights_transformer_2 = low;
  return input;
}
