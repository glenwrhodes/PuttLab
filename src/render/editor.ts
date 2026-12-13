import type { Problem } from "../core/checkHole";
import { BALL_RADIUS } from "../core/physics";
import type { Vec } from "../core/vec";
import { VIEW_H, VIEW_W } from "../core/viewport";
import { GRID, HANDLE_RADIUS, type HandleId, type Tool, rectSand } from "../editor/editor";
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

/** Two lines of how-to along the foot of the screen; the first names the current tool. */
export const hintLines = (tool: Tool): [string, string] => [
  `Drag on the green: draw ${tool === "block" ? "a block" : "a sand trap"}  ·  Drag a shape, the tee, the cup or a corner to move it  ·  Delete: remove the selected shape`,
  "Double-click an edge: add a corner  ·  Right-click a corner: remove it  ·  B / S: block or sand  ·  Esc: undo a drag",
];
const HINT_H = 50;
/** The foot panel (hint or problems) ends this far up from the bottom of the view. */
const FOOT_GAP = 12;
const HINT_Y = VIEW_H - FOOT_GAP - HINT_H;

/**
 * Editor HUD: mode on the left, which hole in the middle, how to get back on the right, and a hint
 * along the bottom (left out while the problems panel has that spot).
 */
export function drawEditorHud(ctx: CanvasRenderingContext2D, holeNumber: number, tool: Tool, hint = true): void {
  pillText(ctx, "Editor", 28, 22, "left");
  pillText(ctx, `Editing hole ${holeNumber}`, VIEW_W / 2, 22, "center");
  pillText(ctx, "E: back to play", VIEW_W - 28, 22, "right");
  if (!hint) return;

  const lines = hintLines(tool);
  ctx.font = `700 14px ${FONT}`;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 32;
  drawPanel(ctx, (VIEW_W - w) / 2, HINT_Y, w, HINT_H, 16);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.inkMuted;
  ctx.fillText(lines[0], VIEW_W / 2, HINT_Y + 16);
  ctx.fillText(lines[1], VIEW_W / 2, HINT_Y + 35);
}

/**
 * Box (game px) of the problems panel for `count` problems: in the hint's place at the foot of the
 * screen, growing upwards, so a single warning never covers the green.
 */
export function problemsBox(count: number, width: number): { x: number; y: number; w: number; h: number } {
  const h = 18 + count * 26;
  return { x: (VIEW_W - width) / 2, y: VIEW_H - FOOT_GAP - h, w: width, h };
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The two tool buttons, in the top bar just right of the "Editor" pill. */
export function toolbarLayout(): Record<Tool, Box> {
  return {
    block: { x: 152, y: 24, w: 108, h: 40 },
    sand: { x: 268, y: 24, w: 108, h: 40 },
  };
}

/** Which tool button (if any) is under `p`. */
export function toolAt(p: Vec): Tool | null {
  const t = toolbarLayout();
  for (const tool of ["block", "sand"] as const) {
    const b = t[tool];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return tool;
  }
  return null;
}

/** Block and Sand buttons, each with a little swatch; the current tool is filled dark. */
export function drawToolbar(ctx: CanvasRenderingContext2D, tool: Tool): void {
  const layout = toolbarLayout();
  for (const t of ["block", "sand"] as const) {
    const b = layout[t];
    const on = t === tool;
    if (on) {
      ctx.fillStyle = PALETTE.shadowSoft;
      ctx.beginPath();
      ctx.roundRect(b.x + 3, b.y + 4, b.w, b.h, b.h / 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, b.h / 2);
      ctx.fill();
    } else drawPanel(ctx, b.x, b.y, b.w, b.h);
    // Swatch: a cream block or a little sand octagon.
    const sx = b.x + 22;
    const sy = b.y + b.h / 2;
    ctx.fillStyle = t === "block" ? PALETTE.wallTop : PALETTE.sandDark;
    ctx.strokeStyle = t === "block" ? PALETTE.wallSideDark : PALETTE.sandLip;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (t === "block") ctx.roundRect(sx - 8, sy - 8, 16, 16, 3);
    else rectSand({ x: sx - 9, y: sy - 8 }, { x: sx + 9, y: sy + 8 }).forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.font = `800 18px ${FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = on ? "#ffffff" : PALETTE.ink;
    ctx.fillText(t === "block" ? "Block" : "Sand", b.x + 38, sy + 1);
  }
}

function tracePoly(ctx: CanvasRenderingContext2D, poly: readonly Vec[]): void {
  ctx.beginPath();
  poly.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
}

/** The shape being drawn: a see-through block or sand trap, or just a dashed outline while still too small. */
export function drawShapePreview(ctx: CanvasRenderingContext2D, tool: Tool, poly: readonly Vec[], ok: boolean): void {
  ctx.save();
  tracePoly(ctx, poly);
  if (ok) {
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = tool === "block" ? PALETTE.wallTop : PALETTE.sandLight;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.setLineDash([7, 5]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = ok ? (tool === "block" ? PALETTE.wallSideDark : PALETTE.sandLip) : PALETTE.inkMuted;
  ctx.stroke();
  ctx.restore();
}

/** Outline round a block or trap: red when it has a problem, dark dashed when selected, light when hovered. */
export function drawItemOutline(ctx: CanvasRenderingContext2D, poly: readonly Vec[], state: "hover" | "selected" | "bad"): void {
  ctx.save();
  tracePoly(ctx, poly);
  ctx.lineJoin = "round";
  ctx.lineWidth = state === "hover" ? 2 : 3;
  ctx.strokeStyle = state === "bad" ? WARN : state === "selected" ? PALETTE.ink : "rgba(61, 90, 84, 0.45)";
  if (state !== "bad") ctx.setLineDash([8, 5]);
  ctx.stroke();
  ctx.restore();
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
