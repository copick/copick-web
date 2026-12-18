/**
 * Triangle meshes in the 3D view (copick meshes, segmentation isosurfaces): one idetik `MeshRenderable` per part,
 * each in one colour.
 *
 * idetik's `MeshLayer` loads its own source and fixes colour and size once built; here geometry is loaded with
 * React Query (so a failed load reaches the layer status) and passed in, and Å are scaled to world units. Like
 * `MeshLayer`, the layer occludes: idetik draws it first, so the volume composites against its depth and points
 * that depth-test are hidden behind it. Meshes are opaque (idetik's mesh shader ignores alpha).
 */

import { Color, Layer, MeshRenderable } from "idetik";
import type { XYZ } from "./coordinates";
import {
  rayHitsBox,
  rayTriangles,
  vertexBounds,
  type RayHit,
  type RayQuery,
  type Raycastable,
} from "./raycast";

/** Floats per vertex: position, normal. */
const STRIDE = 6;

/**
 * Lighting, for idetik's mesh shader (0.55): a headlight over the viewer's right shoulder, 55° off the view
 * axis, lights both sides of a surface, in linear light. With ambient 0.3 a surface shows at 58% of its colour
 * at least, and one facing the viewer at 86% (as bright as with the lighting before 0.55).
 */
const AMBIENT = 0.3;
const DIFFUSE = 1 - AMBIENT;

/** idetik's runtime context (not exported by the package). */
type Context = Parameters<Layer["onAttached"]>[0];

/** Geometry as idetik's `MeshSource` loads it (its `Geometry` class is not exported). */
export type MeshGeometry = ConstructorParameters<
  typeof MeshRenderable
>[0]["geometry"];

/**
 * Geometry from our own arrays (segmentation isosurfaces): interleaved position and normal, 6 floats per vertex,
 * and three indices per triangle. `MeshRenderable` reads only these fields, the layout idetik's GLB loader
 * produces; its `Geometry` class is not exported, hence the cast.
 */
export function meshGeometry(
  vertices: Float32Array,
  indices: Uint32Array,
): MeshGeometry {
  return {
    vertexData: vertices,
    indexData: indices,
    primitive: "triangles",
    attributes: [
      { type: "position", itemSize: 3, offset: 0 },
      { type: "normal", itemSize: 3, offset: 12 },
    ],
  } as unknown as MeshGeometry;
}

export interface MeshPart {
  geometry: MeshGeometry;
  /** RGB, 0-1. */
  color: [number, number, number];
}

export class MeshObjectsLayer extends Layer implements Raycastable {
  public readonly type = "MeshObjectsLayer";

  private readonly parts_: MeshPart[];
  private readonly scale_: number;
  private bounds_: [XYZ, XYZ][] | null = null;

  /**
   * @param parts - The meshes, with vertices in Å.
   * @param angstromPerUnit - Å per world unit.
   */
  constructor(parts: MeshPart[], angstromPerUnit: number) {
    super({ blendMode: "none", occludes: true });
    const scale = 1 / angstromPerUnit;
    this.parts_ = parts;
    this.scale_ = scale;
    for (const { geometry, color } of parts) {
      const object = new MeshRenderable({
        // A geometry of its own (sharing the arrays): the renderable keeps its GPU buffers on it.
        geometry: meshGeometry(geometry.vertexData, geometry.indexData),
        color: new Color(color[0], color[1], color[2]),
        ambientStrength: AMBIENT,
        diffuseStrength: DIFFUSE,
      });
      if (scale !== 1) object.transform.setScale([scale, scale, scale]);
      this.addObject(object);
    }
    this.setState("ready");
  }

  /** Release the GPU buffers; the meshes stay and are uploaded again if the layer is shown again. */
  protected detach(context: Context): void {
    for (const objects of this.coverageGroups.values())
      for (const object of objects)
        object.disposeGeometry(context.disposeGeometry);
    super.detach(context);
  }

  public update(): boolean {
    return false;
  }

  /** The nearest triangle under the pointer; tested in Å, the meshes' own units. */
  raycast({ ray }: RayQuery): RayHit | null {
    const s = this.scale_;
    const local = {
      origin: ray.origin.map((v) => v / s) as XYZ,
      direction: ray.direction,
    };
    this.bounds_ ??= this.parts_.map((p) =>
      vertexBounds(p.geometry.vertexData, STRIDE),
    );
    let best: RayHit | null = null;
    for (let i = 0; i < this.parts_.length; i++) {
      const [lo, hi] = this.bounds_[i];
      if (!rayHitsBox(local, lo, hi)) continue;
      const { vertexData, indexData } = this.parts_[i].geometry;
      const hit = rayTriangles(local, vertexData, STRIDE, indexData);
      if (hit && (!best || hit.distance < best.distance)) best = hit;
    }
    if (!best) return null;
    return {
      point: best.point.map((v) => v * s) as XYZ,
      distance: best.distance * s,
    };
  }
}
