import type { Problem } from "../core/checkHole";
import type { Slope } from "../core/slope";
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
  `Drag on the green: draw ${tool === "block" ? "a block" : tool === "sand" ? "a sand trap" : "a slope"}  ·  Drag a shape, the tee, the cup or a corner to move it  ·  Delete: remove it  ·  P: test play`,
  "Double-click an edge / right-click a corner: add / remove a corner  ·  B S L: tools  ·  Arrows, [ ]: slope  ·  Ctrl+S / Ctrl+O: export / import",
];
const HINT_H = 50;
/** The foot panel (hint or problems) ends this far up from the bottom of the view. */
const FOOT_GAP = 12;
const HINT_Y = VIEW_H - FOOT_GAP - HINT_H;

/**
 * Editor HUD: the hole being edited on the left, how to get back on the right, and a hint along the
 * bottom (left out while the problems panel has that spot). Tools, file buttons and par sit between.
 */
export function drawEditorHud(ctx: CanvasRenderingContext2D, holeNumber: number, tool: Tool, hint = true): void {
  pillText(ctx, `Hole ${holeNumber}`, 28, 22, "left");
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

const TOOLS = ["block", "sand", "slope"] as const;
const TOOL_LABEL: Record<Tool, string> = { block: "Block", sand: "Sand", slope: "Slope" };

const inBox = (p: Vec, b: Box): boolean => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

/** The three tool buttons, in the top bar just right of the "Editor" pill. */
export function toolbarLayout(): Record<Tool, Box> {
  return {
    block: { x: 152, y: 24, w: 104, h: 40 },
    sand: { x: 262, y: 24, w: 104, h: 40 },
    slope: { x: 372, y: 24, w: 108, h: 40 },
  };
}

/** Which tool button (if any) is under `p`. */
export function toolAt(p: Vec): Tool | null {
  const t = toolbarLayout();
  return TOOLS.find((tool) => inBox(p, t[tool])) ?? null;
}

/** Par − and + buttons either side of the "Par N" label, left of the "E: back to play" pill. */
export function parLayout(): { minus: Box; label: Box; plus: Box } {
  return {
    minus: { x: 816, y: 24, w: 40, h: 40 },
    label: { x: 862, y: 22, w: 104, h: 44 },
    plus: { x: 972, y: 24, w: 40, h: 40 },
  };
}

/** -1 or +1 if `p` is on a par button, else null. */
export function parButtonAt(p: Vec): -1 | 1 | null {
  const L = parLayout();
  return inBox(p, L.minus) ? -1 : inBox(p, L.plus) ? 1 : null;
}

/** Par for the hole being edited, with round − and + buttons. */
export function drawParControl(ctx: CanvasRenderingContext2D, par: number): void {
  const L = parLayout();
  drawPanel(ctx, L.label.x, L.label.y, L.label.w, L.label.h);
  ctx.font = `800 24px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`Par ${par}`, L.label.x + L.label.w / 2, L.label.y + 23);
  for (const [b, sign] of [[L.minus, "−"], [L.plus, "+"]] as const) {
    drawPanel(ctx, b.x, b.y, b.w, b.h); // (sets the fill to the panel colour, so ink goes back on after)
    ctx.font = `900 24px ${FONT}`;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(sign, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
}

/** Unicode arrow for a slope's downhill direction (any of the eight compass points). */
export function arrowFor(dir: Vec): string {
  const a = Math.round((Math.atan2(dir.y, dir.x) / (Math.PI / 4)) + 8) % 8; // 0 = east, 2 = south
  return ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"][a];
}

/** A badge in the middle of the selected slope: which way is downhill and how steep. */
export function drawSlopeBadge(ctx: CanvasRenderingContext2D, s: Slope): void {
  const text = `${arrowFor(s.dir)}  ${s.strength}`;
  ctx.font = `800 18px ${FONT}`;
  const w = ctx.measureText(text).width + 24;
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - 15, w, 30, 15);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cx, cy + 1);
}

/**
 * Test play's HUD, all in the top bar (the foot of the screen is the debug readout's): how to get back,
 * what this is with the edited hole and par, and the strokes.
 */
export function drawTestHud(ctx: CanvasRenderingContext2D, holeNumber: number, par: number, strokes: number): void {
  pillText(ctx, "Esc: back to editor", 28, 22, "left");
  pillText(ctx, `Test play · Hole ${holeNumber} (edited) · Par ${par}`, VIEW_W / 2, 22, "center");
  pillText(ctx, `Strokes: ${strokes}`, VIEW_W - 28, 22, "right");
}

/** After holing out in test play: what a click does, under the banner. */
export function drawTestAgain(ctx: CanvasRenderingContext2D): void {
  pillText(ctx, "Click to putt it again", VIEW_W / 2, VIEW_H / 2 + 84, "center");
}

/** Said in a toast when P is pressed while the hole has problems. */
export const CANT_TEST = "Fix the warnings first";

/** How long a toast stays up (s), fading out over its last half second. */
export const TOAST_TIME = 2.5;

export type ToastKind = "ok" | "error" | "info";

/**
 * A short message in a pill just under the top bar, fading out: green-edged for success, red for a
 * problem, plain for information. It may sit over a green's top wall for its moment on screen.
 */
export function drawToast(ctx: CanvasRenderingContext2D, text: string, kind: ToastKind, age: number): void {
  if (age < 0 || age >= TOAST_TIME) return;
  const alpha = Math.min(1, (TOAST_TIME - age) / 0.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `800 20px ${FONT}`;
  const w = ctx.measureText(text).width + 36;
  const x = (VIEW_W - w) / 2;
  const y = 76;
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 4, w, 40, 20);
  ctx.fill();
  ctx.fillStyle = kind === "error" ? WARN_PANEL : kind === "ok" ? "#eefaf2" : PALETTE.banner;
  ctx.strokeStyle = kind === "error" ? WARN : kind === "ok" ? "#3fa36b" : "rgba(61, 90, 84, 0.25)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 40, 20);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = kind === "error" ? "#9b2c26" : kind === "ok" ? "#22663f" : PALETTE.ink;
  ctx.fillText(text, VIEW_W / 2, y + 21);
  ctx.restore();
}

export type FileAction = "export" | "import" | "reset";
const FILE_ACTIONS = ["export", "import", "reset"] as const;
const FILE_LABEL: Record<FileAction, string> = { export: "Export", import: "Import", reset: "Reset" };

/** Export, Import and Reset, in the middle of the top bar between the tools and par. */
export function fileLayout(): Record<FileAction, Box> {
  return {
    export: { x: 500, y: 24, w: 92, h: 40 },
    import: { x: 600, y: 24, w: 92, h: 40 },
    reset: { x: 700, y: 24, w: 92, h: 40 },
  };
}

/** Which file button (if any) is under `p`. */
export function fileButtonAt(p: Vec): FileAction | null {
  const L = fileLayout();
  return FILE_ACTIONS.find((a) => inBox(p, L[a])) ?? null;
}

/** The file buttons; Reset turns red while it is waiting for the second click that confirms it. */
export function drawFileButtons(ctx: CanvasRenderingContext2D, resetArmed: boolean): void {
  const L = fileLayout();
  for (const a of FILE_ACTIONS) {
    const b = L[a];
    const armed = a === "reset" && resetArmed;
    if (armed) {
      ctx.fillStyle = WARN;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, b.h / 2);
      ctx.fill();
    } else drawPanel(ctx, b.x, b.y, b.w, b.h);
    ctx.font = `800 18px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = armed ? "#ffffff" : PALETTE.ink;
    ctx.fillText(FILE_LABEL[a], b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
}

/** Block, Sand and Slope buttons, each with a little swatch; the current tool is filled dark. */
export function drawToolbar(ctx: CanvasRenderingContext2D, tool: Tool): void {
  const layout = toolbarLayout();
  for (const t of TOOLS) {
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
    // Swatch: a cream block, a little sand octagon, or a green square with a downhill chevron.
    const sx = b.x + 22;
    const sy = b.y + b.h / 2;
    ctx.fillStyle = t === "block" ? PALETTE.wallTop : t === "sand" ? PALETTE.sandDark : PALETTE.grassLight;
    ctx.strokeStyle = t === "block" ? PALETTE.wallSideDark : t === "sand" ? PALETTE.sandLip : PALETTE.grassDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (t === "sand") rectSand({ x: sx - 9, y: sy - 8 }, { x: sx + 9, y: sy + 8 }).forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    else ctx.roundRect(sx - 8, sy - 8, 16, 16, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (t === "slope") {
      ctx.strokeStyle = PALETTE.ink;
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy - 2);
      ctx.lineTo(sx, sy + 3);
      ctx.lineTo(sx + 4, sy - 2);
      ctx.stroke();
    }
    ctx.font = `800 18px ${FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = on ? "#ffffff" : PALETTE.ink;
    ctx.fillText(TOOL_LABEL[t], b.x + 38, sy + 1);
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
