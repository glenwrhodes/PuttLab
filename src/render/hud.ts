import { VIEW_H, VIEW_W } from "../core/viewport";
import { FONT, PALETTE } from "./palette";

/** Rounded white panel with a soft shadow, behind HUD text. */
export function drawPanel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = h / 2): void {
  ctx.fillStyle = PALETTE.shadowSoft;
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 4, w, h, r);
  ctx.fill();
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** Text in a pill. `align` says which part of the pill sits at `x`. */
function pillText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, align: "left" | "center" | "right"): void {
  ctx.font = `800 24px ${FONT}`;
  const w = ctx.measureText(text).width + 36;
  const left = align === "left" ? x : align === "center" ? x - w / 2 : x - w;
  drawPanel(ctx, left, y, w, 44);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(text, left + w / 2, y + 23);
}

export function drawTitle(ctx: CanvasRenderingContext2D): void {
  pillText(ctx, "Putt Lab", 28, 22, "left");
}

export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: number): void {
  pillText(ctx, `Strokes: ${strokes}`, VIEW_W - 28, 22, "right");
}

export const holeLabel = (number: number, par: number): string => `Hole ${number} \u00b7 Par ${par}`;

/** Which hole is up, centred at the top. */
export function drawHoleLabel(ctx: CanvasRenderingContext2D, number: number, par: number): void {
  pillText(ctx, holeLabel(number, par), VIEW_W / 2, 22, "center");
}

/** The line under the holed banner saying what a click does. `nextHole` is null after the last hole. */
export const moveOnPrompt = (nextHole: number | null): string =>
  nextHole === null ? "Click to play again" : `Click for hole ${nextHole}`;

export function holedMessage(strokes: number): string {
  return strokes === 1 ? "Hole in one!" : `Holed in ${strokes}!`;
}

/** Centre banner after the ball drops. `t` is seconds since it dropped; `prompt` shows once a click will work. */
export function drawHoledBanner(ctx: CanvasRenderingContext2D, strokes: number, t: number, prompt: string | null): void {
  const appear = Math.min(1, Math.max(0, (t - 0.2) / 0.25));
  if (appear === 0) return;
  const pop = 0.9 + 0.1 * (1 - (1 - appear) ** 3);
  const w = 440;
  const h = 128;

  ctx.save();
  ctx.globalAlpha = appear;
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(pop, pop);

  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 6, -h / 2 + 8, w, h, 28);
  ctx.fill();
  ctx.fillStyle = PALETTE.banner;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 28);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 54px ${FONT}`;
  ctx.fillText(holedMessage(strokes), 0, prompt ? -14 : 0);
  if (prompt) {
    ctx.font = `700 18px ${FONT}`;
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText(prompt, 0, 36);
  }
  ctx.restore();
}
