import { WALL_THICKNESS } from "./course";
import { type Segment, closestPointOnSegment } from "./geometry";
import { slopeAccelAt } from "./slope";
import { NO_TERRAIN, SAND_DRAG, SAND_FRICTION, type Terrain, inSand } from "./terrain";
import { type Vec, len, scale } from "./vec";

/** All distances are game pixels, all times seconds. */
export const BALL_RADIUS = 10;
/** Physics runs at a fixed rate so every shot plays out the same way. */
export const PHYSICS_DT = 1 / 120;

/** Constant rolling resistance (px/s²): what finally brings a slow ball to rest. */
export const ROLL_FRICTION = 200;
/** Speed-proportional drag (1/s): bleeds off fast shots quickly. */
export const DRAG = 0.5;
/** Below this speed (px/s) the ball is considered stopped. */
export const STOP_SPEED = 6;

/** Fraction of the into-the-wall speed kept on a bounce. */
export const WALL_RESTITUTION = 0.8;
/** Fraction of the along-the-wall speed kept on a bounce (rubbing friction). */
export const WALL_TANGENT_KEEP = 0.95;
/** The ball never moves further than this (px) between collision checks, so it can't skip through a wall. */
export const MAX_SUBSTEP = 4;
/** Ball centre stays this far from a wall centre line. */
export const CONTACT_DIST = BALL_RADIUS + WALL_THICKNESS / 2;

export interface Ball {
  pos: Vec;
  vel: Vec;
}

export const isMoving = (ball: Ball): boolean => ball.vel.x !== 0 || ball.vel.y !== 0;

/** Rolling resistance (px/s²) and drag (1/s) for the surface under a point: sand or grass. */
export function resistanceAt(p: Vec, terrain: Terrain): { roll: number; drag: number } {
  return inSand(p, terrain) ? { roll: SAND_FRICTION, drag: SAND_DRAG } : { roll: ROLL_FRICTION, drag: DRAG };
}

/**
 * Advance the ball by one fixed step, in place: slope push, rolling resistance for the surface
 * it is on, then movement with wall bounces. Returns wall hits.
 */
export function stepBall(
  ball: Ball,
  dt: number,
  walls: readonly Segment[],
  terrain: Terrain = NO_TERRAIN,
  onHit?: (wallIndex: number) => void,
): number {
  const g = slopeAccelAt(ball.pos, terrain.slopes);
  const onSlope = g.x !== 0 || g.y !== 0;
  const { roll, drag } = resistanceAt(ball.pos, terrain);

  // A (nearly) still ball stays put unless the slope, minus whatever walls it is resting
  // against, pushes harder than rolling resistance can hold.
  if (len(ball.vel) < STOP_SPEED) {
    const push = onSlope ? unblockedPush(g, contactNormals(ball.pos, walls)) : g;
    if (len(push) <= roll) {
      ball.vel = { x: 0, y: 0 };
      return 0;
    }
  }

  // Rolling resistance first (it can slow the ball to a halt but never reverse it), then the
  // slope's push. In that order a ball on a slope is never left with zero velocity unless the
  // check above decided it can stay put, e.g. at the top of a bounce back uphill.
  const speed = len(ball.vel);
  const newSpeed = Math.max(0, speed - (roll + drag * speed) * dt);
  if (newSpeed <= STOP_SPEED && !onSlope) {
    ball.vel = { x: 0, y: 0 };
    return 0;
  }
  const v = speed > 0 ? scale(ball.vel, newSpeed / speed) : { x: 0, y: 0 };
  ball.vel = { x: v.x + g.x * dt, y: v.y + g.y * dt };
  if (!isMoving(ball)) return 0;
  const moveSpeed = len(ball.vel);

  const substeps = Math.max(1, Math.ceil((moveSpeed * dt) / MAX_SUBSTEP));
  const h = dt / substeps;
  let hits = 0;
  for (let i = 0; i < substeps; i++) {
    ball.pos = { x: ball.pos.x + ball.vel.x * h, y: ball.pos.y + ball.vel.y * h };
    hits += collideWalls(ball, walls, onHit);
  }
  return hits;
}

/** Outward normals of the walls the ball is touching (resting against) at `pos`. */
export function contactNormals(pos: Vec, walls: readonly Segment[]): Vec[] {
  const normals: Vec[] = [];
  for (const w of walls) {
    const q = closestPointOnSegment(pos, w.a, w.b);
    const d = Math.hypot(pos.x - q.x, pos.y - q.y);
    if (d > 1e-9 && d < CONTACT_DIST + 0.05) normals.push({ x: (pos.x - q.x) / d, y: (pos.y - q.y) / d });
  }
  return normals;
}

/** The part of a push that walls don't block: any component driving into a touching wall is removed. */
export function unblockedPush(push: Vec, normals: readonly Vec[]): Vec {
  let p = { ...push };
  for (let pass = 0; pass < 2; pass++) {
    for (const n of normals) {
      const into = p.x * n.x + p.y * n.y;
      if (into < 0) p = { x: p.x - n.x * into, y: p.y - n.y * into };
    }
  }
  return p;
}

/**
 * Push the ball out of any wall it overlaps and bounce it. Measuring to the closest point on each
 * segment means a wall end (a block corner) acts as a rounded post, and an inside corner touches
 * both walls, so corners need no special case. A few passes settle a ball wedged into a corner.
 * `onHit` is told the index of each wall the ball bounces off.
 */
export function collideWalls(ball: Ball, walls: readonly Segment[], onHit?: (wallIndex: number) => void): number {
  let hits = 0;
  for (let pass = 0; pass < 3; pass++) {
    let touched = false;
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      const q = closestPointOnSegment(ball.pos, w.a, w.b);
      let nx = ball.pos.x - q.x;
      let ny = ball.pos.y - q.y;
      const d = Math.hypot(nx, ny);
      if (d >= CONTACT_DIST) continue;
      touched = true;

      if (d > 1e-9) {
        nx /= d;
        ny /= d;
      } else {
        // Centre exactly on the wall line: push back the way it came.
        const ex = w.b.x - w.a.x;
        const ey = w.b.y - w.a.y;
        const el = Math.hypot(ex, ey) || 1;
        nx = -ey / el;
        ny = ex / el;
        if (nx * ball.vel.x + ny * ball.vel.y > 0) { nx = -nx; ny = -ny; }
      }
      ball.pos = { x: q.x + nx * CONTACT_DIST, y: q.y + ny * CONTACT_DIST };

      const vn = ball.vel.x * nx + ball.vel.y * ny;
      if (vn < 0) {
        const tx = ball.vel.x - vn * nx;
        const ty = ball.vel.y - vn * ny;
        ball.vel = {
          x: tx * WALL_TANGENT_KEEP - vn * nx * WALL_RESTITUTION,
          y: ty * WALL_TANGENT_KEEP - vn * ny * WALL_RESTITUTION,
        };
        hits++;
        onHit?.(i);
      }
    }
    if (!touched) break;
  }
  return hits;
}
