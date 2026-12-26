/** Andlitsvörn — líma upprunalegu andlitin aftur ofan á viðgerða mynd.
 *  SeedVR2/DiffBIR/Clarity vinna allan rammann og geta breytt andlitsdráttum.
 *  Hér er oval frá MediaPipe FaceLandmarker notað sem mjúk gríma. */

export type FacePt = { x: number; y: number };

export type FaceEllipse = {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
};

export function ellipseFromPoints(points: readonly FacePt[]): FaceEllipse | null {
  if (points.length < 3) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  if (!Number.isFinite(minX) || maxX <= minX || maxY <= minY) return null;
  const rx = (maxX - minX) / 2;
  const ry = (maxY - minY) / 2;
  if (rx < 0.008 || ry < 0.008) return null;
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, rx, ry };
}

export function ringFromConnections(
  landmarks: readonly FacePt[],
  connections: ReadonlyArray<{ start: number; end: number }>,
): FacePt[] {
  if (!landmarks.length || !connections.length) return [];
  const next = new Map<number, number>();
  for (const c of connections) {
    if (!next.has(c.start)) next.set(c.start, c.end);
  }
  const start = connections[0].start;
  const ringIdx = [start];
  let cur = next.get(start);
  while (cur != null && cur !== start && ringIdx.length <= connections.length) {
    ringIdx.push(cur);
    cur = next.get(cur);
  }
  return ringIdx
    .map((i) => landmarks[i])
    .filter((p): p is FacePt => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y));
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gat ekki opnað mynd fyrir andlitsvörn"));
    img.src = src;
  });
}

let detectorPromise: Promise<{
  detect: (image: HTMLImageElement) => FacePt[][];
  oval: ReadonlyArray<{ start: number; end: number }>;
  close: () => void;
}> | null = null;

async function getDetector() {
  if (!detectorPromise) {
    detectorPromise = import("../myndvinnsla/face-detector")
      .then(async ({ createFaceDetector }) => {
        const det = await createFaceDetector();
        const raw = det.topology.oval as unknown;
        const oval: Array<{ start: number; end: number }> = [];
        if (Array.isArray(raw)) {
          for (const item of raw) {
            if (item && typeof item.start === "number" && typeof item.end === "number") {
              oval.push({ start: item.start, end: item.end });
            }
          }
        }
        return {
          detect: (image: HTMLImageElement) => det.detect(image) as FacePt[][],
          oval,
          close: det.close,
        };
      })
      .catch((err: unknown) => {
        detectorPromise = null;
        throw err;
      });
  }
  return detectorPromise;
}

export function blobOutputType(mime: string): { type: string; quality?: number } {
  const t = mime.toLowerCase();
  if (t.includes("jpeg") || t.includes("jpg")) return { type: "image/jpeg", quality: 0.95 };
  if (t.includes("webp")) return { type: "image/webp", quality: 0.92 };
  return { type: "image/png" };
}

export function ellipsesFromFaces(
  faces: readonly FacePt[][],
  oval: ReadonlyArray<{ start: number; end: number }>,
): FaceEllipse[] {
  const out: FaceEllipse[] = [];
  for (const landmarks of faces) {
    const ring = ringFromConnections(landmarks, oval);
    const ellipse = ellipseFromPoints(ring.length >= 3 ? ring : landmarks);
    if (ellipse) out.push(ellipse);
  }
  return out;
}

export function compositeOriginalFaces(
  orig: HTMLImageElement,
  restored: HTMLImageElement,
  ellipses: readonly FaceEllipse[],
  pad = 1.35,
): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = Math.max(1, restored.naturalWidth || restored.width);
  out.height = Math.max(1, restored.naturalHeight || restored.height);
  const ctx = out.getContext("2d");
  if (!ctx) return out;
  ctx.drawImage(restored, 0, 0, out.width, out.height);
  if (!ellipses.length) return out;

  const layer = document.createElement("canvas");
  layer.width = out.width;
  layer.height = out.height;
  const lctx = layer.getContext("2d");
  const mask = document.createElement("canvas");
  mask.width = out.width;
  mask.height = out.height;
  const mctx = mask.getContext("2d");
  if (!lctx || !mctx) return out;

  lctx.drawImage(orig, 0, 0, out.width, out.height);
  mctx.fillStyle = "#fff";
  for (const e of ellipses) {
    const rx = Math.max(4, e.rx * pad * out.width);
    const ry = Math.max(4, e.ry * pad * out.height);
    const blur = Math.max(6, Math.min(rx, ry) * 0.18);
    mctx.save();
    mctx.filter = `blur(${blur}px)`;
    mctx.beginPath();
    mctx.ellipse(e.cx * out.width, e.cy * out.height, rx, ry, 0, 0, Math.PI * 2);
    mctx.fill();
    mctx.restore();
  }
  lctx.globalCompositeOperation = "destination-in";
  lctx.drawImage(mask, 0, 0);
  ctx.drawImage(layer, 0, 0);
  return out;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Andlitsvörn gat ekki búið til mynd"));
      },
      type,
      quality,
    );
  });
}

