import { describe, expect, it } from "vitest";
import { CAPTURE_SPEED, CUP_RADIUS } from "../src/core/cup";
import { PRACTICE } from "../src/core/holes";
import type { Ball } from "../src/core/physics";
import { MAX_SHOT_SPEED } from "../src/core/shot";
import { type ShotResult, simulateShot, stepHole } from "../src/core/sim";
import { NO_TERRAIN } from "../src/core/terrain";
import { dist } from "../src/core/vec";

const cup = { x: 500, y: 300 };
const DT = 1 / 120;

/** Roll the ball across the cup (no walls). Returns whether it dropped, and its velocity once clear of the cup. */
function rollAcross(ball: Ball): { holed: boolean; vel: { x: number; y: number } } {
  for (let i = 0; i < 1000; i++) {
    if (stepHole(ball, [], NO_TERRAIN, cup, DT).holed) return { holed: true, vel: ball.vel };
    if (ball.pos.x > cup.x + CUP_RADIUS + 15) return { holed: false, vel: ball.vel };
  }
  throw new Error("ball stopped before clearing the cup");
}

const angleDeg = (v: { x: number; y: number }) => (Math.atan2(v.y, v.x) * 180) / Math.PI;

describe("cup", () => {
  it("drops a slow ball rolling over it", () => {
    const ball = { pos: { x: cup.x - 60, y: cup.y }, vel: { x: 280, y: 0 } };
    expect(rollAcross(ball).holed).toBe(true);
    expect(ball.vel).toEqual({ x: 0, y: 0 });
  });

  it("drops a ball that dies on the edge of the hole", () => {
    const ball = { pos: { x: cup.x - CUP_RADIUS + 1, y: cup.y }, vel: { x: 0, y: 0 } };
    expect(stepHole(ball, [], NO_TERRAIN, cup, DT).holed).toBe(true);
  });

  it("lets a fast ball skim straight over the middle", () => {
    const ball = { pos: { x: cup.x - 40, y: cup.y }, vel: { x: 900, y: 0 } };
    const { holed, vel } = rollAcross(ball);
    expect(holed).toBe(false);
    expect(vel.y).toBe(0);
    expect(vel.x).toBeGreaterThan(800);
  });

  it("barely bends a fast ball crossing off-centre", () => {
    const ball = { pos: { x: cup.x - 40, y: cup.y + 8 }, vel: { x: 900, y: 0 } };
    const { holed, vel } = rollAcross(ball);
    expect(holed).toBe(false);
    expect(Math.abs(angleDeg(vel))).toBeLessThan(4);
  });

  it("lips out a ball just too fast to drop, curling it round the rim", () => {
    const ball = { pos: { x: cup.x - 20, y: cup.y + 10 }, vel: { x: CAPTURE_SPEED + 100, y: 0 } };
    const { holed, vel } = rollAcross(ball);
    expect(holed).toBe(false);
    expect(Math.abs(angleDeg(vel))).toBeGreaterThan(6);
  });

  it("ignores a ball that passes outside the hole", () => {
    const ball = { pos: { x: cup.x - 40, y: cup.y + CUP_RADIUS + 2 }, vel: { x: 400, y: 0 } };
    const { holed, vel } = rollAcross(ball);
    expect(holed).toBe(false);
    expect(vel.y).toBe(0);
  });
});

describe("practice course with a cup", () => {
  // Sweep every direction at a range of powers, as a player could.
  const results: ShotResult[] = [];
  for (let deg = 0; deg < 360; deg += 1) {
    for (let power = 0.3; power <= 1.001; power += 0.1) {
      const a = (deg * Math.PI) / 180;
      const speed = power * MAX_SHOT_SPEED;
      results.push(simulateShot(PRACTICE, PRACTICE.tee, { x: Math.cos(a) * speed, y: Math.sin(a) * speed }));
    }
  }

  it("can be holed from the tee in one", () => {
    expect(results.some((r) => r.holed)).toBe(true);
  });

  it("has shots that run right over the cup without dropping", () => {
    expect(results.some((r) => !r.holed && r.closestToCup < CUP_RADIUS / 2 && r.speedAtClosest >= CAPTURE_SPEED)).toBe(true);
  });

  it("never drops a ball that was going too fast", () => {
    // A holed shot ends at the cup; any shot that ends elsewhere must not have been slow over the hole.
    for (const r of results) {
      if (!r.holed) expect(r.closestToCup >= CUP_RADIUS || r.speedAtClosest >= CAPTURE_SPEED).toBe(true);
      else expect(dist(r.end, PRACTICE.cup)).toBe(0);
    }
  });
});
