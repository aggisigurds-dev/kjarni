/** Púsla: lagskipt myndsamsetning. Upprunalegu punktarnir á hverju lagi
 *  haldast; stærð, birta og staðsetning eru stillingar ofan á, ekki ný
 *  smækkuð mynd. Útflutningur er PNG í pixlum borðsins. */

export type LayerKind = "bakgrunnur" | "hlutur" | "persona";

export type BoardSize = { width: number; height: number };

export type LayerSpec = {
  id: string;
  name: string;
  kind: LayerKind;
  nativeW: number;
  nativeH: number;
  /** Miðja lagsins á borðinu, í pixlum. */
  x: number;
  y: number;
  /** 1 = einn upprunalegur punktur = einn punktur á borðinu. */
  scale: number;
  rotation: number;
  /** −100…100, 0 = óbreytt. */
  brightness: number;
  contrast: number;
  /** 0…1 */
  opacity: number;
  visible: boolean;
};

export const BOARD_PRESETS: ReadonlyArray<{ id: string; width: number; height: number; label: string }> = [
  { id: "fullhd", width: 1920, height: 1080, label: "1920 × 1080" },
  { id: "qhd", width: 2560, height: 1440, label: "2560 × 1440" },
  { id: "uhd", width: 3840, height: 2160, label: "3840 × 2160" },
  { id: "8k", width: 7680, height: 4320, label: "7680 × 4320" },
  { id: "square", width: 2048, height: 2048, label: "2048 × 2048" },
  { id: "story", width: 1080, height: 1920, label: "1080 × 1920" },
];

/** Sama tala og MAX_NATIVE_SIDE. Undir þessu: engin niðurskölun. */
export const MAX_BOARD = 16384;

export function clampBoard(width: number, height: number): BoardSize {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const longest = Math.max(w, h);
  if (longest <= MAX_BOARD) return { width: w, height: h };
  const k = MAX_BOARD / longest;
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

export function coverScale(nativeW: number, nativeH: number, board: BoardSize): number {
  return Math.max(board.width / nativeW, board.height / nativeH);
}

export function fitScale(nativeW: number, nativeH: number, board: BoardSize, fill = 0.72): number {
  return Math.min((board.width * fill) / nativeW, (board.height * fill) / nativeH);
}

export function placeLayer(
  kind: LayerKind,
  nativeW: number,
  nativeH: number,
  board: BoardSize,
): Pick<LayerSpec, "x" | "y" | "scale"> {
  const scale = kind === "bakgrunnur" ? coverScale(nativeW, nativeH, board) : fitScale(nativeW, nativeH, board);
  return { x: board.width / 2, y: board.height / 2, scale };
}

export function layerDrawSize(layer: Pick<LayerSpec, "nativeW" | "nativeH" | "scale">): { w: number; h: number } {
  return { w: layer.nativeW * layer.scale, h: layer.nativeH * layer.scale };
}

/** CSS `filter` fyrir birtu og contrast. 0 = óbreytt. */
export function layerFilter(brightness: number, contrast: number): string {
  const b = 1 + brightness / 100;
  const c = 1 + contrast / 100;
  return `brightness(${b}) contrast(${c})`;
}

export function nextLayerName(kind: LayerKind, existing: ReadonlyArray<{ kind: LayerKind }>): string {
  const n = existing.filter((l) => l.kind === kind).length + 1;
  if (kind === "bakgrunnur") return n === 1 ? "Bakgrunnur" : `Bakgrunnur ${n}`;
  if (kind === "persona") return n === 1 ? "Persóna" : `Persóna ${n}`;
  return n === 1 ? "Hluti" : `Hluti ${n}`;
}

export const EXPORT_PNG = "image/png" as const;
export const EXPORT_JPEG_QUALITY = 1;
