import { describe, expect, it } from "vitest";
import { type Ball, BALL_RADIUS, PHYSICS_DT, isMoving, stepBall } from "../src/core/physics";
import { MAX_SHOT_SPEED } from "../src/core/shot";
import { len } from "../src/core/vec";

const OPEN = { minX: -1e6, minY: -1e6, maxX: 1e6, maxY: 1e6 };

/** Step until the ball stops; returns seconds taken. */
function rollOut(ball: Ball, bounds = OPEN, maxSeconds = 20): number {
  let t = 0;
  while (isMoving(ball) && t < maxSeconds) {
    stepBall(ball, PHYSICS_DT, bounds);
    t += PHYSICS_DT;
  }
  return t;
}

describe("stepBall", () => {
  it("leaves a resting ball alone", () => {
    const ball = { pos: { x: 5, y: 5 }, vel: { x: 0, y: 0 } };
    stepBall(ball, PHYSICS_DT, OPEN);
    expect(ball).toEqual({ pos: { x: 5, y: 5 }, vel: { x: 0, y: 0 } });
  });

  it("slows down every step and keeps its direction", () => {
    const ball = { pos: { x: 0, y: 0 }, vel: { x: 300, y: 400 } };
    let prev = len(ball.vel);
    for (let i = 0; i < 60; i++) {
      stepBall(ball, PHYSICS_DT, OPEN);
      const s = len(ball.vel);
      expect(s).toBeLessThan(prev);
      prev = s;
    }
    expect(ball.vel.y / ball.vel.x).toBeCloseTo(400 / 300, 9);
  });

  it("brings a full-power shot to a complete stop in about 2.8 s and ~1290 px", () => {
    const ball = { pos: { x: 0, y: 0 }, vel: { x: MAX_SHOT_SPEED, y: 0 } };
    const t = rollOut(ball);
    expect(isMoving(ball)).toBe(false);
    expect(t).toBeGreaterThan(2.6);
    expect(t).toBeLessThan(3.0);
    expect(ball.pos.x).toBeGreaterThan(1250);
    expect(ball.pos.x).toBeLessThan(1300);
  });

  it("rolls a gentle putt only a short way", () => {
    const ball = { pos: { x: 0, y: 0 }, vel: { x: 100, y: 0 } };
    rollOut(ball);
    expect(ball.pos.x).toBeGreaterThan(10);
    expect(ball.pos.x).toBeLessThan(30);
  });

  it("bounces off the play-area edge, losing speed, and never leaves it", () => {
    const bounds = { minX: 0, minY: 0, maxX: 400, maxY: 300 };
    const ball = { pos: { x: 380, y: 150 }, vel: { x: 1000, y: 0 } };
    stepBall(ball, PHYSICS_DT, bounds);
    stepBall(ball, PHYSICS_DT, bounds);
    expect(ball.vel.x).toBeLessThan(0);
    expect(Math.abs(ball.vel.x)).toBeLessThan(700);

    const wild = { pos: { x: 200, y: 150 }, vel: { x: 1100, y: -900 } };
    while (isMoving(wild)) {
      stepBall(wild, PHYSICS_DT, bounds);
      expect(wild.pos.x).toBeGreaterThanOrEqual(BALL_RADIUS);
      expect(wild.pos.x).toBeLessThanOrEqual(400 - BALL_RADIUS);
      expect(wild.pos.y).toBeGreaterThanOrEqual(BALL_RADIUS);
      expect(wild.pos.y).toBeLessThanOrEqual(300 - BALL_RADIUS);
    }
  });
});
