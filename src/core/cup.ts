import type { Ball } from "./physics";
import { type Vec, len } from "./vec";

/** The ball drops when its centre is over the hole: within this many px of the cup centre. */
export const CUP_RADIUS = 16;
/** Fastest the ball can be going (px/s) over the hole and still drop. */
export const CAPTURE_SPEED = 300;
/**
 * Pull (px/s²) towards the cup centre while the ball is over the hole but too fast to drop.
 * A ball just over the limit curls round the rim (lips out); a fast one barely bends (skims).
 */
export const CUP_PULL = 1500;

/** Run after each physics step. Returns true when the ball drops in (and stops it there). */
export function cupStep(ball: Ball, cup: Vec, dt: number): boolean {
  const dx = cup.x - ball.pos.x;
  const dy = cup.y - ball.pos.y;
  const d = Math.hypot(dx, dy);
  if (d >= CUP_RADIUS) return false;
  if (len(ball.vel) < CAPTURE_SPEED) {
    ball.vel = { x: 0, y: 0 };
    return true;
  }
  if (d > 1e-9) {
    ball.vel = { x: ball.vel.x + (dx / d) * CUP_PULL * dt, y: ball.vel.y + (dy / d) * CUP_PULL * dt };
  }
  return false;
}
