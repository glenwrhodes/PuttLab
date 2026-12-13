import { BALL_RADIUS } from "../core/physics";
import type { Vec } from "../core/vec";
import { VIEW_H, VIEW_W } from "../core/viewport";
import { GRID, HANDLE_RADIUS, type HandleId } from "../editor/editor";
import { FONT, PALETTE } from "./palette";
import { drawPanel, pillText } from "./hud";

/** Faint grid lines every GRID px, a little stronger every five. Drawn over the ground, under the walls. */
export function drawGrid(ctx: CanvasRenderingContext2D): void {
  ctx.lineWidth = 1;
  for (const major of [false, true]) {
    ctx.strokeStyle = major ? "rgba(61, 90, 84, 0.16)" : "rgba(61, 90, 84, 0.07)";
    ctx.beginPath();
    for (let x = GRID; x < VIEW_W; x += GRID) {
      if ((x % (GRID * 5) === 0) !== major) continue;
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, VIEW_H);
    }
    for (let y = GRID; y < VIEW_H; y += GRID) {
      if ((y % (GRID * 5) === 0) !== major) continue;
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(VIEW_W, y + 0.5);
    }
    ctx.stroke();
  }
}

/** The tee: a ball sitting on a small mat, so it reads as "start here" rather than a ball in play. */
export function drawTeeMarker(ctx: CanvasRenderingContext2D, p: Vec): void {
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.beginPath();
  ctx.roundRect(p.x - 18, p.y - 18, 36, 36, 9);
  ctx.fill();
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.arc(p.x + 2, p.y + 3, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(p.x, p.y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
}

/** A ring around a draggable thing: dashed when idle, solid when hovered, filled when held. */
export function drawHandle(ctx: CanvasRenderingContext2D, p: Vec, state: "idle" | "hover" | "drag"): void {
  ctx.save();
  ctx.lineWidth = state === "idle" ? 2 : 3;
  ctx.strokeStyle = state === "idle" ? "rgba(61, 90, 84, 0.55)" : PALETTE.ink;
  if (state === "idle") ctx.setLineDash([6, 5]);
  if (state === "drag") {
    ctx.fillStyle = "rgba(255, 217, 122, 0.35)";
    ctx.beginPath();
    ctx.arc(p.x, p.y, HANDLE_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(p.x, p.y, HANDLE_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export const handleState = (id: HandleId, dragging: HandleId | null, hover: HandleId | null): "idle" | "hover" | "drag" =>
  dragging === id ? "drag" : hover === id && !dragging ? "hover" : "idle";

/** Editor HUD: mode on the left, which hole in the middle, how to get back on the right, a hint along the bottom. */
export function drawEditorHud(ctx: CanvasRenderingContext2D, holeNumber: number): void {
  pillText(ctx, "Editor", 28, 22, "left");
  pillText(ctx, `Editing hole ${holeNumber}`, VIEW_W / 2, 22, "center");
  pillText(ctx, "E: back to play", VIEW_W - 28, 22, "right");

  const hint = "Drag the tee or the cup  ·  Esc puts it back";
  ctx.font = `700 16px ${FONT}`;
  const w = ctx.measureText(hint).width + 32;
  drawPanel(ctx, (VIEW_W - w) / 2, VIEW_H - 50, w, 34);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.fillText(hint, VIEW_W / 2, VIEW_H - 32);
}
