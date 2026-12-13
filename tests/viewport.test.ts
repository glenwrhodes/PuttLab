import { describe, expect, it } from "vitest";
import { VIEW_W, VIEW_H, clientToView, fitView, viewToClient } from "../src/core/viewport";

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

describe("client <-> game coordinates", () => {
  const rect = { left: 100, top: 50, width: 640, height: 360 };

  it("maps a click on a half-size canvas to game pixels", () => {
    expect(clientToView(420, 230, rect)).toEqual({ x: 640, y: 360 });
  });

  it("round-trips", () => {
    const c = viewToClient(240, 360, rect);
    const v = clientToView(c.x, c.y, rect);
    expect(v.x).toBeCloseTo(240);
    expect(v.y).toBeCloseTo(360);
  });
});