export type FaceProtectResult = {
  blob: Blob;
  faces: number;
  skipped?: "video" | "no-face" | "moved" | "reframed";
  error?: string;
};

/** Andlit upprunamyndar sem eru enn á sama stað og í sömu stærð í útkomunni.
 *  Líkön sem endurteikna myndina geta fært höfuðið eða snúið því; þá má ekki líma
 *  gamla andlitið yfir, því það lenti á röngum stað. */
export function facesStillInPlace(
  original: readonly FaceEllipse[],
  result: readonly FaceEllipse[],
): FaceEllipse[] {
  return original.filter((face) =>
    result.some((found) => {
      const shift = Math.hypot((found.cx - face.cx) / face.rx, (found.cy - face.cy) / face.ry);
      const grow = (found.rx * found.ry) / (face.rx * face.ry);
      return shift < 0.35 && grow > 0.6 && grow < 1.65;
    }),
  );
}

/** Sama snið fyrir og eftir? Útvíkkun og skurður breyta rammanum og þá passa hnitin ekki. */
export function sameFraming(a: { width: number; height: number }, b: { width: number; height: number }): boolean {
  if (!(a.width > 0 && a.height > 0 && b.width > 0 && b.height > 0)) return false;
  const ratio = (a.width / a.height) / (b.width / b.height);
  return ratio > 0.98 && ratio < 1.02;
}

export function faceProtectNotice(result: FaceProtectResult): { status?: string; error?: string } {
  if (result.error) {
    return { error: `Viðgerð tókst en andlitið var ekki varið: ${result.error}` };
  }
  if (result.faces > 0) return { status: `Klárað · ${result.faces} andlit óbreytt` };
  if (result.skipped === "no-face") return { status: "Klárað · ekkert andlit fannst til að verja" };
  if (result.skipped === "moved") return { status: "Andlitið fannst ekki á sama stað í útkomunni og var því ekki límt yfir" };
  if (result.skipped === "reframed") return { status: "Útkoman er í öðru sniði en upprunamyndin; andlit var ekki varið" };
  return {};
}

/** Skilar upprunalegu blobinu óbreyttu ef ekkert andlit finnst eða inntak er myndband.
 *  Ef greining/MediaPipe bregst er útkoman óvarin og `error` sett — kallarinn
 *  má ekki sýna það sem heppnaða andlitsvörn. */
export async function protectOriginalFaces(
  originalSrc: string,
  restored: Blob,
  onStatus?: (text: string) => void,
  /** Fyrir líkön sem endurteikna myndina: límir aðeins andlit sem eru enn á sama stað. */
  strict = false,
): Promise<FaceProtectResult> {
  if (!restored.type.startsWith("image/")) return { blob: restored, faces: 0, skipped: "video" };
  onStatus?.("Ver andlit…");
  const restoredUrl = URL.createObjectURL(restored);
  try {
    const [orig, resultImg, detector] = await Promise.all([
      loadImage(originalSrc),
      loadImage(restoredUrl),
      getDetector(),
    ]);
    const faces = detector.detect(orig);
    const ellipses = ellipsesFromFaces(faces, detector.oval);
    if (!ellipses.length) return { blob: restored, faces: 0, skipped: "no-face" };
    let keep = ellipses;
    if (strict) {
      const size = (img: HTMLImageElement) => ({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
      if (!sameFraming(size(orig), size(resultImg))) return { blob: restored, faces: 0, skipped: "reframed" };
      keep = facesStillInPlace(ellipses, ellipsesFromFaces(detector.detect(resultImg), detector.oval));
      if (!keep.length) return { blob: restored, faces: 0, skipped: "moved" };
    }
    const canvas = compositeOriginalFaces(orig, resultImg, keep);
    const out = blobOutputType(restored.type);
    const blob = await canvasToBlob(canvas, out.type, out.quality);
    return { blob, faces: keep.length };
  } catch (err) {
    return {
      blob: restored,
      faces: 0,
      error: err instanceof Error ? err.message : "Andlitsvörn mistókst",
    };
  } finally {
    URL.revokeObjectURL(restoredUrl);
  }
}
