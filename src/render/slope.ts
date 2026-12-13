import type { Slope } from "../core/slope";
import { type Vec, normalize } from "../core/vec";

/** Spacing between chevron rows (px) and how fast they drift downhill (px/s). */
const CHEVRON_GAP = 44;
const CHEVRON_DRIFT = 16;

function clipToSlope(ctx: CanvasRenderingContext2D, s: Slope, outline: readonly Vec[]): void {
  ctx.beginPath();
  outline.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.clip();
  ctx.beginPath();
  ctx.rect(s.x, s.y, s.w, s.h);
  ctx.clip();
}

/**
 * Static shading for a slope: a light-to-dark wash running downhill, a bright crest line on the
 * uphill edge and a shadowed foot on the downhill edge. Faces tilted away from the light (upper
 * left) end up a little darker overall, faces tilted towards it a little lighter.
 */
export function drawSlopeShading(ctx: CanvasRenderingContext2D, s: Slope, outline: readonly Vec[]): void {
  const d = normalize(s.dir);
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  // Half the rectangle's extent along the downhill direction.
  const reach = (Math.abs(d.x) * s.w + Math.abs(d.y) * s.h) / 2;
  const up = { x: cx - d.x * reach, y: cy - d.y * reach };
  const down = { x: cx + d.x * reach, y: cy + d.y * reach };

  ctx.save();
  clipToSlope(ctx, s, outline);

  const facingLight = -(d.x * -0.45 + d.y * -0.6); // > 0 when tilted away from the light
  ctx.fillStyle = facingLight > 0 ? `rgba(40, 80, 70, ${0.06 * facingLight})` : `rgba(255, 255, 255, ${0.1 * -facingLight})`;
  ctx.fillRect(s.x, s.y, s.w, s.h);

  const wash = ctx.createLinearGradient(up.x, up.y, down.x, down.y);
  wash.addColorStop(0, "rgba(255, 255, 255, 0.22)");
  wash.addColorStop(0.5, "rgba(255, 255, 255, 0)");
  wash.addColorStop(1, "rgba(40, 80, 70, 0.14)");
  ctx.fillStyle = wash;
  ctx.fillRect(s.x, s.y, s.w, s.h);

  // Edges square to the slope: crest (uphill) catches light, foot (downhill) sits in shade.
  const edges: [Vec, Vec, Vec][] = [
    [{ x: s.x, y: s.y }, { x: s.x + s.w, y: s.y }, { x: 0, y: -1 }],
    [{ x: s.x + s.w, y: s.y }, { x: s.x + s.w, y: s.y + s.h }, { x: 1, y: 0 }],
    [{ x: s.x, y: s.y + s.h }, { x: s.x + s.w, y: s.y + s.h }, { x: 0, y: 1 }],
    [{ x: s.x, y: s.y }, { x: s.x, y: s.y + s.h }, { x: -1, y: 0 }],
  ];
  ctx.lineWidth = 4;
  for (const [a, b, n] of edges) {
    const along = n.x * d.x + n.y * d.y;
    if (Math.abs(along) < 0.7) continue;
    ctx.strokeStyle = along < 0 ? "rgba(255, 255, 255, 0.55)" : "rgba(40, 80, 70, 0.22)";
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Soft side borders so the strip reads as one raised ramp.
  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  ctx.lineWidth = 2;
  ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
  ctx.restore();
}

/** Rows of chevrons pointing downhill, drifting slowly that way. `t` is seconds. */
export function drawSlopeArrows(ctx: CanvasRenderingContext2D, s: Slope, outline: readonly Vec[], t: number): void {
  const d = normalize(s.dir);
  const angle = Math.atan2(d.y, d.x) - Math.PI / 2; // local +y = downhill
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  const half = Math.hypot(s.w, s.h) / 2 + CHEVRON_GAP;
  const across = Math.abs(d.y) * s.w + Math.abs(d.x) * s.h; // width of the strip, square to the slope
  const columns = Math.max(1, Math.round(across / 90));
  const shift = (t * CHEVRON_DRIFT) % CHEVRON_GAP;

  ctx.save();
  clipToSlope(ctx, s, outline);
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let y = -half + shift; y < half; y += CHEVRON_GAP) {
    for (let c = 0; c < columns; c++) {
      const x = ((c + 0.5) / columns - 0.5) * across;
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 7);
      ctx.lineTo(x, y + 5);
      ctx.lineTo(x + 14, y - 7);
      ctx.stroke();
    }
  }
  ctx.restore();
}
