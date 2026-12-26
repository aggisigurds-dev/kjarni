/** Bitaflæði fyrir MediaRecorder-soðningu. Áður var gólfið 8 Mbps — þá
 *  urðu tvær 5 sek klippur (~10 sek) ~10 MB, þó hver Wan-bútur væri ~600 kB.
 *  Nú fylgir flæðið uppsprettunni (með smá svigrúmi) svo soðningin blási
 *  ekki út og krami ekki 720p heldur. */

const MIN_BPS = 1_200_000;
const MAX_BPS = 6_000_000;

export function recorderBitrate(
  width: number,
  height: number,
  opts?: { durationSec?: number; sourceBytes?: number },
): number {
  if (opts?.sourceBytes && opts.durationSec && opts.durationSec > 0.2) {
    const sourceBps = (opts.sourceBytes * 8) / opts.durationSec;
    return Math.max(MIN_BPS, Math.min(MAX_BPS, Math.round(sourceBps * 1.35)));
  }
  const pixels = Math.max(1, width) * Math.max(1, height);
  // ~4.5 bitar/pixel við 16 fps: 480p ≈ 1,8 Mbps, 720p ≈ 4,1 Mbps.
  return Math.max(MIN_BPS, Math.min(MAX_BPS, Math.round(pixels * 4.5)));
}

export function formatMediaBytes(n: number): string {
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Upptökuhraði soðningar. Wan er 16, Kling 24, interpolate 30.
 *  Föst 16 fps myndi fella ramma úr 24/30 fps bútum. */
export function recorderFps(n?: number): number {
  if (n == null || !Number.isFinite(n)) return 16;
  return Math.max(8, Math.min(30, Math.round(n)));
}

/** Saumur sem þekkir ekki fps: nota hæsta rammahraða bútanna, annars 24
 *  (Kling). 16 sem sjálfgefið spilar 24/30 fps of hægt. */
export function chooseStitchFps(rates: number[]): number {
  const valid = rates.filter((n) => Number.isFinite(n) && n > 0).map((n) => recorderFps(n));
  if (valid.length === 0) return 24;
  return Math.max(...valid);
}
