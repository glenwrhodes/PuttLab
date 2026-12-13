import type { Hole } from "../core/holes";
import { BALL_RADIUS, isMoving } from "../core/physics";
import { type Vec, len } from "../core/vec";
import { VIEW_W, viewToClient } from "../core/viewport";
import type { Slope } from "../core/slope";
import type { Editor, Tool } from "../editor/editor";
import type { Play } from "./play";

/** Which screen is up: playing the round, editing a hole, or test-playing the edited hole. */
export type Mode = "play" | "edit" | "test";
import type { Round } from "./round";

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
  /** 1-based number of the hole being played, its par, and how many holes the round has. */
  readonly hole: number;
  readonly par: number;
  readonly holeCount: number;
  /** True while the scorecard is on screen (after each hole, or while Tab is held). */
  readonly scorecard: boolean;
  /** True while the end-of-round screen (total, Play again) is showing. */
  readonly roundOver: boolean;
  /** Strokes on each hole so far, null where not yet holed. A fresh copy each read. */
  readonly scores: readonly (number | null)[];
  /** True once the ball has dropped into the cup. */
  readonly holed: boolean;
  /**
   * "play"; "edit" while the level editor is open (?edit=1, or toggled with E); "test" while test-playing
   * the edited hole (P in the editor). In "test", the ball fields above are the test ball's.
   */
  readonly mode: Mode;
  /** Tee and cup of the hole on screen: in the editor, the hole being edited. */
  readonly teeX: number;
  readonly teeY: number;
  readonly cupX: number;
  readonly cupY: number;
  /** True while the physics debug view is showing (?debug=1, or toggled with D). */
  readonly debug: boolean;
  /** Ball position in client (CSS) pixels, ready for page.mouse. */
  readonly clientX: number;
  readonly clientY: number;
  /** Tee and cup handle centres in client (CSS) pixels, ready for page.mouse drags in the editor. */
  readonly teeClientX: number;
  readonly teeClientY: number;
  readonly cupClientX: number;
  readonly cupClientY: number;
  /** Outline corners of the hole on screen, in order: game px, and client px for page.mouse. Fresh frozen copies. */
  readonly corners: readonly Readonly<Vec>[];
  readonly cornersClient: readonly Readonly<Vec>[];
  /** The editor's warnings for the hole being edited (checkHole's messages); empty when fine or not editing. */
  readonly problems: readonly string[];
  /** Blocks and sand traps of the hole on screen, in game px. Fresh frozen copies. */
  readonly blocks: readonly (readonly Readonly<Vec>[])[];
  readonly sand: readonly (readonly Readonly<Vec>[])[];
  /** Slopes of the hole on screen (rectangles with a downhill direction and strength). Fresh frozen copies. */
  readonly slopes: readonly Readonly<Slope>[];
  /** The editor's drawing tool, and the selected shape as "block 0" / "sand 2" / "slope 1"; null outside the editor. */
  readonly tool: Tool | null;
  readonly selected: string | null;
  /** The editor's message under its top bar ("Exported putt-lab-hole-3.json", an import error...), or null when none is up. */
  readonly toast: string | null;
  /** Where the canvas is and how big a game px is, in client px: client = canvasLeft + gameX * canvasScale (same for y). */
  readonly canvasLeft: number;
  readonly canvasTop: number;
  readonly canvasScale: number;
}

/** What the API reads from: the round, plus the bits of screen state main.ts owns. */
export interface PuttSource {
  round: Round;
  canvas: HTMLCanvasElement;
  debug(): boolean;
  scorecard(): boolean;
  roundOver(): boolean;
  mode(): Mode;
  /** The ball and shot on screen: the round's, or the test play's. */
  play(): Play;
  /** The hole drawn on screen (the editor's copy while editing or test-playing). */
  shownHole(): Hole;
  /** The editor's current problem messages; empty outside the editor. */
  problems(): string[];
  /** The open editor, or null when playing. */
  editor(): Editor | null;
  /** The editor's current toast text, or null. */
  toast(): string | null;
}

const frozenPolys = (polys: readonly Vec[][]) => Object.freeze(polys.map((p) => Object.freeze(p.map((c) => Object.freeze({ x: c.x, y: c.y })))));

declare global {
  interface Window {
    readonly putt: PuttApi;
  }
}

export function exposePuttApi(src: PuttSource): void {
  const { round, canvas } = src;
  const getPlay = () => src.play();
  const toClient = (p: Vec) => viewToClient(p.x, p.y, canvas.getBoundingClientRect());
  const client = () => toClient(getPlay().ball.pos);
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
    get hole() { return round.number; },
    get par() { return src.shownHole().par; },
    holeCount: round.holes.length,
    get scorecard() { return src.scorecard(); },
    get roundOver() { return src.roundOver(); },
    get scores() { return Object.freeze([...round.scores]); },
    get holed() { return getPlay().holed; },
    get mode() { return src.mode(); },
    get teeX() { return src.shownHole().tee.x; },
    get teeY() { return src.shownHole().tee.y; },
    get cupX() { return src.shownHole().cup.x; },
    get cupY() { return src.shownHole().cup.y; },
    get debug() { return src.debug(); },
    get clientX() { return client().x; },
    get clientY() { return client().y; },
    get teeClientX() { return toClient(src.shownHole().tee).x; },
    get teeClientY() { return toClient(src.shownHole().tee).y; },
    get cupClientX() { return toClient(src.shownHole().cup).x; },
    get cupClientY() { return toClient(src.shownHole().cup).y; },
    get corners() { return Object.freeze(src.shownHole().outline.map((c) => Object.freeze({ x: c.x, y: c.y }))); },
    get cornersClient() { return Object.freeze(src.shownHole().outline.map((c) => Object.freeze(toClient(c)))); },
    get problems() { return Object.freeze([...src.problems()]); },
    get blocks() { return frozenPolys(src.shownHole().blocks); },
    get sand() { return frozenPolys(src.shownHole().sand); },
    get slopes() {
      return Object.freeze(src.shownHole().slopes.map((s) => Object.freeze({ ...s, dir: Object.freeze({ ...s.dir }) })));
    },
    get tool() { return src.editor()?.tool ?? null; },
    get selected() {
      const s = src.editor()?.selected;
      return s ? `${s.kind} ${s.index}` : null;
    },
    get toast() { return src.toast(); },
    get canvasLeft() { return canvas.getBoundingClientRect().left; },
    get canvasTop() { return canvas.getBoundingClientRect().top; },
    get canvasScale() { return canvas.getBoundingClientRect().width / VIEW_W; },
  });
  Object.defineProperty(window, "putt", { value: api, writable: false, configurable: false });
}
