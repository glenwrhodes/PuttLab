import { BALL_RADIUS, isMoving } from "../core/physics";
import { len } from "../core/vec";
import { viewToClient } from "../core/viewport";
import type { Play } from "./play";

/** Read-only snapshot getters for headless scripts (video takes, smoke tests). Game pixels unless noted. */
export interface PuttApi {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** px/s */
  readonly speed: number;
  readonly moving: boolean;
  readonly aiming: boolean;
  readonly strokes: number;
  /** Wall hits since the last shot was taken. */
  readonly bounces: number;
  readonly radius: number;
  /** True once the ball has dropped into the cup. */
  readonly holed: boolean;
  readonly cupX: number;
  readonly cupY: number;
  /** True while the physics debug view is showing (?debug=1, or toggled with D). */
  readonly debug: boolean;
  /** Ball position in client (CSS) pixels, ready for page.mouse. */
  readonly clientX: number;
  readonly clientY: number;
}

declare global {
  interface Window {
    readonly putt: PuttApi;
  }
}

export function exposePuttApi(getPlay: () => Play, canvas: HTMLCanvasElement, getDebug: () => boolean): void {
  const client = () => {
    const b = getPlay().ball.pos;
    return viewToClient(b.x, b.y, canvas.getBoundingClientRect());
  };
  const api: PuttApi = Object.freeze({
    get x() { return getPlay().ball.pos.x; },
    get y() { return getPlay().ball.pos.y; },
    get vx() { return getPlay().ball.vel.x; },
    get vy() { return getPlay().ball.vel.y; },
    get speed() { return len(getPlay().ball.vel); },
    get moving() { return isMoving(getPlay().ball); },
    get aiming() { return getPlay().aiming; },
    get strokes() { return getPlay().strokes; },
    get bounces() { return getPlay().bounces; },
    radius: BALL_RADIUS,
    get holed() { return getPlay().holed; },
    get cupX() { return getPlay().course.cup.x; },
    get cupY() { return getPlay().course.cup.y; },
    get debug() { return getDebug(); },
    get clientX() { return client().x; },
    get clientY() { return client().y; },
  });
  Object.defineProperty(window, "putt", { value: api, writable: false, configurable: false });
}
