export type Point = { x: number; y: number };
export type Brush = 'push' | 'pinch' | 'expand' | 'restore';

export const faceControls = {
  eyes: 'Augu',
  nose: 'Nef',
  lips: 'Varir',
  jaw: 'Kjálki',
  face: 'Andlitsbreidd',
} as const;

export type FaceSettings = Record<keyof typeof faceControls, number>;
export const initialFace: FaceSettings = { eyes: 0, nose: 0, lips: 0, jaw: 0, face: 0 };

export const skinControls = {
  tan: 'Brúnka',
  even: 'Jafna brúnku',
  red: 'Rauður blær',
  yellow: 'Gulur blær',
  light: 'Birtustig',
} as const;

export type SkinSettings = Record<keyof typeof skinControls, number>;
export type Color = [number, number, number];
export type SkinEdit = { sample: Color; settings: SkinSettings };
export const initialSkin: SkinSettings = { tan: 0, even: 0, red: 0, yellow: 0, light: 0 };

export const WARP_GRID = 128;
const gridSize = WARP_GRID;
const stride = gridSize + 1;
export const emptyWarp = (): Float32Array => new Float32Array(stride * stride * 2);

export function addWarp(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = a[i] + b[i];
  return out;
}

function falloff(distance: number) {
  return Math.max(0, 1 - distance ** 2) ** 2;
}

export function applyBrush(
  warp: Float32Array,
  from: Point,
  to: Point,
  radius: number,
  strength: number,
  brush: Brush,
  aspect: number,
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx * aspect, dy);
  const steps = Math.max(1, Math.ceil(distance / (radius * 0.25)));
  const flow = Math.min(0.25, 0.13 * distance / (steps * radius));

  for (let step = 1; step <= steps; step++) {
    const cx = from.x + dx * step / steps;
    const cy = from.y + dy * step / steps;
    const left = Math.max(1, Math.ceil((cx - radius / aspect) * gridSize));
    const right = Math.min(gridSize - 1, Math.floor((cx + radius / aspect) * gridSize));
    const top = Math.max(1, Math.ceil((cy - radius) * gridSize));
    const bottom = Math.min(gridSize - 1, Math.floor((cy + radius) * gridSize));

    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const rx = x / gridSize - cx;
        const ry = y / gridSize - cy;
        const weight = strength * falloff(Math.hypot(rx * aspect, ry) / radius);
        const i = (y * stride + x) * 2;

        // The field maps output coordinates back into the original image.
        if (brush === 'restore') {
          warp[i] *= 1 - weight * (distance ? flow * 2 : 0.35);
          warp[i + 1] *= 1 - weight * (distance ? flow * 2 : 0.35);
        } else if (brush === 'push') {
          warp[i] -= weight * dx / steps;
          warp[i + 1] -= weight * dy / steps;
        } else {
          const direction = brush === 'pinch' ? 1 : -1;
          const amount = weight * direction * (distance ? flow : 0.13);
          warp[i] += rx * amount;
          warp[i + 1] += ry * amount;
        }
      }
    }
  }
}

type Region = {
  center: Point;
  width: number;
  height: number;
  amountX: number;
  amountY: number;
};

export function faceRegions(landmarks: Point[], settings: FaceSettings): Region[] {
  const center = (a: number, b: number): Point => ({
    x: (landmarks[a].x + landmarks[b].x) / 2,
    y: (landmarks[a].y + landmarks[b].y) / 2,
  });
  const width = Math.abs(landmarks[454].x - landmarks[234].x);
  const height = Math.abs(landmarks[152].y - landmarks[10].y);
  if (width < 0.01 || height < 0.01) return [];

  const make = (point: Point, rx: number, ry: number, sx: number, sy: number): Region => ({
    center: point, width: width * rx, height: height * ry, amountX: sx / 100, amountY: sy / 100,
  });
  return [
    make(center(33, 133), 0.24, 0.19, settings.eyes, settings.eyes),
    make(center(362, 263), 0.24, 0.19, settings.eyes, settings.eyes),
    make(landmarks[2], 0.24, 0.21, settings.nose, settings.nose * 0.3),
    make(center(13, 14), 0.33, 0.15, settings.lips * 0.45, settings.lips),
    make(center(152, 17), 0.82, 0.37, settings.jaw, 0),
    make(center(234, 454), 0.85, 0.62, settings.face, 0),
  ].filter((region) => region.amountX !== 0 || region.amountY !== 0);
}

export function shader(gl: WebGLRenderingContext, type: number, source: string) {
  const value = gl.createShader(type)!;
  gl.shaderSource(value, source);
  gl.compileShader(value);
  if (!gl.getShaderParameter(value, gl.COMPILE_STATUS)) throw new Error('WebGL shader failed');
  return value;
}

