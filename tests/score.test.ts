import { describe, expect, it } from "vitest";
import { HOLES } from "../src/core/holes";
import { CARD_HOLES, scorecard, toParLabel } from "../src/core/score";
import { VIEW_H, VIEW_W } from "../src/core/viewport";
import { RESTART_DELAY, SCORECARD_DELAY } from "../src/game/play";
import { Round } from "../src/game/round";
import { cardLayout } from "../src/render/scorecard";

describe("score against par", () => {
  it("reads E for level, +N over, -N under", () => {
    expect(toParLabel(0)).toBe("E");
    expect(toParLabel(2)).toBe("+2");
    expect(toParLabel(-1)).toBe("-1");
  });
});

describe("scorecard", () => {
  it("always has nine columns, blank where there is no hole yet", () => {
    const card = scorecard([3, 3], [null, null]);
    expect(card.columns).toHaveLength(CARD_HOLES);
    expect(card.columns.map((c) => c.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(card.columns[1]).toEqual({ number: 2, par: 3, strokes: null, toPar: null });
    expect(card.columns[2]).toEqual({ number: 3, par: null, strokes: null, toPar: null });
    expect(card).toMatchObject({ par: 6, strokes: 0, toPar: 0, played: 0 });
  });

  it("fills in a 2 on a par 3 as -1", () => {
    const card = scorecard([3, 3], [2, null]);
    expect(card.columns[0]).toEqual({ number: 1, par: 3, strokes: 2, toPar: -1 });
    expect(card).toMatchObject({ par: 6, strokes: 2, toPar: -1, played: 1 });
  });

  it("totals only the holes played against par", () => {
    const card = scorecard([3, 2, 4], [2, 4, null]);
    expect(card.columns.slice(0, 3).map((c) => c.toPar)).toEqual([-1, 2, null]);
    expect(card).toMatchObject({ par: 9, strokes: 6, toPar: 1, played: 2 });
  });

  it("grows past nine if a round ever has more holes, and ignores scores for holes that don't exist", () => {
    expect(scorecard(Array(10).fill(3), []).columns).toHaveLength(10);
    expect(scorecard([3], [null, 5]).columns[1].strokes).toBeNull();
  });
});

describe("card layout", () => {
  it("fits on screen with a margin, with or without the prompt line", () => {
    for (const prompt of [false, true]) {
      const L = cardLayout(CARD_HOLES, prompt);
      expect(L.x).toBeGreaterThanOrEqual(40);
      expect(L.y).toBeGreaterThanOrEqual(40);
      expect(L.x + L.w).toBeLessThanOrEqual(VIEW_W - 40);
      expect(L.y + L.h).toBeLessThanOrEqual(VIEW_H - 40);
    }
  });

  it("puts nine hole columns then Total, left to right inside the card", () => {
    const L = cardLayout(CARD_HOLES, true);
    expect(L.colX).toHaveLength(CARD_HOLES + 1);
    for (let i = 1; i < L.colX.length; i++) expect(L.colX[i]).toBeGreaterThan(L.colX[i - 1]);
    expect(L.colX[0]).toBeGreaterThan(L.x);
    expect(L.colX[CARD_HOLES]).toBeLessThan(L.x + L.w);
  });
});

describe("the round's card", () => {
  it("shows the score after the drop, then the card, then lets a click move on", () => {
    const round = new Round(HOLES);
    const cup = round.hole.cup;
    round.play.ball.pos = { x: cup.x, y: cup.y + 60 };
    round.pointerDown(round.play.ball.pos);
    round.play.pointerUp({ x: cup.x, y: cup.y + 105 });
    round.play.strokes = 2; // as if this were the second shot
    for (let i = 0; i < 240 && !round.play.holed; i++) round.update(1 / 120);
    expect(round.play.holed).toBe(true);
    expect(round.card.columns[0]).toEqual({ number: 1, par: 3, strokes: 2, toPar: -1 });
    expect(round.cardDue).toBe(false); // banner first

    const step = (s: number) => { for (let i = 0; i <= Math.round(s * 120); i++) round.update(1 / 120); }; // one step past the mark
    step(SCORECARD_DELAY);
    expect(round.cardDue).toBe(true);
    expect(round.canMoveOn).toBe(false); // the card gets a moment before a click works
    step(RESTART_DELAY - SCORECARD_DELAY);
    expect(round.canMoveOn).toBe(true);
    round.pointerDown(cup);
    expect(round.number).toBe(2);
    expect(round.cardDue).toBe(false);
    expect(round.card.columns[0].strokes).toBe(2); // the card keeps hole 1
  });
});
