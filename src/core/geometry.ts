import type { Vec } from "./vec";

export interface Segment {
  a: Vec;
  b: Vec;
}

/** Closest point to `p` on the segment a-b (an endpoint when `p` is past either end). */
export function closestPointOnSegment(p: Vec, a: Vec, b: Vec): Vec {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const l2 = abx * abx + aby * aby;
  if (l2 === 0) return { x: a.x, y: a.y };
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / l2));
  return { x: a.x + abx * t, y: a.y + aby * t };
}

/** The edges of a closed polygon, last point joined back to the first. */
export function polygonSegments(poly: readonly Vec[]): Segment[] {
  return poly.map((a, i) => ({ a, b: poly[(i + 1) % poly.length] }));
}

/** Even-odd point-in-polygon test. */
export function pointInPolygon(p: Vec, poly: readonly Vec[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
