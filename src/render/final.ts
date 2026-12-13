import { CARD_HOLES, type Scorecard, roundSummary } from "../core/score";
import type { Vec } from "../core/vec";
import { VIEW_H, VIEW_W } from "../core/viewport";
import { FONT, PALETTE } from "./palette";
import { type CardLayout, cardLayout, drawScorecard } from "./scorecard";

export const COPYRIGHT = "© 2026 Tiny Moosh Games Inc.";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FinalLayout {
  card: CardLayout;
  /** Vertical centre passed to the scorecard. */
  cardCenterY: number;
  button: Box;
  /** Baseline-middle of the copyright line. */
  copyrightY: number;
}

const BUTTON_W = 240;
const BUTTON_H = 60;

/** The final screen: the card raised a little, the Play again button under it, the copyright line at the foot. */
export function finalLayout(holes = CARD_HOLES): FinalLayout {
  const cardCenterY = 318;
  const card = cardLayout(holes, false, cardCenterY);
  const button = { x: Math.round((VIEW_W - BUTTON_W) / 2), y: card.y + card.h + 36, w: BUTTON_W, h: BUTTON_H };
  return { card, cardCenterY, button, copyrightY: VIEW_H - 30 };
}

export const inBox = (p: Vec, b: Box): boolean => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

export interface FinalView {
  /** 0..1: fades the backdrop and pops everything in. */
  appear: number;
  /** The pointer is over the button. */
  hover: boolean;
  /** The button works (the short pause after the last putt is over). */
  ready: boolean;
}

/** Round over: dimmed green, the full card with the total, a Play again button, and the copyright line. */
export function drawFinalScreen(ctx: CanvasRenderingContext2D, card: Scorecard, view: FinalView): void {
  const k = Math.min(1, Math.max(0, view.appear));
  if (k === 0) return;
  const L = finalLayout(card.columns.length);

  ctx.save();
  ctx.globalAlpha = k;
  ctx.fillStyle = "rgba(60, 68, 112, 0.38)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();

  drawScorecard(ctx, card, {
    title: "Round complete!",
    subtitle: roundSummary(card),
    current: -1,
    prompt: null,
    appear: k,
    centerY: L.cardCenterY,
  });

  // Play again: a coral pill, darker under the pointer, faded until it works.
  const b = L.button;
  ctx.save();
  ctx.globalAlpha = k * (view.ready ? 1 : 0.55);
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.roundRect(b.x + 4, b.y + 6, b.w, b.h, b.h / 2);
  ctx.fill();
  ctx.fillStyle = view.hover && view.ready ? PALETTE.flagFacets[2] : PALETTE.flagFacets[1];
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, b.h / 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 26px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Play again", b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = k * 0.92;
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(COPYRIGHT, VIEW_W / 2, L.copyrightY);
  ctx.restore();
}
