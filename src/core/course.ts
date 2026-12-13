import { type Segment, polygonSegments } from "./geometry";
import type { Slope } from "./slope";
import type { Vec } from "./vec";

/** Wall thickness in game pixels. Polygon edges are the wall centre lines. */
export const WALL_THICKNESS = 16;

/** One playable layout. Plain data so it can be saved as JSON later. */
export interface Course {
  /** Closed polygon: the green, with a wall along every edge. */
  outline: Vec[];
  /** Closed polygons: solid wall blocks standing on the green. */
  blocks: Vec[][];
  /** Where the ball starts. */
  tee: Vec;
  /** Centre of the hole. */
  cup: Vec;
  /** Tilted areas of green. */
  slopes: Slope[];
  /** Closed polygons of sand: the ball slows far faster in them. */
  sand: Vec[][];
}

/** Every wall centre line in the course, for collision. */
export function courseSegments(course: Course): Segment[] {
  return [course.outline, ...course.blocks].flatMap(polygonSegments);
}
