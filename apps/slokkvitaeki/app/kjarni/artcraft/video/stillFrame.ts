/** Stakur rammi úr myndbandi — PNG í upplausn vídeósins, ekki skjáforsýnin. */

export const STILL_FRAME_TYPE = "image/png";

/** `myndband-rammi-01-3s20.png` — stöðug röðun, PNG-ending, bókstafir (líka íslenskir) haldast. */
export function stillFrameFilename(base: string, clipIndex: number, seconds: number): string {
  const safe =
    (base || "myndband")
      .replace(/\.[^.]+$/, "")
      .replace(/[^\p{L}\p{N}.-]+/gu, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "myndband";
  const cs = Math.round(Math.max(0, seconds) * 100);
  const whole = Math.floor(cs / 100);
  const frac = String(cs % 100).padStart(2, "0");
  return `${safe}-rammi-${String(Math.max(1, Math.round(clipIndex))).padStart(2, "0")}-${whole}s${frac}.png`;
}
