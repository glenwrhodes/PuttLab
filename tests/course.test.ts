import { describe, expect, it } from "vitest";
import { courseSegments } from "../src/core/course";
import { closestPointOnSegment, pointInPolygon } from "../src/core/geometry";
import { PRACTICE } from "../src/core/holes";
import { CONTACT_DIST, PHYSICS_DT, isMoving, stepBall } from "../src/core/physics";
import { MAX_SHOT_SPEED } from "../src/core/shot";
import { dist, normalize, scale } from "../src/core/vec";

const walls = courseSegments(PRACTICE);
const block = PRACTICE.blocks[0];

/** Small deterministic PRNG so the random shots are the same every run. */
function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("practice course", () => {
  it("has a wall along every outline edge and every block edge", () => {
    expect(walls).toHaveLength(PRACTICE.outline.length + block.length);
  });

  it("keeps the ball on the green and off the block for 300 random shots", () => {
    const rand = mulberry32(42);
    let offGreen = 0;
    let onBlock = 0;
    let closest = Infinity;
    for (let i = 0; i < 300; i++) {
      const angle = rand() * Math.PI * 2;
      const speed = (0.2 + rand() * 0.8) * MAX_SHOT_SPEED;
      const ball = { pos: { ...PRACTICE.tee }, vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed } };
      while (isMoving(ball)) {
        stepBall(ball, PHYSICS_DT, walls, PRACTICE.slopes);
        if (!pointInPolygon(ball.pos, PRACTICE.outline)) offGreen++;
        if (pointInPolygon(ball.pos, block)) onBlock++;
        for (const w of walls) closest = Math.min(closest, dist(ball.pos, closestPointOnSegment(ball.pos, w.a, w.b)));
      }
    }
    expect(offGreen).toBe(0);
    expect(onBlock).toBe(0);
    expect(closest).toBeGreaterThan(CONTACT_DIST - 1e-6);
  });

  it("can bank a shot off the top wall, around the block, to the far side", () => {
    // Aim at the mirror image of a point beyond the block, reflected in the top wall.
    const dir = normalize({ x: 620, y: -474 });
    const ball = { pos: { ...PRACTICE.tee }, vel: scale(dir, 0.85 * MAX_SHOT_SPEED) };
    let firstHitY: number | null = null;
    while (isMoving(ball)) {
      const hits = stepBall(ball, PHYSICS_DT, walls, PRACTICE.slopes);
      if (hits > 0 && firstHitY === null) firstHitY = ball.pos.y;
    }
    expect(firstHitY).not.toBeNull();
    expect(firstHitY!).toBeLessThan(100 + CONTACT_DIST + 1); // first contact was the top wall
    expect(ball.pos.x).toBeGreaterThan(690 + CONTACT_DIST); // came to rest beyond the block
  });
});
