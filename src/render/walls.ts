import { type Course, WALL_THICKNESS } from "../core/course";
import { closestPointOnSegment } from "../core/geometry";
import { BALL_RADIUS, CONTACT_DIST } from "../core/physics";
import { type Vec, dist } from "../core/vec";
import { mix } from "./color";
import { PALETTE } from "./palette";

/**
 * Walls are drawn as raised solids seen from slightly south of overhead: the footprint (where
 * physics puts the wall) is the bottom of the side face, and the top face sits WALL_HEIGHT px
 * higher on screen. Light comes from the upper left, so the visible south faces are in shade.
 */
export const WALL_HEIGHT = 10;
/** Ground shadow offset per px of height (down-right, away from the light). */
export const SHADOW_DIR = { x: 0.5, y: 0.7 };

export type WallPiece = { kind: "segment"; a: Vec; b: Vec } | { kind: "block"; poly: Vec[] };

/** Each outline edge is its own piece (so it can be redrawn in front of the ball); each block is one piece. */
export function wallPieces(course: Course): WallPiece[] {
  const o = course.outline;
  return [
    ...o.map((a, i): WallPiece => ({ kind: "segment", a, b: o[(i + 1) % o.length] })),
    ...course.blocks.map((poly): WallPiece => ({ kind: "block", poly })),
  ];
}

function trace(ctx: CanvasRenderingContext2D, piece: WallPiece, dx: number, dy: number): void {
  if (piece.kind === "segment") {
    ctx.moveTo(piece.a.x + dx, piece.a.y + dy);
    ctx.lineTo(piece.b.x + dx, piece.b.y + dy);
  } else {
    piece.poly.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x + dx, p.y + dy) : ctx.lineTo(p.x + dx, p.y + dy)));
    ctx.closePath();
  }
}

/** Fill (for blocks) and stroke (the wall thickness, round joins/caps match the physics' rounded corners). */
function paint(ctx: CanvasRenderingContext2D, piece: WallPiece, dx: number, dy: number, color: string, width = WALL_THICKNESS): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  trace(ctx, piece, dx, dy);
  if (piece.kind === "block") ctx.fill();
  ctx.stroke();
}

/** Side faces for every piece first, then every top, so neighbouring pieces join cleanly. */
export function drawWalls(ctx: CanvasRenderingContext2D, pieces: readonly WallPiece[]): void {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const piece of pieces) {
    for (let k = 0; k < WALL_HEIGHT; k++) {
      paint(ctx, piece, 0, -k, mix(PALETTE.wallSideDark, PALETTE.wallSideLight, k / WALL_HEIGHT));
    }
  }
  const h = -WALL_HEIGHT;
  for (const piece of pieces) paint(ctx, piece, 0, h, PALETTE.wallRim);
  for (const piece of pieces) paint(ctx, piece, 0, h, PALETTE.wallTop, WALL_THICKNESS - 3);
  // One lit low-poly facet on each block top: the triangle nearest the light catches a little more of it.
  // Clipped to the block, so on a concave block (a U, an L) it can't spill across the open part.
  for (const piece of pieces) {
    if (piece.kind !== "block" || piece.poly.length < 3) continue;
    const [p0, p1] = piece.poly;
    const pl = piece.poly[piece.poly.length - 1];
    ctx.save();
    ctx.beginPath();
    trace(ctx, piece, 0, h);
    ctx.clip();
    ctx.fillStyle = PALETTE.wallTopLit;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y + h);
    ctx.lineTo(p1.x, p1.y + h);
    ctx.lineTo(pl.x, pl.y + h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Soft shadows cast down-right by every piece. Silhouettes go onto a scratch canvas at full
 * strength (so overlaps don't double up), then onto the target blurred and translucent.
 */
export function drawWallShadows(ctx: CanvasRenderingContext2D, pieces: readonly WallPiece[], pixelW: number, pixelH: number, scale: number): void {
  const scratch = document.createElement("canvas");
  scratch.width = pixelW;
  scratch.height = pixelH;
  const s = scratch.getContext("2d")!;
  s.setTransform(scale, 0, 0, scale, 0, 0);
  s.lineJoin = "round";
  s.lineCap = "round";
  for (let k = 0; k <= WALL_HEIGHT; k += 2) {
    for (const piece of pieces) paint(s, piece, SHADOW_DIR.x * k, SHADOW_DIR.y * k, PALETTE.shadowTint);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 0.24;
  ctx.filter = `blur(${Math.round(4 * scale)}px)`;
  ctx.drawImage(scratch, 0, 0);
  ctx.restore();
}

/** Pieces whose footprint is just south of the ball: their raised faces should cover it. */
export function piecesInFront(pieces: readonly WallPiece[], ball: Vec): WallPiece[] {
  const reach = CONTACT_DIST + WALL_HEIGHT + 4;
  const inFront = (a: Vec, b: Vec) => {
    const q = closestPointOnSegment(ball, a, b);
    return dist(q, ball) < reach && q.y > ball.y + 0.5;
  };
  return pieces.filter((p) =>
    p.kind === "segment" ? inFront(p.a, p.b) : p.poly.some((a, i) => inFront(a, p.poly[(i + 1) % p.poly.length])),
  );
}

/** Redraw the walls in front of the ball over it, clipped to the ball's area. Call right after drawing the ball. */
export function drawOccluders(ctx: CanvasRenderingContext2D, pieces: readonly WallPiece[], ball: Vec): void {
  const front = piecesInFront(pieces, ball);
  if (front.length === 0) return;
  // Wide enough to cover the ball's soft shadow too (it reaches ~17 px right and ~16 px below the centre).
  const r = BALL_RADIUS + 10;
  ctx.save();
  ctx.beginPath();
  ctx.rect(ball.x - r, ball.y - r, r * 2, r * 2 + 4);
  ctx.clip();
  drawWalls(ctx, front);
  ctx.restore();
}
