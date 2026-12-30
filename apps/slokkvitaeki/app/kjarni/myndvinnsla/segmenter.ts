import { averageSkinColor, maskFromClasses } from './regions';
import type { Color, RegionMask } from './reshape';

const wasmRoot = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';
// Sama líkan og Líkami í ArtCraft notar (artcraft/likami/pose.ts → detectSkin).
const modelUrl =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite';

export type Segments = { mask: RegionMask; skinColor: Color | null };

/** Finnur manneskjur og húð (allra á myndinni) svo húð- og myndstillingar lendi á réttum stað. */
export async function createSegmenter() {
  const { ImageSegmenter, FilesetResolver } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks(wasmRoot);
  const segmenter = await ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetPath: modelUrl },
    runningMode: 'IMAGE',
    outputCategoryMask: false,
    outputConfidenceMasks: true,
  });
  return {
    segment(image: HTMLImageElement): Segments | null {
      const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
      const input = document.createElement('canvas');
      // Margfeldi af 4: MediaPipe hrynur á sumum öðrum breiddum (t.d. 719 px).
      input.width = Math.max(4, Math.round((image.naturalWidth * scale) / 4) * 4);
      input.height = Math.max(4, Math.round((image.naturalHeight * scale) / 4) * 4);
      const context = input.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(image, 0, 0, input.width, input.height);
      let mask: RegionMask | null = null;
      segmenter.segment(input, ({ confidenceMasks }) => {
        const [background, , bodySkin, faceSkin] = confidenceMasks ?? [];
        if (!background || !bodySkin || !faceSkin) return;
        const read = (source: typeof background) => ({ data: source.getAsFloat32Array(), width: source.width, height: source.height });
        mask = maskFromClasses(read(background), read(bodySkin), read(faceSkin));
      });
      if (!mask) return null;
      return { mask, skinColor: averageSkinColor(mask, context.getImageData(0, 0, input.width, input.height)) };
    },
    close: () => segmenter.close(),
  };
}
