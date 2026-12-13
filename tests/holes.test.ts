import { describe, expect, it } from "vitest";
import { checkHole, holeProblems } from "../src/core/checkHole";
import { BUMPERS, BUNKERS, DOWNHILL, FORT, GATE, HAIRPIN, HOLES, type Hole, PRACTICE, SIDE_HILL } from "../src/core/holes";
import { pointInPolygon } from "../src/core/geometry";
import { MAX_SHOT_SPEED } from "../src/core/shot";
import { simulateShot } from "../src/core/sim";
import { slopeAccelAt } from "../src/core/slope";
import { inSand } from "../src/core/terrain";
import type { Vec } from "../src/core/vec";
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

/** Can a straight shot from the tee at the cup drop, at any power? */
const straightAce = (hole: Hole): boolean => {
  const angle = (Math.atan2(hole.cup.y - hole.tee.y, hole.cup.x - hole.tee.x) * 180) / Math.PI;
  for (let power = 0.05; power <= 1.0001; power += 0.01) if (fromTee(hole, angle, power).holed) return true;
  return false;
};

/** Does any shot on a 3 degree x 0.1 power grid ace the hole? */
const anyAce = (hole: Hole): boolean => {
  for (let angle = -180; angle < 180; angle += 3) {
    for (let power = 0.1; power <= 1.0001; power += 0.1) if (fromTee(hole, angle, power).holed) return true;
  }
  return false;
};

describe("par is fair", () => {
  it("varies from hole to hole, from 2 to 4", () => {
    const pars = HOLES.map((h) => h.par);
    expect(new Set(pars).size).toBeGreaterThan(1);
    for (const par of pars) expect([2, 3, 4]).toContain(par);
  });

  it("par 2 only where a straight shot at the cup can drop: the ace is on", () => {
    for (const hole of HOLES.filter((h) => h.par === 2)) expect(straightAce(hole)).toBe(true);
  });

  it("par 4 only where nothing aces it", () => {
    const fours = HOLES.filter((h) => h.par === 4);
    expect(fours).toEqual([HAIRPIN, FORT]);
    for (const hole of fours) expect(anyAce(hole)).toBe(false);
  });

  it("everywhere else, the straight shot at the cup never drops", () => {
    for (const hole of [GATE, HAIRPIN, BUMPERS, BUNKERS, SIDE_HILL, FORT]) expect(straightAce(hole)).toBe(false);
  });
});

describe("holes 3 to 5 are built around walls and blocks", () => {
  it("gate: the neck is the only way through, and only just wider than the ball", () => {
    const neckTop = GATE.outline.find((p) => p.x === 560 && p.y === 330)!;
    const neckBottom = GATE.outline.find((p) => p.x === 560 && p.y === 410)!;
    expect(neckBottom.y - neckTop.y).toBe(80); // 44 px of clear path for the ball's centre once the walls are counted
    expect(fromTee(GATE, -24, 0.6).end.x).toBeGreaterThan(720); // the route's first shot gets through
  });

  it("bumpers: the diamond sits right on the line from tee to cup", () => {
    const [diamond] = BUMPERS.blocks;
    const ys = diamond.map((p) => p.y);
    expect(Math.min(...ys)).toBeLessThan(BUMPERS.tee.y);
    expect(Math.max(...ys)).toBeGreaterThan(BUMPERS.tee.y);
    expect(BUMPERS.tee.y).toBe(BUMPERS.cup.y);
  });
});

describe("holes 6 to 9 are built around slopes and sand", () => {
  it("downhill: the green falls towards the cup, and the funnel pushes onto the cup's line from both sides", () => {
    expect(slopeAccelAt({ x: 500, y: 300 }, DOWNHILL.slopes).x).toBeGreaterThan(0);
    expect(slopeAccelAt({ x: DOWNHILL.cup.x, y: DOWNHILL.cup.y - 80 }, DOWNHILL.slopes).y).toBeGreaterThan(0);
    expect(slopeAccelAt({ x: DOWNHILL.cup.x, y: DOWNHILL.cup.y + 80 }, DOWNHILL.slopes).y).toBeLessThan(0);
    expect(slopeAccelAt(DOWNHILL.cup, DOWNHILL.slopes)).toEqual({ x: 0, y: 0 }); // flat right at the cup
  });

  it("bunkers: sand blocks the straight line in, and the par route gets there without touching it", () => {
    const line = Array.from({ length: 50 }, (_, i): Vec => ({
      x: BUNKERS.tee.x + ((BUNKERS.cup.x - BUNKERS.tee.x) * i) / 49,
      y: BUNKERS.tee.y + ((BUNKERS.cup.y - BUNKERS.tee.y) * i) / 49,
    }));
    expect(line.some((p) => inSand(p, BUNKERS))).toBe(true);
    const path: Vec[] = [];
    const route = PAR_ROUTES.find(([h]) => h === BUNKERS)![1];
    expect(playRoute(BUNKERS, route, path)).toBe(2);
    expect(path.filter((p) => inSand(p, BUNKERS))).toEqual([]);
  });

  it("side hill: the middle of the green pushes towards the bottom wall and its trap", () => {
    expect(slopeAccelAt({ x: 640, y: 370 }, SIDE_HILL.slopes).y).toBeGreaterThan(0);
    const trap = SIDE_HILL.sand[0];
    expect(Math.min(...trap.map((p) => p.y))).toBeGreaterThan(SIDE_HILL.cup.y + 150);
  });

  it("fort: the U of wall stands between the tee and the cup, open on the far side", () => {
    const [fort] = FORT.blocks;
    const xs = fort.map((p) => p.x);
    expect(Math.min(...xs)).toBeGreaterThan(FORT.tee.x);
    expect(Math.min(...xs)).toBeLessThan(FORT.cup.x);
    expect(pointInPolygon(FORT.cup, fort)).toBe(false); // the cup is in the open middle, not on the wall
    expect(FORT.slopes.length).toBeGreaterThan(0);
    expect(FORT.sand.length).toBeGreaterThan(0);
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

  it("catches a cup dropped on the gate's neck wall, and says it's about the cup", () => {
    expect(holeProblems({ ...GATE, cup: { x: 640, y: 340 } })).toEqual([{ subject: "cup", message: "The cup is too close to a wall." }]);
  });

  it("catches a green whose edges cross, or with two corners on the same spot", () => {
    const twisted = [...ok.outline];
    [twisted[1], twisted[2]] = [twisted[2], twisted[1]]; // swap two corners: a bow tie at the top right
    expect(holeProblems({ ...ok, outline: twisted }).map((p) => p.subject)).toContain("green");
    expect(checkHole({ ...ok, outline: twisted })).toContain("The green's edges cross each other.");
    const stacked = [ok.outline[0], ...ok.outline];
    expect(checkHole({ ...ok, outline: stacked })).toEqual(["Two corners of the green are on top of each other."]);
  });

  it("tags every problem with what it's about", () => {
    const subjects = holeProblems({ ...ok, par: 0, tee: { x: 20, y: 20 }, cup: { x: 1078, y: 300 } }).map((p) => p.subject);
    expect(subjects).toEqual(["par", "tee", "cup"]);
  });
});
