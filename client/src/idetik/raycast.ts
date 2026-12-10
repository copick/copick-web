/**
 * Ray casting in the 3D view, for double-click focus: what lies under the pointer, among the layers drawn there.
 *
 * Layers that can be hit implement `Raycastable`. Surfaces (slice planes, meshes) are hit exactly, points (picks,
 * filaments, boundary voxels) within a few pixels of where they are drawn. Picks and filaments are drawn on top of
 * everything, so a hit on one wins over any surface, as it does on screen; otherwise the nearest hit wins. The
 * volume rendering has no surface and is not hit.
 */

import type { XYZ } from "./coordinates";

export interface Ray {
  origin: XYZ;
  /** Unit length. */
  direction: XYZ;
}

/** A point projected into the pane: CSS pixels from its top-left, and the distance along the view ray. */
export type Projected = [x: number, y: number, depth: number];

export interface RayQuery {
  /** World units. */
  ray: Ray;
  /** The pointer in pane CSS pixels. */
  pointer: [number, number];
  /** Project a world point into the pane, or null when it is behind the camera. */
  project: (world: XYZ) => Projected | null;
  /** Pane CSS pixels per world unit at a world point (for marker sizes given in world units). */
  pixelsPerUnitAt: (world: XYZ) => number;
}

export interface RayHit {
  /** The point to focus (world units): where a surface is hit, or the centre of a picked marker. */
  point: XYZ;
  /** Distance along the ray (world units). */
  distance: number;
  /** Drawn on top of everything (picks, filaments): such hits win, the nearest on screen first. */
  onTop?: boolean;
  /** Pixels between the pointer and the marker (point hits). */
  screenDistance?: number;
}

/** Pointer distance (CSS pixels) within which a small marker counts as hit. */
export const MIN_HIT_PIXELS = 6;

export interface Raycastable {
  raycast(query: RayQuery): RayHit | null;
}

export function isRaycastable<T>(value: T): value is T & Raycastable {
  return typeof (value as Partial<Raycastable> | null)?.raycast === "function";
}

/** The hit a double-click focuses: on-top markers first (nearest on screen), then the nearest surface. */
export function chooseHit(hits: (RayHit | null)[]): RayHit | null {
  let best: RayHit | null = null;
  for (const hit of hits) {
    if (!hit) continue;
    if (!best) {
      best = hit;
      continue;
    }
    if (!!hit.onTop !== !!best.onTop) {
      if (hit.onTop) best = hit;
      continue;
    }
    const a = hit.onTop ? (hit.screenDistance ?? 0) : hit.distance;
    const b = best.onTop ? (best.screenDistance ?? 0) : best.distance;
    if (a < b || (a === b && hit.distance < best.distance)) best = hit;
  }
  return best;
}

const along = (ray: Ray, t: number): XYZ => [
  ray.origin[0] + t * ray.direction[0],
  ray.origin[1] + t * ray.direction[1],
  ray.origin[2] + t * ray.direction[2],
];

/**
 * The nearest crossing of a ray with the axis-aligned plane `axis = value`, within `[lo, hi]` on the other axes.
 */
export function rayAxisPlane(
  ray: Ray,
  axis: number,
  value: number,
  lo: XYZ,
  hi: XYZ,
): RayHit | null {
  const d = ray.direction[axis];
  if (Math.abs(d) < 1e-12) return null;
  const t = (value - ray.origin[axis]) / d;
  if (!(t > 0)) return null;
  const point = along(ray, t);
  point[axis] = value;
  for (let a = 0; a < 3; a++)
    if (a !== axis && (point[a] < lo[a] || point[a] > hi[a])) return null;
  return { point, distance: t };
}

/** Axis-aligned bounds of interleaved vertices (`stride` floats each, position first). */
export function vertexBounds(
  vertices: Float32Array,
  stride: number,
): [XYZ, XYZ] {
  const lo: XYZ = [Infinity, Infinity, Infinity];
  const hi: XYZ = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 2 < vertices.length; i += stride)
    for (let a = 0; a < 3; a++) {
      const v = vertices[i + a];
      if (v < lo[a]) lo[a] = v;
      if (v > hi[a]) hi[a] = v;
    }
  return [lo, hi];
}

/** Whether a ray meets a box (slab test), for skipping meshes it misses. */
export function rayHitsBox(ray: Ray, lo: XYZ, hi: XYZ): boolean {
  let near = 0;
  let far = Infinity;
  for (let a = 0; a < 3; a++) {
    const o = ray.origin[a];
    const d = ray.direction[a];
    if (Math.abs(d) < 1e-12) {
      if (o < lo[a] || o > hi[a]) return false;
      continue;
    }
    let t0 = (lo[a] - o) / d;
    let t1 = (hi[a] - o) / d;
    if (t0 > t1) [t0, t1] = [t1, t0];
    near = Math.max(near, t0);
    far = Math.min(far, t1);
    if (near > far) return false;
  }
  return true;
}

/**
 * The nearest triangle a ray hits (either side), Möller–Trumbore. Vertices are interleaved, `stride` floats each
 * with the position first, three indices per triangle.
 */
export function rayTriangles(
  ray: Ray,
  vertices: Float32Array,
  stride: number,
  indices: Uint32Array | Uint16Array,
): RayHit | null {
  const [ox, oy, oz] = ray.origin;
  const [dx, dy, dz] = ray.direction;
  let best = Infinity;
  for (let k = 0; k + 2 < indices.length; k += 3) {
    const a = indices[k] * stride;
    const b = indices[k + 1] * stride;
    const c = indices[k + 2] * stride;
    const ax = vertices[a],
      ay = vertices[a + 1],
      az = vertices[a + 2];
    const e1x = vertices[b] - ax,
      e1y = vertices[b + 1] - ay,
      e1z = vertices[b + 2] - az;
    const e2x = vertices[c] - ax,
      e2y = vertices[c + 1] - ay,
      e2z = vertices[c + 2] - az;
    const px = dy * e2z - dz * e2y,
      py = dz * e2x - dx * e2z,
      pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det;
    const sx = ox - ax,
      sy = oy - ay,
      sz = oz - az;
    const u = (sx * px + sy * py + sz * pz) * inv;
    if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y,
      qy = sz * e1x - sx * e1z,
      qz = sx * e1y - sy * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inv;
    if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
    if (t > 0 && t < best) best = t;
  }
  return best === Infinity ? null : { point: along(ray, best), distance: best };
}

/**
 * The drawn point under the pointer: of the points whose marker (radius in pixels from `radiusPx`) covers the
 * pointer, the nearest on screen (`prefer: "screen"`, for markers drawn on top) or the nearest along the ray
 * (`prefer: "depth"`, for depth-tested points, where the front one is visible).
 */
export function pointUnderPointer(
  query: RayQuery,
  count: number,
  position: (i: number) => XYZ,
  radiusPx: (i: number, world: XYZ) => number,
  prefer: "screen" | "depth",
): RayHit | null {
  const [mx, my] = query.pointer;
  let best: RayHit | null = null;
  let bestKey = Infinity;
  for (let i = 0; i < count; i++) {
    const world = position(i);
    const p = query.project(world);
    if (!p) continue;
    const screen = Math.hypot(p[0] - mx, p[1] - my);
    if (!(screen <= radiusPx(i, world))) continue;
    const key = prefer === "screen" ? screen : p[2];
    if (key < bestKey) {
      bestKey = key;
      best = { point: world, distance: p[2], screenDistance: screen };
    }
  }
  return best;
}
