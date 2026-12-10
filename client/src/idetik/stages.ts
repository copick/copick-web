/**
 * The viewer's staged loading (see useTomogramScene): XY first, then XZ and YZ, then the 3D volume. Hidden panes
 * are skipped, and so is the volume while its rendering is switched off, so a 3D-only view without the volume
 * requests no density at all.
 */

import type { LoadingStage } from "@/contexts/SceneContext";
import { PLANES } from "./coordinates";

export interface StageInput {
  /** Panes shown (XY, XZ, YZ, 3D). */
  visible: readonly boolean[];
  /** The volume rendering is switched on. */
  volume: boolean;
  /** A volume layer is on the 3D view. */
  volumeAttached: boolean;
  /** Viewports fully drawn at their current level (see loadedViewports). */
  loaded: ReadonlySet<string>;
  /** A chunk failed to load during this stage. */
  failed: boolean;
  /** The stage has taken longer than its timeout. */
  stalled: boolean;
}

/** The stage after `current`, or `current` while it is still loading. */
export function nextStage(
  current: LoadingStage,
  { visible, volume, volumeAttached, loaded, failed, stalled }: StageInput,
): LoadingStage {
  const wantVolume = visible[3] && volume;
  switch (current) {
    case "xy":
      return !visible[0] || loaded.has(PLANES[0]) || failed || stalled
        ? "slices"
        : current;
    case "slices":
      return PLANES.slice(1).every(
        (plane, i) => !visible[i + 1] || loaded.has(plane),
      ) ||
        failed ||
        stalled
        ? wantVolume
          ? "volume"
          : "ready"
        : current;
    case "ready":
      return wantVolume && !volumeAttached ? "volume" : current;
    case "volume":
      return !wantVolume || (volumeAttached && loaded.has("3D")) || stalled
        ? "ready"
        : current;
  }
}
