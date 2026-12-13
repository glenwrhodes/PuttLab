import { BALL_RADIUS } from "../core/physics";
import type { Aim } from "../core/shot";
import type { Vec } from "../core/vec";
import { VIEW_H } from "../core/viewport";
import { drawPanel } from "./hud";
import { FONT, PALETTE } from "./palette";

/** Faint line from the ball to the finger, plus a dotted line showing where the shot goes. */
export function drawAim(ctx: CanvasRenderingContext2D, ball: Vec, pull: Vec, aim: Aim | null): void {
  ctx.strokeStyle = PALETTE.pull;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(ball.x, ball.y);
  ctx.lineTo(pull.x, pull.y);
  ctx.stroke();

  if (!aim) return;
  const length = 50 + aim.power * 280;
  ctx.fillStyle = PALETTE.aim;
  for (let d = BALL_RADIUS + 14; d <= length; d += 18) {
    const t = d / length;
    ctx.globalAlpha = 1 - t * 0.75;
    ctx.beginPath();
    ctx.arc(ball.x + aim.dir.x * d, ball.y + aim.dir.y * d, 4.5 - t * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Power meter in the bottom-left corner while aiming. */
export function drawPowerMeter(ctx: CanvasRenderingContext2D, power: number): void {
  const x = 46;
  const y = VIEW_H - 48;
  const w = 260;
  const h = 18;

  drawPanel(ctx, x - 18, y - 34, w + 36, h + 48, 20);
  ctx.font = `800 16px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText("POWER", x, y - 6);

  ctx.fillStyle = PALETTE.meterTrack;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();

  if (power <= 0) return;
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, PALETTE.powerLow);
  grad.addColorStop(0.55, PALETTE.powerMid);
  grad.addColorStop(1, PALETTE.powerHigh);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(h, w * power), h, h / 2);
  ctx.fill();
}
