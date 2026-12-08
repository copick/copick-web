import { describe, expect, test } from "vitest";
import type { LoadingStage } from "@/contexts/SceneContext";
import { nextStage, type StageInput } from "./stages";

const XY_3D = [true, false, false, true];
const ALL = [true, true, true, true];
const ONLY_3D = [false, false, false, true];

function input(overrides: Partial<StageInput> = {}): StageInput {
  return {
    visible: XY_3D,
    volume: true,
    volumeAttached: false,
    loaded: new Set(),
    failed: false,
    stalled: false,
    ...overrides,
  };
}

/** Follow the stages from "xy" for a fixed input until they settle. */
function settle(at: StageInput): LoadingStage[] {
  const stages: LoadingStage[] = ["xy"];
  for (;;) {
    const next = nextStage(stages[stages.length - 1], at);
    if (next === stages[stages.length - 1]) return stages;
    stages.push(next);
  }
}

describe("nextStage", () => {
  test("waits for XY, then for the visible XZ and YZ panes", () => {
    expect(nextStage("xy", input({ visible: ALL }))).toBe("xy");
    expect(
      nextStage("xy", input({ visible: ALL, loaded: new Set(["XY"]) })),
    ).toBe("slices");
    expect(
      nextStage("slices", input({ visible: ALL, loaded: new Set(["XZ"]) })),
    ).toBe("slices");
    expect(
      nextStage(
        "slices",
        input({ visible: ALL, loaded: new Set(["XZ", "YZ"]) }),
      ),
    ).toBe("volume");
  });

  test("hidden panes, failed chunks and timeouts don't hold a stage", () => {
    expect(nextStage("xy", input({ visible: ONLY_3D }))).toBe("slices");
    expect(nextStage("xy", input({ failed: true }))).toBe("slices");
    expect(nextStage("xy", input({ stalled: true }))).toBe("slices");
    expect(nextStage("slices", input({ visible: XY_3D }))).toBe("volume");
    expect(nextStage("slices", input({ visible: ALL, failed: true }))).toBe(
      "volume",
    );
    expect(
      nextStage("volume", input({ volumeAttached: true, stalled: true })),
    ).toBe("ready");
  });

  test("the volume stage waits for the layer and its chunks", () => {
    expect(nextStage("volume", input())).toBe("volume");
    expect(nextStage("volume", input({ volumeAttached: true }))).toBe("volume");
    expect(
      nextStage(
        "volume",
        input({ volumeAttached: true, loaded: new Set(["3D"]) }),
      ),
    ).toBe("ready");
  });

  test("without the 3D pane, loading ends after the slices", () => {
    expect(
      settle(
        input({
          visible: [true, false, false, false],
          loaded: new Set(["XY"]),
        }),
      ),
    ).toEqual(["xy", "slices", "ready"]);
    expect(
      nextStage("volume", input({ visible: [true, true, true, false] })),
    ).toBe("ready");
  });

  test("with the volume switched off, 3D alone loads no density", () => {
    expect(settle(input({ visible: ONLY_3D, volume: false }))).toEqual([
      "xy",
      "slices",
      "ready",
    ]);
    // Nothing in 3D is ever loaded, and "ready" never goes back to "volume".
    expect(nextStage("ready", input({ visible: ONLY_3D, volume: false }))).toBe(
      "ready",
    );
  });

  test("switching the volume off while it loads ends the stage", () => {
    expect(nextStage("volume", input({ volume: false }))).toBe("ready");
  });

  test("switching the volume (or the 3D pane) on when ready loads it", () => {
    expect(nextStage("ready", input())).toBe("volume");
    expect(nextStage("ready", input({ volumeAttached: true }))).toBe("ready");
    expect(
      nextStage("ready", input({ visible: [true, false, false, false] })),
    ).toBe("ready");
  });
});
