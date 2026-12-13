import { CUP_RADIUS } from "../core/cup";
import type { Vec } from "../core/vec";
import { PALETTE } from "./palette";
import { SHADOW_DIR } from "./walls";

const POLE_HEIGHT = 78;

/** The hole: a light rim, a deep inside, and the far inner wall catching the light (lower right). */
export function drawCupHole(ctx: CanvasRenderingContext2D, c: Vec): void {
  ctx.fillStyle = PALETTE.cupRim;
  ctx.beginPath();
  ctx.arc(c.x, c.y, CUP_RADIUS + 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(c.x, c.y, CUP_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.cupLit;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = PALETTE.cupDeep;
  ctx.beginPath();
  ctx.arc(c.x - 4, c.y - 5, CUP_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Pole with a lit and a shaded side, a little gold knob, and a four-facet pennant that ripples
 * gently with time `t` (seconds). Its shadow lies on the green, down-right like everything else.
 */
export function drawFlag(ctx: CanvasRenderingContext2D, c: Vec, t: number): void {
  const top = c.y - POLE_HEIGHT;
  const w1 = Math.sin(t * 2.6) * 1.6;
  const w2 = Math.sin(t * 2.6 - 0.9) * 3.2;

  // Pennant corners: A top, B upper middle, C tip, D lower middle, E bottom, F on the pole between A and E.
  const A = { x: c.x + 2, y: top + 2 };
  const B = { x: c.x + 24, y: top + 7 + w1 };
  const C = { x: c.x + 48, y: top + 15 + w2 };
  const D = { x: c.x + 24, y: top + 23 + w1 };
  const E = { x: c.x + 2, y: top + 28 };
  const F = { x: c.x + 2, y: top + 15 };

  // Shadow: each point at height (c.y - p.y) above the base lands that far (scaled) down-right of its foot.
  const k = 0.6;
  const ground = (p: Vec) => ({ x: p.x + SHADOW_DIR.x * (c.y - p.y) * k, y: c.y + SHADOW_DIR.y * (c.y - p.y) * k });
  ctx.fillStyle = PALETTE.shadow;
  ctx.strokeStyle = PALETTE.shadow;
  ctx.lineCap = "round";
  ctx.lineWidth = 4;
  const gTop = ground({ x: c.x, y: top });
  ctx.beginPath();
  ctx.moveTo(c.x, c.y);
  ctx.lineTo(gTop.x, gTop.y);
  ctx.stroke();
  ctx.beginPath();
  [A, B, C, D, E].map(ground).forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();

  // Pole: lit left half, shaded right half.
  ctx.fillStyle = PALETTE.pole;
  ctx.fillRect(c.x - 2, top, 2, POLE_HEIGHT);
  ctx.fillStyle = PALETTE.poleShade;
  ctx.fillRect(c.x, top, 2, POLE_HEIGHT);

  // Pennant facets, lightest nearest the light.
  const facets: [Vec, Vec, Vec][] = [[A, B, F], [F, B, C], [F, C, D], [F, D, E]];
  facets.forEach(([p, q, r], i) => {
    ctx.fillStyle = PALETTE.flagFacets[i];
    ctx.strokeStyle = PALETTE.flagFacets[i];
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.lineTo(r.x, r.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // Gold knob on top.
  ctx.fillStyle = PALETTE.finial;
  ctx.beginPath();
  ctx.arc(c.x, top - 2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff4cc";
  ctx.beginPath();
  ctx.arc(c.x - 1.3, top - 3.3, 1.5, 0, Math.PI * 2);
  ctx.fill();
}
