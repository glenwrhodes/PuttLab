import type { Vec } from "../core/vec";
import { mix } from "./color";
import { facetMesh } from "./facets";
import { PALETTE } from "./palette";

function trace(ctx: CanvasRenderingContext2D, poly: readonly Vec[], dx = 0, dy = 0): void {
  poly.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x + dx, p.y + dy) : ctx.lineTo(p.x + dx, p.y + dy)));
  ctx.closePath();
}

/**
 * Fill the part of the trap NOT covered by the trap shifted by (dx, dy): a crescent along the
 * edges facing away from the shift. Used for the inner shadow and the inner highlight.
 */
function crescent(ctx: CanvasRenderingContext2D, poly: readonly Vec[], dx: number, dy: number, color: string): void {
  ctx.save();
  ctx.beginPath();
  trace(ctx, poly);
  ctx.clip();
  ctx.beginPath();
  ctx.rect(-10000, -10000, 20000, 20000);
  trace(ctx, poly, dx, dy);
  ctx.fillStyle = color;
  ctx.fill("evenodd");
  ctx.restore();
}

/** A low-poly sand trap: grass collar, faceted sand, sunken-edge shading, a thin lip. */
export function drawSand(ctx: CanvasRenderingContext2D, poly: readonly Vec[], seed: number): void {
  ctx.lineJoin = "round";

  ctx.beginPath();
  trace(ctx, poly);
  ctx.strokeStyle = PALETTE.fringe;
  ctx.lineWidth = 12;
  ctx.stroke();

  const xs = poly.map((p) => p.x);
  const ys = poly.map((p) => p.y);
  const x0 = Math.min(...xs) - 4;
  const y0 = Math.min(...ys) - 4;
  const facets = facetMesh({ x: x0, y: y0, w: Math.max(...xs) + 4 - x0, h: Math.max(...ys) + 4 - y0, cell: 26, seed, bump: 9, noise: 0.18 });
  ctx.save();
  ctx.beginPath();
  trace(ctx, poly);
  ctx.clip();
  ctx.lineWidth = 1;
  for (const f of facets) {
    const color = mix(PALETTE.sandDark, PALETTE.sandLight, f.shade);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(f.a.x, f.a.y);
    ctx.lineTo(f.b.x, f.b.y);
    ctx.lineTo(f.c.x, f.c.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  crescent(ctx, poly, 6, 8, PALETTE.sandShadow); // upper-left inner slope, facing away from the light
  crescent(ctx, poly, -4, -5, PALETTE.sandLit); // lower-right inner slope, facing the light

  ctx.beginPath();
  trace(ctx, poly);
  ctx.strokeStyle = PALETTE.sandLip;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
