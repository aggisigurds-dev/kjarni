/** Skýjahreyfimynd → þriðja vélin: Kling 4.0 á Replicate.
 *
 * Byggð á Kling 2.1-vélinni (sama leið, sama biðmynstur) en á nýrra líkani:
 *   - "flash" = kwaivgi/kling-v4-flash: 720p með hljóði, 3–20 sek, $0.094/sek.
 *   - "full"  = kwaivgi/kling-v4.0: 720p ($0.157/sek) eða 1080p ($0.235/sek), 3–30 sek.
 * Verðin eru lesin af síðum líkananna á replicate.com 26.12.2026 (upphafsmynd
 * sem inntak). Útgáfurnar eru festar í ../velar.ts.
 *
 * Kling 4.0 tekur hvorki negative_prompt né cfg_scale, og hlutfall myndbandsins
 * fylgir upphafsmyndinni. Þessi skrá flytur ekkert inn svo `node --test` geti
 * lesið hana; köllin sjálf eru í ./kling4.ts.
 */

export const KLING4_GERDIR = ["flash", "full"] as const;
export type Kling4Gerd = (typeof KLING4_GERDIR)[number];

export const KLING4_UPPLAUSNIR = ["720p", "1080p"] as const;
export type Kling4Upplausn = (typeof KLING4_UPPLAUSNIR)[number];

/** Lengd í sekúndum: það sem líkönin leyfa. Hver sekúnda kostar. */
export const KLING4_MIN_SEK = 3;
export const KLING4_MAX_SEK: Record<Kling4Gerd, number> = { flash: 20, full: 30 };

export type Kling4Settings = {
  prompt: string;
  gerd: Kling4Gerd;
  /** Á aðeins við "full"; Flash skilar alltaf 720p. */
  upplausn: Kling4Upplausn;
  duration: number;
  /** Bætir setningu við lýsinguna sem biður líkanið að halda andlitinu óbreyttu. */
  haldaAndliti: boolean;
};

export const DEFAULT_KLING4_PROMPT =
  "The subject moves naturally with subtle, realistic motion. Slow cinematic camera push-in, natural lighting.";

export const DEFAULT_KLING4_SETTINGS: Kling4Settings = {
  prompt: DEFAULT_KLING4_PROMPT,
  gerd: "flash",
  upplausn: "720p",
  duration: 5,
  haldaAndliti: true,
};

export const KLING4_SETTINGS_KEY = "kjarni_private_skyjahreyfimynd_kling4_settings";

export function normalizeKling4Settings(raw: Partial<Kling4Settings> | null | undefined): Kling4Settings {
  const src = raw || {};
  const sek = typeof src.duration === "number" && Number.isFinite(src.duration) ? Math.round(src.duration) : 5;
  const gerd = KLING4_GERDIR.includes(src.gerd as Kling4Gerd) ? (src.gerd as Kling4Gerd) : DEFAULT_KLING4_SETTINGS.gerd;
  return {
    prompt: typeof src.prompt === "string" ? src.prompt : DEFAULT_KLING4_SETTINGS.prompt,
    gerd,
    upplausn: KLING4_UPPLAUSNIR.includes(src.upplausn as Kling4Upplausn)
      ? (src.upplausn as Kling4Upplausn)
      : DEFAULT_KLING4_SETTINGS.upplausn,
    duration: Math.min(KLING4_MAX_SEK[gerd], Math.max(KLING4_MIN_SEK, sek)),
    haldaAndliti: typeof src.haldaAndliti === "boolean" ? src.haldaAndliti : DEFAULT_KLING4_SETTINGS.haldaAndliti,
  };
}

/** Dollarar á sekúndu af myndbandi, með upphafsmynd sem inntak. */
export function kling4VerdASek(settings: Pick<Kling4Settings, "gerd" | "upplausn">): number {
  if (settings.gerd === "flash") return 0.094;
  return settings.upplausn === "1080p" ? 0.235 : 0.157;
}

/** Áætlaður kostnaður eins myndbands í dollurum. */
export function kling4Kostnadur(settings: Pick<Kling4Settings, "gerd" | "upplausn" | "duration">): number {
  return Math.round(kling4VerdASek(settings) * settings.duration * 100) / 100;
}

export const KLING4_ANDLITSSETNING =
  "Keep every person's face, identity, age and features exactly as in the first frame. Do not change or replace any face.";

/** Lýsingin sem fer til líkansins. */
export function kling4Prompt(settings: Pick<Kling4Settings, "prompt" | "haldaAndliti">): string {
  const prompt = settings.prompt.trim();
  if (!settings.haldaAndliti || !prompt || prompt.includes(KLING4_ANDLITSSETNING)) return prompt;
  return `${prompt}${/[.!?]$/.test(prompt) ? "" : "."} ${KLING4_ANDLITSSETNING}`;
}
