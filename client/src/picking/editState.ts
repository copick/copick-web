/**
 * Editing state of one picks set: its points, the selection, the active tool
 * and the edit history (undo / redo).
 *
 * Adding and deleting points are undo steps; selecting is not. A step keeps
 * the selection it had, so undoing a deletion brings the points back
 * selected. The points last saved (or loaded) are kept by identity: there are
 * unsaved changes whenever the current points are another array, so undoing
 * back to them clears the flag.
 */

import { historyOf, record, redo, undo, type History } from "@/utils/history";

export type PickingTool = "view" | "add" | "select" | "delete";

export interface EditingPicks {
  runName: string;
  objectName: string;
  userId: string;
  sessionId: string;
  color: [number, number, number, number];
  /** Filament object: points are coloured by instance ID and new points get the active filament ID. */
  isFilament?: boolean;
}

/**
 * A point being edited. `x`, `y`, `z` are the stored location (Å); the point
 * is drawn at the location plus the translation of `transformation`, which is
 * sent back unchanged on save so orientations and shifts survive.
 */
export interface PickingPoint {
  id: string; // Unique ID for selection
  x: number;
  y: number;
  z: number;
  instance_id?: number | null;
  score?: number | null;
  transformation?: number[][] | null;
}

/** The particle centre of a point (Å): location plus the translation of its transformation. */
export function pointCentre(p: {
  x: number;
  y: number;
  z: number;
  transformation?: number[][] | null;
}): [number, number, number] {
  const t = p.transformation;
  if (!t || t.length < 3) return [p.x, p.y, p.z];
  return [
    p.x + (t[0]?.[3] ?? 0),
    p.y + (t[1]?.[3] ?? 0),
    p.z + (t[2]?.[3] ?? 0),
  ];
}

/** What an undo step restores. */
export interface PickEdit {
  points: PickingPoint[];
  selected: ReadonlySet<string>;
}

/**
 * How a selection gesture combines with the current selection: replace it,
 * add to it, or toggle each point in it.
 */
export type SelectMode = "replace" | "add" | "toggle";

export interface PickingEditState {
  activeTool: PickingTool;
  editingPicks: EditingPicks | null;
  history: History<PickEdit>;
  /** The points last saved or loaded. */
  saved: PickingPoint[];
  /** Instance ID stamped on new points of a filament object ("active filament #"). */
  activeInstanceId: number;
}

export type PickingAction =
  | { type: "SET_TOOL"; tool: PickingTool }
  | { type: "START_EDITING"; picks: EditingPicks; points: PickingPoint[] }
  | { type: "STOP_EDITING" }
  | { type: "ADD_POINT"; point: PickingPoint }
  | { type: "DELETE_POINTS"; ids: Iterable<string> }
  | { type: "DELETE_SELECTED_POINTS" }
  | { type: "SELECT"; ids: Iterable<string>; mode: SelectMode }
  | { type: "CLEAR_SELECTION" }
  | { type: "SET_ACTIVE_INSTANCE"; instanceId: number }
  | { type: "MARK_SAVED"; points: PickingPoint[] }
  | { type: "UNDO" }
  | { type: "REDO" };

const NO_POINTS: PickingPoint[] = [];
const NONE: ReadonlySet<string> = new Set();

export const initialPickingState: PickingEditState = {
  activeTool: "view",
  editingPicks: null,
  history: historyOf({ points: NO_POINTS, selected: NONE }),
  saved: NO_POINTS,
  activeInstanceId: 1,
};

function nextInstanceId(points: PickingPoint[]): number {
  return points.reduce((m, p) => Math.max(m, p.instance_id ?? 0), 0) + 1;
}

function deleteLabel(count: number): string {
  return count === 1 ? "Delete point" : `Delete ${count} points`;
}

function deletePoints(
  state: PickingEditState,
  ids: Iterable<string>,
): PickingEditState {
  const remove = new Set(ids);
  const { points, selected } = state.history.state;
  const kept = points.filter((p) => !remove.has(p.id));
  const removed = points.length - kept.length;
  if (removed === 0) return state;
  return {
    ...state,
    history: record(state.history, deleteLabel(removed), {
      points: kept,
      selected: new Set([...selected].filter((id) => !remove.has(id))),
    }),
  };
}

/** Change the selection; not an undo step. */
function select(
  state: PickingEditState,
  selected: ReadonlySet<string>,
): PickingEditState {
  const h = state.history;
  if (selected.size === 0 && h.state.selected.size === 0) return state;
  return { ...state, history: { ...h, state: { ...h.state, selected } } };
}

export function pickingReducer(
  state: PickingEditState,
  action: PickingAction,
): PickingEditState {
  switch (action.type) {
    case "SET_TOOL":
      return { ...state, activeTool: action.tool };

    case "START_EDITING":
      return {
        ...state,
        editingPicks: action.picks,
        history: historyOf({ points: action.points, selected: NONE }),
        saved: action.points,
        activeTool: "add", // Switch to add mode when starting to edit
        activeInstanceId: nextInstanceId(action.points),
      };

    case "STOP_EDITING":
      return {
        ...initialPickingState,
        activeInstanceId: state.activeInstanceId,
      };

    case "ADD_POINT": {
      if (!state.editingPicks) return state;
      const { points, selected } = state.history.state;
      return {
        ...state,
        history: record(state.history, "Add point", {
          points: [...points, action.point],
          selected,
        }),
      };
    }

    case "DELETE_POINTS":
      return deletePoints(state, action.ids);

    case "DELETE_SELECTED_POINTS":
      return deletePoints(state, state.history.state.selected);

    case "SELECT": {
      const { points, selected } = state.history.state;
      const existing = new Set(points.map((p) => p.id));
      const ids = [...action.ids].filter((id) => existing.has(id));
      if (action.mode === "replace") return select(state, new Set(ids));
      const next = new Set(selected);
      for (const id of ids) {
        if (action.mode === "toggle" && next.has(id)) next.delete(id);
        else next.add(id);
      }
      return select(state, next);
    }

    case "CLEAR_SELECTION":
      return select(state, NONE);

    case "SET_ACTIVE_INSTANCE":
      return {
        ...state,
        activeInstanceId: Math.max(1, Math.trunc(action.instanceId) || 1),
      };

    case "MARK_SAVED":
      return { ...state, saved: action.points };

    case "UNDO":
      return { ...state, history: undo(state.history) };

    case "REDO":
      return { ...state, history: redo(state.history) };

    default:
      return state;
  }
}

/** Whether the points differ from the ones last saved or loaded. */
export function hasUnsavedChanges(state: PickingEditState): boolean {
  return (
    state.editingPicks !== null && state.history.state.points !== state.saved
  );
}
