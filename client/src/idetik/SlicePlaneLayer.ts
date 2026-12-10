/**
 * One of the crosshair's slices drawn in the 3D view: an idetik ImageLayer that can also be hit by a view ray
 * (double-click focus, see raycast.ts). The plane is the slice axis at the shared `sliceCoords`, within the
 * volume's extent.
 */

import { ImageLayer } from "@idetik/core";
import {
  AXES,
  planeAxes,
  type Plane,
  type VolumeGeometry,
  type XYZ,
} from "./coordinates";
import {
  rayAxisPlane,
  type RayHit,
  type RayQuery,
  type Raycastable,
} from "./raycast";

type ImageLayerProps = ConstructorParameters<typeof ImageLayer>[0];

export class SlicePlaneLayer extends ImageLayer implements Raycastable {
  private readonly coords3d_: ImageLayerProps["sliceCoords"];
  private readonly lo3d_: XYZ;
  private readonly hi3d_: XYZ;

  constructor(
    props: ImageLayerProps & { orientation: Plane },
    geometry: VolumeGeometry,
  ) {
    super(props);
    this.coords3d_ = props.sliceCoords;
    // Voxel centres sit at translation + i * scale; the drawn slice covers half a voxel beyond them.
    this.lo3d_ = geometry.axes.map((a) => a.translation - a.scale / 2) as XYZ;
    this.hi3d_ = geometry.axes.map(
      (a) => a.translation + (a.size - 0.5) * a.scale,
    ) as XYZ;
  }

  raycast({ ray }: RayQuery): RayHit | null {
    const w = planeAxes[this.orientation as Plane][2];
    const value = this.coords3d_[AXES[w]];
    if (value === undefined) return null;
    return rayAxisPlane(ray, w, value, this.lo3d_, this.hi3d_);
  }
}
