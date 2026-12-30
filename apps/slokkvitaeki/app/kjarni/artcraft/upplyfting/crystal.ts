/** Crystal Upscaler — philz1337x/crystal-upscaler á Replicate (opinbert).
 *
 * „Upscale without changing the original“: gert fyrir föt, vörur og byggingar,
 * þ.e. allan rammann. Verð fer eftir stærð útkomu, frá $0,05 á mynd.
 */

export const CRYSTAL_SCALES = [2, 4] as const;
export type CrystalScale = (typeof CRYSTAL_SCALES)[number];

export type CrystalSettings = {
  scale: CrystalScale;
  creativity: number;
};

export const DEFAULT_CRYSTAL_SETTINGS: CrystalSettings = { scale: 2, creativity: 0 };

export const CRYSTAL_SETTINGS_KEY = "kjarni_private_upplyfting_crystal_settings";

export function normalizeCrystalSettings(raw: Partial<CrystalSettings> | null | undefined): CrystalSettings {
  const src = raw ?? {};
  const creativity =
    typeof src.creativity === "number" && Number.isFinite(src.creativity) ? src.creativity : DEFAULT_CRYSTAL_SETTINGS.creativity;
  return {
    scale: CRYSTAL_SCALES.includes(src.scale as CrystalScale) ? (src.scale as CrystalScale) : DEFAULT_CRYSTAL_SETTINGS.scale,
    creativity: Math.min(10, Math.max(0, Math.round(creativity * 2) / 2)),
  };
}

export function readStoredCrystalSettings(): CrystalSettings {
  if (typeof window === "undefined") return DEFAULT_CRYSTAL_SETTINGS;
  try {
    const raw = window.localStorage.getItem(CRYSTAL_SETTINGS_KEY);
    return raw ? normalizeCrystalSettings(JSON.parse(raw) as Partial<CrystalSettings>) : DEFAULT_CRYSTAL_SETTINGS;
  } catch {
    return DEFAULT_CRYSTAL_SETTINGS;
  }
}
