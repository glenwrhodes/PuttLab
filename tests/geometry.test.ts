import { describe, expect, it } from "vitest";
import { closestPointOnSegment, pointInPolygon, polygonSegments } from "../src/core/geometry";

const a = { x: 0, y: 0 };
const b = { x: 10, y: 0 };

describe("geometry", () => {
  it("finds the closest point on a segment, clamped to its ends", () => {
    expect(closestPointOnSegment({ x: 4, y: 7 }, a, b)).toEqual({ x: 4, y: 0 });
    expect(closestPointOnSegment({ x: -5, y: 3 }, a, b)).toEqual(a);
    expect(closestPointOnSegment({ x: 15, y: -3 }, a, b)).toEqual(b);
  });

  it("closes a polygon into segments", () => {
    const tri = [a, b, { x: 0, y: 10 }];
    const segs = polygonSegments(tri);
    expect(segs).toHaveLength(3);
    expect(segs[2]).toEqual({ a: { x: 0, y: 10 }, b: a });
  });

  it("tests points against a concave polygon", () => {
    const L = [a, { x: 20, y: 0 }, { x: 20, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 20 }, { x: 0, y: 20 }];
    expect(pointInPolygon({ x: 5, y: 15 }, L)).toBe(true);
    expect(pointInPolygon({ x: 15, y: 5 }, L)).toBe(true);
    expect(pointInPolygon({ x: 15, y: 15 }, L)).toBe(false);
  });
});
