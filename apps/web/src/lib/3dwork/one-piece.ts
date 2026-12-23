/**
 * One printable piece: join the bodies, bore the pipes through, sweep up.
 *
 * This is the job the bench exists for — a receiver that arrives as several
 * printed halves, an iron pipe that has to pass straight through it, and one
 * watertight part out the other end. It runs on manifold-3d, an exact mesh
 * boolean kernel, so nothing is resampled: every face of the result is one of
 * the original triangles, trimmed where a cut crossed it, or the wall of a true
 * cylinder.
 *
 * The kernel only accepts closed, consistently wound surfaces, so each body is
 * brought up to that standard first, trying the cheapest honest fix before the
 * next: as imported → openings capped → doubled faces dropped and capped →
 * rebuilt from voxels. Only the last one changes the shape, and the report says
 * so for that body by name.
 *
 * Subtract, Merge and Fix run the same steps — a part with cutters, several
 * parts, one part — so none of them resamples a surface either.
 *
 * Pure: the caller hands in the loaded wasm module, so the same code runs in
 * the bench's worker and in the unit tests.
 */

import type { Box, Manifold, ManifoldToplevel, Mat4 } from 'manifold-3d';
import {
  capLoops,
  dropDuplicateFaces,
  findBoundaries,
  kernelToSoup,
  weldExact,
  type KernelMesh,
} from './kernel-prep';
import { computeBounds } from './mesh';
import { makeSolid } from './solidify';

export interface OnePieceBody {
  name: string;
  /** Triangles in world millimetres, with the part's table transform baked in. */
  soup: Float32Array;
}

export interface OnePiecePipe {
  name: string;
  /** Outside diameter of the stock, mm. The fit gap is added on top. */
  diameter: number;
  /** Length of the bore, mm, centred on the pipe's own origin. */
  length: number;
  /**
   * Column-major 4×4 world matrix of the pipe's frame, without scale. In that
   * frame the stock runs along +X centred on the origin — how hardwareMesh
   * builds it.
   */
  matrix: number[];
}

export interface OnePieceOptions {
  /** Added to every pipe diameter so the stock slides in, mm. */
  gapMm: number;
  /** Separate bits smaller than this are dropped, mm³. 0 keeps everything. */
  crumbMm3: number;
  /**
   * Close seams narrower than this, mm. Halves exported from a cut are rarely
   * flush — the Valken receiver's sit 0.03–0.19 mm apart — and an exact join
   * keeps any gap at all as separate pieces. 0 joins only what actually touches.
   */
  seamMm: number;
  /**
   * Grown onto every cutter part before the cut, mm, so a mating part slides
   * in rather than press-fitting. Pipes take `gapMm` instead.
   */
  clearanceMm?: number;
  /**
   * Whether a body the exact repairs cannot close may be rebuilt from voxels
   * as a last resort. That softens every surface into steps, so Fix, Subtract
   * and Merge switch it off and name the body instead. On unless set false.
   */
  allowRebuild?: boolean;
}

export interface OnePieceJob {
  bodies: OnePieceBody[];
  pipes: OnePiecePipe[];
  /** Parts cut out after the pipes, as they sit on the table — Subtract's cutter. */
  cutters?: OnePieceBody[];
  options: OnePieceOptions;
}

export type BodyOutcome = 'as-is' | 'capped' | 'deduplicated' | 'rebuilt' | 'skipped';

export interface BodyNote {
  name: string;
  triangles: number;
  outcome: BodyOutcome;
  detail: string;
}

export interface OnePieceReport {
  bodies: BodyNote[];
  /** How each cutter part was brought up to a solid before it cut. */
  cutters: BodyNote[];
  pipes: number;
  triangles: number;
  /** mm³ */
  volume: number;
  /** mm² */
  surfaceArea: number;
  /** Separate solid pieces left. One means one printable part. */
  pieces: number;
  /** Seams up to this wide were closed, mm; 0 when none needed closing. */
  seamMm: number;
  /** Gaps between separate pieces that were bridged shut. */
  seamsBridged: number;
  /** Sealed pockets inside the material, filled solid. */
  pocketsFilled: number;
  crumbsRemoved: number;
  /** mm³ */
  crumbVolume: number;
  ms: number;
}

export interface OnePieceResult {
  soup: Float32Array;
  report: OnePieceReport;
}

/** Messages between the bench and its worker. */
export type OnePieceRequest = OnePieceJob & { id: number };
export type OnePieceReply =
  | { id: number; type: 'progress'; label: string }
  | { id: number; type: 'done'; result: OnePieceResult }
  | { id: number; type: 'error'; message: string };

/** Bore flats stay this close to the true circle, mm — the same as the stock. */
const BORE_SAGITTA = 0.005;

/** Shells enclosing less than this, mm³, hold no material worth keeping. */
const SLIVER_MM3 = 1e-3;

/** Bits of a seam bridge smaller than this, mm³, are dust from grazing surfaces. */
const BRIDGE_DUST_MM3 = 0.1;

/** A join that grows the triangle count more than this many times over is thrown away. */
const BLOWUP = 2;

/** Seam fills are rebuilt from convex pieces of a grid this fine, mm. See convexFill. */
const FILL_CELL_MM = 1;

