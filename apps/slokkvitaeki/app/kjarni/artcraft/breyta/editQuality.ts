/** Gæðastillingar fyrir Breyta / Hraðbreyta.
 *
 * prunaai/p-image-edit er ódýrt og hratt en skilar JPEG í ~1 MP
 * (~150–300 kB) þó `turbo` sé slökkt — 5 MB myndavélar-JPEG verður ~172 kB.
 * `aspect_ratio: match_input_image` heldur hlutföllum, ekki punktum.
 *
 * Gæðalínan er FLUX.1 Kontext [dev]: PNG, go_fast slökkt, og svo er
 * upprunalega forgrunninum (klipping) límt ofan á svo módelið/varan
 * haldi sínum punktum. */

export const EDIT_ENGINES = ["quality", "fast"] as const;
export type EditEngine = (typeof EDIT_ENGINES)[number];
export const DEFAULT_EDIT_ENGINE: EditEngine = "quality";
export const DEFAULT_KEEP_FOREGROUND = true;

export const EDIT_ENGINE_LABELS: Record<EditEngine, { label: string; hint: string }> = {
  quality: {
    label: "Kontext gæði (mælt)",
    hint: "FLUX.1 Kontext, PNG. ~$0.025, 4–8s. Forgrunnurinn er límdur úr frumritinu.",
  },
  fast: {
    label: "Hraðlíkan (Pruna)",
    hint: "prunaai/p-image-edit. ~$0.01, <1s — skilar lágupplausn (~150–300 kB) nema forgrunnur sé varðveittur.",
  },
};

export function isEditEngine(value: unknown): value is EditEngine {
  return value === "quality" || value === "fast";
}

export function wrapEditPrompt(prompt: string, keepForeground: boolean): string {
  const text = prompt.trim();
  if (!text) return text;
  if (keepForeground) {
    return `${text}. Edit only the background and environment. Do not change the person or product in the foreground, their pose, face, body, clothing, hair or lighting.`;
  }
  return `${text}. Maintain the original composition, camera angle and the subject's identity.`;
}

export function buildPImageEditInput(opts: {
  image: string;
  prompt: string;
  seed?: number;
  disableSafetyChecker?: boolean;
  keepForeground?: boolean;
}): Record<string, unknown> {
  const input: Record<string, unknown> = {
    images: [opts.image],
    prompt: wrapEditPrompt(opts.prompt, opts.keepForeground === true),
    turbo: false,
    aspect_ratio: "match_input_image",
    disable_safety_checker: opts.disableSafetyChecker === true,
  };
  if (typeof opts.seed === "number" && opts.seed >= 0) input.seed = Math.trunc(opts.seed);
  return input;
}

export function buildKontextEditInput(opts: {
  image: string;
  prompt: string;
  seed?: number;
  disableSafetyChecker?: boolean;
  keepForeground?: boolean;
}): Record<string, unknown> {
  const input: Record<string, unknown> = {
    input_image: opts.image,
    prompt: wrapEditPrompt(opts.prompt, opts.keepForeground === true),
    aspect_ratio: "match_input_image",
    output_format: "png",
    go_fast: false,
    guidance: 2.5,
    num_inference_steps: 28,
    disable_safety_checker: opts.disableSafetyChecker === true,
  };
  if (typeof opts.seed === "number" && opts.seed >= 0) input.seed = Math.trunc(opts.seed);
  return input;
}
