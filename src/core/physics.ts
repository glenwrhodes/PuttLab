import { WALL_THICKNESS } from "./course";
import { type Segment, closestPointOnSegment } from "./geometry";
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

/** Advance the ball by one fixed step, in place: friction, then movement with wall bounces. Returns wall hits. */
export function stepBall(ball: Ball, dt: number, walls: readonly Segment[]): number {
  const speed = len(ball.vel);
  if (speed === 0) return 0;

  const newSpeed = speed - (ROLL_FRICTION + DRAG * speed) * dt;
  if (newSpeed <= STOP_SPEED) {
    ball.vel = { x: 0, y: 0 };
    return 0;
  }
  ball.vel = scale(ball.vel, newSpeed / speed);

  const substeps = Math.max(1, Math.ceil((newSpeed * dt) / MAX_SUBSTEP));
  const h = dt / substeps;
  let hits = 0;
  for (let i = 0; i < substeps; i++) {
    ball.pos = { x: ball.pos.x + ball.vel.x * h, y: ball.pos.y + ball.vel.y * h };
    hits += collideWalls(ball, walls);
  }
  return hits;
}

/**
 * Push the ball out of any wall it overlaps and bounce it. Measuring to the closest point on each
 * segment means a wall end (a block corner) acts as a rounded post, and an inside corner touches
 * both walls, so corners need no special case. A few passes settle a ball wedged into a corner.
 */
export function collideWalls(ball: Ball, walls: readonly Segment[]): number {
  let hits = 0;
  for (let pass = 0; pass < 3; pass++) {
    let touched = false;
    for (const w of walls) {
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
      }
    }
    if (!touched) break;
  }
  return hits;
}
