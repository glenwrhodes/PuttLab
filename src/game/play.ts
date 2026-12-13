import { type Course, courseSegments } from "../core/course";
import type { Segment } from "../core/geometry";
import { type Ball, isMoving } from "../core/physics";
import { type Aim, aimFromDrag, isOnBall, shotVelocity } from "../core/shot";
import { stepHole } from "../core/sim";
import { type Vec, len } from "../core/vec";
import { ShotTrace } from "./trace";

/** After holing out, the scorecard replaces the "Holed in N!" banner this long (s) after the drop. */
export const SCORECARD_DELAY = 1.0;
/** ...and a click only moves on once the card has popped in and had a moment on screen (s). */
export const RESTART_DELAY = SCORECARD_DELAY + 0.3;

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
  /** Path, speeds and wall hits of the current shot, for the debug view. */
  readonly trace = new ShotTrace();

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
    this.trace.clear();
  }

  /** Clicks after holing out are the Round's to handle (move on); here they do nothing. */
  pointerDown(p: Vec): void {
    if (this.holed) return;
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
    this.trace.clear();
    this.trace.record(this.ball.pos.x, this.ball.pos.y, len(this.ball.vel), 0);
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
    const wasMoving = isMoving(this.ball);
    const { hits, holed } = stepHole(this.ball, this.walls, this.course, this.course.cup, dt, (wall) => this.trace.hit(wall));
    this.bounces += hits;
    if (wasMoving || isMoving(this.ball)) this.trace.record(this.ball.pos.x, this.ball.pos.y, len(this.ball.vel), dt);
    if (holed) {
      this.holed = true;
      this.holedFor = 0;
      this.dropFrom = before;
      this.ball.pos = { ...this.course.cup };
    }
  }
}
