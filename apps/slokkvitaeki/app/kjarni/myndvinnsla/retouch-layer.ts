/** Lagfæringarlag Myndvinnslu: burstarnir úr Móta (slétta húð, fjarlægja, afrita, lýsa,
 *  skyggja, skerpa, kontrast, endurheimta) vinna beint á dílum myndarinnar í fullri
 *  upplausn. Teiknivélin les strigann héðan í stað upprunalegu myndarinnar, svo mótun,
 *  húð- og myndstillingar leggjast ofan á lagfærðu myndina, bæði á skjá og við vistun. */

import type { Raster } from '../artcraft/studio/adjust';
import { EditHistory, clipRect, cutRect, unionRect, type Rect } from '../artcraft/mota/history';
import { applyRetouch, restoreRegion, type RetouchMode } from '../artcraft/mota/retouch';

export type RetouchTool = RetouchMode | 'restore';
import { dabPoints, type Pixel } from './retouch-stroke';

export type { Pixel };

type Stroke = {
  tool: RetouchTool;
  radius: number;
  strength: number;
  last: Pixel;
  start: Pixel;
  carry: number;
  rect: Rect | null;
  offset: Pixel | null;
};

export function createRetouchLayer(image: HTMLImageElement) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, width, height);
  const raster: Raster = { data: pixels.data, width, height };
  const history = new EditHistory();
  let original: Raster | null = null;
  let snapshot: Uint8ClampedArray | null = null;
  let stroke: Stroke | null = null;
  let anchor: Pixel | null = null;

  function originalRaster() {
    if (!original) {
      const sheet = document.createElement('canvas');
      sheet.width = width;
      sheet.height = height;
      const pen = sheet.getContext('2d', { willReadFrequently: true })!;
      pen.drawImage(image, 0, 0);
      original = { data: pen.getImageData(0, 0, width, height).data, width, height };
      sheet.width = sheet.height = 1;
    }
    return original;
  }

  function paint(rect: Rect) {
    context.putImageData(pixels, 0, 0, rect.x, rect.y, rect.w, rect.h);
  }

  function dab(at: Pixel, active: Stroke): Rect {
    const { tool, radius, strength } = active;
    if (tool === 'restore') restoreRegion(raster, originalRaster(), at.x, at.y, radius, strength);
    else if (tool === 'clone') {
      if (anchor) {
        active.offset ??= { x: active.start.x - anchor.x, y: active.start.y - anchor.y };
        applyRetouch(raster, at.x, at.y, radius, strength, 'clone', { srcX: at.x - active.offset.x, srcY: at.y - active.offset.y });
      }
    } else applyRetouch(raster, at.x, at.y, radius, strength, tool);
    const reach = Math.max(4, radius) + 2;
    return { x: at.x - reach, y: at.y - reach, w: reach * 2, h: reach * 2 };
  }

  function apply(area: Rect | null, active: Stroke): Rect | null {
    const rect = area && clipRect(area, width, height);
    if (!rect) return null;
    active.rect = unionRect(active.rect, rect);
    paint(rect);
    return rect;
  }

  return {
    canvas,
    width,
    height,
    get canUndo() { return history.canUndo; },
    get canRedo() { return history.canRedo; },
    get anchor() { return anchor; },
    setAnchor(point: Pixel | null) { anchor = point; },

    /** Byrjar strok; skilar svæðinu sem breyttist, eða null ef ekkert var málað. */
    begin(tool: RetouchTool, at: Pixel, radius: number, strength: number): Rect | null {
      if (tool === 'clone' && !anchor) return null;
      if (!snapshot || snapshot.length !== raster.data.length) snapshot = new Uint8ClampedArray(raster.data.length);
      snapshot.set(raster.data);
      stroke = { tool, radius: Math.max(1.5, radius), strength, last: at, start: at, carry: 0, rect: null, offset: null };
      return apply(dab(at, stroke), stroke);
    },

    move(to: Pixel): Rect | null {
      if (!stroke) return null;
      const step = dabPoints(stroke.last, to, Math.max(1, stroke.radius * 0.3), stroke.carry);
      stroke.carry = step.carry;
      stroke.last = to;
      let area: Rect | null = null;
      for (const point of step.points) area = unionRect(area, dab(point, stroke));
      return apply(area, stroke);
    },

    /** Lýkur stroki og geymir það sem var undir því, svo hægt sé að afturkalla. */
    end(): boolean {
      const done = stroke;
      stroke = null;
      if (!done?.rect || !snapshot) return false;
      history.pushPatch(done.rect, cutRect(snapshot, width, done.rect));
      return true;
    },

    /** Hættir við strok sem er í gangi (t.d. þegar annar fingur kemur á skjáinn). */
    cancel(): Rect | null {
      const done = stroke;
      stroke = null;
      if (!done?.rect || !snapshot) return null;
      raster.data.set(snapshot);
      paint(done.rect);
      return done.rect;
    },

    undo(): boolean {
      if (!history.canUndo) return false;
      history.undo(raster);
      context.putImageData(pixels, 0, 0);
      return true;
    },

    redo(): boolean {
      if (!history.canRedo) return false;
      history.redo(raster);
      context.putImageData(pixels, 0, 0);
      return true;
    },
  };
}

export type RetouchLayer = ReturnType<typeof createRetouchLayer>;
