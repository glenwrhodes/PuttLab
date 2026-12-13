import { type Ball, type Bounds, isMoving, stepBall } from "../core/physics";
import { type Aim, aimFromDrag, isOnBall, shotVelocity } from "../core/shot";
import type { Vec } from "../core/vec";

/** State of one hole being played: the ball, the aim in progress, the stroke count. No DOM. */
export class Play {
  ball: Ball;
  strokes = 0;
  /** Where the pointer is while the player is pulling back, or null when not aiming. */
  pull: Vec | null = null;

  constructor(start: Vec, readonly bounds: Bounds) {
    this.ball = { pos: { ...start }, vel: { x: 0, y: 0 } };
  }

  get aiming(): boolean {
    return this.pull !== null;
  }

  /** The shot that releasing now would take, or null if not aiming or inside the dead zone. */
  get aim(): Aim | null {
    return this.pull ? aimFromDrag(this.ball.pos, this.pull) : null;
  }

  pointerDown(p: Vec): void {
    if (!isMoving(this.ball) && isOnBall(p, this.ball.pos)) this.pull = { ...p };
  }

  pointerMove(p: Vec): void {
    if (this.pull) this.pull = { ...p };
  }

  pointerUp(p: Vec): void {
    if (!this.pull) return;
    this.pull = { ...p };
    const aim = this.aim;
    this.pull = null;
    if (!aim) return;
    this.ball.vel = shotVelocity(aim);
    this.strokes++;
  }

  cancelAim(): void {
    this.pull = null;
  }

  update(dt: number): void {
    stepBall(this.ball, dt, this.bounds);
  }
}
