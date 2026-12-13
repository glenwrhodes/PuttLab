import { describe, expect, it } from "vitest";
import { CUP_RADIUS } from "../src/core/cup";
import { pointInPolygon } from "../src/core/geometry";
import { PRACTICE } from "../src/core/holes";
import { type Ball, PHYSICS_DT, isMoving, stepBall } from "../src/core/physics";
import { MAX_SHOT_SPEED } from "../src/core/shot";
import { simulateShot } from "../src/core/sim";
import { type Terrain, inSand } from "../src/core/terrain";
import { type Vec, dist, normalize, scale } from "../src/core/vec";

const BOX: Vec[] = [{ x: 400, y: -500 }, { x: 900, y: -500 }, { x: 900, y: 500 }, { x: 400, y: 500 }];
const SAND: Terrain = { slopes: [], sand: [BOX] };
const GRASS: Terrain = { slopes: [], sand: [] };

function rollOut(ball: Ball, terrain: Terrain): void {
  for (let i = 0; i < 6000 && isMoving(ball); i++) stepBall(ball, PHYSICS_DT, [], terrain);
}

const pathLength = (path: Vec[]) => path.reduce((s, p, i) => (i ? s + dist(p, path[i - 1]) : 0), 0);

describe("sand", () => {
  it("knows when a point is in a trap", () => {
    expect(inSand({ x: 500, y: 0 }, SAND)).toBe(true);
    expect(inSand({ x: 300, y: 0 }, SAND)).toBe(false);
  });

  it("stops a ball in under a quarter of the distance grass would", () => {
    const onGrass = { pos: { x: 450, y: 0 }, vel: { x: 600, y: 0 } };
    const inTrap = { pos: { x: 450, y: 0 }, vel: { x: 600, y: 0 } };
    rollOut(onGrass, GRASS);
    rollOut(inTrap, SAND);
    expect(inTrap.pos.x - 450).toBeLessThan(0.25 * (onGrass.pos.x - 450));
  });

  it("catches a ball rolling in off the grass close to the edge", () => {
    // Over grass alone this ball would roll about 470 px past x = 400.
    const ball = { pos: { x: 0, y: 0 }, vel: { x: 820, y: 0 } };
    rollOut(ball, SAND);
    expect(ball.pos.x).toBeGreaterThan(400);
    expect(ball.pos.x).toBeLessThan(400 + 100);
  });

  it("holds a ball still even on a slope steep enough to roll it on grass", () => {
    const tilted: Terrain = { slopes: [{ x: 0, y: -1000, w: 2000, h: 2000, dir: { x: 0, y: 1 }, strength: 320 }], sand: [BOX] };
    const ball = { pos: { x: 600, y: 0 }, vel: { x: 0, y: 0 } };
    for (let i = 0; i < 120; i++) stepBall(ball, PHYSICS_DT, [], tilted);
    expect(ball.pos).toEqual({ x: 600, y: 0 });
  });
});

describe("practice course sand trap", () => {
  const trap = PRACTICE.sand[0];
  const noSand = { ...PRACTICE, sand: [] };
  // The holing bank shot found by `npm run find:shots`: pull (-130, -109), so the shot goes the other way.
  const dir = normalize({ x: 130, y: 109 });
  const shot = (power: number, course = PRACTICE, path?: Vec[]) =>
    simulateShot(course, PRACTICE.tee, scale(dir, power * MAX_SHOT_SPEED), undefined, 20, path);

  it("sits on the green behind the cup, clear of the cup, the slope and the tee", () => {
    for (const p of trap) expect(pointInPolygon(p, PRACTICE.outline)).toBe(true);
    for (const p of trap) expect(dist(p, PRACTICE.cup)).toBeGreaterThan(CUP_RADIUS + 20);
    const s = PRACTICE.slopes[0];
    expect(Math.min(...trap.map((p) => p.x))).toBeGreaterThan(Math.max(PRACTICE.cup.x, s.x + s.w));
    expect(inSand(PRACTICE.tee, PRACTICE)).toBe(false);
  });

  it("swallows the holing line hit a little too hard, where grass would have let it roll on", () => {
    const powers = Array.from({ length: 51 }, (_, i) => 0.5 + i * 0.01);
    const holing = powers.filter((p) => shot(p).holed);
    expect(holing.length).toBeGreaterThan(0);

    const best = Math.max(...holing);
    const tooHard = powers.filter((p) => p > best && p <= best + 0.15);
    // Caught by the sand, but on grass alone the same shot would have rolled out of where the trap is.
    const saved = tooHard.filter((p) => {
      const r = shot(p);
      return !r.holed && inSand(r.end, PRACTICE) && !inSand(shot(p, noSand).end, PRACTICE);
    });
    expect(saved.length).toBeGreaterThan(0);

    for (const p of saved) {
      const withSand: Vec[] = [];
      const onGrass: Vec[] = [];
      shot(p, PRACTICE, withSand);
      shot(p, noSand, onGrass);
      expect(pathLength(onGrass) - pathLength(withSand)).toBeGreaterThan(40);
    }
  });
});
