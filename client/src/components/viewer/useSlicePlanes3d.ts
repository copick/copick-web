/**
 * The crosshair's slices in the 3D view: an ImageLayer on the 3D viewport for each of the XY, XZ and YZ panes that
 * is shown, with the 2D panes' colour and contrast. They read the shared `sliceCoords`, so they follow the
 * crosshair without React updates. Created once the 2D slices have loaded, and only while the 3D pane is shown and
 * the planes are switched on; each plane comes and goes with its pane's Show checkbox, without rebuilding the
 * others.
 *
 * In a perspective view idetik picks the level at which a whole plane is about as wide as the pane in pixels,
 * which is the level a 2D pane shows the whole plane at, so the cost is bounded by the screen and not by the
 * tomogram. They are separate layers from the 2D panes' (an idetik layer belongs to one viewport), but share
 * their source, so chunks loaded for one view serve the other.
 */

import { useEffect, useRef } from "react";
import type { Plane } from "@/idetik/coordinates";
import { SlicePlaneLayer } from "@/idetik/SlicePlaneLayer";
import { sourcePolicy } from "@/idetik/policy";
import type { LoadingStage, Scene } from "@/contexts/SceneContext";

interface Options {
  scene: Scene | null;
  stage: LoadingStage;
  /** Which panes are shown: XY, XZ, YZ, 3D. */
  visible: readonly boolean[];
  /** The planes are switched on. */
  enabled: boolean;
  color: string;
  contrast: [number, number];
}

export function useSlicePlanes3d({
  scene,
  stage,
  visible,
  enabled,
  color,
  contrast,
}: Options) {
  const active =
    !!scene &&
    visible[3] &&
    enabled &&
    (stage === "volume" || stage === "ready");
  // A fixed set of calls, one per plane (PLANES order), so each has its own lifecycle.
  useSlicePlane(scene, "XY", active && visible[0], color, contrast);
  useSlicePlane(scene, "XZ", active && visible[1], color, contrast);
  useSlicePlane(scene, "YZ", active && visible[2], color, contrast);
}

function useSlicePlane(
  scene: Scene | null,
  orientation: Plane,
  active: boolean,
  color: string,
  contrast: [number, number],
) {
  const layerRef = useRef<SlicePlaneLayer | null>(null);

  useEffect(() => {
    if (!active || !scene) return;
    const plane = new SlicePlaneLayer(
      {
        source: scene.source,
        sliceCoords: scene.sliceCoords,
        orientation,
        policy: sourcePolicy(0, scene.maxLod),
        channelProps: [{ color, contrastLimits: contrast }],
      },
      scene.geometry,
    );
    scene.runtime.addLayerAtBottom("3D", plane);
    layerRef.current = plane;
    return () => {
      scene.runtime.removeLayer("3D", plane);
      if (layerRef.current === plane) layerRef.current = null;
    };
    // Colour and contrast are applied below without recreating the layer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, scene, orientation]);

  useEffect(() => {
    layerRef.current?.setChannelProps([
      { visible: true, color, contrastLimits: contrast },
    ]);
    // active: a new layer needs these settings too.
  }, [active, scene, color, contrast]);
}
