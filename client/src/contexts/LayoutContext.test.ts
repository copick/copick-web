import { describe, expect, test } from "vitest";
import { isStoredLayout } from "./LayoutContext";

const BASE = { mode: "multi", axis: "xy", markerStyle: "dots" };

describe("isStoredLayout", () => {
  test("accepts layouts stored before the optional settings existed", () => {
    expect(isStoredLayout(BASE)).toBe(true);
    expect(isStoredLayout({ ...BASE, surfaceStyle: "points" })).toBe(true);
  });

  test("accepts the 3D volume and slice switches", () => {
    expect(
      isStoredLayout({
        ...BASE,
        surfaceStyle: "mesh",
        volume3d: false,
        planes3d: true,
      }),
    ).toBe(true);
  });

  test("rejects malformed values", () => {
    expect(isStoredLayout(null)).toBe(false);
    expect(isStoredLayout({ ...BASE, mode: "grid" })).toBe(false);
    expect(isStoredLayout({ ...BASE, volume3d: "no" })).toBe(false);
    expect(isStoredLayout({ ...BASE, planes3d: 1 })).toBe(false);
  });
});
