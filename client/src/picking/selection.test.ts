import { describe, expect, test } from "vitest";
import { isDrawnOffSlice } from "@/idetik/PickMarkersLayer";
import type { PickingPoint } from "./editState";
import {
  boxFrom,
  clampToBox,
  nearestOnScreen,
  pointsInScreenBox,
  pointsInSliceBox,
  type ScreenProjection,
} from "./selection";

const point = (
  id: string,
  x: number,
  y: number,
  z: number,
  transformation: number[][] | null = null,
): PickingPoint => ({ id, x, y, z, transformation });

describe("box selection on a slice", () => {
  // XY pane: u = x, v = y, slice along z at 100 Å; markers within 50 Å are drawn.
  const box = {
    axes: [0, 1, 2] as [number, number, number],
    u: [200, 0] as [number, number],
    v: [0, 100] as [number, number],
    slice: 100,
    drawn: (d: number) => Math.abs(d) <= 50,
  };

  test("takes points inside the box and drawn on the slice", () => {
    const points = [
      point("in", 10, 10, 100),
      point("near-slice", 190, 90, 140),
      point("off-slice", 50, 50, 160),
      point("outside", 250, 50, 100),
    ];
    expect(pointsInSliceBox(points, box)).toEqual(["in", "near-slice"]);
  });

  test("uses the particle centre (location + transform translation)", () => {
    const shifted = point("shifted", 300, 50, 100, [
      [1, 0, 0, -200],
      [0, 1, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1],
    ]);
    expect(pointsInSliceBox([shifted], box)).toEqual(["shifted"]);
  });

  test("works on the other planes (XZ: u = x, v = z, slice along y)", () => {
    const points = [point("a", 50, 10, 50), point("b", 50, 300, 50)];
    expect(
      pointsInSliceBox(points, {
        ...box,
        axes: [0, 2, 1],
        slice: 0,
        drawn: (d) => Math.abs(d) <= 20,
      }),
    ).toEqual(["a"]);
  });
});

describe("box selection in 3D", () => {
  // A stand-in camera: screen x = x, screen y = y, nothing behind (z < 0).
  const project: ScreenProjection = (p) => (p.z < 0 ? null : [p.x, p.y]);

  test("takes points projected inside the box, not ones behind the camera", () => {
    const points = [
      point("in", 5, 5, 10),
      point("edge", 10, 0, 0),
      point("behind", 5, 5, -1),
      point("out", 11, 5, 0),
    ];
    expect(
      pointsInScreenBox(points, project, boxFrom([10, 10], [0, 0])),
    ).toEqual(["in", "edge"]);
  });

  test("a click takes the nearest projected point within reach", () => {
    const points = [point("a", 0, 0, 0), point("b", 6, 0, 0)];
    expect(nearestOnScreen(points, project, [4, 0], 10)?.id).toBe("b");
    expect(nearestOnScreen(points, project, [40, 0], 10)).toBeNull();
  });
});

test("boxes from corners in any order, and clamping to a pane", () => {
  expect(boxFrom([5, 1], [2, 8])).toEqual({
    left: 2,
    top: 1,
    right: 5,
    bottom: 8,
  });
  expect(clampToBox([-3, 50], boxFrom([0, 0], [10, 20]))).toEqual([0, 20]);
});

describe("which markers a slice shows", () => {
  test("shells: where the sphere cuts the slice", () => {
    expect(isDrawnOffSlice(-60, "shells", 60, 64)).toBe(true);
    expect(isDrawnOffSlice(61, "shells", 60, 64)).toBe(false);
  });

  test("dots (or shells without a radius): within three fade radii", () => {
    expect(isDrawnOffSlice(192, "dots", 60, 64)).toBe(true);
    expect(isDrawnOffSlice(-193, "dots", 60, 64)).toBe(false);
    expect(isDrawnOffSlice(150, "shells", null, 64)).toBe(true);
  });
});