function boreSegments(radius: number): number {
  const ideal = Math.PI * Math.sqrt(radius / (2 * BORE_SAGITTA));
  return Math.min(256, Math.max(48, Math.ceil(ideal / 2) * 2));
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

function solidOf(wasm: ManifoldToplevel, mesh: KernelMesh): Manifold | null {
  const input = new wasm.Mesh({
    numProp: 3,
    vertProperties: mesh.positions,
    triVerts: mesh.indices,
  });
  try {
    // Closes hairline cracks between corners that should have been one vertex.
    input.merge();
    return new wasm.Manifold(input);
  } catch {
    // A corrupt export (a corner at infinity, say) is a body to report, not a crash.
    return null;
  }
}

function prepareBody(
  wasm: ManifoldToplevel,
  body: OnePieceBody,
  allowRebuild: boolean
): { solid: Manifold | null; note: BodyNote } {
  const triangles = Math.floor(body.soup.length / 9);
  const note = (outcome: BodyOutcome, detail: string): BodyNote => ({
    name: body.name,
    triangles,
    outcome,
    detail,
  });

  const welded = weldExact(body.soup).mesh;
  let solid = solidOf(wasm, welded);
  if (solid) return { solid, note: note('as-is', 'Closed as imported') };

  const openings = findBoundaries(welded);
  if (openings.loops.length > 0) {
    const capped = capLoops(welded, openings.loops);
    solid = solidOf(wasm, capped.mesh);
    if (solid) {
      return {
        solid,
        note: note(
          'capped',
          `Capped ${plural(capped.capped, 'opening')} (${plural(openings.boundaryEdges, 'open edge')})`
        ),
      };
    }
  }

  // Doubled faces are left alone above on purpose: the kernel pairs them up
  // fine on most exports, and dropping one copy can open a closed body. Only
  // once that has failed are they worth taking out.
  const deduped = dropDuplicateFaces(welded);
  const remaining = findBoundaries(deduped.mesh);
  const closed =
    remaining.loops.length > 0 ? capLoops(deduped.mesh, remaining.loops).mesh : deduped.mesh;
  solid = solidOf(wasm, closed);
  if (solid) {
    const capNote =
      remaining.loops.length > 0 ? `, capped ${plural(remaining.loops.length, 'opening')}` : '';
    return {
      solid,
      note: note('deduplicated', `Dropped ${plural(deduped.duplicates, 'doubled face')}${capNote}`),
    };
  }

  if (!allowRebuild) {
    return {
      solid: null,
      note: note('skipped', 'Could not be closed without rebuilding it from voxels, so it was left out'),
    };
  }

  // Last resort: rebuild from voxels. Watertight by construction, but detail
  // finer than a voxel softens, which is why the note spells out the size.
  const bounds = computeBounds(body.soup);
  const longest = Math.max(bounds.size[0], bounds.size[1], bounds.size[2], 1);
  const resolution = Math.round(Math.min(480, Math.max(160, longest / 0.4)));
  const rebuilt = makeSolid(body.soup, { resolution, sealMm: 0.6 });
  if (rebuilt.soup.length > 0) {
    solid = solidOf(wasm, weldExact(rebuilt.soup).mesh);
    if (solid) {
      return {
        solid,
        note: note(
          'rebuilt',
          `Rebuilt from ${(longest / resolution).toFixed(2)} mm voxels — finer detail is softened`
        ),
      };
    }
  }

  return { solid: null, note: note('skipped', 'Could not be made solid, so it was left out') };
}

/** Free a kernel object even when a crash has left the kernel unable to. */
function release(manifold: Manifold): void {
  try {
    manifold.delete();
  } catch {
    // A kernel that crashed cannot free anything; the worker is discarded after the job.
  }
}

interface SurfaceMesh {
  vertProperties: Float32Array;
  triVerts: Uint32Array;
  numProp: number;
}

/**
 * Whether a point lies inside a closed surface: cast a ray and count the walls
 * it crosses. The ray leans slightly off the axes so it does not run along an
 * edge or through a vertex of a model built square to them.
 */
function insideSurface(mesh: SurfaceMesh, point: [number, number, number]): boolean {
  const dx = 0.99992;
  const dy = 0.01234;
  const dz = 0.00871;
  const p = mesh.vertProperties;
  const tri = mesh.triVerts;
  const stride = mesh.numProp;
  let crossings = 0;

  for (let t = 0; t + 2 < tri.length; t += 3) {
    const a = tri[t] * stride;
    const b = tri[t + 1] * stride;
    const c = tri[t + 2] * stride;
    const e1x = p[b] - p[a];
    const e1y = p[b + 1] - p[a + 1];
    const e1z = p[b + 2] - p[a + 2];
    const e2x = p[c] - p[a];
    const e2y = p[c + 1] - p[a + 1];
    const e2z = p[c + 2] - p[a + 2];
    // Möller–Trumbore.
    const hx = dy * e2z - dz * e2y;
    const hy = dz * e2x - dx * e2z;
    const hz = dx * e2y - dy * e2x;
    const det = e1x * hx + e1y * hy + e1z * hz;
    if (Math.abs(det) < 1e-12) continue;
    const inverse = 1 / det;
    const sx = point[0] - p[a];
    const sy = point[1] - p[a + 1];
    const sz = point[2] - p[a + 2];
    const u = (sx * hx + sy * hy + sz * hz) * inverse;
    if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y;
    const qy = sz * e1x - sx * e1z;
    const qz = sx * e1y - sy * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inverse;
    if (v < 0 || u + v > 1) continue;
    if ((e2x * qx + e2y * qy + e2z * qz) * inverse > 0) crossings++;
  }

  return crossings % 2 === 1;
}

function contains(outer: Box, inner: Box): boolean {
  const slack = 1e-3;
  for (let axis = 0; axis < 3; axis++) {
    if (inner.min[axis] < outer.min[axis] - slack) return false;
    if (inner.max[axis] > outer.max[axis] + slack) return false;
  }
  return true;
}

/** The same surface wound the other way round. */
function turnedInsideOut(wasm: ManifoldToplevel, shell: Manifold): Manifold {
  const mesh = shell.getMesh();
  const tri = mesh.triVerts;
  for (let t = 0; t + 2 < tri.length; t += 3) {
    const swap = tri[t + 1];
    tri[t + 1] = tri[t + 2];
    tri[t + 2] = swap;
  }
  return new wasm.Manifold(mesh);
}

/**
 * Split a body into the shells that hold material.
 *
 * Exports are rarely one closed surface. A receiver arrives as a stack of
 * them — ribs, bosses and fillets left as separate shells pushed into the main
 * wall — plus the inner faces of those shells as inside-out surfaces and
 * hundreds of empty slivers. The kernel treats each shell as its own island
 * until told to join them, which is why joining whole bodies left hundreds of
 * pieces; so the join below works shell by shell.
 *
 * Empty shells go. An inside-out shell sealed within the material is a pocket,
 * and goes too, so it prints solid. One standing on its own is a surface
 * exported inside out, and is turned the right way instead of being lost.
 */
function shellsOf(
  wasm: ManifoldToplevel,
  solid: Manifold
): { shells: Manifold[]; pockets: number; turned: number; slivers: number } {
  const outward: { shell: Manifold; box: Box }[] = [];
  const inward: { shell: Manifold; box: Box }[] = [];
  let slivers = 0;

  for (const shell of solid.decompose()) {
    const volume = shell.volume();
    if (Math.abs(volume) < SLIVER_MM3) {
      slivers++;
      shell.delete();
      continue;
    }
    (volume > 0 ? outward : inward).push({ shell, box: shell.boundingBox() });
  }

  let pockets = 0;
  let turned = 0;
  const sealing = outward.slice();
  const surfaces = new Map<Manifold, SurfaceMesh>();
  const surfaceOf = (shell: Manifold) => {
    let surface = surfaces.get(shell);
    if (!surface) {
      surface = shell.getMesh();
      surfaces.set(shell, surface);
    }
    return surface;
  };
  for (const { shell, box } of inward) {
    // A shell merely inside another's bounding box may sit in a hollow of it,
    // not in its material — only a point actually inside makes it a pocket.
    const corner = shell.getMesh().vertProperties;
    const probe: [number, number, number] = [corner[0], corner[1], corner[2]];
    const sealed = sealing.some(
      (entry) => contains(entry.box, box) && insideSurface(surfaceOf(entry.shell), probe)
    );
    if (sealed) {
      pockets++;
      shell.delete();
      continue;
    }
    const flipped = turnedInsideOut(wasm, shell);
    shell.delete();
    outward.push({ shell: flipped, box: flipped.boundingBox() });
    turned++;
  }

  return { shells: outward.map((entry) => entry.shell), pockets, turned, slivers };
}

/**
 * Move every vertex along its area-weighted normal: outward for a positive
 * distance, inward for a negative one.
 *
 * Not a true parallel offset — at a sharp corner a face moves a little less
 * than the distance — but for the tenths of a millimetre a seam needs the
 * difference is well inside print tolerance, and it keeps every triangle, so
 * the detail of the part survives. Returns null if the kernel rejects the
 * result, which leaves the caller free to carry on without it.
 */
function offsetSurface(wasm: ManifoldToplevel, solid: Manifold, distance: number): Manifold | null {
  const mesh = solid.getMesh();
  const positions = mesh.vertProperties;
  const tri = mesh.triVerts;
  const stride = mesh.numProp;
  const count = positions.length / stride;
  const normals = new Float64Array(count * 3);

  for (let t = 0; t + 2 < tri.length; t += 3) {
    const a = tri[t] * stride;
    const b = tri[t + 1] * stride;
    const c = tri[t + 2] * stride;
    const ux = positions[b] - positions[a];
    const uy = positions[b + 1] - positions[a + 1];
    const uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a];
    const vy = positions[c + 1] - positions[a + 1];
    const vz = positions[c + 2] - positions[a + 2];
    // Twice the triangle's area along its normal, so big faces steer the vertex.
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const corner of [tri[t], tri[t + 1], tri[t + 2]]) {
      normals[corner * 3] += nx;
      normals[corner * 3 + 1] += ny;
      normals[corner * 3 + 2] += nz;
    }
  }

  for (let v = 0; v < count; v++) {
    const nx = normals[v * 3];
    const ny = normals[v * 3 + 1];
    const nz = normals[v * 3 + 2];
    const length = Math.hypot(nx, ny, nz);
    if (length === 0) continue;
    const scale = distance / length;
    positions[v * stride] += nx * scale;
    positions[v * stride + 1] += ny * scale;
    positions[v * stride + 2] += nz * scale;
  }

  try {
    return new wasm.Manifold(mesh);
  } catch {
    return null;
  }
}

