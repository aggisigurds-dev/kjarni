/** SUPIR-v0Q — cjwbw/supir-v0q á Replicate (án LLaVA).
 *
 * Photo-realistic restoration á ALLRI myndinni. Hægara og dýrara en UltraSharp;
 * hentar þegar húð og bakgrunnur eru alveg soðin. ~1–5 mín.
 */

export const SUPIR_SCALES = [1, 2] as const;
export type SupirScale = (typeof SUPIR_SCALES)[number];

export type SupirSettings = {
  scale: SupirScale;
  steps: number;
};

export const DEFAULT_SUPIR_SETTINGS: SupirSettings = {
  scale: 1,
  steps: 30,
};

export const SUPIR_SETTINGS_KEY = "kjarni_private_upplyfting_supir_settings";

function clampSteps(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : DEFAULT_SUPIR_SETTINGS.steps;
  return Math.min(50, Math.max(20, v));
}

export function normalizeSupirSettings(raw: Partial<SupirSettings> | null | undefined): SupirSettings {
  const src = raw ?? {};
  return {
    scale: SUPIR_SCALES.includes(src.scale as SupirScale) ? (src.scale as SupirScale) : DEFAULT_SUPIR_SETTINGS.scale,
    steps: clampSteps(src.steps),
  };
}

export function readStoredSupirSettings(): SupirSettings {
  if (typeof window === "undefined") return DEFAULT_SUPIR_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SUPIR_SETTINGS_KEY);
    return raw ? normalizeSupirSettings(JSON.parse(raw) as Partial<SupirSettings>) : DEFAULT_SUPIR_SETTINGS;
  } catch {
    return DEFAULT_SUPIR_SETTINGS;
  }
}
