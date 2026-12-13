import { describe, expect, it } from "vitest";
import { DOGLEG, type Hole, PRACTICE } from "../src/core/holes";
import { RESTART_DELAY } from "../src/game/play";
import { Round, holeFromQuery } from "../src/game/round";

/** A fixed two-hole round, so these tests don't change as the course grows. */
const HOLES: readonly Hole[] = [PRACTICE, DOGLEG];

/** Drop the ball on the current hole with a one-stroke tap from just short of the cup. */
function holeIt(round: Round): void {
  const cup = round.hole.cup;
  const p = { x: cup.x, y: cup.y + 60 };
  round.play.ball.pos = p;
  round.pointerDown(p);
  round.play.pointerUp({ x: p.x, y: p.y + 45 }); // quarter power, straight up at the cup
  for (let i = 0; i < 240 && !round.play.holed; i++) round.update(1 / 120);
}

const wait = (round: Round, seconds: number) => {
  for (let i = 0; i <= Math.ceil(seconds * 120); i++) round.update(1 / 120); // one step past, so float sums can't land just short
};

describe("Round", () => {
  it("starts on hole 1 with an empty card", () => {
    const round = new Round(HOLES);
    expect(round.number).toBe(1);
    expect(round.hole).toBe(PRACTICE);
    expect(round.play.ball.pos).toEqual(PRACTICE.tee);
    expect(round.scores).toEqual([null, null]);
  });

  it("records the strokes when the ball drops", () => {
    const round = new Round(HOLES);
    holeIt(round);
    expect(round.play.holed).toBe(true);
    expect(round.scores).toEqual([1, null]);
  });

  it("moves on to hole 2 with a click, but only after the pause", () => {
    const round = new Round(HOLES);
    holeIt(round);
    round.pointerDown(round.hole.cup); // too soon: ignored
    expect(round.number).toBe(1);
    expect(round.canMoveOn).toBe(false);
    wait(round, RESTART_DELAY);
    expect(round.canMoveOn).toBe(true);
    round.pointerDown(round.hole.cup);
    expect(round.number).toBe(2);
    expect(round.hole).toBe(DOGLEG);
    expect(round.play.ball.pos).toEqual(DOGLEG.tee);
    expect(round.play.strokes).toBe(0);
    expect(round.play.holed).toBe(false);
    expect(round.scores).toEqual([1, null]);
  });

  it("does not move on while the hole is still being played", () => {
    const round = new Round(HOLES);
    round.pointerDown({ x: 10, y: 10 });
    wait(round, 2);
    expect(round.number).toBe(1);
  });

  it("is finished once the last hole drops, and a stray click doesn't throw the final screen away", () => {
    const round = new Round(HOLES, 1);
    expect(round.finished).toBe(false);
    holeIt(round);
    expect(round.finished).toBe(true);
    expect(round.scores).toEqual([null, 1]);
    wait(round, RESTART_DELAY);
    round.pointerDown(round.hole.cup);
    expect(round.number).toBe(2);
    expect(round.finished).toBe(true);
  });

  it("plays again from the final screen: hole 1, clean card, but only after the pause", () => {
    const round = new Round(HOLES, 1);
    holeIt(round);
    round.playAgain(); // too soon
    expect(round.finished).toBe(true);
    wait(round, RESTART_DELAY);
    round.playAgain();
    expect(round.finished).toBe(false);
    expect(round.number).toBe(1);
    expect(round.scores).toEqual([null, null]);
    expect(round.play.ball.pos).toEqual(PRACTICE.tee);
  });

  it("ignores Play again before the round is over", () => {
    const round = new Round(HOLES);
    holeIt(round);
    wait(round, RESTART_DELAY);
    round.playAgain();
    expect(round.number).toBe(1);
    expect(round.play.holed).toBe(true);
  });

  it("can start on any hole, clamped to the round", () => {
    expect(new Round(HOLES, 1).hole).toBe(DOGLEG);
    expect(new Round(HOLES, 99).number).toBe(2);
    expect(new Round(HOLES, -3).number).toBe(1);
    expect(() => new Round([])).toThrow();
  });
});

describe("?hole=N", () => {
  it("picks the starting hole, 1-based", () => {
    expect(holeFromQuery("?hole=2", 2)).toBe(1);
    expect(holeFromQuery("?debug=1&hole=1", 2)).toBe(0);
  });

  it("falls back to hole 1 when missing or nonsense", () => {
    for (const q of ["", "?hole=", "?hole=0", "?hole=3", "?hole=abc", "?hole=1.5", "?hole=-1"]) expect(holeFromQuery(q, 2)).toBe(0);
  });
});
