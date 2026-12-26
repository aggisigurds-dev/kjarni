import type { createFaceDetector } from '../face-detector';
import { encodePngTiles } from '../png-export';
import { shader, type Point } from '../reshape';

type Topology = Awaited<ReturnType<typeof createFaceDetector>>['topology'];
type DetectedPhoto = { image: HTMLImageElement; face: Point[] };
type Rect = { x: number; y: number; width: number; height: number };

export type FacePatch = Rect & { canvas: HTMLCanvasElement };

// MediaPipe leaves the inner eyes and mouth open in the face tessellation.
const innerRings = [
  [157, 173, 133, 155, 154, 153, 145, 144, 163, 7, 33, 246, 161, 160, 159, 158],
  [387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386],
  [14, 87, 178, 88, 95, 78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317],
];

function ringCenter(points: Point[], ring: number[]): Point {
  return ring.reduce((center, index) => ({
    x: center.x + points[index].x / ring.length,
    y: center.y + points[index].y / ring.length,
  }), { x: 0, y: 0 });
}

function cropFace({ image, face }: DetectedPhoto, topology: Topology): Rect {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const corners = topology.oval.map(({ start }) => face[start]);
  const x = Math.max(0, Math.floor(Math.min(...corners.map((p) => p.x)) * width) - 2);
  const y = Math.max(0, Math.floor(Math.min(...corners.map((p) => p.y)) * height) - 2);
  const right = Math.min(width, Math.ceil(Math.max(...corners.map((p) => p.x)) * width) + 2);
  const bottom = Math.min(height, Math.ceil(Math.max(...corners.map((p) => p.y)) * height) + 2);
  return { x, y, width: Math.max(1, right - x), height: Math.max(1, bottom - y) };
}

function distanceToEdge(point: Point, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy);
}

function cheekColor({ face, image }: DetectedPhoto) {
  const canvas = document.createElement('canvas');
  canvas.width = 7;
  canvas.height = 7;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const color = [0, 0, 0];
  // Small patches on both cheeks and the forehead give a robust color reference.
  for (const i of [50, 280, 151]) {
    const x = face[i].x * image.naturalWidth;
    const y = face[i].y * image.naturalHeight;
    ctx.clearRect(0, 0, 7, 7);
    ctx.drawImage(image, x - 4, y - 4, 8, 8, 0, 0, 7, 7);
    const pixels = ctx.getImageData(0, 0, 7, 7).data;
    for (let j = 0; j < pixels.length; j += 4) {
      for (let channel = 0; channel < 3; channel++) color[channel] += pixels[j + channel] / (147 * 255);
    }
  }
  return color;
}

