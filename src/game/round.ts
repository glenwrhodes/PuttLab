import type { Hole } from "../core/holes";
import type { Vec } from "../core/vec";
import { scorecard, type Scorecard } from "../core/score";
import { Play, RESTART_DELAY, SCORECARD_DELAY } from "./play";

/** `?hole=N` (1-based) picks the starting hole; missing or out of range gives hole 1. Returns a 0-based index. */
export function holeFromQuery(search: string, count: number): number {
  const n = Number(new URLSearchParams(search).get("hole"));
  return Number.isInteger(n) && n >= 1 && n <= count ? n - 1 : 0;
}

/** A round of holes played in order: which hole is up and the strokes taken on each. No DOM. */
export class Round {
  /** 0-based index of the hole being played. */
  index: number;
  play: Play;
  /** Strokes on each hole once it is holed; null until then. */
  readonly scores: (number | null)[];

  constructor(readonly holes: readonly Hole[], start = 0) {
    if (holes.length === 0) throw new Error("A round needs at least one hole.");
    this.index = Math.min(Math.max(0, start), holes.length - 1);
    this.play = new Play(holes[this.index]);
    this.scores = holes.map(() => null);
  }

  get hole(): Hole {
    return this.holes[this.index];
  }

  /** 1-based number of the hole being played. */
  get number(): number {
    return this.index + 1;
  }

  get isLastHole(): boolean {
    return this.index === this.holes.length - 1;
  }

  /** The card as it stands: every hole's par, and the scores so far. */
  get card(): Scorecard {
    return scorecard(this.holes.map((h) => h.par), this.scores);
  }

  /** True once the hole is holed and the banner has had its moment: the scorecard takes over. */
  get cardDue(): boolean {
    return this.play.holed && this.play.holedFor >= SCORECARD_DELAY;
  }

  /** True once the last hole is holed: the round is over and the final screen takes over. */
  get finished(): boolean {
    return this.isLastHole && this.play.holed;
  }

  /** True once the current hole is holed and the pause is over, so a click moves on. */
  get canMoveOn(): boolean {
    return this.play.holed && this.play.holedFor >= RESTART_DELAY;
  }

  /** From the final screen's button: a fresh round from hole 1, once the pause is over. */
  playAgain(): void {
    if (this.finished && this.canMoveOn) this.next();
  }

  /** On to the next hole; after the last one, a fresh round from hole 1. */
  next(): void {
    if (this.isLastHole) {
      this.scores.fill(null);
      this.index = 0;
    } else this.index++;
    this.play = new Play(this.hole);
  }

  /** After a hole, a click anywhere moves on; after the last hole only the final screen's button does (playAgain). */
  pointerDown(p: Vec): void {
    if (this.play.holed) {
      if (this.canMoveOn && !this.finished) this.next();
      return;
    }
    this.play.pointerDown(p);
  }

  update(dt: number): void {
    const wasHoled = this.play.holed;
    this.play.update(dt);
    if (this.play.holed && !wasHoled) this.scores[this.index] = this.play.strokes;
  }
}
