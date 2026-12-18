import { describe, expect, test } from "vitest";
import {
  hasUnsavedChanges,
  initialPickingState,
  pickingReducer,
  type EditingPicks,
  type PickingAction,
  type PickingEditState,
  type PickingPoint,
} from "./editState";

const picks: EditingPicks = {
  runName: "run",
  objectName: "ribosome",
  userId: "user",
  sessionId: "1",
  color: [255, 0, 0, 255],
};

const point = (id: string, x = 0): PickingPoint => ({ id, x, y: 0, z: 0 });

function run(...actions: PickingAction[]): PickingEditState {
  return actions.reduce(pickingReducer, initialPickingState);
}

const start: PickingAction = {
  type: "START_EDITING",
  picks,
  points: [point("a"), point("b"), point("c")],
};

const ids = (s: PickingEditState) => s.history.state.points.map((p) => p.id);
const selected = (s: PickingEditState) => [...s.history.state.selected].sort();

describe("pick editing history", () => {
  test("adding and deleting are undo steps, undone and redone in order", () => {
    let s = run(
      start,
      { type: "ADD_POINT", point: point("d") },
      { type: "DELETE_POINTS", ids: ["a"] },
    );
    expect(ids(s)).toEqual(["b", "c", "d"]);
    expect(s.history.undo.map((h) => h.label)).toEqual([
      "Add point",
      "Delete point",
    ]);
    s = pickingReducer(s, { type: "UNDO" });
    expect(ids(s)).toEqual(["a", "b", "c", "d"]);
    s = pickingReducer(s, { type: "UNDO" });
    expect(ids(s)).toEqual(["a", "b", "c"]);
    s = pickingReducer(s, { type: "REDO" });
    expect(ids(s)).toEqual(["a", "b", "c", "d"]);
    // A new edit drops what could be redone.
    s = pickingReducer(s, { type: "DELETE_POINTS", ids: ["b"] });
    expect(s.history.redo).toHaveLength(0);
    expect(ids(s)).toEqual(["a", "c", "d"]);
  });

  test("selecting is not an undo step", () => {
    const s = run(start, {
      type: "SELECT",
      ids: ["a", "b"],
      mode: "replace",
    });
    expect(selected(s)).toEqual(["a", "b"]);
    expect(s.history.undo).toHaveLength(0);
    expect(hasUnsavedChanges(s)).toBe(false);
  });

  test("deleting the selection is one step; undo restores the points selected", () => {
    let s = run(
      start,
      { type: "SELECT", ids: ["a", "c"], mode: "replace" },
      { type: "DELETE_SELECTED_POINTS" },
    );
    expect(ids(s)).toEqual(["b"]);
    expect(selected(s)).toEqual([]);
    expect(s.history.undo.map((h) => h.label)).toEqual(["Delete 2 points"]);
    s = pickingReducer(s, { type: "UNDO" });
    expect(ids(s)).toEqual(["a", "b", "c"]);
    expect(selected(s)).toEqual(["a", "c"]);
    s = pickingReducer(s, { type: "REDO" });
    expect(ids(s)).toEqual(["b"]);
    expect(selected(s)).toEqual([]);
  });

  test("deleting nothing records nothing", () => {
    const s = run(start, { type: "DELETE_SELECTED_POINTS" });
    expect(s.history.undo).toHaveLength(0);
    expect(run(start, { type: "DELETE_POINTS", ids: ["zz"] })).toEqual(
      run(start),
    );
  });

  test("unsaved changes: cleared by undoing back to the loaded points, and by saving", () => {
    let s = run(start, { type: "ADD_POINT", point: point("d") });
    expect(hasUnsavedChanges(s)).toBe(true);
    s = pickingReducer(s, { type: "UNDO" });
    expect(hasUnsavedChanges(s)).toBe(false);
    s = pickingReducer(s, { type: "REDO" });
    const sent = s.history.state.points;
    // An edit made while the save is in flight stays unsaved.
    s = pickingReducer(s, { type: "ADD_POINT", point: point("e") });
    s = pickingReducer(s, { type: "MARK_SAVED", points: sent });
    expect(hasUnsavedChanges(s)).toBe(true);
    s = pickingReducer(s, { type: "UNDO" });
    expect(hasUnsavedChanges(s)).toBe(false);
  });

  test("starting a new edit drops the history", () => {
    let s = run(start, { type: "ADD_POINT", point: point("d") });
    s = pickingReducer(s, start);
    expect(s.history.undo).toHaveLength(0);
    expect(ids(s)).toEqual(["a", "b", "c"]);
    expect(pickingReducer(s, { type: "STOP_EDITING" }).editingPicks).toBe(null);
  });
});

describe("selection modes", () => {
  test("replace, add and toggle; unknown IDs are ignored", () => {
    let s = run(start, { type: "SELECT", ids: ["a"], mode: "replace" });
    s = pickingReducer(s, { type: "SELECT", ids: ["b", "x"], mode: "add" });
    expect(selected(s)).toEqual(["a", "b"]);
    s = pickingReducer(s, { type: "SELECT", ids: ["a", "c"], mode: "toggle" });
    expect(selected(s)).toEqual(["b", "c"]);
    s = pickingReducer(s, { type: "SELECT", ids: ["a"], mode: "replace" });
    expect(selected(s)).toEqual(["a"]);
    s = pickingReducer(s, { type: "CLEAR_SELECTION" });
    expect(selected(s)).toEqual([]);
  });

  test("a deleted point leaves the selection", () => {
    let s = run(start, { type: "SELECT", ids: ["a", "b"], mode: "replace" });
    s = pickingReducer(s, { type: "DELETE_POINTS", ids: ["a"] });
    expect(selected(s)).toEqual(["b"]);
  });
});
