/**
 * The crosshair's slices in the 3D view: an XY, an XZ and a YZ ImageLayer on the 3D viewport, with the 2D panes'
 * colour and contrast. They read the shared `sliceCoords`, so they follow the crosshair without React updates.
 * Created once the 2D slices have loaded, and only while the 3D pane is shown and the planes are switched on.
 *
 * In a perspective view idetik picks the level at which a whole plane is about as wide as the pane in pixels,
 * which is the level a 2D pane shows the whole plane at, so the cost is bounded by the screen and not by the
 * tomogram. They are separate layers from the 2D panes' (an idetik layer belongs to one viewport), but share
 * their source, so chunks loaded for one view serve the other.
 */

import { useEffect, useRef } from "react";
import { ImageLayer } from "@idetik/core";
import { PLANES } from "@/idetik/coordinates";
import { sourcePolicy } from "@/idetik/policy";
import type { LoadingStage, Scene } from "@/contexts/SceneContext";

interface Options {
  scene: Scene | null;
  stage: LoadingStage;
  visible3d: boolean;
  /** The planes are switched on. */
  enabled: boolean;
  color: string;
  contrast: [number, number];
}

export function useSlicePlanes3d({
  scene,
  stage,
  visible3d,
  enabled,
  color,
  contrast,
}: Options) {
  const layersRef = useRef<ImageLayer[]>([]);
  const active =
    !!scene &&
    visible3d &&
    enabled &&
    (stage === "volume" || stage === "ready");

  useEffect(() => {
    if (!active || !scene) return;
    const planes = PLANES.map(
      (orientation) =>
        new ImageLayer({
          source: scene.source,
          sliceCoords: scene.sliceCoords,
          orientation,
          policy: sourcePolicy(0, scene.maxLod),
          channelProps: [{ color, contrastLimits: contrast }],
        }),
    );
    for (const plane of planes) scene.runtime.addLayerAtBottom("3D", plane);
    layersRef.current = planes;
    return () => {
      for (const plane of planes) scene.runtime.removeLayer("3D", plane);
      if (layersRef.current === planes) layersRef.current = [];
    };
    // Colour and contrast are applied below without recreating the layers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, scene]);

  useEffect(() => {
    for (const plane of layersRef.current)
      plane.setChannelProps([
        { visible: true, color, contrastLimits: contrast },
      ]);
    // active: new layers need these settings too.
  }, [active, scene, color, contrast]);
}