export function renderFacePatch(source: DetectedPhoto, target: DetectedPhoto, topology: Topology, feather: number, colorMatch: number): FacePatch {
  const src = cropFace(source, topology);
  const dst = cropFace(target, topology);
  const surface = document.createElement('canvas');
  const gl = surface.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false });
  if (!gl) throw new Error('WebGL is unavailable');
  const donor = document.createElement('canvas');
  try {
    const limit = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number);
    const donorScale = Math.min(1, limit / Math.max(src.width, src.height));
    const patchScale = Math.min(1, limit / Math.max(dst.width, dst.height));
    donor.width = Math.max(1, Math.round(src.width * donorScale));
    donor.height = Math.max(1, Math.round(src.height * donorScale));
    donor.getContext('2d')!.drawImage(source.image, src.x, src.y, src.width, src.height, 0, 0, donor.width, donor.height);
    surface.width = Math.max(1, Math.round(dst.width * patchScale));
    surface.height = Math.max(1, Math.round(dst.height * patchScale));

    const vertex = shader(gl, gl.VERTEX_SHADER, `
      attribute vec2 position;
      attribute vec2 samplePoint;
      attribute float edgeOpacity;
      varying highp vec2 uv;
      varying float opacity;
      void main() {
        gl_Position = vec4(2.0 * position.x - 1.0, 1.0 - 2.0 * position.y, 0.0, 1.0);
        uv = samplePoint;
        opacity = edgeOpacity;
      }
    `);
    const fragment = shader(gl, gl.FRAGMENT_SHADER, `
      precision highp float;
      uniform sampler2D donor;
      uniform vec3 tint;
      varying highp vec2 uv;
      varying float opacity;
      void main() {
        vec4 pixel = texture2D(donor, uv);
        gl_FragColor = vec4(clamp(pixel.rgb + tint, 0.0, 1.0), pixel.a * opacity);
      }
    `);
    const program = gl.createProgram()!;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('WebGL linking failed');
    gl.useProgram(program);
    const points = target.face.map((p) => ({
      x: (p.x * target.image.naturalWidth - dst.x) / dst.width,
      y: (p.y * target.image.naturalHeight - dst.y) / dst.height,
    }));
    const edges = topology.oval.map(({ start, end }) => [points[start], points[end]] as const);
    const sourcePoints = source.face.slice();
    const indices = topology.triangles.map((edge) => edge.start);
    for (const ring of innerRings) {
      const center = points.length;
      points.push(ringCenter(points, ring));
      sourcePoints.push(ringCenter(sourcePoints, ring));
      for (let i = 0; i < ring.length; i++) {
        indices.push(ring[i], ring[(i + 1) % ring.length], center);
      }
    }
    const vertices = new Float32Array(points.length * 5);
    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      const from = sourcePoints[i];
      const edge = Math.min(...edges.map(([a, b]) => distanceToEdge(point, a, b)));
      const t = Math.min(1, edge / feather);
      vertices.set([
        point.x, point.y,
        (from.x * source.image.naturalWidth - src.x) / src.width,
        (from.y * source.image.naturalHeight - src.y) / src.height,
        t * t * (3 - 2 * t),
      ], i * 5);
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    for (const [name, size, offset] of [['position', 2, 0], ['samplePoint', 2, 8], ['edgeOpacity', 1, 16]] as const) {
      const index = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, 20, offset);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Uint16Array.from(indices), gl.STATIC_DRAW);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, donor);
    const from = cheekColor(source);
    const to = cheekColor(target);
    const tint = to.map((value, i) => Math.max(-0.3, Math.min(0.3, value - from[i])) * colorMatch);
    gl.uniform3f(gl.getUniformLocation(program, 'tint'), tint[0], tint[1], tint[2]);
    gl.viewport(0, 0, surface.width, surface.height);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    if (gl.getError() !== gl.NO_ERROR) throw new Error('Face mesh rendering failed');

    const canvas = document.createElement('canvas');
    canvas.width = surface.width;
    canvas.height = surface.height;
    canvas.getContext('2d')!.drawImage(surface, 0, 0);
    return { ...dst, canvas };
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    surface.width = surface.height = donor.width = donor.height = 1;
  }
}

export async function saveFaceSwap(target: HTMLImageElement, patch: FacePatch, strength: number) {
  const tile = document.createElement('canvas');
  tile.width = Math.min(target.naturalWidth, 1024);
  tile.height = Math.min(target.naturalHeight, 256);
  const ctx = tile.getContext('2d', { willReadFrequently: true })!;
  try {
    return await encodePngTiles(target.naturalWidth, target.naturalHeight, (x, y, w, h, pixels) => {
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(target, x, y, w, h, 0, 0, w, h);
      if (x < patch.x + patch.width && x + w > patch.x && y < patch.y + patch.height && y + h > patch.y) {
        ctx.globalAlpha = strength;
        ctx.drawImage(patch.canvas, patch.x - x, patch.y - y, patch.width, patch.height);
        ctx.globalAlpha = 1;
      }
      pixels.set(ctx.getImageData(0, 0, w, h).data);
    });
  } finally {
    tile.width = tile.height = 1;
  }
}
