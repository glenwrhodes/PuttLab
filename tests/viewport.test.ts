import { describe, expect, it } from "vitest";
import { VIEW_W, VIEW_H, fitView } from "../src/core/viewport";

describe("fitView", () => {
  it("is exactly 1280x720 in a 1280x720 window", () => {
    expect(fitView(1280, 720)).toEqual({ cssW: 1280, cssH: 720, pixelW: 1280, pixelH: 720, scale: 1 });
  });

  it("letterboxes a tall window and keeps 16:9", () => {
    const f = fitView(1000, 1000);
    expect(f.cssW).toBe(1000);
    expect(f.cssH).toBe(562);
  });

  it("pillarboxes a wide window", () => {
    const f = fitView(3000, 720);
    expect(f.cssW).toBe(VIEW_W);
    expect(f.cssH).toBe(VIEW_H);
  });

  it("uses device pixels for the backing store on high-DPI screens", () => {
    const f = fitView(1280, 720, 2);
    expect(f.pixelW).toBe(2560);
    expect(f.scale).toBe(2);
  });
});
