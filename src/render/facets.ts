import { mulberry32 } from "../core/random";
import type { Vec } from "../core/vec";

/** One flat-shaded triangle of a low-poly surface. `shade` is 0 (darkest) to 1 (lightest). */
export interface Facet {
  a: Vec;
  b: Vec;
  c: Vec;
  shade: number;
}

export interface MeshOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Rough triangle size in px. */
  cell: number;
  seed: number;
  /** How far inner grid points wander, as a fraction of a cell (keep under 0.5). */
  jitter?: number;
  /** Height variation of the surface in px: more bump, more contrast between facets. */
  bump?: number;
  /** Extra random per-facet shade variation (0..1 scale). */
  noise?: number;
}

/** Direction towards the light: from the upper left and above, matching the wall shadows. */
const LIGHT = (() => {
  const v = [-0.45, -0.6, 0.66];
  const l = Math.hypot(v[0], v[1], v[2]);
  return v.map((c) => c / l);
})();

/**
 * Tiles the rectangle exactly with triangles: a jittered grid (edge points stay on the edges),
 * each cell cut along a random diagonal. Every grid point gets a random height, and each
 * triangle is shaded by how much its slope faces the light, so neighbours differ softly.
 */
export function facetMesh(o: MeshOptions): Facet[] {
  const { jitter = 0.32, bump = 14, noise = 0.12 } = o;
  const rand = mulberry32(o.seed);
  const cols = Math.max(1, Math.ceil(o.w / o.cell));
  const rows = Math.max(1, Math.ceil(o.h / o.cell));
  const cw = o.w / cols;
  const ch = o.h / rows;

  const nodes: { x: number; y: number; z: number }[][] = [];
  for (let r = 0; r <= rows; r++) {
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const jx = c === 0 || c === cols ? 0 : (rand() * 2 - 1) * jitter * cw;
      const jy = r === 0 || r === rows ? 0 : (rand() * 2 - 1) * jitter * ch;
      row.push({ x: o.x + c * cw + jx, y: o.y + r * ch + jy, z: rand() * bump });
    }
    nodes.push(row);
  }

  const tris: [typeof nodes[0][0], typeof nodes[0][0], typeof nodes[0][0]][] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p00 = nodes[r][c];
      const p10 = nodes[r][c + 1];
      const p01 = nodes[r + 1][c];
      const p11 = nodes[r + 1][c + 1];
      if (rand() < 0.5) tris.push([p00, p10, p11], [p00, p11, p01]);
      else tris.push([p00, p10, p01], [p10, p11, p01]);
    }
  }

  const raw = tris.map(([a, b, c]) => {
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
    const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const l = Math.hypot(nx, ny, nz) || 1;
    return (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / l;
  });
  const lo = Math.min(...raw);
  const span = Math.max(...raw) - lo || 1;

  return tris.map(([a, b, c], i) => ({
    a: { x: a.x, y: a.y },
    b: { x: b.x, y: b.y },
    c: { x: c.x, y: c.y },
    shade: Math.max(0, Math.min(1, (raw[i] - lo) / span + (rand() * 2 - 1) * noise)),
  }));
}