type Point = [number, number, number];

/**
 * The part of a polygon, given as flat x, y, z triples, on one side of a plane
 * square to an axis: where that coordinate is at least `bound` for side 1, and
 * at most `bound` for side −1.
 */
function clipPolygon(polygon: number[], axis: number, bound: number, side: 1 | -1): number[] {
  const out: number[] = [];
  const count = polygon.length / 3;
  for (let corner = 0; corner < count; corner++) {
    const a = corner * 3;
    const b = ((corner + 1) % count) * 3;
    const here = side * (polygon[a + axis] - bound);
    const next = side * (polygon[b + axis] - bound);
    if (here >= 0) out.push(polygon[a], polygon[a + 1], polygon[a + 2]);
    if (here < 0 !== next < 0) {
      const t = here / (here - next);
      const at = out.length;
      out.push(
        polygon[a] + t * (polygon[b] - polygon[a]),
        polygon[a + 1] + t * (polygon[b + 1] - polygon[a + 1]),
        polygon[a + 2] + t * (polygon[b + 2] - polygon[a + 2])
      );
      out[at + axis] = bound;
    }
  }
  return out;
}

const clipBetween = (polygon: number[], axis: number, low: number, high: number) =>
  clipPolygon(clipPolygon(polygon, axis, low, 1), axis, high, -1);

