/** Hvernig öryggissía Replicate/skýsins virkar á hverju tóli.
 *  Unrestricted = engin NSFW-sía á líkaninu (viðgerð/upscale/staðbundið).
 *  Toggle = disable_safety_checker er til (Wan/SDXL/Flux).
 *  Filtered = sía sem ekki er hægt að slökkva (Kling). */

export const SAFETY_KINDS = ["unrestricted", "toggle", "filtered", "local"] as const;
export type SafetyKind = (typeof SAFETY_KINDS)[number];

export const SAFETY_LABEL: Record<SafetyKind, string> = {
  unrestricted: "Unrestricted",
  toggle: "Sía slökkvanleg",
  filtered: "Sía á",
  local: "Staðbundið",
};

export const SAFETY_HINT: Record<SafetyKind, string> = {
  unrestricted: "Engin NSFW-skýjasía — líkanið vinnur myndina eins og hún er. Aðeins CSAM er bannað.",
  toggle: "Öryggissía er til. Hak „Slökkva á öryggissíu“ gerir keyrsluna Unrestricted.",
  filtered: "Sían er server-side og ekki hægt að slökkva (t.d. Kling/Kuaishou).",
  local: "Keyrir á vélinni þinni — engin skýjasía.",
};

/** Tól sem eiga að sýna merkið. Óskráð id = ekkert merki. */
export const TOOL_SAFETY: Record<string, SafetyKind> = {
  heilmynd: "unrestricted",
  diffbir: "unrestricted",
  upplyfting: "unrestricted",
  "video-upplyfting": "unrestricted",
  vidgerd: "unrestricted",
  dypt: "unrestricted",
  litun: "unrestricted",
  bakgrunnur: "local",
  hvitt: "local",
  mota: "local",
  likami: "local",
  pusla: "local",
  kastljos: "local",
  studio: "local",
  comfy: "local",
  hreyfimynd: "local",
  "myndband-saumur": "local",
  skyjastudio: "toggle",
  innblastur: "toggle",
  andlit: "toggle",
  utvikka: "toggle",
  breyta: "toggle",
  endurljos: "toggle",
  skyjahreyfimynd: "toggle",
  "skyjahreyfi-v2": "toggle",
  "skyjahreyfi-v3": "toggle",
  "myndband-framhald": "toggle",
};

export function toolSafety(id: string): SafetyKind | undefined {
  return TOOL_SAFETY[id];
}
