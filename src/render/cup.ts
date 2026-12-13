import { CUP_RADIUS } from "../core/cup";
import type { Vec } from "../core/vec";
import { PALETTE } from "./palette";

const POLE_HEIGHT = 74;
/** Ground shadows fall down-right, matching the walls. */
const SHADOW = { x: 0.46, y: 0.64 };

/** The hole itself, drawn on the green under the ball. */
export function drawCupHole(ctx: CanvasRenderingContext2D, c: Vec): void {
  ctx.fillStyle = PALETTE.cupRim;
  ctx.beginPath();
  ctx.arc(c.x, c.y, CUP_RADIUS + 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(c.x, c.y, CUP_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.cup;
  ctx.fill();
  ctx.clip();
  // Inner shadow on the far (upper-left) wall of the hole.
  ctx.fillStyle = PALETTE.cupDeep;
  ctx.beginPath();
  ctx.arc(c.x - 5, c.y - 6, CUP_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Pole and pennant, drawn over the ball. The shadow is drawn first so it lands on the green. */
export function drawFlag(ctx: CanvasRenderingContext2D, c: Vec): void {
  const sx = SHADOW.x * POLE_HEIGHT;
  const sy = SHADOW.y * POLE_HEIGHT;
  ctx.strokeStyle = PALETTE.shadow;
  ctx.fillStyle = PALETTE.shadow;
  ctx.lineCap = "round";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y);
  ctx.lineTo(c.x + sx, c.y + sy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(c.x + sx, c.y + sy);
  ctx.lineTo(c.x + sx + 36, c.y + sy + 4);
  ctx.lineTo(c.x + sx * 0.7, c.y + sy * 0.7);
  ctx.closePath();
  ctx.fill();

  const top = c.y - POLE_HEIGHT;
  ctx.strokeStyle = PALETTE.pole;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y);
  ctx.lineTo(c.x, top);
  ctx.stroke();

  // Two-facet pennant: lit upper half, shaded lower half.
  ctx.fillStyle = PALETTE.flagShade;
  ctx.beginPath();
  ctx.moveTo(c.x + 2, top);
  ctx.lineTo(c.x + 42, top + 12);
  ctx.lineTo(c.x + 2, top + 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.flag;
  ctx.beginPath();
  ctx.moveTo(c.x + 2, top);
  ctx.lineTo(c.x + 42, top + 12);
  ctx.lineTo(c.x + 2, top + 12);
  ctx.closePath();
  ctx.fill();
}