/**
 * Where the line running along x through (y, z) passes a triangle, given as
 * flat x, y, z corners: [x, 1] where the line enters the solid the triangle
 * bounds, [x, −1] where it leaves, or null. A line through an edge or a corner
 * that triangles share counts for one of them only.
 */
function lineCrossing(corners: number[], y: number, z: number): [number, number] | null {
  // Twice the triangle's area seen along x, which is its normal's x part.
  const area =
    (corners[4] - corners[1]) * (corners[8] - corners[2]) - (corners[5] - corners[2]) * (corners[7] - corners[1]);
  if (area === 0) return null;
  const turn = area > 0 ? 1 : -1;
  const weights = [0, 0, 0];
  for (let corner = 0; corner < 3; corner++) {
    // The edge facing this corner, run so that the triangle lies on its left.
    const a = ((corner + 1) % 3) * 3;
    const b = ((corner + 2) % 3) * 3;
    const dy = turn * (corners[b + 1] - corners[a + 1]);
    const dz = turn * (corners[b + 2] - corners[a + 2]);
    const weight = dy * (z - corners[a + 2]) - dz * (y - corners[a + 1]);
    // Right on an edge, only the triangle on one agreed side of it takes the line.
    if (weight < 0 || (weight === 0 && !(dz > 0 || (dz === 0 && dy < 0)))) return null;
    weights[corner] = weight;
  }
  const total = weights[0] + weights[1] + weights[2];
  const x = (weights[0] * corners[0] + weights[1] * corners[3] + weights[2] * corners[6]) / total;
  return [x, area < 0 ? 1 : -1];
}

/**
 * Collect, cell by cell of a grid, the points that span the convex hull of a
 * closed surface's share of the cell: its triangles clipped to the cell, and
 * the cell's corners that lie inside the surface. A slab lying across a grid
 * plane has no triangle on that plane, only corners.
 *
 * Every cell reaches `overlap` into its neighbours, so that neighbouring hulls
 * overlap instead of meeting face to face, where rounding can leave them a
 * hairline apart.
 */
