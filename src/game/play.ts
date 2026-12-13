import { type Course, courseSegments } from "../core/course";
import type { Segment } from "../core/geometry";
import { type Ball, isMoving } from "../core/physics";
import { type Aim, aimFromDrag, isOnBall, shotVelocity } from "../core/shot";
import { stepHole } from "../core/sim";
import type { Vec } from "../core/vec";

/** After holing out, a click only restarts once the drop and banner have had this long (s). */
export const RESTART_DELAY = 0.6;

/** State of one hole being played: the ball, the aim in progress, the stroke count. No DOM. */
export class Play {
  ball: Ball;
  strokes = 0;
  /** Wall hits since the last shot was taken. */
  bounces = 0;
  /** Where the pointer is while the player is pulling back, or null when not aiming. */
  pull: Vec | null = null;
  holed = false;
  /** Seconds since the ball dropped (drives the drop animation and banner). */
  holedFor = 0;
  /** Where the ball was when it dropped, for the drop animation. */
  dropFrom: Vec = { x: 0, y: 0 };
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

  /** Back to the tee with a clean card. */
  reset(): void {
    this.ball = { pos: { ...this.course.tee }, vel: { x: 0, y: 0 } };
    this.strokes = 0;
    this.bounces = 0;
    this.pull = null;
    this.holed = false;
    this.holedFor = 0;
  }

  pointerDown(p: Vec): void {
    if (this.holed) {
      if (this.holedFor >= RESTART_DELAY) this.reset();
      return;
    }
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
    if (this.holed) {
      this.holedFor += dt;
      return;
    }
    const before = { ...this.ball.pos };
    const { hits, holed } = stepHole(this.ball, this.walls, this.course.slopes, this.course.cup, dt);
    this.bounces += hits;
    if (holed) {
      this.holed = true;
      this.holedFor = 0;
      this.dropFrom = before;
      this.ball.pos = { ...this.course.cup };
    }
  }
}
