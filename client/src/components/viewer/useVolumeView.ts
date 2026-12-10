/**
 * The 3D volume view: a VolumeLayer on the 3D viewport, created once the
 * slices have loaded (stage "volume") and only while the 3D pane is shown and
 * the volume rendering is switched on. Switching it off removes the layer,
 * which stops its chunk requests. Defaults to the coarsest level.
 *
 * The layer is recreated when the level changes: idetik's VolumeLayer (0.35, still in 0.52) caches its drawn
 * chunks by chunk index without the level, and sets a chunk's size and position only when it first draws it, so
 * after switching levels it kept drawing the new level's chunks at the old level's extent (the volume was shifted
 * and scaled).
 */

import { useEffect, useRef, type MutableRefObject } from "react";
import { VolumeLayer } from "@idetik/core";
import { sourcePolicy } from "@/idetik/policy";
import type { LoadingStage, Scene } from "@/contexts/SceneContext";

export interface VolumeSettings {
  /** Fraction of the contrast range below which density is transparent. */
  threshold: number;
  /** Opacity per Å of ray length, scaled by the voxel size. */
  opacity: number;
  /** Pyramid level drawn (null = coarsest). */
  lod: number | null;
}

export const DEFAULT_VOLUME_SETTINGS: VolumeSettings = {
  threshold: 0.7,
  opacity: 0.03,
  lod: null,
};

interface Options {
  scene: Scene | null;
  stage: LoadingStage;
  visible3d: boolean;
  /** The volume rendering is switched on. */
  enabled: boolean;
  contrast: [number, number];
  settings: VolumeSettings;
  volumeRef: MutableRefObject<VolumeLayer | null>;
}

export function useVolumeView({
  scene,
  stage,
  visible3d,
  enabled,
  contrast,
  settings,
  volumeRef,
}: Options) {
  const layerRef = useRef<VolumeLayer | null>(null);
  const active =
    !!scene &&
    visible3d &&
    enabled &&
    (stage === "volume" || stage === "ready");
  const lod = settings.lod ?? scene?.maxLod ?? 0;

  useEffect(() => {
    if (!active || !scene) return;
    const volume = new VolumeLayer({
      source: scene.source,
      sliceCoords: { c: [0] },
      policy: sourcePolicy(lod, lod),
      channelProps: [
        { color: "#ffffff", visible: true, contrastLimits: contrast },
      ],
    });
    scene.runtime.addLayerAtBottom("3D", volume);
    layerRef.current = volume;
    volumeRef.current = volume;
    return () => {
      scene.runtime.removeLayer("3D", volume);
      layerRef.current = null;
      if (volumeRef.current === volume) volumeRef.current = null;
    };
    // The other settings are applied below without recreating the layer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, scene, lod]);

  useEffect(() => {
    const volume = layerRef.current;
    if (!volume || !scene) return;
    const [lo, hi] = contrast;
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo >= hi) return;
    volume.setChannelProps([
      {
        color: "#ffffff",
        visible: true,
        contrastLimits: [lo + settings.threshold * (hi - lo), hi],
      },
    ]);
    volume.opacityMultiplier =
      settings.opacity / Math.max(...scene.geometry.axes.map((a) => a.scale));
    // lod: the layer is rebuilt per level, and the new one needs these settings too.
  }, [active, scene, contrast, settings.threshold, settings.opacity, lod]);
}
