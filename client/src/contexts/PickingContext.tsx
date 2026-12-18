/**
 * Context for managing picking tool state and operations. The state and its
 * undo history live in picking/editState; this exposes them to the toolbar,
 * the overlays and the pane handlers.
 */

import {
  createContext,
  useContext,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import {
  hasUnsavedChanges,
  initialPickingState,
  pickingReducer,
  type EditingPicks,
  type PickingPoint,
  type PickingTool,
  type SelectMode,
} from "@/picking/editState";

export type {
  EditingPicks,
  PickingPoint,
  PickingTool,
  SelectMode,
} from "@/picking/editState";
// eslint-disable-next-line react-refresh/only-export-components
export { pointCentre } from "@/picking/editState";

interface PickingState {
  activeTool: PickingTool;
  editingPicks: EditingPicks | null;
  /** The points being edited (the current state of the history). */
  localPoints: PickingPoint[];
  selectedPointIds: ReadonlySet<string>;
  hasUnsavedChanges: boolean;
  /** Instance ID stamped on new points of a filament object ("active filament #"). */
  activeInstanceId: number;
}

interface PickingContextType {
  state: PickingState;
  setTool: (tool: PickingTool) => void;
  startEditing: (picks: EditingPicks, points: PickingPoint[]) => void;
  stopEditing: () => void;
  addPoint: (point: PickingPoint) => void;
  deletePoint: (pointId: string) => void;
  deletePoints: (pointIds: Iterable<string>) => void;
  deleteSelectedPoints: () => void;
  selectPoint: (pointId: string, addToSelection?: boolean) => void;
  selectPoints: (pointIds: Iterable<string>, mode: SelectMode) => void;
  clearSelection: () => void;
  /** Mark `points` (the array that was sent) as saved. */
  markSaved: (points: PickingPoint[]) => void;
  setActiveInstanceId: (instanceId: number) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
  isEditing: boolean;
}

const PickingContext = createContext<PickingContextType | null>(null);

export function PickingProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(pickingReducer, initialPickingState);

  const actions = useMemo(
    () => ({
      setTool: (tool: PickingTool) => dispatch({ type: "SET_TOOL", tool }),
      startEditing: (picks: EditingPicks, points: PickingPoint[]) =>
        dispatch({ type: "START_EDITING", picks, points }),
      stopEditing: () => dispatch({ type: "STOP_EDITING" }),
      addPoint: (point: PickingPoint) => dispatch({ type: "ADD_POINT", point }),
      deletePoint: (pointId: string) =>
        dispatch({ type: "DELETE_POINTS", ids: [pointId] }),
      deletePoints: (pointIds: Iterable<string>) =>
        dispatch({ type: "DELETE_POINTS", ids: pointIds }),
      deleteSelectedPoints: () => dispatch({ type: "DELETE_SELECTED_POINTS" }),
      selectPoint: (pointId: string, addToSelection = false) =>
        dispatch({
          type: "SELECT",
          ids: [pointId],
          mode: addToSelection ? "toggle" : "replace",
        }),
      selectPoints: (pointIds: Iterable<string>, mode: SelectMode) =>
        dispatch({ type: "SELECT", ids: pointIds, mode }),
      clearSelection: () => dispatch({ type: "CLEAR_SELECTION" }),
      markSaved: (points: PickingPoint[]) =>
        dispatch({ type: "MARK_SAVED", points }),
      setActiveInstanceId: (instanceId: number) =>
        dispatch({ type: "SET_ACTIVE_INSTANCE", instanceId }),
      undo: () => dispatch({ type: "UNDO" }),
      redo: () => dispatch({ type: "REDO" }),
    }),
    [],
  );

  const value = useMemo<PickingContextType>(() => {
    const { history } = state;
    return {
      ...actions,
      state: {
        activeTool: state.activeTool,
        editingPicks: state.editingPicks,
        localPoints: history.state.points,
        selectedPointIds: history.state.selected,
        hasUnsavedChanges: hasUnsavedChanges(state),
        activeInstanceId: state.activeInstanceId,
      },
      canUndo: history.undo.length > 0,
      canRedo: history.redo.length > 0,
      undoLabel: history.undo[history.undo.length - 1]?.label ?? null,
      redoLabel: history.redo[history.redo.length - 1]?.label ?? null,
      isEditing: state.editingPicks !== null,
    };
  }, [actions, state]);

  return (
    <PickingContext.Provider value={value}>{children}</PickingContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePicking(): PickingContextType {
  const context = useContext(PickingContext);
  if (!context) {
    throw new Error("usePicking must be used within a PickingProvider");
  }
  return context;
}
