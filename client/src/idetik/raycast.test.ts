import { describe, expect, test } from "vitest";
import type { XYZ } from "./coordinates";
import {
  chooseHit,
  isRaycastable,
  pointUnderPointer,
  rayAxisPlane,
  rayHitsBox,
  rayTriangles,
  vertexBounds,
  type Ray,
  type RayQuery,
} from "./raycast";

/** Looking down -z from z = 100 through (x, y). */
const down = (x: number, y: number): Ray => ({
  origin: [x, y, 100],
  direction: [0, 0, -1],
});

/** An orthographic stand-in: pane pixels are world x, y; depth is distance from z = 100. */
function query(x: number, y: number): RayQuery {
  return {
    ray: down(x, y),
    pointer: [x, y],
    project: (p: XYZ) => [p[0], p[1], 100 - p[2]],
    pixelsPerUnitAt: () => 1,
  };
}

/** A unit square in the plane z = `z`, two triangles, interleaved with a normal (stride 6). */
function square(z: number, offset = 0): Float32Array {
  const v: number[] = [];
  for (const [x, y] of [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ])
    v.push(x + offset, y + offset, z, 0, 0, 1);
  return new Float32Array(v);
}
const SQUARE = new Uint32Array([0, 1, 2, 0, 2, 3]);

describe("rayAxisPlane", () => {
  const lo: XYZ = [0, 0, 0];
  const hi: XYZ = [10, 10, 10];

  test("hits the plane inside the volume's extent", () => {
    const hit = rayAxisPlane(down(3, 4), 2, 5, lo, hi);
    expect(hit?.point).toEqual([3, 4, 5]);
    expect(hit?.distance).toBeCloseTo(95);
  });

  test("misses outside the extent, behind the ray, or parallel to it", () => {
    expect(rayAxisPlane(down(12, 4), 2, 5, lo, hi)).toBeNull();
    expect(rayAxisPlane(down(3, 4), 2, 200, lo, hi)).toBeNull();
    expect(rayAxisPlane(down(3, 4), 0, 3, lo, hi)).toBeNull();
  });
});

describe("rayTriangles", () => {
  test("finds the nearest triangle, from either side", () => {
    const vertices = new Float32Array([...square(2), ...square(7)]);
    const indices = new Uint32Array([...SQUARE, ...SQUARE.map((i) => i + 4)]);
    const hit = rayTriangles(down(0.5, 0.25), vertices, 6, indices);
    expect(hit?.point[2]).toBeCloseTo(7);
    const up: Ray = { origin: [0.5, 0.25, -5], direction: [0, 0, 1] };
    expect(rayTriangles(up, vertices, 6, indices)?.point[2]).toBeCloseTo(2);
  });

  test("misses beside the mesh", () => {
    expect(rayTriangles(down(1.5, 0.5), square(2), 6, SQUARE)).toBeNull();
  });

  test("bounds and the box test skip meshes the ray misses", () => {
    const [lo, hi] = vertexBounds(square(2, 5), 6);
    expect(lo).toEqual([5, 5, 2]);
    expect(hi).toEqual([6, 6, 2]);
    expect(rayHitsBox(down(5.5, 5.5), lo, hi)).toBe(true);
    expect(rayHitsBox(down(1, 1), lo, hi)).toBe(false);
  });
});

describe("pointUnderPointer", () => {
  const points: XYZ[] = [
    [10, 10, 0],
    [12, 10, 50],
    [40, 40, 0],
  ];

  test("on-top markers: the nearest on screen within reach", () => {
    const hit = pointUnderPointer(
      query(11.8, 10),
      points.length,
      (i) => points[i],
      () => 6,
      "screen",
    );
    expect(hit?.point).toEqual([12, 10, 50]);
  });

  test("depth-tested points: the front one within reach", () => {
    const hit = pointUnderPointer(
      query(10.5, 10),
      points.length,
      (i) => points[i],
      () => 6,
      "depth",
    );
    expect(hit?.point).toEqual([12, 10, 50]);
    expect(hit?.distance).toBe(50);
  });

  test("nothing within reach, or unprojectable points", () => {
    expect(
      pointUnderPointer(
        query(25, 25),
        3,
        (i) => points[i],
        () => 6,
        "screen",
      ),
    ).toBeNull();
    expect(
      pointUnderPointer(
        query(10, 10),
        1,
        () => [NaN, NaN, NaN],
        () => 6,
        "screen",
      ),
    ).toBeNull();
  });
});

describe("chooseHit", () => {
  const surface = (distance: number) => ({
    point: [0, 0, distance] as XYZ,
    distance,
  });
  const marker = (distance: number, screenDistance: number) => ({
    ...surface(distance),
    onTop: true,
    screenDistance,
  });

  test("the nearest surface", () => {
    expect(chooseHit([surface(9), null, surface(4)])?.distance).toBe(4);
  });

  test("markers drawn on top win, the nearest on screen first", () => {
    expect(chooseHit([surface(1), marker(80, 3)])?.distance).toBe(80);
    expect(chooseHit([marker(10, 4), marker(80, 1)])?.distance).toBe(80);
  });

  test("no hits", () => {
    expect(chooseHit([null, null])).toBeNull();
    expect(chooseHit([])).toBeNull();
  });

  test("isRaycastable", () => {
    expect(isRaycastable({ raycast: () => null })).toBe(true);
    expect(isRaycastable({})).toBe(false);
    expect(isRaycastable(null)).toBe(false);
  });
});
