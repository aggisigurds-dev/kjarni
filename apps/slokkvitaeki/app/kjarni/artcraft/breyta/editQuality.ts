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

/** Pósumynd (Skýjahreyfi V3): sama manneskja í nýrri stellingu, notuð sem lokarammi búts.
 *
 *   kontext  black-forest-labs/flux-kontext-dev: pósunni er lýst í texta.
 *   qwen     qwen/qwen-image-edit-plus: tekur fleiri en eina mynd, svo teiknuð
 *            beinagrind pósunnar fer með sem önnur mynd (líkanið styður
 *            liðamótakort skv. lýsingu þess á Replicate).
 *
 * Hvorugt er mælt hér á því hvort andlit, föt og bakgrunnur haldast: það sést
 * aðeins í greiddri prufu. */
export const POSU_VELAR = ["kontext", "qwen"] as const;
export type PosuVel = (typeof POSU_VELAR)[number];
export const DEFAULT_POSU_VEL: PosuVel = "kontext";

export const POSU_VEL_LABELS: Record<PosuVel, { label: string; hint: string; verd: number }> = {
  kontext: {
    label: "Kontext (texti)",
    hint: "FLUX.1 Kontext: pósunni er lýst í texta. Sama vél og Breyta mynd notar.",
    verd: 0.025,
  },
  qwen: {
    label: "Qwen (beinagrind)",
    hint: "Qwen Image Edit Plus: fær teiknaða beinagrind pósunnar með myndinni. Óprófað hér.",
    verd: 0.03,
  },
};

export function isPosuVel(value: unknown): value is PosuVel {
  return value === "kontext" || value === "qwen";
}

/** Pósubreyting má EKKI fá „Maintain the original composition“ eða „Do not change … pose“
 * eins og `wrapEditPrompt` bætir við: það vinnur beint á móti því að standandi verði liggjandi. */
export function wrapPosePrompt(prompt: string, medBeinagrind = false): string {
  const text = prompt.trim().replace(/[.\s]+$/, "");
  if (!text) return text;
  const halda =
    "Keep everything else the same: the same person with an identical face, hair, skin tone, body shape and clothing, in the same room with the same background, lighting and colours. Keep the same framing, camera distance and crop as the first image: body parts outside the frame stay outside it. Photorealistic.";
  const beinagrind = medBeinagrind
    ? " The second image is a stick-figure skeleton of the target pose: place the limbs of the person from the first image as in the skeleton. Do not draw the skeleton itself."
    : "";
  return `${text}.${beinagrind} ${halda}`;
}

export function buildKontextPoseInput(opts: {
  image: string;
  prompt: string;
  seed?: number;
  disableSafetyChecker?: boolean;
}): Record<string, unknown> {
  const input: Record<string, unknown> = {
    input_image: opts.image,
    prompt: wrapPosePrompt(opts.prompt),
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

/** Inntak qwen/qwen-image-edit-plus (reitir skv. inntakslýsingu líkansins á Replicate,
 * lesið 26.12.2026): `image` er fylki; manneskjan fyrst, beinagrindin svo. */
export function buildQwenPoseInput(opts: {
  image: string;
  beinagrind: string;
  prompt: string;
  seed?: number;
  disableSafetyChecker?: boolean;
}): Record<string, unknown> {
  const input: Record<string, unknown> = {
    image: [opts.image, opts.beinagrind],
    prompt: wrapPosePrompt(opts.prompt, true),
    aspect_ratio: "match_input_image",
    output_format: "png",
    go_fast: false,
    disable_safety_checker: opts.disableSafetyChecker === true,
  };
  if (typeof opts.seed === "number" && opts.seed >= 0) input.seed = Math.trunc(opts.seed);
  return input;
}
