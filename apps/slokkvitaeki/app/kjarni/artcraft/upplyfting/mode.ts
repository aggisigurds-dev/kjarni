export type UpscaleMode = "topaz" | "clarity" | "realesrgan" | "recraft" | "ultrasharp" | "flux" | "supir" | "invsr" | "crystal";

export const UPSCALE_MODES: UpscaleMode[] = [
  "realesrgan",
  "recraft",
  "ultrasharp",
  "flux",
  "supir",
  "invsr",
  "crystal",
  "topaz",
  "clarity",
];

export function resolveUpscaleMode(search: string, stored: string | null): UpscaleMode {
  const query = search.startsWith("?") ? search.slice(1) : search;
  const fromUrl = new URLSearchParams(query).get("mode");
  if (UPSCALE_MODES.includes(fromUrl as UpscaleMode)) return fromUrl as UpscaleMode;
  if (UPSCALE_MODES.includes(stored as UpscaleMode)) return stored as UpscaleMode;
  return "realesrgan";
}
