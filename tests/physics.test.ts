import { describe, expect, it } from "vitest";
import type { Segment } from "../src/core/geometry";
import {
  type Ball,
  CONTACT_DIST,
  PHYSICS_DT,
  WALL_RESTITUTION,
  WALL_TANGENT_KEEP,
  isMoving,
  stepBall,
} from "../src/core/physics";
import { MAX_SHOT_SPEED } from "../src/core/shot";
import { len } from "../src/core/vec";

const NO_WALLS: Segment[] = [];
const seg = (ax: number, ay: number, bx: number, by: number): Segment => ({ a: { x: ax, y: ay }, b: { x: bx, y: by } });

/** Step until the ball stops; returns seconds taken. `each` runs after every step. */
function rollOut(ball: Ball, walls = NO_WALLS, each?: () => void, maxSeconds = 20): number {
  let t = 0;
  while (isMoving(ball) && t < maxSeconds) {
    stepBall(ball, PHYSICS_DT, walls);
    each?.();
    t += PHYSICS_DT;
  }
  return t;
}

/** Step until the first wall hit; returns the speed just before and just after that step. */
function firstBounce(ball: Ball, walls: Segment[]): { before: number; after: number } {
  for (let i = 0; i < 2000; i++) {
    const before = len(ball.vel);
    if (stepBall(ball, PHYSICS_DT, walls) > 0) return { before, after: len(ball.vel) };
  }
  throw new Error("never hit a wall");
}

describe("rolling", () => {
  it("leaves a resting ball alone", () => {
    const ball = { pos: { x: 5, y: 5 }, vel: { x: 0, y: 0 } };
    expect(stepBall(ball, PHYSICS_DT, NO_WALLS)).toBe(0);
    expect(ball).toEqual({ pos: { x: 5, y: 5 }, vel: { x: 0, y: 0 } });
  });

  it("slows down every step and keeps its direction", () => {
    const ball = { pos: { x: 0, y: 0 }, vel: { x: 300, y: 400 } };
    let prev = len(ball.vel);
    for (let i = 0; i < 60; i++) {
      stepBall(ball, PHYSICS_DT, NO_WALLS);
      expect(len(ball.vel)).toBeLessThan(prev);
      prev = len(ball.vel);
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
});

describe("walls", () => {
  it("bounces straight back off a wall it hits head-on, keeping ~80% of its speed", () => {
    const ball = { pos: { x: 300, y: 0 }, vel: { x: -600, y: 0 } };
    const { before, after } = firstBounce(ball, [seg(100, -500, 100, 500)]);
    expect(ball.vel.x).toBeGreaterThan(0);
    expect(ball.vel.y).toBeCloseTo(0);
    expect(after / before).toBeGreaterThan(WALL_RESTITUTION - 0.03);
    expect(after / before).toBeLessThan(WALL_RESTITUTION + 0.01);
  });

  it("reflects a glancing shot like a mirror, slightly flattened", () => {
    const ball = { pos: { x: 0, y: 100 }, vel: { x: 300, y: -300 } };
    firstBounce(ball, [seg(-1000, 0, 1000, 0)]);
    expect(ball.vel.x).toBeGreaterThan(0);
    expect(ball.vel.y).toBeGreaterThan(0);
    expect(ball.vel.y / ball.vel.x).toBeCloseTo(WALL_RESTITUTION / WALL_TANGENT_KEEP, 2);
  });

  it("treats the end of a wall as a rounded post", () => {
    const post = [seg(0, 0, 0, 300)];
    const dead = { pos: { x: 0, y: -200 }, vel: { x: 0, y: 500 } };
    firstBounce(dead, post);
    expect(dead.vel.y).toBeLessThan(0);
    expect(dead.vel.x).toBeCloseTo(0);

    const offRight = { pos: { x: 8, y: -200 }, vel: { x: 0, y: 500 } };
    firstBounce(offRight, post);
    expect(offRight.vel.x).toBeGreaterThan(0);
  });

  it("comes back out of an inside corner, touching neither wall", () => {
    const corner = [seg(0, 0, 500, 0), seg(0, 0, 0, 500)];
    const ball = { pos: { x: 150, y: 150 }, vel: { x: -500, y: -500 } };
    rollOut(ball, corner, () => {
      expect(ball.pos.x).toBeGreaterThanOrEqual(CONTACT_DIST - 1e-6);
      expect(ball.pos.y).toBeGreaterThanOrEqual(CONTACT_DIST - 1e-6);
    });
    expect(ball.pos.x).toBeGreaterThan(150);
    expect(ball.pos.y).toBeGreaterThan(150);
  });

  it("never passes through a wall, even far faster than a full-power shot", () => {
    const wall = [seg(100, -1000, 100, 1000)];
    for (const speed of [MAX_SHOT_SPEED, 3000, 8000]) {
      const ball = { pos: { x: 60, y: 0 }, vel: { x: speed, y: 0 } };
      rollOut(ball, wall, () => expect(ball.pos.x).toBeLessThanOrEqual(100 - CONTACT_DIST + 1e-6));
    }
  });

  it("reports how many walls it hit", () => {
    const ball = { pos: { x: 300, y: 0 }, vel: { x: -600, y: 0 } };
    let hits = 0;
    while (isMoving(ball)) hits += stepBall(ball, PHYSICS_DT, [seg(100, -500, 100, 500)]);
    expect(hits).toBe(1);
  });
});
