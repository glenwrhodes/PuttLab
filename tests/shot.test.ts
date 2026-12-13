import { describe, expect, it } from "vitest";
import { MAX_DRAG, MAX_SHOT_SPEED, MIN_DRAG, aimFromDrag, isOnBall, shotVelocity } from "../src/core/shot";

const ball = { x: 100, y: 100 };

describe("aiming", () => {
  it("shoots the opposite way to the pull", () => {
    const aim = aimFromDrag(ball, { x: 40, y: 100 })!;
    expect(aim.dir.x).toBeCloseTo(1);
    expect(aim.dir.y).toBeCloseTo(0);
  });

  it("scales power with pull length and caps it at full", () => {
    expect(aimFromDrag(ball, { x: 100, y: 100 + MAX_DRAG / 2 })!.power).toBeCloseTo(0.5);
    expect(aimFromDrag(ball, { x: 100, y: 100 + MAX_DRAG * 3 })!.power).toBe(1);
  });

  it("cancels a tiny pull", () => {
    expect(aimFromDrag(ball, { x: 100 + MIN_DRAG - 1, y: 100 })).toBeNull();
  });

  it("turns power into launch speed", () => {
    const v = shotVelocity({ power: 0.5, dir: { x: 0, y: -1 } });
    expect(v.x).toBeCloseTo(0);
    expect(v.y).toBe(-MAX_SHOT_SPEED / 2);
  });

  it("only grabs the ball when the press is near it", () => {
    expect(isOnBall({ x: 110, y: 110 }, ball)).toBe(true);
    expect(isOnBall({ x: 200, y: 100 }, ball)).toBe(false);
  });
});
