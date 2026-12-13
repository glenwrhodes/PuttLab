import { describe, expect, it } from "vitest";
import { checkHole } from "../src/core/checkHole";
import { DOGLEG, HOLES, type Hole, PRACTICE } from "../src/core/holes";
import { PAR_ROUTES, playRoute } from "./parRoutes";

describe("the holes", () => {
  it("are all playable: tee and cup on open green, clear of walls, blocks and sand", () => {
    for (const [i, hole] of HOLES.entries()) expect({ hole: i + 1, problems: checkHole(hole) }).toEqual({ hole: i + 1, problems: [] });
  });

  it("each have a par route that holes out within par", () => {
    expect(PAR_ROUTES.map(([h]) => h)).toEqual(HOLES);
    for (const [hole, route] of PAR_ROUTES) {
      const strokes = playRoute(hole, route);
      expect(strokes).not.toBeNull();
      expect(strokes!).toBeLessThanOrEqual(hole.par);
    }
  });

  it("are different greens", () => {
    expect(DOGLEG.outline).not.toEqual(PRACTICE.outline);
    expect(DOGLEG.cup).not.toEqual(PRACTICE.cup);
  });
});

describe("checkHole", () => {
  const ok: Hole = PRACTICE;

  it("passes the practice green", () => {
    expect(checkHole(ok)).toEqual([]);
  });

  it("catches a tee or cup off the green", () => {
    expect(checkHole({ ...ok, tee: { x: 20, y: 20 } })).toEqual(["The tee is off the green."]);
    expect(checkHole({ ...ok, cup: { x: 1250, y: 700 } })).toEqual(["The cup is off the green."]);
  });

  it("catches a tee or cup inside a block", () => {
    expect(checkHole({ ...ok, cup: { x: 640, y: 355 } })).toEqual(["The cup is inside a block."]);
    expect(checkHole({ ...ok, tee: { x: 640, y: 300 } })).toEqual(["The tee is inside a block."]);
  });

  it("catches a tee touching a wall and a cup the ball can't reach all round", () => {
    expect(checkHole({ ...ok, tee: { x: 130, y: 355 } })).toEqual(["The tee is too close to a wall."]);
    expect(checkHole({ ...ok, cup: { x: 150, y: 355 } })).toEqual(["The cup is too close to a wall."]);
  });

  it("catches sand under the cup or tee", () => {
    expect(checkHole({ ...ok, cup: { x: 1078, y: 300 } })).toEqual(["The cup is in sand."]);
    expect(checkHole({ ...ok, tee: { x: 1078, y: 300 } })).toEqual(["The tee is in sand."]);
  });

  it("wants a whole-number par from 1 to 9 and at least three corners", () => {
    expect(checkHole({ ...ok, par: 0 })).toEqual(["Par must be a whole number from 1 to 9."]);
    expect(checkHole({ ...ok, par: 2.5 })).toEqual(["Par must be a whole number from 1 to 9."]);
    expect(checkHole({ ...ok, outline: ok.outline.slice(0, 2) })).toEqual(["The green needs at least 3 corners."]);
  });
});
