import { describe, expect, it } from "vitest";
import { courseSegments } from "../src/core/course";
import { PRACTICE } from "../src/core/holes";
import { PHYSICS_DT, collideWalls } from "../src/core/physics";
import { Play } from "../src/game/play";
import { MAX_TRACE_POINTS, ShotTrace, debugFromQuery } from "../src/game/trace";

describe("?debug in the URL", () => {
  it("turns the debug view on for 1, true, on, yes or a bare flag", () => {
    for (const q of ["?debug=1", "?debug=true", "?debug=ON", "?debug=yes", "?debug", "?hole=3&debug=1"]) {
      expect(debugFromQuery(q)).toBe(true);
    }
  });

  it("leaves it off otherwise", () => {
    for (const q of ["", "?debug=0", "?debug=false", "?debugger=1", "?hole=3"]) expect(debugFromQuery(q)).toBe(false);
  });
});

describe("ShotTrace", () => {
  it("records points with running time and clears", () => {
    const t = new ShotTrace();
    t.record(1, 2, 300, 0);
    t.record(3, 4, 290, 0.5);
    expect(t.points.map((p) => p.t)).toEqual([0, 0.5]);
    t.clear();
    expect(t.points).toEqual([]);
    expect(t.time).toBe(0);
  });

  it("says how long ago each wall was last hit", () => {
    const t = new ShotTrace();
    t.record(0, 0, 0, 0.2);
    t.hit(4);
    t.record(0, 0, 0, 0.3);
    expect(t.sinceHit(4)).toBeCloseTo(0.3);
    expect(t.sinceHit(5)).toBe(Infinity);
  });

  it("stops growing at its cap", () => {
    const t = new ShotTrace();
    for (let i = 0; i < MAX_TRACE_POINTS + 50; i++) t.record(i, 0, 1, PHYSICS_DT);
    expect(t.points).toHaveLength(MAX_TRACE_POINTS);
  });
});

describe("wall hit reporting", () => {
  it("names the wall the ball bounced off", () => {
    const walls = [
      { a: { x: 0, y: 0 }, b: { x: 100, y: 0 } },
      { a: { x: 200, y: -50 }, b: { x: 200, y: 50 } },
    ];
    const ball = { pos: { x: 190, y: 0 }, vel: { x: 300, y: 0 } };
    const hit: number[] = [];
    collideWalls(ball, walls, (i) => hit.push(i));
    expect(hit).toEqual([1]);
  });
});

describe("Play keeps a trace of the current shot", () => {
  it("records the path from the tee, every wall hit, and starts over on the next shot", () => {
    const play = new Play(PRACTICE);
    const tee = PRACTICE.tee;
    play.pointerDown(tee);
    play.pointerUp({ x: tee.x + 180, y: tee.y }); // full power to the left, into the left wall
    for (let i = 0; i < 1200; i++) play.update(PHYSICS_DT);

    const pts = play.trace.points;
    expect(pts[0]).toMatchObject({ x: tee.x, y: tee.y, t: 0 });
    expect(pts[pts.length - 1]).toMatchObject({ x: play.ball.pos.x, y: play.ball.pos.y });
    expect(Math.max(...pts.map((p) => p.speed))).toBeGreaterThan(1000);

    const walls = courseSegments(PRACTICE);
    const left = walls.findIndex((w) => w.a.x === 120 && w.b.x === 120);
    expect(play.trace.hits.map((h) => h.wall)).toContain(left);
    expect(play.trace.hits).toHaveLength(play.bounces);

    // Recording stops once the ball is at rest...
    const count = pts.length;
    play.update(PHYSICS_DT);
    expect(play.trace.points).toHaveLength(count);
    // ...and a new shot starts a new trace.
    play.pointerDown(play.ball.pos);
    play.pointerUp({ x: play.ball.pos.x, y: play.ball.pos.y + 50 });
    expect(play.trace.points).toHaveLength(1);
    expect(play.trace.hits).toEqual([]);
  });
});
