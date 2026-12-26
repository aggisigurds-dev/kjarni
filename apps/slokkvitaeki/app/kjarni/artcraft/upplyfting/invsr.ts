/** InvSR — zsyoaoa/invsr á Replicate (diffusion inversion, föst 4× stækkun).
 *
 * Skerpir ALLA rammann, ekki bara andlit. Keyrir á T4 og er oft kalt: fyrsta
 * keyrsla getur tekið nokkrar mínútur. Stór mynd inn = mjög stór mynd út (4×).
 */

export const INVSR_SCALE = 4;
export const INVSR_CHOPS = [128, 256, 512] as const;
export type InvsrChop = (typeof INVSR_CHOPS)[number];

export type InvsrSettings = {
  steps: number;
  chop: InvsrChop;
};

export const DEFAULT_INVSR_SETTINGS: InvsrSettings = { steps: 1, chop: 128 };

export const INVSR_SETTINGS_KEY = "kjarni_private_upplyfting_invsr_settings";

export function normalizeInvsrSettings(raw: Partial<InvsrSettings> | null | undefined): InvsrSettings {
  const src = raw ?? {};
  const steps = typeof src.steps === "number" && Number.isFinite(src.steps) ? Math.round(src.steps) : DEFAULT_INVSR_SETTINGS.steps;
  return {
    steps: Math.min(5, Math.max(1, steps)),
    chop: INVSR_CHOPS.includes(src.chop as InvsrChop) ? (src.chop as InvsrChop) : DEFAULT_INVSR_SETTINGS.chop,
  };
}

export function readStoredInvsrSettings(): InvsrSettings {
  if (typeof window === "undefined") return DEFAULT_INVSR_SETTINGS;
  try {
    const raw = window.localStorage.getItem(INVSR_SETTINGS_KEY);
    return raw ? normalizeInvsrSettings(JSON.parse(raw) as Partial<InvsrSettings>) : DEFAULT_INVSR_SETTINGS;
  } catch {
    return DEFAULT_INVSR_SETTINGS;
  }
}
