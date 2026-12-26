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
  even: 'Jafna lit',
  texture: 'Áferð',
  red: 'Rauður blær',
  yellow: 'Gulur blær',
  light: 'Birtustig',
  range: 'Svið húðar',
} as const;

export type SkinSettings = Record<keyof typeof skinControls, number>;
export type Color = [number, number, number];
export type SkinEdit = { sample: Color; settings: SkinSettings };
export const initialSkin: SkinSettings = { tan: 0, even: 0, texture: 0, red: 0, yellow: 0, light: 0, range: 0 };

export const lookControls = {
  sharp: 'Skerpa',
  clarity: 'Skýrleiki',
  light: 'Birta',
  contrast: 'Birtuskil',
  color: 'Litir',
  warmth: 'Hlýja',
  highlights: 'Ljósir tónar',
  shadows: 'Skuggar',
} as const;

export type LookSettings = Record<keyof typeof lookControls, number>;
/** Sömu stillingar tvisvar: manneskjan og umhverfið í kring. */
export type Look = { person: LookSettings; surround: LookSettings };
export const initialLook: LookSettings = { sharp: 0, clarity: 0, light: 0, contrast: 0, color: 0, warmth: 0, highlights: 0, shadows: 0 };

/** Svæðagríma í upprunahnitum, 0..255: R = manneskja, G = húð úr greiningu (ef `skin`),
 *  B = húð máluð inn handvirkt, A = 0 þar sem húð var máluð burt. Sjá regions.ts. */
export type RegionMask = { data: Uint8Array; width: number; height: number; skin: boolean; person: boolean };

/** Lengsti radíus sem síurnar sækja í, sem hlutfall af lengri hlið myndar. */
const FILTER_REACH = 0.011;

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

/** Hraði Minnka/Stækka: hlutfallsleg stærðarbreyting í miðju á sekúndu við fullan styrk. */
const BRUSH_RATE = 1.5;

/** Ýta fylgir færslu bendilsins. Minnka, Stækka og Laga til baka safnast upp
 *  með tíma (`seconds`), líka þegar bendillinn er kyrr. */
