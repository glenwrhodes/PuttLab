import { type Course, WALL_THICKNESS } from "../core/course";
import type { Vec } from "../core/vec";
import { VIEW_H, VIEW_W } from "../core/viewport";
import { PALETTE } from "./palette";

function tracePolygon(ctx: CanvasRenderingContext2D, poly: readonly Vec[], dx = 0, dy = 0): void {
  ctx.beginPath();
  poly.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x + dx, p.y + dy) : ctx.lineTo(p.x + dx, p.y + dy)));
  ctx.closePath();
}

/**
 * Background, green, then walls. Walls are strokes centred on the polygon edges with round joins,
 * which matches the physics exactly: block corners are rounded posts.
 */
export function drawCourse(ctx: CanvasRenderingContext2D, course: Course): void {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  tracePolygon(ctx, course.outline);
  ctx.fillStyle = PALETTE.grass;
  ctx.fill();

  ctx.lineWidth = WALL_THICKNESS;
  ctx.lineJoin = "round";

  // Soft drop shadow of every wall onto the green.
  ctx.save();
  tracePolygon(ctx, course.outline);
  ctx.clip();
  ctx.strokeStyle = PALETTE.shadow;
  ctx.fillStyle = PALETTE.shadow;
  for (const block of course.blocks) {
    tracePolygon(ctx, block, 5, 7);
    ctx.fill();
    ctx.stroke();
  }
  tracePolygon(ctx, course.outline, 5, 7);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = PALETTE.wall;
  ctx.fillStyle = PALETTE.wall;
  tracePolygon(ctx, course.outline);
  ctx.stroke();
  for (const block of course.blocks) {
    tracePolygon(ctx, block);
    ctx.fill();
    ctx.stroke();
  }
}
