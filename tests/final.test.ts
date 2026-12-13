import { describe, expect, it } from "vitest";
import { parPhrase, roundSummary, scorecard } from "../src/core/score";
import { VIEW_H, VIEW_W } from "../src/core/viewport";
import { COPYRIGHT, finalLayout, inBox } from "../src/render/final";

describe("round summary", () => {
  it("says the score against par in words", () => {
    expect(parPhrase(0)).toBe("level par");
    expect(parPhrase(-11)).toBe("11 under par");
    expect(parPhrase(1)).toBe("1 over par");
  });

  it("gives strokes and par in one line", () => {
    const pars = [3, 3, 3, 4, 3, 2, 3, 3, 4];
    expect(roundSummary(scorecard(pars, [2, 2, 2, 2, 2, 1, 2, 2, 2]))).toBe("17 strokes · 11 under par");
    expect(roundSummary(scorecard(pars, pars))).toBe("28 strokes · level par");
    expect(roundSummary(scorecard(pars, pars.map((p) => p + 1)))).toBe("37 strokes · 9 over par");
  });
});

describe("final screen layout", () => {
  const L = finalLayout();

  it("stacks the card, then the button, then the copyright, all on screen", () => {
    expect(L.card.y).toBeGreaterThanOrEqual(90); // clear of the HUD pills
    expect(L.button.y).toBeGreaterThan(L.card.y + L.card.h);
    expect(L.copyrightY).toBeGreaterThan(L.button.y + L.button.h);
    expect(L.copyrightY).toBeLessThan(VIEW_H);
    expect(L.button.x + L.button.w / 2).toBe(VIEW_W / 2);
  });

  it("only counts presses on the button", () => {
    const b = L.button;
    expect(inBox({ x: b.x + b.w / 2, y: b.y + b.h / 2 }, b)).toBe(true);
    expect(inBox({ x: b.x - 1, y: b.y + b.h / 2 }, b)).toBe(false);
    expect(inBox({ x: b.x + b.w / 2, y: b.y + b.h + 1 }, b)).toBe(false);
    expect(inBox({ x: VIEW_W / 2, y: L.card.y + 40 }, b)).toBe(false); // the card itself
  });

  it("carries the company's copyright line", () => {
    expect(COPYRIGHT).toBe("© 2026 Tiny Moosh Games Inc.");
  });
});
