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
/** Fraction of speed kept when bouncing off the play-area edge. */
export const EDGE_RESTITUTION = 0.6;

export interface Ball {
  pos: Vec;
  vel: Vec;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export const isMoving = (ball: Ball): boolean => ball.vel.x !== 0 || ball.vel.y !== 0;

/** Advance the ball by one fixed step, in place: friction, movement, edge bounce. */
export function stepBall(ball: Ball, dt: number, bounds: Bounds): void {
  const speed = len(ball.vel);
  if (speed === 0) return;

  const newSpeed = speed - (ROLL_FRICTION + DRAG * speed) * dt;
  if (newSpeed <= STOP_SPEED) {
    ball.vel = { x: 0, y: 0 };
    return;
  }
  ball.vel = scale(ball.vel, newSpeed / speed);
  ball.pos = { x: ball.pos.x + ball.vel.x * dt, y: ball.pos.y + ball.vel.y * dt };
  keepInBounds(ball, bounds);
}

/** Temporary play-area edge until real walls exist: clamp and bounce. */
function keepInBounds(ball: Ball, b: Bounds): void {
  const r = BALL_RADIUS;
  const p = { ...ball.pos };
  const v = { ...ball.vel };
  if (p.x < b.minX + r) { p.x = b.minX + r; v.x = Math.abs(v.x) * EDGE_RESTITUTION; }
  if (p.x > b.maxX - r) { p.x = b.maxX - r; v.x = -Math.abs(v.x) * EDGE_RESTITUTION; }
  if (p.y < b.minY + r) { p.y = b.minY + r; v.y = Math.abs(v.y) * EDGE_RESTITUTION; }
  if (p.y > b.maxY - r) { p.y = b.maxY - r; v.y = -Math.abs(v.y) * EDGE_RESTITUTION; }
  ball.pos = p;
  ball.vel = v;
}
