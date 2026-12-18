/**
 * Which edited points a selection gesture covers.
 *
 * - In an ortho pane a box covers the points inside it (in plane) that are
 *   drawn on the pane's slice: close enough to it for a marker (see
 *   `isDrawnOffSlice` in idetik/PickMarkersLayer).
 * - In the 3D view every marker is drawn, so a box covers the points whose
 *   projection falls inside it.
 *
 * Positions are particle centres (location + transform translation), as drawn.
 */

import { pointCentre, type PickingPoint } from "./editState";

export type Pixel = [x: number, y: number];

/** An axis-aligned rectangle (CSS pixels). */
export interface PixelBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The box spanned by two corners, in any order. */
export function boxFrom(a: Pixel, b: Pixel): PixelBox {
  return {
    left: Math.min(a[0], b[0]),
    top: Math.min(a[1], b[1]),
    right: Math.max(a[0], b[0]),
    bottom: Math.max(a[1], b[1]),
  };
}

export function clampToBox(p: Pixel, box: PixelBox): Pixel {
  return [
    Math.max(box.left, Math.min(box.right, p[0])),
    Math.max(box.top, Math.min(box.bottom, p[1])),
  ];
}

export interface SliceBox {
  /** In-plane axes and slice axis (XYZ indices), as `planeAxes`. */
  axes: [u: number, v: number, w: number];
  /** The box's extent along u and v (Å), in any order. */
  u: [number, number];
  v: [number, number];
  /** The slice position along w (Å). */
  slice: number;
  /** Whether a marker this far (Å, signed) from the slice is drawn on it. */
  drawn: (distance: number) => boolean;
}

/** IDs of the points inside an ortho pane's box and drawn on its slice. */
export function pointsInSliceBox(
  points: readonly PickingPoint[],
  box: SliceBox,
): string[] {
  const [u, v, w] = box.axes;
  const [u0, u1] = [Math.min(...box.u), Math.max(...box.u)];
  const [v0, v1] = [Math.min(...box.v), Math.max(...box.v)];
  const ids: string[] = [];
  for (const point of points) {
    const c = pointCentre(point);
    if (c[u] < u0 || c[u] > u1 || c[v] < v0 || c[v] > v1) continue;
    if (!box.drawn(c[w] - box.slice)) continue;
    ids.push(point.id);
  }
  return ids;
}

/** Where a point is drawn on screen (pane pixels), or null when it is not (behind the camera). */
export type ScreenProjection = (point: PickingPoint) => Pixel | null;

/** IDs of the points whose projection falls in a pixel box. */
export function pointsInScreenBox(
  points: readonly PickingPoint[],
  project: ScreenProjection,
  box: PixelBox,
): string[] {
  const ids: string[] = [];
  for (const point of points) {
    const p = project(point);
    if (
      p &&
      p[0] >= box.left &&
      p[0] <= box.right &&
      p[1] >= box.top &&
      p[1] <= box.bottom
    )
      ids.push(point.id);
  }
  return ids;
}

/** The point projected nearest a pixel, if within `maxPixels`. */
export function nearestOnScreen(
  points: readonly PickingPoint[],
  project: ScreenProjection,
  at: Pixel,
  maxPixels: number,
): PickingPoint | null {
  let best: PickingPoint | null = null;
  let bestDistance = maxPixels;
  for (const point of points) {
    const p = project(point);
    if (!p) continue;
    const d = Math.hypot(p[0] - at[0], p[1] - at[1]);
    if (d <= bestDistance) {
      best = point;
      bestDistance = d;
    }
  }
  return best;
}
