import { type Course, courseSegments } from "./course";
import { cupStep } from "./cup";
import type { Segment } from "./geometry";
import { type Ball, PHYSICS_DT, isMoving, stepBall } from "./physics";
import type { Terrain } from "./terrain";
import { type Vec, dist, len } from "./vec";

/** One fixed physics step of a hole: terrain and walls, then the cup. Shared by the game and by simulations. */
export function stepHole(
  ball: Ball,
  walls: readonly Segment[],
  terrain: Terrain,
  cup: Vec,
  dt: number,
  onHit?: (wallIndex: number) => void,
): { hits: number; holed: boolean } {
  const hits = stepBall(ball, dt, walls, terrain, onHit);
  return { hits, holed: cupStep(ball, cup, dt) };
}

export interface ShotResult {
  holed: boolean;
  /** Where the ball came to rest (the cup if holed). */
  end: Vec;
  /** Seconds until it stopped or dropped. */
  time: number;
  bounces: number;
  /** Nearest the ball centre came to the cup centre, and how fast it was going there. */
  closestToCup: number;
  speedAtClosest: number;
}

/**
 * Play one shot out to the end, exactly as the game would. Pass `path` to have the ball's
 * position after every step appended to it.
 */
export function simulateShot(
  course: Course,
  from: Vec,
  vel: Vec,
  walls: readonly Segment[] = courseSegments(course),
  maxTime = 20,
  path?: Vec[],
): ShotResult {
  const ball: Ball = { pos: { ...from }, vel: { ...vel } };
  let time = 0;
  let bounces = 0;
  let closestToCup = dist(ball.pos, course.cup);
  let speedAtClosest = len(ball.vel);
  path?.push({ ...ball.pos });
  while (time < maxTime) {
    const { hits, holed } = stepHole(ball, walls, course, course.cup, PHYSICS_DT);
    time += PHYSICS_DT;
    bounces += hits;
    path?.push({ ...ball.pos });
    const d = dist(ball.pos, course.cup);
    if (d < closestToCup) {
      closestToCup = d;
      speedAtClosest = len(ball.vel);
    }
    if (holed) return { holed, end: { ...course.cup }, time, bounces, closestToCup, speedAtClosest };
    if (!isMoving(ball)) break;
  }
  return { holed: false, end: ball.pos, time, bounces, closestToCup, speedAtClosest };
}