function gatherCells(
  mesh: SurfaceMesh,
  origin: Point,
  size: number,
  cells: Map<number, number[]>,
  overlap = 0
): void {
  const positions = mesh.vertProperties;
  const tri = mesh.triVerts;
  const stride = mesh.numProp;
  const cellOf = (value: number, axis: number) => Math.floor((value - origin[axis]) / size);
  const add = (i: number, j: number, k: number, points: number[]) => {
    const key = (i * 65536 + j) * 65536 + k;
    const list = cells.get(key);
    if (list) list.push(...points);
    else cells.set(key, points.slice());
  };
  // A corner shared by triangles in one cell is one point, not one per triangle.
  const taken = new Uint8Array(positions.length / stride);
  // Where each grid line running along x crosses the surface, by its y and z.
  const crossings = new Map<number, [number, number][]>();

  for (let t = 0; t + 2 < tri.length; t += 3) {
    const corners: number[] = [];
    for (let c = 0; c < 3; c++) {
      const at = tri[t + c] * stride;
      corners.push(positions[at], positions[at + 1], positions[at + 2]);
    }
    const min = [0, 1, 2].map((axis) => Math.min(corners[axis], corners[axis + 3], corners[axis + 6]));
    const max = [0, 1, 2].map((axis) => Math.max(corners[axis], corners[axis + 3], corners[axis + 6]));
    const low = min.map((value, axis) => cellOf(value - overlap, axis));
    const high = max.map((value, axis) => cellOf(value + overlap, axis));

    if (low[0] === high[0] && low[1] === high[1] && low[2] === high[2]) {
      for (let c = 0; c < 3; c++) {
        if (taken[tri[t + c]]) continue;
        taken[tri[t + c]] = 1;
        add(low[0], low[1], low[2], corners.slice(c * 3, c * 3 + 3));
      }
    } else {
      const from = (cell: number, axis: number) => origin[axis] + cell * size - overlap;
      const to = (cell: number, axis: number) => origin[axis] + (cell + 1) * size + overlap;
      for (let i = low[0]; i <= high[0]; i++) {
        const inX = clipBetween(corners, 0, from(i, 0), to(i, 0));
        if (inX.length < 9) continue;
        for (let j = low[1]; j <= high[1]; j++) {
          const inY = clipBetween(inX, 1, from(j, 1), to(j, 1));
          if (inY.length < 9) continue;
          for (let k = low[2]; k <= high[2]; k++) {
            const inZ = clipBetween(inY, 2, from(k, 2), to(k, 2));
            if (inZ.length >= 9) add(i, j, k, inZ);
          }
        }
      }
    }

    for (let j = cellOf(min[1], 1) + 1; origin[1] + j * size <= max[1]; j++) {
      for (let k = cellOf(min[2], 2) + 1; origin[2] + k * size <= max[2]; k++) {
        const hit = lineCrossing(corners, origin[1] + j * size, origin[2] + k * size);
        if (!hit) continue;
        const line = j * 65536 + k;
        const hits = crossings.get(line);
        if (hits) hits.push(hit);
        else crossings.set(line, [hit]);
      }
    }
  }

  // Counting entries against exits, not just crossings, keeps a stray inside-out
  // bit of surface from turning the rest of a line inside out.
  for (const [line, hits] of crossings) {
    hits.sort((a, b) => a[0] - b[0]);
    const j = Math.floor(line / 65536);
    const k = line % 65536;
    let inside = 0;
    for (let h = 0; h + 1 < hits.length; h++) {
      inside += hits[h][1];
      if (inside <= 0) continue;
      for (let i = Math.ceil((hits[h][0] - origin[0]) / size); origin[0] + i * size < hits[h + 1][0]; i++) {
        const x = origin[0] + i * size;
        const y = origin[1] + j * size;
        const z = origin[2] + k * size;
        // Into each of the eight cells around the corner, moved out of that cell by the overlap.
        for (let di = -1; di <= 0; di++) {
          for (let dj = -1; dj <= 0; dj++) {
            for (let dk = -1; dk <= 0; dk++) {
              add(i + di, j + dj, k + dk, [
                x + (di < 0 ? overlap : -overlap),
                y + (dj < 0 ? overlap : -overlap),
                z + (dk < 0 ? overlap : -overlap),
              ]);
            }
          }
        }
      }
    }
  }
}

/**
 * The same material as the parts, rebuilt from convex pieces: each cell of a
 * grid `size` wide holds the convex hull of the parts' share of it, and the
 * hulls are joined into one solid with an ID of its own.
 *
 * A hull has a handful of large flat faces, which a finely meshed face crosses
 * along one line at most, however close the two lie; and it is a clean solid
 * whatever folds the parts carried. What it adds is the dent a part leaves in
 * its cell, never wider than the cell.
 */
function convexFill(wasm: ManifoldToplevel, parts: Manifold[], size: number): Manifold | null {
  const low: Point = [Infinity, Infinity, Infinity];
  for (const part of parts) {
    const box = part.boundingBox();
    for (let axis = 0; axis < 3; axis++) low[axis] = Math.min(low[axis], box.min[axis]);
  }
  // Set off the parts' own corner by odd fractions, so no grid plane runs along
  // a face squared up to the axes.
  const origin: Point = [low[0] - 0.3183 * size, low[1] - 0.2717 * size, low[2] - 0.1413 * size];
  const cells = new Map<number, number[]>();
  for (const part of parts) gatherCells(part.getMesh(), origin, size, cells, size / 100);

  const hulls: Manifold[] = [];
  try {
    for (const points of cells.values()) {
      const corners: Point[] = [];
      for (let p = 0; p + 2 < points.length; p += 3) corners.push([points[p], points[p + 1], points[p + 2]]);
      const hull = wasm.Manifold.hull(corners);
      // Points all in one plane span no solid.
      if (hull.isEmpty() || hull.volume() <= 0) hull.delete();
      else hulls.push(hull);
    }
    if (hulls.length === 0) return null;
    const joined = wasm.Manifold.union(hulls);
    const fill = joined.asOriginal();
    joined.delete();
    return fill;
  } finally {
    for (const hull of hulls) release(hull);
  }
}

