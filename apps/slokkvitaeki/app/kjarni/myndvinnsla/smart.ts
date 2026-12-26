/** Snjallt í Myndvinnslu: gervigreindartólin úr Móta. Sjálf köllin eru í mota/ai.ts
 *  (sömu API-leiðir og sjálfstæðu tólin); hér er biðin þegar Replicate takmarkar köll
 *  og frágangur útkomunnar, eins og Móta gerir hann. */

import { runAi, type AiRequest } from '../artcraft/mota/ai';
import { throttleDelaySeconds } from '../artcraft/mota/aiPresets';
import { MAX_WORKING, canvasToBlob, loadRaster, rasterCanvas } from '../artcraft/mota/canvasUtil';
import { restoreDetail, sameAspect, transferLighting } from '../artcraft/mota/detail';

export type { AiRequest };

/** Hversu mikið af smáatriðum frumritsins fer aftur inn eftir tól (0 = ný mynd eða önnur lögun). */
export function detailStrength(tool: AiRequest['tool']): number {
  if (tool === 'andlit' || tool === 'utvikka' || tool === 'topaz' || tool === 'clarity') return 0;
  return tool === 'andlitsfegrun' ? 0.5 : 1;
}

export function smartErrorText(problem: unknown, label: string): string {
  const message = problem instanceof Error ? problem.message : '';
  if (throttleDelaySeconds(message) != null) {
    return 'Replicate takmarkar köll núna (inneign undir $5 = 6 köll á mínútu). Bíddu smá og reyndu aftur.';
  }
  return message || `${label} mistókst`;
}

/** Myndin sem fer á gervigreindina: JPEG nema hún hafi gegnsæi (minni upphleðsla). */
export async function uploadCopy(png: Blob, alpha: boolean): Promise<Blob> {
  if (alpha) return png;
  const bitmap = await createImageBitmap(png);
  try {
    const sheet = document.createElement('canvas');
    sheet.width = bitmap.width;
    sheet.height = bitmap.height;
    sheet.getContext('2d')!.drawImage(bitmap, 0, 0);
    const blob = await canvasToBlob(sheet, 'image/jpeg');
    sheet.width = sheet.height = 1;
    return blob;
  } finally {
    bitmap.close();
  }
}

/** Keyrir eitt tól á `source` og skilar nýrri mynd, eða null ef hætt var að bíða. */
export async function runSmart(
  request: AiRequest,
  source: Blob,
  onStatus: (text: string) => void,
  stopped: () => boolean,
): Promise<{ blob: Blob; alpha: boolean } | null> {
  let result: Awaited<ReturnType<typeof runAi>> | null = null;
  for (let attempt = 0; !result; attempt++) {
    try {
      result = await runAi(request, source, (text) => { if (!stopped()) onStatus(text); });
    } catch (problem) {
      // Replicate takmarkar köll þegar inneign er lág: bíða og reyna aftur.
      const wait = throttleDelaySeconds(problem instanceof Error ? problem.message : String(problem));
      if (wait == null || attempt >= 3) throw problem;
      for (let left = wait; left > 0; left--) {
        if (stopped()) return null;
        onStatus(`Replicate biður um bið — reyni aftur eftir ${left} sek…`);
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
    if (stopped()) return null;
  }

  const strength = detailStrength(request.tool);
  if (request.tool !== 'endurljos' && (strength === 0 || result.alpha)) return result;
  onStatus('Opna útkomuna…');
  const [current, made] = await Promise.all([loadRaster(source, MAX_WORKING), loadRaster(result.blob, MAX_WORKING)]);
  if (stopped()) return null;
  let raster = made;
  if (request.tool === 'endurljos') {
    // Aðeins ljósið úr útkomunni: lögun og litir manneskjunnar koma úr frumritinu.
    onStatus('Set nýja ljósið á myndina…');
    raster = transferLighting(current, made);
  } else if (made.width < current.width * 0.98 && sameAspect(current.width, current.height, made.width, made.height)) {
    onStatus('Set í fulla upplausn…');
    raster = restoreDetail(current, made, { strength });
  } else {
    return result;
  }
  const sheet = rasterCanvas(raster);
  const blob = await canvasToBlob(sheet, 'image/png');
  sheet.width = sheet.height = 1;
  return { blob, alpha: false };
}
