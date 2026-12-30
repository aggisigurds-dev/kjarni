import { createRenderer, type faceRegions, type Look, type RegionMask, type SkinEdit } from './reshape';

const crcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
  let crc = byte;
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  return crc;
});

function pngChunk(type: string, data: Uint8Array) {
  const chunk = new Uint8Array(data.length + 12);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set(new TextEncoder().encode(type), 4);
  chunk.set(data, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < chunk.length - 4; i++) {
    crc = crcTable[(crc ^ chunk[i]) & 0xff] ^ (crc >>> 8);
  }
  view.setUint32(chunk.length - 4, crc ^ 0xffffffff);
  return chunk;
}

export async function exportFullResolutionPng(
  image: HTMLImageElement,
  warp: Float32Array,
  regions: ReturnType<typeof faceRegions>,
  skin?: SkinEdit,
  look?: Look,
  mask?: RegionMask | null,
  pixels?: HTMLCanvasElement,
) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const tileWidth = Math.min(width, 1024);
  const stripeHeight = Math.min(height, 256);
  const surface = document.createElement('canvas');
  surface.width = tileWidth;
  surface.height = stripeHeight;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  try {
    const active = createRenderer(surface, image, true, pixels);
    renderer = active;
    active.setMask(mask ?? null);
    active.prepare(warp, regions, false, skin, look);
    return await encodePngTiles(width, height, active.readTile, true);
  } finally {
    renderer?.destroy();
    surface.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
    surface.width = surface.height = 1;
  }
}

export async function encodePngTiles(
  width: number,
  height: number,
  readTile: (x: number, y: number, w: number, h: number, pixels: Uint8Array<ArrayBuffer>) => void,
  bottomUp = false,
) {
  const tileWidth = Math.min(width, 1024);
  const stripeHeight = Math.min(height, 256);
  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, width);
  headerView.setUint32(4, height);
  header[8] = 8; // Bits per channel.
  header[9] = 6; // RGBA.

  const parts: BlobPart[] = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('sRGB', new Uint8Array([0])),
  ];
  const compression = new CompressionStream('deflate');
  const writer = compression.writable.getWriter();
  const collect = (async () => {
    const reader = compression.readable.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(pngChunk('IDAT', value));
      }
    } finally {
      reader.releaseLock();
    }
  })();
  // Attach the rejection handler immediately while scanlines are still being fed.
  void collect.catch(() => {});

  try {
    const tile = new Uint8Array(tileWidth * stripeHeight * 4);
    const rowBytes = width * 4 + 1;
    for (let y = 0; y < height; y += stripeHeight) {
      const h = Math.min(stripeHeight, height - y);
      const stripe = new Uint8Array(rowBytes * h);
      for (let x = 0; x < width; x += tileWidth) {
        const w = Math.min(tileWidth, width - x);
        const bytes = w * 4;
        readTile(x, y, w, h, tile);
        for (let row = 0; row < h; row++) {
          const source = (bottomUp ? h - row - 1 : row) * bytes;
          stripe.set(tile.subarray(source, source + bytes), row * rowBytes + 1 + x * 4);
        }
      }
      // PNG Sub filter predicts each byte from the same channel in the previous pixel.
      for (let row = 0; row < h; row++) {
        const start = row * rowBytes;
        stripe[start] = 1;
        for (let byte = start + rowBytes - 1; byte >= start + 5; byte--) {
          stripe[byte] -= stripe[byte - 4];
        }
      }
      await writer.write(stripe);
      // Yield so the browser can paint and respond during large exports.
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    await writer.close();
    await collect;
    parts.push(pngChunk('IEND', new Uint8Array(0)));
    return new Blob(parts, { type: 'image/png' });
  } catch (error) {
    await writer.abort(error).catch(() => {});
    throw error;
  }
}