/**
 * Fill the hairline gaps between pieces that should have been one.
 *
 * Halves cut apart and exported separately rarely touch — the Valken
 * receiver's sit up to a quarter millimetre apart — and the kernel keeps even a
 * 0.0001 mm gap as two pieces. Each piece is grown twice, by the whole seam
 * width and by half of it. Where one piece grown by the whole width overlaps
 * its neighbour grown by half, and the other way round, the two overlaps
 * together are a sliver the shape of the gap that reaches into both sides; only
 * those slivers are added. Growing both pieces by half alone left a sliver
 * floating in any gap wider than half the setting, touching neither side.
 *
 * Finely meshed slivers are rebuilt from small convex pieces before they are
 * added (see convexFill): as they come, their faces are copies of the pieces'
 * own faces, lying a fraction of a millimetre off them and off each other.
 *
 * The pieces' own surfaces never move — growing everything and shrinking it
 * back instead folds the surface in inside corners — and where a seam meets a
 * flush outside, a sliver stands no more than half the seam proud of it.
 *
 * Returns null when there is nothing to bridge; otherwise the joined solid and
 * how many pieces there were to join.
 */
function bridgeSeams(
  wasm: ManifoldToplevel,
  solid: Manifold,
  seam: number,
  minPieceMm3: number,
  onProgress?: (label: string) => void
): { solid: Manifold; pieces: number } | null {
  const pieces: Manifold[] = [];
  for (const component of solid.decompose()) {
    if (component.volume() >= minPieceMm3) pieces.push(component);
    else component.delete();
  }
  if (pieces.length < 2) {
    for (const piece of pieces) piece.delete();
    return null;
  }

  onProgress?.(`Closing seams up to ${seam} mm between ${pieces.length} pieces…`);
  const grown: { full: Manifold; half: Manifold; box: Box }[] = [];
  const bridges: Manifold[] = [];
  const gaps: Manifold[] = [];
  // The overlap is mostly the gap, but also dust wherever two grown surfaces
  // graze each other — hundreds of bits per seam on the Valken receiver, which
  // made the join crawl — so dust is dropped here. A slab floating in a gap a
  // little wider than the seam cannot be picked out this early: asking whether
  // it touches a piece stalled on that receiver too. Instead the fill gets an
  // ID of its own, and the sweep drops what holds no material from the bodies.
  const addOverlap = (a: Manifold, b: Manifold) => {
    const overlap = wasm.Manifold.intersection([a, b]);
    if (overlap.numTri() === 0) {
      overlap.delete();
      return;
    }
    for (const part of overlap.decompose()) {
      if (part.volume() >= BRIDGE_DUST_MM3) bridges.push(part);
      else part.delete();
    }
    overlap.delete();
  };
  try {
    for (const [index, piece] of pieces.entries()) {
      onProgress?.(`Closing seams up to ${seam} mm: growing piece ${index + 1} of ${pieces.length}…`);
      const full = offsetSurface(wasm, piece, seam);
      const half = offsetSurface(wasm, piece, seam / 2);
      if (full && half) {
        grown.push({ full, half, box: full.boundingBox() });
      } else {
        if (full) release(full);
        if (half) release(half);
      }
    }

    for (let i = 0; i < grown.length; i++) {
      for (let j = i + 1; j < grown.length; j++) {
        const a = grown[i].box;
        const b = grown[j].box;
        const apart = [0, 1, 2].some((axis) => a.max[axis] < b.min[axis] || b.max[axis] < a.min[axis]);
        if (apart) continue;
        onProgress?.(`Closing seams up to ${seam} mm: fitting pieces ${i + 1} and ${j + 1} together…`);
        addOverlap(grown[i].full, grown[j].half);
        addOverlap(grown[i].half, grown[j].full);
      }
    }
    if (bridges.length === 0) return null;

    // Added as they came, finely meshed overlaps met the finely meshed faces
    // beside them edge by edge: on the Valken receiver at seams of 0.5 mm, the
    // second of the two strips filling the seam over the bore ran the kernel out
    // of memory inside that one join, before any guard could look at the result.
    // Those are rebuilt from convex pieces. A part with fewer triangles than the
    // cells its fill would take is plainly meshed and goes in as it is: rebuilt
    // cell by cell, two big flat plates took 22 seconds instead of a fraction of one.
    const fine: Manifold[] = [];
    for (const bridge of bridges) {
      if (bridge.numTri() > bridge.surfaceArea() / 2 / FILL_CELL_MM ** 2) fine.push(bridge);
      else gaps.push(bridge.asOriginal());
    }
    if (fine.length > 0) {
      onProgress?.(`Closing seams up to ${seam} mm: shaping the fill…`);
      const fill = convexFill(wasm, fine, FILL_CELL_MM);
      if (fill) {
        gaps.push(...fill.decompose());
        release(fill);
      }
    }
    for (const bridge of bridges.splice(0)) release(bridge);
    if (gaps.length === 0) return null;

    // One gap at a time, so should a join still explode, only that gap is left
    // open and the job goes on.
    let joined = solid;
    for (const [index, gap] of gaps.entries()) {
      onProgress?.(`Closing seams up to ${seam} mm: filling gap ${index + 1} of ${gaps.length}…`);
      const next = joined.add(gap);
      if (next.numTri() > (joined.numTri() + gap.numTri()) * BLOWUP) {
        next.delete();
        continue;
      }
      if (joined !== solid) joined.delete();
      joined = next;
    }
    if (joined === solid) return null;
    return { solid: joined, pieces: pieces.length };
  } finally {
    for (const piece of pieces) release(piece);
    for (const entry of grown) {
      release(entry.full);
      release(entry.half);
    }
    for (const bridge of bridges) release(bridge);
    for (const gap of gaps) release(gap);
  }
}

