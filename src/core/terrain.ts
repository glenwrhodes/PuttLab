import { pointInPolygon } from "./geometry";
import type { Slope } from "./slope";
import type { Vec } from "./vec";

/** Rolling resistance (px/s²) in sand: about seven times grass, so a ball dies quickly. */
export const SAND_FRICTION = 1500;
/** Speed-proportional drag in sand (1/s): six times grass, so even a hard shot is swallowed fast. */
export const SAND_DRAG = 3;

/** Everything under the ball that changes how it rolls. A Course is a Terrain. */
export interface Terrain {
  slopes: readonly Slope[];
  /** Closed polygons of sand. */
  sand: readonly (readonly Vec[])[];
}

export const NO_TERRAIN: Terrain = { slopes: [], sand: [] };

export const inSand = (p: Vec, t: Terrain): boolean => t.sand.some((poly) => pointInPolygon(p, poly));
