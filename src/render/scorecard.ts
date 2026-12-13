import { type Scorecard, toParLabel } from "../core/score";
import { VIEW_H, VIEW_W } from "../core/viewport";
import { FONT, PALETTE } from "./palette";

const PAD = 34;
const LABEL_W = 132;
const COL_W = 60;
const TOTAL_W = 96;
const TITLE_H = 72;
const ROW_H = 46;
const ROWS = ["Hole", "Par", "Strokes", "Score"] as const;

export interface CardLayout {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Top of the first row (the hole numbers). */
  gridTop: number;
  /** Centre x of each hole column, then of the Total column last. */
  colX: number[];
}

/** Where the card and its columns go, centred across the view and on `centerY`. Taller when there's a prompt line under the grid. */
export function cardLayout(holes: number, hasPrompt: boolean, centerY = VIEW_H / 2): CardLayout {
  const w = PAD * 2 + LABEL_W + holes * COL_W + TOTAL_W;
  const h = TITLE_H + ROWS.length * ROW_H + (hasPrompt ? 64 : PAD);
  const x = Math.round((VIEW_W - w) / 2);
  const y = Math.round(centerY - h / 2);
  const colX = Array.from({ length: holes }, (_, i) => x + PAD + LABEL_W + i * COL_W + COL_W / 2);
  colX.push(x + PAD + LABEL_W + holes * COL_W + TOTAL_W / 2);
  return { x, y, w, h, gridTop: y + TITLE_H, colX };
}

export interface CardView {
  /** Big line at the top: "Holed in 2!" after a hole, "Scorecard" when shown with Tab. */
  title: string;
  /** 0-based column to highlight (the hole being played), or -1. */
  current: number;
  /** Line under the grid saying what a click does, or null. */
  prompt: string | null;
  /** 0..1: fades and pops the card in. */
  appear: number;
  /** Smaller line at the right of the title row (the round total on the final screen). */
  subtitle?: string;
  /** Vertical centre of the card; defaults to the middle of the view. */
  centerY?: number;
}

const UNDER = "#c9f1df";
const OVER = "#ffd9cf";
const HEADER = "#dff5e6";
const CURRENT = "rgba(255, 217, 122, 0.30)";
const LINE = "rgba(61, 90, 84, 0.10)";
/** Opaque, unlike the banner: the hole's blocks and chevrons mustn't show through the grid. */
const PANEL = "#fbfdfc";

/** Rounded tint behind a score: mint under par, peach over, nothing for level. */
function scoreChip(ctx: CanvasRenderingContext2D, cx: number, cy: number, toPar: number, w: number): void {
  if (toPar === 0) return;
  ctx.fillStyle = toPar < 0 ? UNDER : OVER;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - 16, w, 32, 16);
  ctx.fill();
}

/** The scorecard panel: hole numbers, par, strokes and score against par, plus totals. */
export function drawScorecard(ctx: CanvasRenderingContext2D, card: Scorecard, view: CardView): void {
  if (view.appear <= 0) return;
  const L = cardLayout(card.columns.length, view.prompt !== null, view.centerY);
  const k = Math.min(1, view.appear);
  const pop = 0.92 + 0.08 * (1 - (1 - k) ** 3);

  ctx.save();
  ctx.globalAlpha = k;
  const cy = L.y + L.h / 2;
  ctx.translate(VIEW_W / 2, cy);
  ctx.scale(pop, pop);
  ctx.translate(-VIEW_W / 2, -cy);

  // Panel with a soft drop shadow.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.roundRect(L.x + 6, L.y + 8, L.w, L.h, 28);
  ctx.fill();
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.roundRect(L.x, L.y, L.w, L.h, 28);
  ctx.fill();

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(view.title, L.x + PAD, L.y + TITLE_H / 2 + 2);
  if (view.subtitle) {
    ctx.textAlign = "right";
    ctx.font = `800 22px ${FONT}`;
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText(view.subtitle, L.x + L.w - PAD, L.y + TITLE_H / 2 + 4);
    ctx.textAlign = "left";
  }

  const gridLeft = L.x + PAD - 12;
  const gridRight = L.x + L.w - PAD + 12;
  const rowY = (r: number) => L.gridTop + r * ROW_H + ROW_H / 2;

  // Hole-number band, current-hole highlight, and the Total column's tint.
  ctx.fillStyle = HEADER;
  ctx.beginPath();
  ctx.roundRect(gridLeft, L.gridTop, gridRight - gridLeft, ROW_H, 14);
  ctx.fill();
  const totalX = L.colX[L.colX.length - 1];
  ctx.fillStyle = "rgba(223, 245, 230, 0.55)";
  ctx.beginPath();
  ctx.roundRect(totalX - TOTAL_W / 2 + 4, L.gridTop, TOTAL_W - 8, ROWS.length * ROW_H, 14);
  ctx.fill();
  if (view.current >= 0 && view.current < card.columns.length) {
    ctx.fillStyle = CURRENT;
    ctx.beginPath();
    ctx.roundRect(L.colX[view.current] - COL_W / 2 + 4, L.gridTop, COL_W - 8, ROWS.length * ROW_H, 14);
    ctx.fill();
  }
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  for (let r = 2; r < ROWS.length; r++) {
    const y = L.gridTop + r * ROW_H;
    ctx.beginPath();
    ctx.moveTo(gridLeft + 8, y);
    ctx.lineTo(gridRight - 8, y);
    ctx.stroke();
  }

  // Row labels.
  ROWS.forEach((label, r) => {
    ctx.textAlign = "left";
    ctx.font = `${r === 0 ? 800 : 700} 18px ${FONT}`;
    ctx.fillStyle = r === 0 ? PALETTE.ink : PALETTE.inkMuted;
    ctx.fillText(label, L.x + PAD, rowY(r) + 1);
  });

  // One column per hole.
  ctx.textAlign = "center";
  card.columns.forEach((c, i) => {
    const x = L.colX[i];
    const exists = c.par !== null;
    ctx.font = `800 20px ${FONT}`;
    ctx.fillStyle = exists ? PALETTE.ink : PALETTE.inkMuted;
    ctx.fillText(String(c.number), x, rowY(0) + 1);
    ctx.fillStyle = exists ? PALETTE.ink : "rgba(111, 139, 132, 0.45)";
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(exists ? String(c.par) : "–", x, rowY(1) + 1);
    if (c.strokes !== null && c.toPar !== null) {
      ctx.font = `800 22px ${FONT}`;
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(String(c.strokes), x, rowY(2) + 1);
      scoreChip(ctx, x, rowY(3), c.toPar, 44);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = `800 18px ${FONT}`;
      ctx.fillText(toParLabel(c.toPar), x, rowY(3) + 1);
    }
  });

  // Totals.
  ctx.font = `800 18px ${FONT}`;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText("Total", totalX, rowY(0) + 1);
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(String(card.par), totalX, rowY(1) + 1);
  if (card.played > 0) {
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(String(card.strokes), totalX, rowY(2) + 1);
    scoreChip(ctx, totalX, rowY(3), card.toPar, 64);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText(toParLabel(card.toPar), totalX, rowY(3) + 1);
  }

  if (view.prompt) {
    ctx.font = `700 18px ${FONT}`;
    ctx.fillStyle = PALETTE.inkMuted;
    ctx.fillText(view.prompt, L.x + L.w / 2, L.gridTop + ROWS.length * ROW_H + 34);
  }
  ctx.restore();
}
