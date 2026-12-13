import { describe, expect, it } from "vitest";
import { PRACTICE } from "../src/core/holes";
import { mix } from "../src/render/color";
import { facetMesh } from "../src/render/facets";
import { piecesInFront, wallPieces } from "../src/render/walls";

const area = (f: { a: { x: number; y: number }; b: { x: number; y: number }; c: { x: number; y: number } }) =>
  Math.abs((f.b.x - f.a.x) * (f.c.y - f.a.y) - (f.c.x - f.a.x) * (f.b.y - f.a.y)) / 2;

describe("colour mix", () => {
  it("blends between two colours and clamps", () => {
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mix("#102030", "#405060", 0)).toBe("#102030");
    expect(mix("#102030", "#405060", 2)).toBe("#405060");
  });
});

describe("low-poly facet mesh", () => {
  const opts = { x: 10, y: 20, w: 500, h: 300, cell: 50, seed: 3 };

  it("tiles the rectangle exactly, with no gaps or overlaps", () => {
    const total = facetMesh(opts).reduce((s, f) => s + area(f), 0);
    expect(total).toBeCloseTo(500 * 300, 6);
  });

  it("keeps every point inside the rectangle and every shade in 0..1", () => {
    for (const f of facetMesh(opts)) {
      for (const p of [f.a, f.b, f.c]) {
        expect(p.x).toBeGreaterThanOrEqual(10 - 1e-9);
        expect(p.x).toBeLessThanOrEqual(510 + 1e-9);
        expect(p.y).toBeGreaterThanOrEqual(20 - 1e-9);
        expect(p.y).toBeLessThanOrEqual(320 + 1e-9);
      }
      expect(f.shade).toBeGreaterThanOrEqual(0);
      expect(f.shade).toBeLessThanOrEqual(1);
    }
  });

  it("is the same every time for a seed, and different for another seed", () => {
    expect(facetMesh(opts)).toEqual(facetMesh(opts));
    expect(facetMesh({ ...opts, seed: 4 })).not.toEqual(facetMesh(opts));
  });

  it("actually varies the shading between facets", () => {
    const shades = facetMesh(opts).map((f) => f.shade);
    expect(Math.max(...shades) - Math.min(...shades)).toBeGreaterThan(0.5);
  });
});

describe("raised walls in front of the ball", () => {
  const pieces = wallPieces(PRACTICE);
  const bottom = pieces.find((p) => p.kind === "segment" && p.a.y === 610 && p.b.y === 610)!;
  const top = pieces.find((p) => p.kind === "segment" && p.a.y === 100 && p.b.y === 100)!;
  const block = pieces.find((p) => p.kind === "block")!;

  it("splits the outline into one piece per edge, plus one per block", () => {
    expect(pieces).toHaveLength(PRACTICE.outline.length + PRACTICE.blocks.length);
  });

  it("counts the near (south) wall as in front of a ball resting against it", () => {
    expect(piecesInFront(pieces, { x: 280, y: 592 })).toContain(bottom);
  });

  it("never puts the far (north) wall in front of a ball resting against it", () => {
    expect(piecesInFront(pieces, { x: 280, y: 118 })).not.toContain(top);
  });

  it("counts the block as in front of a ball just north of it, not one just south", () => {
    expect(piecesInFront(pieces, { x: 640, y: 242 })).toContain(block);
    expect(piecesInFront(pieces, { x: 640, y: 468 })).not.toContain(block);
  });

  it("ignores walls far from the ball", () => {
    expect(piecesInFront(pieces, { x: 420, y: 355 })).toHaveLength(0);
  });
});
