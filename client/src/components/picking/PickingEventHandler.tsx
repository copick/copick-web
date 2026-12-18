/**
 * Turns pointer and key input on the panes into picking edits. Each visible
 * pane is listened to separately and converts the pointer with its own
 * viewport.
 *
 * - Add: click an ortho pane to place a point on its slice (not in 3D, where
 *   a click has no depth).
 * - Select: click a point to select it (Shift: toggle it), or drag a box to
 *   select the points drawn in it: in an ortho pane those on or near enough
 *   its slice to show, in 3D every one inside (Shift adds them). Alt-drag pans
 *   or rotates as in the other tools.
 * - Delete: click a point to delete it.
 * - Delete / Backspace (and ⌘⌫) deletes the selection, Esc clears it;
 *   Cmd/Ctrl+Z undoes, Shift+Cmd/Ctrl+Z or Ctrl+Y redoes. Keys work
 *   unless a text field has focus (a slider or checkbox does not count).
 *
 * Box drags are claimed in the capture phase, so the pane's pan / orbit
 * control never sees them; in the other tools drags still pan and are not
 * clicks.
 */

import { useEffect, type MutableRefObject } from "react";
import {
  pointCentre,
  usePicking,
  type PickingPoint,
} from "@/contexts/PickingContext";
import { useLayout } from "@/contexts/LayoutContext";
import { useScene } from "@/contexts/SceneContext";
import { useObjects } from "@/api/hooks";
import { useLatestRef } from "@/utils/useLatestRef";
import { isTyping } from "@/utils/isTyping";
import {
  AXES,
  VIEW_IDS,
  angstromToWorld,
  planeAxes,
  worldToAngstrom,
  type XYZ,
} from "@/idetik/coordinates";
import {
  FADE_RADIUS_ANGSTROM,
  isDrawnOffSlice,
} from "@/idetik/PickMarkersLayer";
import {
  boxFrom,
  clampToBox,
  nearestOnScreen,
  pointsInScreenBox,
  pointsInSliceBox,
  type Pixel,
  type ScreenProjection,
} from "@/picking/selection";

const DRAG_THRESHOLD_PX = 4;
/** Picking tolerance in Å around a click (ortho panes). */
const NEAREST_THRESHOLD_ANGSTROM = 50;
/** Picking tolerance in pixels around a click (3D view). */
const NEAREST_THRESHOLD_PIXELS = 10;
const BOX_COLOR = "#67e8f9";

interface PickingEventHandlerProps {
  paneRefs: MutableRefObject<(HTMLDivElement | null)[]>;
}

/** The selection box drawn while dragging, as a child of the pane. */
function createBox(pane: HTMLElement): HTMLDivElement {
  const box = document.createElement("div");
  box.dataset.testid = "selection-box";
  Object.assign(box.style, {
    position: "absolute",
    border: `1px dashed ${BOX_COLOR}`,
    background: "rgba(103, 232, 249, 0.12)",
    pointerEvents: "none",
    zIndex: "2",
  });
  pane.appendChild(box);
  return box;
}

