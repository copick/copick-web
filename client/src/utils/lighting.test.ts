import { describe, expect, test } from "vitest";
import { brightness } from "./lighting";

/** Unit normals spread over the sphere. */
function normals(): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let i = 0; i < 200; i++) {
    const z = 1 - (2 * (i + 0.5)) / 200;
    const r = Math.sqrt(1 - z * z);
    const a = i * 2.399963;
    out.push([r * Math.cos(a), r * Math.sin(a), z]);
  }
  return out;
}

describe("lighting", () => {
  test("no side is dark: the underside is lit by the fill light", () => {
    const all = normals().map((n) => brightness(...n));
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0.45);
    expect(brightness(0, 0, 1)).toBeGreaterThan(0.8);
    expect(brightness(0, 0, -1)).toBeGreaterThan(0.7);
  });
});