/**
 * The originals a mesh really has triangles from. A part split off by
 * decompose still lists every run of the solid it came from, empty or not.
 */
function originalsIn(mesh: { runIndex: Uint32Array; runOriginalID: Uint32Array }): number[] {
  const ids: number[] = [];
  for (let run = 0; run < mesh.runOriginalID.length; run++) {
    if (mesh.runIndex[run + 1] > mesh.runIndex[run]) ids.push(mesh.runOriginalID[run]);
  }
  return ids;
}

/** Whether any of a solid's triangles came from these originals. */
function carries(solid: Manifold, ids: Set<number>): boolean {
  return originalsIn(solid.getMesh()).some((id) => ids.has(id));
}

function boreFor(wasm: ManifoldToplevel, pipe: OnePiecePipe, gapMm: number): Manifold {
  const radius = Math.max(0.05, (pipe.diameter + gapMm) / 2);
  const length = Math.max(pipe.length, 0.1);
  // The kernel builds cylinders up +Z. Turn it onto +X, the stock's own axis,
  // then place it exactly where the pipe sits on the table.
  const upright = wasm.Manifold.cylinder(length, radius, radius, boreSegments(radius), true);
  const turned = upright.rotate([0, 90, 0]);
  upright.delete();
  const placed = turned.transform(pipe.matrix as unknown as Mat4);
  turned.delete();
  return placed;
}

/**
 * Bring each part up to a solid and split it into the shells that hold
 * material. `keep` registers every shell with the caller's cleanup.
 */
function solidShells(
  wasm: ManifoldToplevel,
  parts: OnePieceBody[],
  allowRebuild: boolean,
  keep: (manifold: Manifold) => Manifold,
  progress: (part: OnePieceBody, index: number) => void
): { notes: BodyNote[]; shells: Manifold[]; pockets: number } {
  const notes: BodyNote[] = [];
  const shells: Manifold[] = [];
  let pockets = 0;

  parts.forEach((part, index) => {
    progress(part, index);
    const prepared = prepareBody(wasm, part, allowRebuild);
    if (!prepared.solid) {
      notes.push(prepared.note);
      return;
    }
    const split = shellsOf(wasm, prepared.solid);
    prepared.solid.delete();
    for (const shell of split.shells) shells.push(keep(shell));
    pockets += split.pockets;

    const extras: string[] = [];
    if (split.shells.length > 1) extras.push(`${split.shells.length} shells`);
    if (split.turned > 0) extras.push(`${plural(split.turned, 'inside-out shell')} turned`);
    if (split.pockets > 0) extras.push(`${plural(split.pockets, 'pocket')} filled`);
    if (split.slivers > 0) extras.push(`${plural(split.slivers, 'empty shell')} dropped`);
    notes.push(
      extras.length > 0
        ? { ...prepared.note, detail: `${prepared.note.detail} · ${extras.join(' · ')}` }
        : prepared.note
    );
  });

  return { notes, shells, pockets };
}

