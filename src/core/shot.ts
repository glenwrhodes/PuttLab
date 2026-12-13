import { type Vec, dist, len, normalize, scale, sub } from "./vec";

/** Ball speed (px/s) at full power. */
export const MAX_SHOT_SPEED = 1200;
/** Pull-back distance (px) that gives full power. */
export const MAX_DRAG = 180;
/** Pulls shorter than this (px) cancel the shot. */
export const MIN_DRAG = 12;
/** How close to the ball (px) a press must land to start aiming. */
export const GRAB_RADIUS = 36;

export interface Aim {
  /** 0..1 */
  power: number;
  /** Unit vector the ball will travel in: opposite the pull. */
  dir: Vec;
}

export const isOnBall = (pointer: Vec, ball: Vec): boolean => dist(pointer, ball) <= GRAB_RADIUS;

/** Pull back from the ball to aim; the shot goes the other way. Null inside the dead zone. */
export function aimFromDrag(ball: Vec, pointer: Vec): Aim | null {
  const pull = sub(pointer, ball);
  const d = len(pull);
  if (d < MIN_DRAG) return null;
  return { power: Math.min(1, d / MAX_DRAG), dir: normalize(scale(pull, -1)) };
}

export const shotVelocity = (aim: Aim): Vec => scale(aim.dir, aim.power * MAX_SHOT_SPEED);
