import { describe, expect, it } from "vitest";
import { PRACTICE } from "../src/core/holes";
import { Play } from "../src/game/play";

const tee = PRACTICE.tee;

describe("Play", () => {
  it("starts the ball on the tee", () => {
    expect(new Play(PRACTICE).ball.pos).toEqual(tee);
  });

  it("press on the ball, pull back, release: the ball launches the other way and counts a stroke", () => {
    const play = new Play(PRACTICE);
    play.pointerDown({ x: tee.x + 2, y: tee.y });
    play.pointerMove({ x: tee.x - 100, y: tee.y });
    expect(play.aiming).toBe(true);
    play.pointerUp({ x: tee.x - 100, y: tee.y });
    expect(play.aiming).toBe(false);
    expect(play.ball.vel.x).toBeGreaterThan(0);
    expect(play.strokes).toBe(1);
  });

  it("ignores presses away from the ball", () => {
    const play = new Play(PRACTICE);
    play.pointerDown({ x: tee.x + 300, y: tee.y });
    play.pointerUp({ x: tee.x + 200, y: tee.y });
    expect(play.strokes).toBe(0);
  });

  it("does not shoot when released inside the dead zone", () => {
    const play = new Play(PRACTICE);
    play.pointerDown(tee);
    play.pointerUp({ x: tee.x + 4, y: tee.y });
    expect(play.strokes).toBe(0);
    expect(play.ball.vel).toEqual({ x: 0, y: 0 });
  });

  it("cannot aim while the ball is still rolling", () => {
    const play = new Play(PRACTICE);
    play.ball.vel = { x: 200, y: 0 };
    play.pointerDown(tee);
    expect(play.aiming).toBe(false);
  });

  it("counts wall bounces for the current shot and resets them on the next", () => {
    const play = new Play(PRACTICE);
    play.pointerDown(tee);
    play.pointerUp({ x: tee.x + 180, y: tee.y }); // full power to the left, into the wall
    for (let i = 0; i < 600; i++) play.update(1 / 120);
    expect(play.bounces).toBeGreaterThan(0);
    play.pointerDown(play.ball.pos);
    play.pointerUp({ x: play.ball.pos.x, y: play.ball.pos.y + 40 });
    expect(play.bounces).toBe(0);
  });
});