export function makeOnePiece(
  wasm: ManifoldToplevel,
  job: OnePieceJob,
  onProgress?: (label: string) => void
): OnePieceResult {
  const started = performance.now();
  // Kernel objects live in wasm memory, outside the garbage collector, and a
  // half-million-triangle receiver fills it quickly. Each object is freed as
  // soon as the next stage no longer needs it; anything left is freed at the end.
  const live = new Set<Manifold>();
  const keep = (manifold: Manifold) => {
    live.add(manifold);
    return manifold;
  };
  const drop = (manifold: Manifold) => {
    if (live.delete(manifold)) manifold.delete();
  };

  try {
    const allowRebuild = job.options.allowRebuild !== false;
    const { notes, shells, pockets } = solidShells(wasm, job.bodies, allowRebuild, keep, (body, index) =>
      onProgress?.(`Checking ${body.name} (${index + 1} of ${job.bodies.length})…`)
    );
    let pocketsFilled = pockets;
    if (shells.length === 0) {
      const skipped = notes.find((entry) => entry.outcome === 'skipped');
      throw new Error(
        skipped && !allowRebuild
          ? `${skipped.name} could not be closed into a solid without rebuilding it from voxels.`
          : 'None of those bodies could be made into a solid.'
      );
    }

    // What the bodies are made of, by original ID. A piece at the end holding
    // none of it is a seam bridge that touched neither side.
    const bodyIds = new Set<number>();
    for (const shell of shells) for (const id of originalsIn(shell.getMesh())) bodyIds.add(id);
    // Seams closed is how many of the separate pieces were joined into others.
    let piecesToJoin = 0;
    const noteBridges = (count: number) => {
      piecesToJoin = Math.max(piecesToJoin, count);
    };

    let piece = shells[0];
    if (shells.length > 1) {
      onProgress?.(`Joining ${shells.length} shells into one…`);
      piece = keep(wasm.Manifold.union(shells));
      piece.numTri();
      for (const shell of shells) drop(shell);
    }

    const seam = Math.max(0, job.options.seamMm || 0);
    // With anything to cut, seams are bridged once, after the cut (see cutWith).
    // Bridging here as well doubled the time and the triangles on a receiver.
    const cutsFollow = job.pipes.length > 0 || (job.cutters?.length ?? 0) > 0;
    if (seam > 0 && !cutsFollow) {
      const bridged = bridgeSeams(wasm, piece, seam, Math.max(job.options.crumbMm3, 1), onProgress);
      if (bridged) {
        keep(bridged.solid);
        drop(piece);
        piece = bridged.solid;
        noteBridges(bridged.pieces);
      }
    }

    // A seam is only bridged between pieces that are apart. Halves held together
    // by nothing but material inside a bore look like one piece until the bore
    // is cut, so seams are bridged again after every cut — and the cut is made
    // once more, so no bridge is left standing in the hole.
    const cutWith = (tool: Manifold) => {
      const cut = keep(piece.subtract(tool));
      cut.numTri();
      drop(piece);
      piece = cut;
      if (seam <= 0) return;
      const bridged = bridgeSeams(wasm, piece, seam, Math.max(job.options.crumbMm3, 1), onProgress);
      if (!bridged) return;
      keep(bridged.solid);
      onProgress?.(`Closing seams up to ${seam} mm: cutting the bore clean again…`);
      const recut = keep(bridged.solid.subtract(tool));
      recut.numTri();
      drop(bridged.solid);
      drop(piece);
      piece = recut;
      noteBridges(bridged.pieces);
    };

    if (job.pipes.length > 0) {
      onProgress?.(`Boring ${plural(job.pipes.length, 'pipe')} through…`);
      const cutters = job.pipes.map((pipe) => keep(boreFor(wasm, pipe, job.options.gapMm)));
      const tool = cutters.length === 1 ? cutters[0] : keep(wasm.Manifold.union(cutters));
      cutWith(tool);
      drop(tool);
      for (const cutter of cutters) drop(cutter);
    }

    const cutterNotes: BodyNote[] = [];
    const cutterParts = job.cutters ?? [];
    if (cutterParts.length > 0) {
      const prepared = solidShells(wasm, cutterParts, allowRebuild, keep, (cutter) =>
        onProgress?.(`Checking the cutter ${cutter.name}…`)
      );
      cutterNotes.push(...prepared.notes);
      if (prepared.shells.length === 0) {
        throw new Error('The cutter could not be made into a solid, so nothing was cut.');
      }
      let tool = prepared.shells[0];
      if (prepared.shells.length > 1) {
        tool = keep(wasm.Manifold.union(prepared.shells));
        tool.numTri();
        for (const shell of prepared.shells) drop(shell);
      }
      const clearance = Math.max(0, job.options.clearanceMm ?? 0);
      if (clearance > 0) {
        const grown = offsetSurface(wasm, tool, clearance);
        if (grown) {
          keep(grown);
          drop(tool);
          tool = grown;
        } else {
          const last = cutterNotes[cutterNotes.length - 1];
          cutterNotes[cutterNotes.length - 1] = {
            ...last,
            detail: `${last.detail} · no room for the ${clearance} mm clearance, cut to size`,
          };
        }
      }
      onProgress?.(`Cutting ${cutterParts.map((cutter) => cutter.name).join(', ')} out…`);
      cutWith(tool);
      drop(tool);
    }

    onProgress?.('Sweeping up loose bits…');
    const components = piece.decompose();
    const kept: Manifold[] = [];
    let pieces = 0;
    let crumbsRemoved = 0;
    let crumbVolume = 0;
    for (const component of components) {
      const volume = component.volume();
      if (volume < 0 && cutterParts.length > 0) {
        // A hollow a cutter left sealed inside was cut on purpose, so it stays.
        kept.push(keep(component));
      } else if (volume < 0) {
        // A pocket the join or the bore sealed off inside the material.
        pocketsFilled++;
        component.delete();
      } else if (volume < job.options.crumbMm3 || (piecesToJoin > 0 && !carries(component, bodyIds))) {
        // A bridge that touched neither side of its seam is a loose bit as well.
        crumbsRemoved++;
        crumbVolume += volume;
        component.delete();
      } else {
        kept.push(keep(component));
        pieces++;
      }
    }
    if (pieces === 0) throw new Error('Nothing solid was left after the cut.');

    let final = piece;
    if (kept.length < components.length) {
      final = kept.length === 1 ? kept[0] : keep(wasm.Manifold.compose(kept));
      final.numTri();
      drop(piece);
      for (const component of kept) if (component !== final) drop(component);
    } else {
      for (const component of kept) drop(component);
    }

    onProgress?.('Writing the mesh…');
    const mesh = final.getMesh();
    const soup = kernelToSoup(mesh.vertProperties, mesh.triVerts);
    const seamsBridged = Math.max(0, piecesToJoin - pieces);
    return {
      soup,
      report: {
        bodies: notes,
        cutters: cutterNotes,
        pipes: job.pipes.length,
        triangles: soup.length / 9,
        volume: final.volume(),
        surfaceArea: final.surfaceArea(),
        pieces,
        seamMm: seamsBridged > 0 ? seam : 0,
        seamsBridged,
        pocketsFilled,
        crumbsRemoved,
        crumbVolume,
        ms: Math.round(performance.now() - started),
      },
    };
  } finally {
    for (const manifold of live) release(manifold);
  }
}
