/** Líma upprunalega forgrunninn ofan á gervigreindar-útkomu.
 *  Bakgrunnslíkön og p-image-edit teikna persónuna upp á nýtt í lágri
 *  upplausn. Hér er klippingin (851-labs eða imgly) teiknuð 1:1 ofan á
 *  nýja bakgrunninn í stærð frumritsins — PNG, engir færri punktar. */

import { cutProductBackgroundViaCloud } from "../bakgrunnur/cloud";
import { cutProductBackground } from "../bakgrunnur/cut";

function canvasPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Gat ekki vistað PNG"))), "image/png");
  });
}

/** Útklippt manneskja/vara ofan á `background`, í `width` × `height`
 *  (stærð frumritsins). Bakgrunnurinn fyllir rammann (cover). */
export async function placeOriginalSubject(
  cutout: Blob,
  background: Blob,
  width: number,
  height: number,
): Promise<Blob> {
  const [cut, bg] = await Promise.all([createImageBitmap(cutout), createImageBitmap(background)]);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Gat ekki teiknað forgrunn");
    ctx.imageSmoothingQuality = "high";
    const scale = Math.max(canvas.width / bg.width, canvas.height / bg.height);
    const dw = bg.width * scale;
    const dh = bg.height * scale;
    ctx.drawImage(bg, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
    ctx.drawImage(cut, 0, 0, canvas.width, canvas.height);
    return canvasPng(canvas);
  } finally {
    cut.close();
    bg.close();
  }
}

export async function applyKeepForeground(original: Blob, generated: Blob[]): Promise<Blob[]> {
  if (generated.length === 0) return generated;
  let cutout: Blob;
  try {
    cutout = await cutProductBackgroundViaCloud(original);
  } catch {
    cutout = await cutProductBackground(original);
  }
  const orig = await createImageBitmap(original);
  try {
    const width = orig.width;
    const height = orig.height;
    return Promise.all(generated.map((image) => placeOriginalSubject(cutout, image, width, height)));
  } finally {
    orig.close();
  }
}
