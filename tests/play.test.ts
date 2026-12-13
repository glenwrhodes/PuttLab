import { describe, expect, it } from "vitest";
import { Play } from "../src/game/play";

const bounds = { minX: 0, minY: 0, maxX: 1280, maxY: 720 };

describe("Play", () => {
  it("press on the ball, pull back, release: the ball launches the other way and counts a stroke", () => {
    const play = new Play({ x: 300, y: 300 }, bounds);
    play.pointerDown({ x: 302, y: 300 });
    play.pointerMove({ x: 200, y: 300 });
    expect(play.aiming).toBe(true);
    play.pointerUp({ x: 200, y: 300 });
    expect(play.aiming).toBe(false);
    expect(play.ball.vel.x).toBeGreaterThan(0);
    expect(play.strokes).toBe(1);
  });

  it("ignores presses away from the ball", () => {
    const play = new Play({ x: 300, y: 300 }, bounds);
    play.pointerDown({ x: 600, y: 300 });
    play.pointerUp({ x: 500, y: 300 });
    expect(play.strokes).toBe(0);
  });

  it("does not shoot when released inside the dead zone", () => {
    const play = new Play({ x: 300, y: 300 }, bounds);
    play.pointerDown({ x: 300, y: 300 });
    play.pointerUp({ x: 304, y: 300 });
    expect(play.strokes).toBe(0);
    expect(play.ball.vel).toEqual({ x: 0, y: 0 });
  });

  it("cannot aim while the ball is still rolling", () => {
    const play = new Play({ x: 300, y: 300 }, bounds);
    play.ball.vel = { x: 200, y: 0 };
    play.pointerDown({ x: 300, y: 300 });
    expect(play.aiming).toBe(false);
  });
});
