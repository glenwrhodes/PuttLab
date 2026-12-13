import { BALL_RADIUS } from "../core/physics";
import type { Vec } from "../core/vec";
import { mix } from "./color";
import { PALETTE } from "./palette";

/** Angle the light comes from (upper left), in canvas radians. */
const LIGHT_ANGLE = Math.atan2(-0.6, -0.45);
const FACETS = 7;

/**
 * Low-poly ball: a soft two-layer shadow, then the disc cut into facets that fan out from a point
 * nudged towards the light, each shaded by how much it faces the light. `size` shrinks it as it drops.
 */
export function drawBall(ctx: CanvasRenderingContext2D, p: Vec, size = 1): void {
  const r = BALL_RADIUS * size;

  if (size === 1) {
    ctx.fillStyle = PALETTE.shadowSoft;
    ctx.beginPath();
    ctx.ellipse(p.x + 4, p.y + 6, r * 1.25, r * 1.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 5, r * 0.95, r * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const hub = { x: p.x + Math.cos(LIGHT_ANGLE) * r * 0.32, y: p.y + Math.sin(LIGHT_ANGLE) * r * 0.32 };
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < FACETS; i++) {
    const a0 = (i / FACETS) * Math.PI * 2 + 0.3;
    const a1 = ((i + 1) / FACETS) * Math.PI * 2 + 0.3;
    const facing = 0.5 + 0.5 * Math.cos((a0 + a1) / 2 - LIGHT_ANGLE);
    const color = mix(PALETTE.ballShade, PALETTE.ball, facing);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(hub.x, hub.y);
    ctx.lineTo(p.x + Math.cos(a0) * r * 1.5, p.y + Math.sin(a0) * r * 1.5);
    ctx.lineTo(p.x + Math.cos(a1) * r * 1.5, p.y + Math.sin(a1) * r * 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
