/**
 * Lighting of segmentation surface points in the 3D view: a key light from above and a fill light from below,
 * fixed to the volume, so no side of a surface is left dark. (Meshes are lit by idetik's mesh shader, with a
 * headlight that lights both sides; see `MeshObjectsLayer`.)
 */

type Vec3 = [number, number, number];

const KEY_LIGHT = normalize([0.35, -0.45, 0.82]);
const FILL_LIGHT = normalize([-0.3, 0.45, -0.85]);
const AMBIENT = 0.45;
const KEY = 0.5;
const FILL = 0.35;

function normalize(v: number[]): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

/** Brightness (0-1) of a surface facing along `n` (any length; 0 for unknown). */
export function brightness(nx: number, ny: number, nz: number): number {
  const l = Math.hypot(nx, ny, nz);
  if (l === 0) return 0.8;
  const key = (nx * KEY_LIGHT[0] + ny * KEY_LIGHT[1] + nz * KEY_LIGHT[2]) / l;
  const fill =
    (nx * FILL_LIGHT[0] + ny * FILL_LIGHT[1] + nz * FILL_LIGHT[2]) / l;
  return Math.min(
    1,
    AMBIENT + KEY * Math.max(0, key) + FILL * Math.max(0, fill),
  );
}
