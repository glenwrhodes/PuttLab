import { type Vec, normalize } from "./vec";

/**
 * A rectangle of green that tilts one way. Inside it the ball is pushed `strength` px/s² in the
 * downhill direction `dir` (any vector; it is normalised when used). Plain data, saved with the course.
 */
export interface Slope {
  x: number;
  y: number;
  w: number;
  h: number;
  dir: Vec;
  strength: number;
}

export const inSlope = (p: Vec, s: Slope): boolean => p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y && p.y <= s.y + s.h;

/** Total downhill push (px/s²) at a point: the sum of every slope it is on. */
export function slopeAccelAt(p: Vec, slopes: readonly Slope[]): Vec {
  let x = 0;
  let y = 0;
  for (const s of slopes) {
    if (!inSlope(p, s)) continue;
    const d = normalize(s.dir);
    x += d.x * s.strength;
    y += d.y * s.strength;
  }
  return { x, y };
}
