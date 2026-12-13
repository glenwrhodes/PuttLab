import { describe, expect, it } from "vitest";
import { courseSegments } from "../src/core/course";
import type { Segment } from "../src/core/geometry";
import { PRACTICE } from "../src/core/holes";
import { type Ball, CONTACT_DIST, DRAG, PHYSICS_DT, ROLL_FRICTION, isMoving, stepBall, unblockedPush } from "../src/core/physics";
import { type Slope, slopeAccelAt } from "../src/core/slope";
import { len } from "../src/core/vec";

/** A big slope running south (+y), steeper than rolling resistance. */
const SOUTH: Slope = { x: 0, y: 0, w: 2000, h: 2000, dir: { x: 0, y: 1 }, strength: 320 };

function run(ball: Ball, slopes: Slope[], walls: Segment[] = [], seconds = 1): void {
  for (let t = 0; t < seconds; t += PHYSICS_DT) stepBall(ball, PHYSICS_DT, walls, { slopes, sand: [] });
}

describe("slope zones", () => {
  it("push downhill with their strength inside, and not at all outside", () => {
    const s: Slope = { x: 100, y: 100, w: 50, h: 50, dir: { x: 3, y: 4 }, strength: 100 };
    const g = slopeAccelAt({ x: 120, y: 120 }, [s]);
    expect(g.x).toBeCloseTo(60);
    expect(g.y).toBeCloseTo(80);
    expect(slopeAccelAt({ x: 99, y: 120 }, [s])).toEqual({ x: 0, y: 0 });
  });
});

describe("ball on a slope", () => {
  it("starts rolling downhill when left still on a slope steeper than rolling resistance", () => {
    const ball = { pos: { x: 500, y: 500 }, vel: { x: 0, y: 0 } };
    run(ball, [SOUTH], [], 0.5);
    expect(ball.pos.y).toBeGreaterThan(510);
    expect(ball.pos.x).toBe(500);
    expect(ball.vel.y).toBeGreaterThan(0);
  });

  it("stays put on a gentle slope that rolling resistance can hold", () => {
    const ball = { pos: { x: 500, y: 500 }, vel: { x: 0, y: 0 } };
    run(ball, [{ ...SOUTH, strength: ROLL_FRICTION * 0.75 }]);
    expect(ball.pos).toEqual({ x: 500, y: 500 });
    expect(isMoving(ball)).toBe(false);
  });

  it("curves a ball rolling across it towards downhill", () => {
    const strip: Slope = { x: 100, y: -1000, w: 200, h: 2000, dir: { x: 0, y: 1 }, strength: 320 };
    const ball = { pos: { x: 0, y: 0 }, vel: { x: 700, y: 0 } };
    while (ball.pos.x < 320) stepBall(ball, PHYSICS_DT, [], { slopes: [strip], sand: [] });
    expect(ball.pos.y).toBeGreaterThan(5);
    expect(ball.vel.y).toBeGreaterThan(50);
    // Off the slope it rolls straight again: the heading no longer changes.
    const heading = ball.vel.y / ball.vel.x;
    stepBall(ball, PHYSICS_DT, [], { slopes: [strip], sand: [] });
    expect(ball.vel.y / ball.vel.x).toBeCloseTo(heading, 9);
  });

  it("settles at a steady downhill speed where drag balances the slope", () => {
    // Approaches (strength - resistance) / drag with a time constant of 1 / DRAG = 2 s.
    const ball = { pos: { x: 500, y: 0 }, vel: { x: 0, y: 0 } };
    run(ball, [{ ...SOUTH, h: 1e6 }], [], 20);
    expect(Math.abs(len(ball.vel) - (SOUTH.strength - ROLL_FRICTION) / DRAG)).toBeLessThan(2);
  });

  it("runs out sooner uphill than on the flat", () => {
    const flat = { pos: { x: 500, y: 1500 }, vel: { x: 0, y: -600 } };
    const up = { pos: { x: 500, y: 1500 }, vel: { x: 0, y: -600 } };
    while (isMoving(flat)) stepBall(flat, PHYSICS_DT, []);
    for (let i = 0; i < 400 && up.vel.y <= 0; i++) stepBall(up, PHYSICS_DT, [], { slopes: [SOUTH], sand: [] });
    expect(1500 - up.pos.y).toBeLessThan(0.75 * (1500 - flat.pos.y));
  });

  it("rolls down to a wall and comes to rest against it, without jittering forever", () => {
    const wall: Segment[] = [{ a: { x: 0, y: 800 }, b: { x: 2000, y: 800 } }];
    const ball = { pos: { x: 500, y: 600 }, vel: { x: 0, y: 0 } };
    let t = 0;
    while ((t === 0 || isMoving(ball)) && t < 10) {
      stepBall(ball, PHYSICS_DT, wall, { slopes: [SOUTH], sand: [] });
      t += PHYSICS_DT;
    }
    expect(isMoving(ball)).toBe(false);
    expect(Math.abs(ball.pos.y - (800 - CONTACT_DIST))).toBeLessThan(0.1); // touching the wall
    run(ball, [SOUTH], wall, 1); // and it stays there
    expect(isMoving(ball)).toBe(false);
  });

  it("only blocks the part of a push that goes into a wall", () => {
    // Pressed against a floor (normal pointing up), a diagonal push keeps only its sideways part.
    expect(unblockedPush({ x: 100, y: 300 }, [{ x: 0, y: -1 }])).toEqual({ x: 100, y: 0 });
    expect(unblockedPush({ x: 100, y: -300 }, [{ x: 0, y: -1 }])).toEqual({ x: 100, y: -300 });
  });
});

describe("practice course slope", () => {
  const walls = courseSegments(PRACTICE);
  const slope = PRACTICE.slopes[0];

  it("lies between the block and the cup and runs towards the bottom wall", () => {
    expect(slope.x).toBeGreaterThan(Math.max(...PRACTICE.blocks[0].map((p) => p.x)));
    expect(slope.x + slope.w).toBeLessThan(PRACTICE.cup.x);
    expect(slope.dir).toEqual({ x: 0, y: 1 });
  });

  it("carries a ball dropped on it down to rest against the bottom wall", () => {
    const ball = { pos: { x: slope.x + slope.w / 2, y: 200 }, vel: { x: 0, y: 0 } };
    let t = 0;
    while ((t === 0 || isMoving(ball)) && t < 10) {
      stepBall(ball, PHYSICS_DT, walls, PRACTICE);
      t += PHYSICS_DT;
    }
    expect(isMoving(ball)).toBe(false);
    expect(Math.abs(ball.pos.y - (610 - CONTACT_DIST))).toBeLessThan(0.1); // touching the bottom wall
  });
});
