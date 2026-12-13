import { type Course, courseSegments } from "../core/course";
import type { Segment } from "../core/geometry";
import { type Ball, isMoving, stepBall } from "../core/physics";
import { type Aim, aimFromDrag, isOnBall, shotVelocity } from "../core/shot";
import type { Vec } from "../core/vec";

/** State of one hole being played: the ball, the aim in progress, the stroke count. No DOM. */
export class Play {
  ball: Ball;
  strokes = 0;
  /** Wall hits since the last shot was taken. */
  bounces = 0;
  /** Where the pointer is while the player is pulling back, or null when not aiming. */
  pull: Vec | null = null;
  readonly walls: Segment[];

  constructor(readonly course: Course) {
    this.ball = { pos: { ...course.tee }, vel: { x: 0, y: 0 } };
    this.walls = courseSegments(course);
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
    this.bounces = 0;
  }

  cancelAim(): void {
    this.pull = null;
  }

  update(dt: number): void {
    this.bounces += stepBall(this.ball, dt, this.walls);
  }
}
