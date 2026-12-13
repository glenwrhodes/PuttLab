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

/** Text in a pill. `align` says which side of the pill sits at `x`. */
function pillText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, align: "left" | "right"): void {
  ctx.font = `800 24px ${FONT}`;
  const w = ctx.measureText(text).width + 36;
  const left = align === "left" ? x : x - w;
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

export function holedMessage(strokes: number): string {
  return strokes === 1 ? "Hole in one!" : `Holed in ${strokes}!`;
}

/** Centre banner after the ball drops. `t` is seconds since it dropped. */
export function drawHoledBanner(ctx: CanvasRenderingContext2D, strokes: number, t: number, canRestart: boolean): void {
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
  ctx.fillText(holedMessage(strokes), 0, canRestart ? -14 : 0);
  if (canRestart) {
    ctx.font = `700 18px ${FONT}`;
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText("Click to play again", 0, 36);
  }
  ctx.restore();
}
