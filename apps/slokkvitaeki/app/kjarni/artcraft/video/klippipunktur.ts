/** Hvar má klippa aftan af þjöppuðu myndbandi án þess að endurþjappa.
 *
 * Rammar eru geymdir í afkóðunarröð, sem er önnur en sýningarröð þegar
 * B-rammar eru notaðir. Forskeyti afkóðunarraðarinnar er alltaf afkóðanlegt,
 * en það er aðeins nothæft ef það myndar samfellda röð ramma í sýningu (annars
 * vantar ramma inn í miðju). Hreint fall, prófað í node; flytur ekkert inn. */

/** Fjöldi ramma (talið í afkóðunarröð) sem halda má þannig að enginn þeirra sé
 * sýndur eftir `outT` og engan vanti inn á milli. `timestamps` eru
 * sýningartímar í afkóðunarröð. Skilar 0 ef ekkert slíkt forskeyti er til. */
export function hreintForskeyti(timestamps: readonly number[], outT: number, vikmork = 1e-4): number {
  const iSyningarrod = [...timestamps].sort((a, b) => a - b);
  let haest = Number.NEGATIVE_INFINITY;
  let best = 0;
  for (let n = 1; n <= timestamps.length; n++) {
    haest = Math.max(haest, timestamps[n - 1]);
    if (haest > outT + vikmork) continue;
    // Samfellt: hæsti sýningartími forskeytisins er n-ti lægsti tími skrárinnar.
    if (Math.abs(haest - iSyningarrod[n - 1]) <= vikmork) best = n;
  }
  return best;
}
