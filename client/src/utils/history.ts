/**
 * Undo / redo history of an immutable editing state. Every edit makes a new
 * state, so an undo step is just the state before it: undoing and redoing swap
 * states and never recompute one. Used by pick editing (picking/editState) and
 * filament editing (filaments/editSession).
 */

/** Undo steps kept. */
export const MAX_HISTORY = 200;

export interface HistoryStep<S> {
  label: string;
  state: S;
}

export interface History<S> {
  state: S;
  undo: HistoryStep<S>[];
  redo: HistoryStep<S>[];
}

export function historyOf<S>(state: S): History<S> {
  return { state, undo: [], redo: [] };
}

/** Record `next` as one undo step (nothing if unchanged). */
export function record<S>(
  history: History<S>,
  label: string,
  next: S,
): History<S> {
  if (next === history.state) return history;
  return {
    state: next,
    undo: [...history.undo, { label, state: history.state }].slice(
      -MAX_HISTORY,
    ),
    redo: [],
  };
}

export function undo<S>(history: History<S>): History<S> {
  const step = history.undo[history.undo.length - 1];
  if (!step) return history;
  return {
    state: step.state,
    undo: history.undo.slice(0, -1),
    redo: [...history.redo, { label: step.label, state: history.state }],
  };
}

export function redo<S>(history: History<S>): History<S> {
  const step = history.redo[history.redo.length - 1];
  if (!step) return history;
  return {
    state: step.state,
    undo: [...history.undo, { label: step.label, state: history.state }],
    redo: history.redo.slice(0, -1),
  };
}