export function createRenderer(canvas: HTMLCanvasElement, image: HTMLImageElement, tiled = false) {
  const context = canvas.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false });
  if (!context) throw new Error('WebGL is unavailable');
  const gl: WebGLRenderingContext = context;
  const program = gl.createProgram()!;
  const vertex = shader(gl, gl.VERTEX_SHADER, `
    attribute vec2 position;
    attribute vec2 sourcePoint;
    uniform vec4 viewportRect;
    uniform vec4 textureRect;
    varying highp vec2 uv;
    void main() {
      vec2 target = (position - viewportRect.xy) / viewportRect.zw;
      gl_Position = vec4(target.x * 2.0 - 1.0, 1.0 - target.y * 2.0, 0.0, 1.0);
      uv = (sourcePoint - textureRect.xy) / textureRect.zw;
    }
  `);
  const fragment = shader(gl, gl.FRAGMENT_SHADER, `
    precision highp float;
    varying highp vec2 uv;
    uniform sampler2D photo;
    uniform vec3 skinSample;
    uniform vec4 skinAdjust;
    uniform float skinLight;

    vec3 toYCbCr(vec3 rgb) {
      float y = dot(rgb, vec3(0.299, 0.587, 0.114));
      return vec3(y, (rgb.b - y) * 0.564, (rgb.r - y) * 0.713);
    }

    void main() {
      vec4 original = texture2D(photo, uv);
      if (skinSample.x < 0.0) {
        gl_FragColor = original;
        return;
      }

      vec3 tone = toYCbCr(original.rgb);
      vec3 reference = toYCbCr(skinSample);
      float chromaDistance = length((tone.yz - reference.yz) * vec2(1.15, 0.95));
      float chromaMask = 1.0 - smoothstep(0.028, 0.105, chromaDistance);
      float lumaDelta = abs(tone.x - reference.x);
      float mask = chromaMask * (1.0 - smoothstep(0.30, 0.60, lumaDelta));
      float brightness = clamp(reference.x - tone.x, -0.22, 0.22) * skinAdjust.y * 0.42;
      float mids = smoothstep(0.025, 0.30, tone.x) * (1.0 - smoothstep(0.70, 0.99, tone.x));
      brightness += (-0.15 * skinAdjust.x + 0.14 * skinLight) * mids;

      // Keep the skin's own chroma when tanning. Tint corrections are independent.
      vec2 tint = vec2(-0.042 * skinAdjust.w, 0.045 * skinAdjust.z) * mids;
      tone += mask * vec3(brightness, tint);
      vec3 rgb = tone.x + vec3(1.403 * tone.z, -0.344 * tone.y - 0.714 * tone.z, 1.773 * tone.y);
      gl_FragColor = vec4(clamp(rgb, 0.0, 1.0), original.a);
    }
  `);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('WebGL linking failed');
  gl.useProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);

  const vertices = new Float32Array(stride * stride * 4);
  const indices = new Uint16Array(gridSize * gridSize * 6);
  for (let y = 0; y < stride; y++) {
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x;
      vertices[i * 4] = x / gridSize;
      vertices[i * 4 + 1] = y / gridSize;
      if (x < gridSize && y < gridSize) {
        indices.set([i, i + 1, i + stride, i + 1, i + stride + 1, i + stride], (y * gridSize + x) * 6);
      }
    }
  }

  const geometry = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, geometry);
  const position = gl.getAttribLocation(program, 'position');
  const sourcePoint = gl.getAttribLocation(program, 'sourcePoint');
  gl.enableVertexAttribArray(position);
  gl.enableVertexAttribArray(sourcePoint);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 16, 0);
  gl.vertexAttribPointer(sourcePoint, 2, gl.FLOAT, false, 16, 8);

  const elements = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const viewportRect = gl.getUniformLocation(program, 'viewportRect');
  const textureRect = gl.getUniformLocation(program, 'textureRect');
  const skinSample = gl.getUniformLocation(program, 'skinSample');
  const skinAdjust = gl.getUniformLocation(program, 'skinAdjust');
  const skinLight = gl.getUniformLocation(program, 'skinLight');
  const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const source = document.createElement('canvas');
  const sourcePixels = source.getContext('2d')!;

  function loadTexture(x: number, y: number, w: number, h: number, outputW = w, outputH = h) {
    if (outputW > maxSize || outputH > maxSize) throw new Error('Image section exceeds the WebGL texture limit');
    source.width = outputW;
    source.height = outputH;
    sourcePixels.drawImage(image, x, y, w, h, 0, 0, outputW, outputH);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (gl.getError() !== gl.NO_ERROR) throw new Error('Could not load image texture');
    gl.uniform4f(textureRect, x / width, y / height, w / width, h / height);
  }

  if (!tiled) {
    const scale = Math.min(1, maxSize / Math.max(width, height), canvas.width / width);
    loadTexture(0, 0, width, height, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
    gl.uniform4f(viewportRect, 0, 0, 1, 1);
    source.width = source.height = 1;
  }

  function prepare(warp: Float32Array, regions: Region[], original = false, skin?: SkinEdit) {
    if (!original && skin && Object.values(skin.settings).some((value) => value !== 0)) {
      const { tan, even, red, yellow, light } = skin.settings;
      gl.uniform3f(skinSample, ...skin.sample);
      gl.uniform4f(skinAdjust, tan / 100, even / 100, red / 100, yellow / 100);
      gl.uniform1f(skinLight, light / 100);
    } else {
      gl.uniform3f(skinSample, -1, 0, 0);
    }

    for (let i = 0; i < vertices.length / 4; i++) {
      const x = vertices[i * 4];
      const y = vertices[i * 4 + 1];
      let sourceX = x;
      let sourceY = y;
      if (!original) {
        sourceX += warp[i * 2];
        sourceY += warp[i * 2 + 1];
        for (const region of regions) {
          const dx = x - region.center.x;
          const dy = y - region.center.y;
          const weight = falloff(Math.hypot(dx / region.width, dy / region.height));
          sourceX -= dx * weight * region.amountX;
          sourceY -= dy * weight * region.amountY;
        }
      }
      vertices[i * 4 + 2] = sourceX;
      vertices[i * 4 + 3] = sourceY;
    }
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
  }

  function draw(warp: Float32Array, regions: Region[], original: boolean, skin?: SkinEdit) {
    prepare(warp, regions, original, skin);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  }

  function readTile(x: number, y: number, w: number, h: number, pixels: Uint8Array<ArrayBuffer>) {
    // The piecewise-linear mesh reaches its extrema at vertices. Include the
    // surrounding vertices and an extra texel for interpolation at crop borders.
    const firstRow = Math.floor(y / height * gridSize);
    const lastRow = Math.ceil((y + h) / height * gridSize);
    const firstCol = Math.floor(x / width * gridSize);
    const lastCol = Math.ceil((x + w) / width * gridSize);
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;

    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstCol; col <= lastCol; col++) {
        const index = (row * stride + col) * 4;
        const sx = Math.max(0, Math.min(width, vertices[index + 2] * width));
        const sy = Math.max(0, Math.min(height, vertices[index + 3] * height));
        minX = Math.min(minX, sx);
        minY = Math.min(minY, sy);
        maxX = Math.max(maxX, sx);
        maxY = Math.max(maxY, sy);
      }
    }

    const left = Math.max(0, Math.floor(minX) - 1);
    const top = Math.max(0, Math.floor(minY) - 1);
    const right = Math.min(width, Math.ceil(maxX) + 1);
    const bottom = Math.min(height, Math.ceil(maxY) + 1);
    loadTexture(left, top, right - left, bottom - top);
    gl.viewport(0, 0, w, h);
    gl.uniform4f(viewportRect, x / width, y / height, w / width, h / height);
    gl.drawElements(gl.TRIANGLES, (lastRow - firstRow) * gridSize * 6, gl.UNSIGNED_SHORT, firstRow * gridSize * 12);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    if (gl.getError() !== gl.NO_ERROR) throw new Error('Could not render image section');
  }

  function sampleColor(point: Point): Color | null {
    const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(point.x * canvas.width)));
    const y = Math.max(0, Math.min(canvas.height - 1, Math.floor((1 - point.y) * canvas.height)));
    const left = Math.max(0, x - 2);
    const bottom = Math.max(0, y - 2);
    const w = Math.min(canvas.width, x + 3) - left;
    const h = Math.min(canvas.height, y + 3) - bottom;
    const pixels = new Uint8Array(w * h * 4);
    gl.readPixels(left, bottom, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const color: Color = [0, 0, 0];
    let count = 0;
    for (let offset = 0; offset < pixels.length; offset += 4) {
      if (pixels[offset + 3] < 230) continue;
      for (let channel = 0; channel < 3; channel++) color[channel] += pixels[offset + channel];
      count++;
    }
    if (!count) return null;
    return [color[0] / (count * 255), color[1] / (count * 255), color[2] / (count * 255)];
  }

  function destroy() {
    gl.deleteTexture(texture);
    gl.deleteBuffer(geometry);
    gl.deleteBuffer(elements);
    gl.deleteProgram(program);
    source.width = source.height = 1;
  }

  return { draw, prepare, readTile, sampleColor, destroy };
}
