import type { Problem } from "../core/checkHole";
import { BALL_RADIUS } from "../core/physics";
import type { Vec } from "../core/vec";
import { VIEW_H, VIEW_W } from "../core/viewport";
import { GRID, HANDLE_RADIUS, type HandleId } from "../editor/editor";
import { FONT, PALETTE } from "./palette";
import { drawPanel, pillText } from "./hud";

/** Warning colours: a soft coral red, in keeping with the pastels but unmistakable. */
export const WARN = "#e5534b";
const WARN_TINT = "rgba(229, 83, 75, 0.28)";
const WARN_PANEL = "#fff0ee";

export type HandleState = "idle" | "hover" | "drag";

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

/**
 * A ring around the tee or cup: dashed when idle, solid when hovered, filled when held.
 * When `bad`, it is tinted red whatever its state, so a bad spot shows the moment you let go.
 */
export function drawHandle(ctx: CanvasRenderingContext2D, p: Vec, state: HandleState, bad = false): void {
  ctx.save();
  if (bad || state === "drag") {
    ctx.fillStyle = bad ? WARN_TINT : "rgba(255, 217, 122, 0.35)";
    ctx.beginPath();
    ctx.arc(p.x, p.y, HANDLE_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = state === "idle" && !bad ? 2 : 3;
  ctx.strokeStyle = bad ? WARN : state === "idle" ? "rgba(61, 90, 84, 0.55)" : PALETTE.ink;
  if (state === "idle" && !bad) ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, HANDLE_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** A small square on an outline corner; bigger and yellow when hovered or held. */
export function drawCorner(ctx: CanvasRenderingContext2D, p: Vec, state: HandleState): void {
  const r = state === "idle" ? 5 : 7;
  ctx.fillStyle = state === "drag" ? PALETTE.finial : state === "hover" ? "#fff4cc" : "#ffffff";
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(p.x - r, p.y - r, r * 2, r * 2, 2);
  ctx.fill();
  ctx.stroke();
}

/** A red trace along the green's edge, when the outline itself is the problem (edges crossing, corners stacked). */
export function drawOutlineWarning(ctx: CanvasRenderingContext2D, outline: readonly Vec[]): void {
  ctx.save();
  ctx.strokeStyle = WARN;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  outline.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

export const handleState = (id: HandleId, dragging: HandleId | null, hover: HandleId | null): HandleState =>
  dragging === id ? "drag" : hover === id && !dragging ? "hover" : "idle";

const HINT = "Drag the tee, cup or corners  ·  Double-click an edge: add a corner  ·  Right-click a corner: remove it  ·  Esc: undo a drag";
const HINT_Y = VIEW_H - 50;

/**
 * Editor HUD: mode on the left, which hole in the middle, how to get back on the right, and a hint
 * along the bottom (left out while the problems panel has that spot).
 */
export function drawEditorHud(ctx: CanvasRenderingContext2D, holeNumber: number, hint = true): void {
  pillText(ctx, "Editor", 28, 22, "left");
  pillText(ctx, `Editing hole ${holeNumber}`, VIEW_W / 2, 22, "center");
  pillText(ctx, "E: back to play", VIEW_W - 28, 22, "right");
  if (!hint) return;

  ctx.font = `700 15px ${FONT}`;
  const w = ctx.measureText(HINT).width + 32;
  drawPanel(ctx, (VIEW_W - w) / 2, HINT_Y, w, 34);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.fillText(HINT, VIEW_W / 2, HINT_Y + 18);
}

/**
 * Box (game px) of the problems panel for `count` problems: in the hint bar's place at the foot of the
 * screen, growing upwards, so a single warning never covers the green.
 */
export function problemsBox(count: number, width: number): { x: number; y: number; w: number; h: number } {
  const h = 18 + count * 26;
  return { x: (VIEW_W - width) / 2, y: HINT_Y + 34 - h, w: width, h };
}

/** What's wrong with the hole right now, in a red-edged panel where the hint usually is. Nothing when the hole is fine. */
export function drawProblems(ctx: CanvasRenderingContext2D, problems: readonly Problem[]): void {
  if (problems.length === 0) return;
  ctx.font = `800 17px ${FONT}`;
  const width = Math.max(...problems.map((p) => ctx.measureText(p.message).width)) + 74;
  const b = problemsBox(problems.length, width);
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.roundRect(b.x + 3, b.y + 4, b.w, b.h, 14);
  ctx.fill();
  ctx.fillStyle = WARN_PANEL;
  ctx.strokeStyle = WARN;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  problems.forEach((p, i) => {
    const y = b.y + 22 + i * 26;
    // A round warning badge with an exclamation mark.
    ctx.fillStyle = WARN;
    ctx.beginPath();
    ctx.arc(b.x + 26, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 13px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("!", b.x + 26, y + 1);
    ctx.textAlign = "left";
    ctx.fillStyle = "#9b2c26";
    ctx.font = `800 17px ${FONT}`;
    ctx.fillText(p.message, b.x + 46, y + 1);
  });
}
