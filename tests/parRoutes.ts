// Par routes for the holes, shared by tests/holes.test.ts and scripts/play-hole.mjs.
import { BUMPERS, BUNKERS, DOGLEG, DOWNHILL, FORT, GATE, HAIRPIN, type Hole, PRACTICE, SIDE_HILL } from "../src/core/holes";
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
  [GATE, [{ angle: -24, power: 0.6 }, { angle: -28.6, power: 0.35 }]], // thread the neck, then putt up to the cup
  [HAIRPIN, [{ angle: 6, power: 1 }, { angle: -177.3, power: 0.72 }]], // off the bottom-right corner up into the top arm, then the long putt back
  [BUMPERS, [{ angle: -45, power: 0.5 }, { angle: 14.8, power: 0.52 }]], // up over the diamond, then down between the squares
  [DOWNHILL, [{ angle: 3, power: 0.6 }]], // a soft putt down the slope; the funnel brings it onto the cup's line
  [BUNKERS, [{ angle: -99, power: 1 }, { angle: 133.2, power: 0.3 }]], // up off the top wall, then a soft putt down into the cup from above
  [SIDE_HILL, [{ angle: -75, power: 0.9 }, { angle: -28.5, power: 0.88 }]], // climb the hill, then putt across it
  [FORT, [{ angle: -18, power: 1 }, { angle: -159.5, power: 0.24 }]], // over the fort to the back of the green, then in through the opening
];

/** Strokes the route takes to hole out, or null if it never drops. Pass `path` to collect every ball position. */
export function playRoute(hole: Hole, shots: RouteShot[], path?: Vec[]): number | null {
  let at: Vec = hole.tee;
  for (const [i, s] of shots.entries()) {
    const a = (s.angle * Math.PI) / 180;
    const r = simulateShot(hole, at, { x: Math.cos(a) * s.power * MAX_SHOT_SPEED, y: Math.sin(a) * s.power * MAX_SHOT_SPEED }, undefined, 20, path);
    if (r.holed) return i + 1;
    at = r.end;
  }
  return null;
}
