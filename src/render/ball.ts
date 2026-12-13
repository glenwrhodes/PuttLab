import { BALL_RADIUS } from "../core/physics";
import type { Vec } from "../core/vec";
import { PALETTE } from "./palette";

/** Flat white ball: offset drop shadow, a shaded lower facet, a small highlight. `size` shrinks it as it drops. */
export function drawBall(ctx: CanvasRenderingContext2D, p: Vec, size = 1): void {
  const r = BALL_RADIUS * size;

  if (size === 1) {
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 5, r, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.ball;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = PALETTE.ballShade;
  ctx.beginPath();
  ctx.arc(p.x + r * 0.45, p.y + r * 0.55, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(p.x - r * 0.35, p.y - r * 0.35, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
}
