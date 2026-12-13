import { describe, expect, it } from "vitest";
import { checkHole } from "../src/core/checkHole";
import { BUMPERS, GATE, HAIRPIN, HOLES, type Hole, PRACTICE } from "../src/core/holes";
import { MAX_SHOT_SPEED } from "../src/core/shot";
import { simulateShot } from "../src/core/sim";
import { VIEW_H, VIEW_W } from "../src/core/viewport";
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

  it("are all different greens", () => {
    const outlines = new Set(HOLES.map((h) => JSON.stringify(h.outline)));
    expect(outlines.size).toBe(HOLES.length);
  });

  it("fit on screen, below the HUD pills", () => {
    for (const hole of HOLES) {
      for (const p of hole.outline) {
        expect(p.x).toBeGreaterThanOrEqual(100);
        expect(p.x).toBeLessThanOrEqual(VIEW_W - 100);
        expect(p.y).toBeGreaterThanOrEqual(90);
        expect(p.y).toBeLessThanOrEqual(VIEW_H - 60);
      }
    }
  });
});

/** Shot from the tee at `angle` degrees and 0..1 power. */
const fromTee = (hole: Hole, angle: number, power: number) => {
  const a = (angle * Math.PI) / 180;
  return simulateShot(hole, hole.tee, { x: Math.cos(a) * power * MAX_SHOT_SPEED, y: Math.sin(a) * power * MAX_SHOT_SPEED });
};

describe("holes 3 to 5 are built around walls and blocks", () => {
  it("never give you the straight shot at the cup", () => {
    for (const hole of [GATE, HAIRPIN, BUMPERS]) {
      const angle = (Math.atan2(hole.cup.y - hole.tee.y, hole.cup.x - hole.tee.x) * 180) / Math.PI;
      for (let power = 0.1; power <= 1.0001; power += 0.05) expect(fromTee(hole, angle, power).holed).toBe(false);
    }
  });

  it("gate: the neck is the only way through, and only just wider than the ball", () => {
    const neckTop = GATE.outline.find((p) => p.x === 560 && p.y === 330)!;
    const neckBottom = GATE.outline.find((p) => p.x === 560 && p.y === 410)!;
    expect(neckBottom.y - neckTop.y).toBe(80); // 44 px of clear path for the ball's centre once the walls are counted
    expect(fromTee(GATE, -24, 0.6).end.x).toBeGreaterThan(720); // the route's first shot gets through
  });

  it("hairpin: too far to go round in one, whatever you hit", () => {
    for (let angle = -180; angle < 180; angle += 4) {
      for (let power = 0.2; power <= 1.0001; power += 0.2) expect(fromTee(HAIRPIN, angle, power).holed).toBe(false);
    }
  });

  it("bumpers: the diamond sits right on the line from tee to cup", () => {
    const [diamond] = BUMPERS.blocks;
    const ys = diamond.map((p) => p.y);
    expect(Math.min(...ys)).toBeLessThan(BUMPERS.tee.y);
    expect(Math.max(...ys)).toBeGreaterThan(BUMPERS.tee.y);
    expect(BUMPERS.tee.y).toBe(BUMPERS.cup.y);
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
