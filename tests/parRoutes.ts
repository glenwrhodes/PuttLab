// Par routes for the holes, shared by tests/holes.test.ts and scripts/play-hole.mjs.
import { DOGLEG, type Hole, PRACTICE } from "../src/core/holes";
import { MAX_SHOT_SPEED } from "../src/core/shot";
import { simulateShot } from "../src/core/sim";
import type { Vec } from "../src/core/vec";

/** A shot as found by `npm run find:route`: degrees (0 = east, 90 = south) and 0..1 power. */
export interface RouteShot {
  angle: number;
  power: number;
}

/** Each hole's par route: shots that hole it, each taken from wherever the last one stopped. */
export const PAR_ROUTES: [Hole, RouteShot[]][] = [
  [PRACTICE, [{ angle: -45, power: 0.8 }, { angle: -66.2, power: 0.38 }]], // bank off the top wall, then putt
  [DOGLEG, [{ angle: -42, power: 0.9 }, { angle: -74, power: 0.42 }]], // off the fairway's top wall into the elbow, then up
];

/** Strokes the route takes to hole out, or null if it never drops. */
export function playRoute(hole: Hole, shots: RouteShot[]): number | null {
  let at: Vec = hole.tee;
  for (const [i, s] of shots.entries()) {
    const a = (s.angle * Math.PI) / 180;
    const r = simulateShot(hole, at, { x: Math.cos(a) * s.power * MAX_SHOT_SPEED, y: Math.sin(a) * s.power * MAX_SHOT_SPEED });
    if (r.holed) return i + 1;
    at = r.end;
  }
  return null;
}