export function PickingEventHandler({ paneRefs }: PickingEventHandlerProps) {
  const { scene, visible } = useScene();
  const picking = usePicking();
  const pickingRef = useLatestRef(picking);
  const { markerStyle } = useLayout();
  const { data: objects } = useObjects();
  const editingObject = picking.state.editingPicks?.objectName;
  const radius = objects?.find((o) => o.name === editingObject)?.radius ?? null;
  // How markers are drawn, so a box covers what it shows.
  const markersRef = useLatestRef({ style: markerStyle, radius });
  const visibleKey = visible.map(Number).join("");
  const { isEditing } = picking;
  const tool = picking.state.activeTool;

  useEffect(() => {
    if (!scene) return;
    const { runtime, geometry, sliceCoords } = scene;
    const perUnit = geometry.angstromPerUnit;
    const voxelAngstrom =
      Math.min(...geometry.axes.map((a) => a.scale)) * perUnit;
    const disposers: (() => void)[] = [];

    VIEW_IDS.forEach((view, i) => {
      const element = paneRefs.current[i];
      if (!element || !visible[i]) return;
      const plane = view === "3D" ? null : view;
      let down: Pixel | null = null;

      const paneRect = () => {
        const r = element.getBoundingClientRect();
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      };

      /** Pane pixels of the 3D view's points, for the camera as it is now. */
      const projection = (): ScreenProjection => {
        const toPane = runtime.projector3d();
        return (p) => toPane(angstromToWorld(pointCentre(p), perUnit));
      };

      /** The pointer on this ortho pane's slice (Å). */
      const slicePoint = (event: MouseEvent): XYZ => {
        if (!plane) throw new Error("No slice in the 3D view.");
        const w = planeAxes[plane][2];
        const world = runtime.clientToWorld(
          plane,
          event.clientX,
          event.clientY,
        );
        world[w] = sliceCoords[AXES[w]] ?? world[w];
        return worldToAngstrom(world as XYZ, perUnit);
      };

      /** The point under a click: within reach of the slice in an ortho pane, on screen in 3D. */
      const nearest = (event: MouseEvent): PickingPoint | null => {
        const points = pickingRef.current.state.localPoints;
        if (!plane) {
          const r = paneRect();
          return nearestOnScreen(
            points,
            projection(),
            [event.clientX - r.left, event.clientY - r.top],
            NEAREST_THRESHOLD_PIXELS,
          );
        }
        const [u, v, w] = planeAxes[plane];
        const clicked = slicePoint(event);
        let best: PickingPoint | null = null;
        let bestDistance = NEAREST_THRESHOLD_ANGSTROM;
        for (const point of points) {
          const c = pointCentre(point);
          if (Math.abs(c[w] - clicked[w]) > voxelAngstrom * 3) continue;
          const d = Math.hypot(c[u] - clicked[u], c[v] - clicked[v]);
          if (d < bestDistance) {
            bestDistance = d;
            best = point;
          }
        }
        return best;
      };

      /** IDs of the points drawn inside a box between two client positions. */
      const inBox = (a: Pixel, b: Pixel): string[] => {
        const points = pickingRef.current.state.localPoints;
        if (!plane) {
          const r = paneRect();
          return pointsInScreenBox(
            points,
            projection(),
            boxFrom(
              [a[0] - r.left, a[1] - r.top],
              [b[0] - r.left, b[1] - r.top],
            ),
          );
        }
        const [u, v, w] = planeAxes[plane];
        const p = runtime.clientToWorld(plane, a[0], a[1]);
        const q = runtime.clientToWorld(plane, b[0], b[1]);
        const { style, radius } = markersRef.current;
        return pointsInSliceBox(points, {
          axes: [u, v, w],
          u: [p[u] * perUnit, q[u] * perUnit],
          v: [p[v] * perUnit, q[v] * perUnit],
          slice: (sliceCoords[AXES[w]] ?? 0) * perUnit,
          drawn: (d) => isDrawnOffSlice(d, style, radius, FADE_RADIUS_ANGSTROM),
        });
      };

      /** Ends a box drag in progress (on pointer up or cancel, or on teardown). */
      let endDrag: (() => void) | null = null;

      const pointerDown = (event: PointerEvent) => {
        down = event.button === 0 ? [event.clientX, event.clientY] : null;
        const { state, isEditing } = pickingRef.current;
        if (!down || !isEditing || state.activeTool !== "select") return;
        if (event.altKey) return; // Alt-drag pans / rotates.
        // Select: a drag draws a box rather than panning.
        event.preventDefault();
        event.stopImmediatePropagation();
        element.focus({ preventScroll: true });
        element.setPointerCapture(event.pointerId);
        const start = down;
        const additive = event.shiftKey;
        let box: HTMLDivElement | null = null;
        let end: Pixel = start;

        const move = (e: PointerEvent) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          const r = paneRect();
          end = clampToBox([e.clientX, e.clientY], r);
          if (
            !box &&
            Math.hypot(end[0] - start[0], end[1] - start[1]) <=
              DRAG_THRESHOLD_PX
          )
            return;
          box ??= createBox(element);
          const b = boxFrom(start, end);
          box.style.left = `${b.left - r.left}px`;
          box.style.top = `${b.top - r.top}px`;
          box.style.width = `${b.right - b.left}px`;
          box.style.height = `${b.bottom - b.top}px`;
        };
        const finish = (e: PointerEvent | null) => {
          e?.stopImmediatePropagation();
          element.removeEventListener("pointermove", move, true);
          element.removeEventListener("pointerup", up, true);
          element.removeEventListener("pointercancel", cancel, true);
          if (e && element.hasPointerCapture(e.pointerId))
            element.releasePointerCapture(e.pointerId);
          box?.remove();
          endDrag = null;
        };
        const up = (e: PointerEvent) => {
          const dragged = box !== null;
          finish(e);
          const picking = pickingRef.current;
          if (dragged) {
            picking.selectPoints(
              inBox(start, end),
              additive ? "add" : "replace",
            );
            return;
          }
          const hit = nearest(e);
          if (hit) picking.selectPoint(hit.id, additive);
          else if (!additive) picking.clearSelection();
        };
        const cancel = (e: PointerEvent) => finish(e);
        element.addEventListener("pointermove", move, true);
        element.addEventListener("pointerup", up, true);
        element.addEventListener("pointercancel", cancel, true);
        endDrag = () => finish(null);
      };

      const click = (event: MouseEvent) => {
        const { state, isEditing, addPoint, deletePoint } = pickingRef.current;
        if (!isEditing || !down) return;
        if (
          Math.hypot(event.clientX - down[0], event.clientY - down[1]) >
          DRAG_THRESHOLD_PX
        )
          return;

        switch (state.activeTool) {
          case "add": {
            if (!plane) return;
            const clicked = slicePoint(event);
            addPoint({
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
              x: clicked[0],
              y: clicked[1],
              z: clicked[2],
              score: 1.0,
              instance_id: state.editingPicks?.isFilament
                ? state.activeInstanceId
                : 0,
              transformation: null,
            });
            break;
          }
          case "delete": {
            const hit = nearest(event);
            if (hit) deletePoint(hit.id);
            break;
          }
          // Select is handled on pointer up (it claims the drag).
        }
      };

      element.addEventListener("pointerdown", pointerDown, true);
      element.addEventListener("click", click);
      disposers.push(() => {
        endDrag?.();
        element.removeEventListener("pointerdown", pointerDown, true);
        element.removeEventListener("click", click);
      });
    });

    return () => disposers.forEach((dispose) => dispose());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, visibleKey]);

  // Keys while editing (not while typing in a field).
  useEffect(() => {
    if (!isEditing) return;
    const key = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;
      const picking = pickingRef.current;
      const k = event.key.toLowerCase();
      // Delete / Backspace (⌫ on a Mac, also ⌘⌫ as in the Finder) deletes the selection.
      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        if (picking.state.selectedPointIds.size === 0) return;
        event.preventDefault();
        picking.deleteSelectedPoints();
        return;
      }
      if (event.metaKey || event.ctrlKey) {
        if (k === "z" && !event.shiftKey) {
          event.preventDefault();
          picking.undo();
        } else if (
          (k === "z" && event.shiftKey) ||
          (k === "y" && event.ctrlKey)
        ) {
          event.preventDefault();
          picking.redo();
        }
        return;
      }
      if (event.key === "Escape" && picking.state.selectedPointIds.size > 0)
        picking.clearSelection();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [isEditing, pickingRef]);

  // Cursor feedback per pane (adding has no effect in 3D).
  useEffect(() => {
    const cursor = !isEditing
      ? ""
      : tool === "add"
        ? "crosshair"
        : tool === "select"
          ? "pointer"
          : tool === "delete"
            ? "not-allowed"
            : "";
    const panes = paneRefs.current.slice(0, 4);
    panes.forEach((pane, i) => {
      if (pane) pane.style.cursor = i === 3 && tool === "add" ? "" : cursor;
    });
    return () => {
      for (const pane of panes) if (pane) pane.style.cursor = "";
    };
  }, [isEditing, tool, paneRefs, visibleKey]);

  return null;
}
