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