export function applyBrush(
  warp: Float32Array,
  from: Point,
  to: Point,
  radius: number,
  strength: number,
  brush: Brush,
  aspect: number,
  seconds = 0,
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx * aspect, dy);
  const steps = Math.max(1, Math.ceil(distance / (radius * 0.25)));
  const dose = seconds / steps;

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
        const shape = falloff(Math.hypot(rx * aspect, ry) / radius);
        const weight = strength * shape;
        const i = (y * stride + x) * 2;

        // The field maps output coordinates back into the original image.
        if (brush === 'restore') {
          const keep = 1 - Math.min(1, weight * 5 * dose);
          warp[i] *= keep;
          warp[i + 1] *= keep;
        } else if (brush === 'push') {
          warp[i] -= weight * dx / steps;
          warp[i + 1] -= weight * dy / steps;
        } else {
          let amount = weight * BRUSH_RATE * dose * (brush === 'pinch' ? 1 : -1);
          // Þak á uppsöfnun svo netið brotni aldrei saman (sami pixill tvisvar).
          const span = rx * rx + ry * ry;
          const now = warp[i] * rx + warp[i + 1] * ry;
          const limit = brush === 'pinch' ? shape * span : -0.8 * span;
          const next = now + amount * span;
          if (brush === 'pinch' ? next > limit : next < limit) {
            amount = span > 0 && (brush === 'pinch' ? now < limit : now > limit) ? (limit - now) / span : 0;
          }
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

/** Hvaðan í myndinni díllinn á `point` kemur eftir andlitsmótun (sama færsla og teiknivélin notar). */
export function regionSource(point: Point, source: Point, regions: Region[]): Point {
  let { x, y } = source;
  for (const region of regions) {
    const dx = point.x - region.center.x;
    const dy = point.y - region.center.y;
    const weight = falloff(Math.hypot(dx / region.width, dy / region.height));
    x -= dx * weight * region.amountX;
    y -= dy * weight * region.amountY;
  }
  return { x, y };
}

export function shader(gl: WebGLRenderingContext, type: number, source: string) {
  const value = gl.createShader(type)!;
  gl.shaderSource(value, source);
  gl.compileShader(value);
  if (!gl.getShaderParameter(value, gl.COMPILE_STATUS)) throw new Error('WebGL shader failed: ' + gl.getShaderInfoLog(value));
  return value;
}

/** `pixels`: lagfærð útgáfa myndarinnar (jafnstór strigi) sem er teiknuð í stað `image`. */
export function createRenderer(canvas: HTMLCanvasElement, image: HTMLImageElement, tiled = false, pixels?: HTMLCanvasElement) {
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
    varying highp vec2 maskUv;
    void main() {
      vec2 target = (position - viewportRect.xy) / viewportRect.zw;
      gl_Position = vec4(target.x * 2.0 - 1.0, 1.0 - target.y * 2.0, 0.0, 1.0);
      uv = (sourcePoint - textureRect.xy) / textureRect.zw;
      maskUv = sourcePoint;
    }
  `);
  const fragment = shader(gl, gl.FRAGMENT_SHADER, `
    precision highp float;
    varying highp vec2 uv;
    varying highp vec2 maskUv;
    uniform sampler2D photo;
    uniform sampler2D regionMask;
    uniform float maskMode;
    uniform float effects;
    uniform float reveal;
    uniform vec2 tapUnit;
    uniform vec3 skinSample;
    uniform vec4 skinAdjust;
    uniform vec3 skinExtra;
    uniform vec4 lookPerson;
    uniform vec4 lookSurround;
    uniform vec4 lookTint;
    uniform vec4 lookTone;

    const vec3 LUMA = vec3(0.299, 0.587, 0.114);

    vec3 toYCbCr(vec3 rgb) {
      float y = dot(rgb, LUMA);
      return vec3(y, (rgb.b - y) * 0.564, (rgb.r - y) * 0.713);
    }

    vec3 ring(float radius, float turn) {
      vec3 sum = vec3(0.0);
      for (int i = 0; i < 8; i++) {
        float angle = (float(i) + turn) * 0.7853982;
        sum += texture2D(photo, uv + vec2(cos(angle), sin(angle)) * radius * tapUnit).rgb;
      }
      return sum / 8.0;
    }

    void main() {
      vec4 original = texture2D(photo, uv);
      if (effects < 0.5) {
        gl_FragColor = original;
        return;
      }

      vec3 rgb = original.rgb;
      vec4 region = texture2D(regionMask, maskUv);
      float person = smoothstep(0.3, 0.7, region.r);

      // fine = smáatriði (svitaholur, brúnir), soft = stærri form (skuggar, blettir).
      vec3 fine = rgb;
      vec3 soft = rgb;
      if (effects > 1.5) {
        fine = (rgb * 2.0 + ring(0.0011, 0.0) * 8.0) / 10.0;
        soft = (rgb + ring(0.0048, 0.5) * 8.0 + ring(${FILTER_REACH.toFixed(4)}, 0.0) * 8.0) / 17.0;
      }

      float skin = 0.0;
      vec3 reference = vec3(0.0);
      if (skinSample.x >= 0.0) {
        vec3 tone = toYCbCr(rgb);
        reference = toYCbCr(skinSample);
        float range = mix(0.55, 1.7, skinExtra.z * 0.5 + 0.5);
        float chromaDistance = length((tone.yz - reference.yz) * vec2(1.15, 0.95));
        if (maskMode > 1.5) {
          // Húðin er þekkt úr greiningunni; liturinn síar bara frá föt og hár á jaðrinum.
          skin = smoothstep(0.35, 0.7, region.g) * (1.0 - smoothstep(0.15 * range, 0.26 * range, chromaDistance));
        } else {
          float chroma = 1.0 - smoothstep(0.028 * range, 0.09 * range, chromaDistance);
          float colored = smoothstep(0.3, 0.65, length(tone.yz) / max(0.02, length(reference.yz)));
          float luma = 1.0 - smoothstep(0.30, 0.60, abs(tone.x - reference.x));
          skin = chroma * colored * luma * (maskMode > 0.5 ? person : 1.0);
        }
        // Handvirkar leiðréttingar: málað inn (b) eða burt (a).
        skin = max(skin, region.b) * region.a;
      }

      float grain = skinExtra.y;
      if (grain < 0.0) {
        // Sléttir bletti en heldur brúnum og hluta af svitaholunum.
        vec3 calm = rgb + clamp(soft - rgb, -0.09, 0.09) + (rgb - fine) * 0.3;
        rgb = mix(rgb, calm, skin * -grain * 0.9);
      } else {
        rgb += (rgb - fine) * skin * grain * 2.0;
      }

      vec3 base = rgb;
      vec4 look = mix(lookSurround, lookPerson, person);
      vec2 tint = mix(lookTint.zw, lookTint.xy, person);
      if (look.x > 0.0) rgb += (base - fine) * look.x * 2.4;
      else rgb = mix(rgb, soft, -look.x);
      float level = dot(base, LUMA);
      float mids = smoothstep(0.02, 0.3, level) * (1.0 - smoothstep(0.7, 0.98, level));
      rgb += (base - soft) * look.y * (0.35 + 0.65 * mids);
      rgb += look.z * 0.22;
      rgb = (rgb - 0.5) * (1.0 + look.w * 0.6) + 0.5;
      // Ljósir tónar og skuggar: hvor endi tónskalans fyrir sig, miðjan helst.
      vec2 ends = mix(lookTone.zw, lookTone.xy, person);
      float lit = clamp(dot(rgb, LUMA), 0.0, 1.0);
      rgb += ends.x * 0.25 * smoothstep(0.4, 1.0, lit) + ends.y * 0.25 * (1.0 - smoothstep(0.0, 0.6, lit));
      rgb = mix(vec3(dot(rgb, LUMA)), rgb, 1.0 + tint.x);
      rgb += vec3(0.06, 0.012, -0.07) * tint.y;

      if (skin > 0.0) {
        vec3 tone = toYCbCr(rgb);
        float skinMids = smoothstep(0.025, 0.30, tone.x) * (1.0 - smoothstep(0.70, 0.99, tone.x));
        // Jafna: liturinn dreginn að viðmiðinu og stórir birtublettir jafnaðir,
        // en smáatriði og skuggar í hverjum pixli haldast.
        float evenLight = clamp(reference.x - dot(soft, LUMA), -0.2, 0.2) * skinAdjust.y * 0.3;
        tone.yz = mix(tone.yz, reference.yz, skin * skinAdjust.y * 0.55);
        float brightness = evenLight + (-0.15 * skinAdjust.x + 0.14 * skinExtra.x) * skinMids;
        tone.yz *= 1.0 + 0.22 * skinAdjust.x * skin * skinMids;
        vec2 hue = vec2(-0.042 * skinAdjust.w, 0.045 * skinAdjust.z) * skinMids;
        tone += skin * vec3(brightness, hue);
        rgb = tone.x + vec3(1.403 * tone.z, -0.344 * tone.y - 0.714 * tone.z, 1.773 * tone.y);
      }
      rgb = clamp(rgb, 0.0, 1.0);
      // Sýna val: litar það sem stillingarnar ná til.
      if (reveal > 0.5) rgb = mix(rgb, vec3(1.0, 0.15, 0.6), 0.5 * (reveal < 1.5 ? skin : person));
      gl_FragColor = vec4(rgb, original.a);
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
  const skinExtra = gl.getUniformLocation(program, 'skinExtra');
  const lookPerson = gl.getUniformLocation(program, 'lookPerson');
  const lookSurround = gl.getUniformLocation(program, 'lookSurround');
  const lookTint = gl.getUniformLocation(program, 'lookTint');
  const lookTone = gl.getUniformLocation(program, 'lookTone');
  const effects = gl.getUniformLocation(program, 'effects');
  const reveal = gl.getUniformLocation(program, 'reveal');
  const maskMode = gl.getUniformLocation(program, 'maskMode');
  const tapUnit = gl.getUniformLocation(program, 'tapUnit');
  gl.uniform1i(gl.getUniformLocation(program, 'photo'), 0);
  gl.uniform1i(gl.getUniformLocation(program, 'regionMask'), 1);
  gl.uniform1f(maskMode, 0);

  const maskTexture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, maskTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  gl.activeTexture(gl.TEXTURE0);

  function setMask(mask: RegionMask | null) {
    gl.activeTexture(gl.TEXTURE1);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (mask) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mask.width, mask.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, mask.data);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(maskMode, mask?.skin ? 2 : mask?.person ? 1 : 0);
  }
  const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const source = document.createElement('canvas');
  const sourcePixels = source.getContext('2d')!;

  function loadTexture(x: number, y: number, w: number, h: number, outputW = w, outputH = h) {
    if (outputW > maxSize || outputH > maxSize) throw new Error('Image section exceeds the WebGL texture limit');
    source.width = outputW;
    source.height = outputH;
    sourcePixels.drawImage(pixels ?? image, x, y, w, h, 0, 0, outputW, outputH);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (gl.getError() !== gl.NO_ERROR) throw new Error('Could not load image texture');
    gl.uniform4f(textureRect, x / width, y / height, w / width, h / height);
    // Síuradíus er hlutfall af lengri hlið myndar, svo forskoðun og vistun gefa það sama.
    gl.uniform2f(tapUnit, Math.max(width, height) / w, Math.max(width, height) / h);
  }

  if (!tiled) {
    const scale = Math.min(1, maxSize / Math.max(width, height), canvas.width / width);
    loadTexture(0, 0, width, height, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
    gl.uniform4f(viewportRect, 0, 0, 1, 1);
    // Með lagfæringarlagi er smækkaða afritið geymt, svo strok þurfi aðeins að uppfæra sitt svæði.
    if (!pixels) source.width = source.height = 1;
  }

  /** `show`: 1 litar húðvalið, 2 litar manneskjuna (aðeins í forskoðun). */
  function prepare(warp: Float32Array, regions: Region[], original = false, skin?: SkinEdit, look?: Look, show: 0 | 1 | 2 = 0) {
    const skinOn = !!skin && (show === 1 || (Object.keys(skin.settings) as Array<keyof SkinSettings>).some((key) => key !== 'range' && skin.settings[key] !== 0));
    const lookOn = !!look && [look.person, look.surround].some((part) => Object.values(part).some((value) => value !== 0));
    const filtered = (skinOn && (skin!.settings.even !== 0 || skin!.settings.texture !== 0))
      || (lookOn && [look!.person, look!.surround].some((part) => part.sharp !== 0 || part.clarity !== 0));
    gl.uniform1f(effects, original || !(skinOn || lookOn || show) ? 0 : filtered ? 2 : 1);
    gl.uniform1f(reveal, original ? 0 : show);

    if (skinOn) {
      const { tan, even, red, yellow, light, texture, range } = skin!.settings;
      gl.uniform3f(skinSample, ...skin!.sample);
      gl.uniform4f(skinAdjust, tan / 100, even / 100, red / 100, yellow / 100);
      gl.uniform3f(skinExtra, light / 100, texture / 100, range / 100);
    } else {
      gl.uniform3f(skinSample, -1, 0, 0);
      gl.uniform3f(skinExtra, 0, 0, 0);
    }
    const person = look?.person ?? initialLook;
    const surround = look?.surround ?? initialLook;
    gl.uniform4f(lookPerson, person.sharp / 100, person.clarity / 100, person.light / 100, person.contrast / 100);
    gl.uniform4f(lookSurround, surround.sharp / 100, surround.clarity / 100, surround.light / 100, surround.contrast / 100);
    gl.uniform4f(lookTint, person.color / 100, person.warmth / 100, surround.color / 100, surround.warmth / 100);
    gl.uniform4f(lookTone, person.highlights / 100, person.shadows / 100, surround.highlights / 100, surround.shadows / 100);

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

  function draw(warp: Float32Array, regions: Region[], original: boolean, skin?: SkinEdit, look?: Look, show: 0 | 1 | 2 = 0) {
    prepare(warp, regions, original, skin, look, show);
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

    // Síurnar sækja út fyrir flísina; án spássíu sæjust skil á milli flísa.
    const margin = Math.ceil(FILTER_REACH * Math.max(width, height)) + 2;
    const left = Math.max(0, Math.floor(minX) - margin);
    const top = Math.max(0, Math.floor(minY) - margin);
    const right = Math.min(width, Math.ceil(maxX) + margin);
    const bottom = Math.min(height, Math.ceil(maxY) + margin);
    loadTexture(left, top, right - left, bottom - top);
    gl.viewport(0, 0, w, h);
    gl.uniform4f(viewportRect, x / width, y / height, w / width, h / height);
    gl.drawElements(gl.TRIANGLES, (lastRow - firstRow) * gridSize * 6, gl.UNSIGNED_SHORT, firstRow * gridSize * 12);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    if (gl.getError() !== gl.NO_ERROR) throw new Error('Could not render image section');
  }

  /** Lagfæringarlagið breyttist: sæki dílana aftur (aðeins `area` ef það er gefið, í díluhnitum myndar). */
  function reload(area?: { x: number; y: number; w: number; h: number }) {
    if (tiled || !pixels) return;
    const scale = Math.min(1, maxSize / Math.max(width, height), canvas.width / width);
    const outputW = Math.max(1, Math.round(width * scale));
    const outputH = Math.max(1, Math.round(height * scale));
    if (source.width !== outputW || source.height !== outputH || !area) {
      source.width = outputW;
      source.height = outputH;
      sourcePixels.drawImage(pixels, 0, 0, width, height, 0, 0, outputW, outputH);
    } else {
      const sx = outputW / width;
      const sy = outputH / height;
      const left = Math.max(0, Math.floor(area.x * sx) - 1);
      const top = Math.max(0, Math.floor(area.y * sy) - 1);
      const right = Math.min(outputW, Math.ceil((area.x + area.w) * sx) + 1);
      const bottom = Math.min(outputH, Math.ceil((area.y + area.h) * sy) + 1);
      if (right <= left || bottom <= top) return;
      sourcePixels.drawImage(pixels, left / sx, top / sy, (right - left) / sx, (bottom - top) / sy, left, top, right - left, bottom - top);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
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
    gl.deleteTexture(maskTexture);
    gl.deleteBuffer(geometry);
    gl.deleteBuffer(elements);
    gl.deleteProgram(program);
    source.width = source.height = 1;
  }

  return { draw, prepare, readTile, reload, sampleColor, setMask, destroy };
}
