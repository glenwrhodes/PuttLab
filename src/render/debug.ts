import { CAPTURE_SPEED, CUP_RADIUS } from "../core/cup";
import { WALL_THICKNESS } from "../core/course";
import { BALL_RADIUS, isMoving, resistanceAt } from "../core/physics";
import { slopeAccelAt } from "../core/slope";
import { SAND_DRAG, SAND_FRICTION, inSand } from "../core/terrain";
import { type Vec, len, normalize } from "../core/vec";
import { VIEW_H, VIEW_W } from "../core/viewport";
import type { Play } from "../game/play";
import { mix } from "./color";
import { drawPanel } from "./hud";
import { FONT } from "./palette";

/** Saturated colours, deliberately unlike the pastel art, so nothing reads as part of the course. */
export const DEBUG = {
  wall: "rgba(236, 72, 153, 0.30)",
  wallLine: "rgba(219, 39, 119, 0.85)",
  wallHit: "#db2777",
  slope: "#2563eb",
  sand: "#ea580c",
  cup: "#7c3aed",
  velocity: "#ffffff",
  resistance: "#dc2626",
  trailSlow: "#3b82f6",
  trailFast: "#f43f5e",
  text: "#1f2937",
} as const;

/** Arrow lengths: px of arrow per px/s of speed, and per px/s² of push or resistance. */
const VELOCITY_SCALE = 0.15;
const FORCE_SCALE = 0.1;
const MAX_FORCE_ARROW = 140;
/** Trail colour reaches full "fast" at this speed (px/s). */
const TRAIL_FAST = 700;
/** Time between the trail's tick dots (s): bunched dots mean the ball is slowing. */
const TICK = 0.1;
/** How long a wall stays lit after the ball bounces off it (s). */
const HIT_GLOW = 0.6;

function arrow(ctx: CanvasRenderingContext2D, from: Vec, v: Vec, color: string, width = 3): void {
  const l = len(v);
  if (l < 2) return;
  const to = { x: from.x + v.x, y: from.y + v.y };
  const d = normalize(v);
  const head = Math.min(10, l * 0.45);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x - d.x * head * 0.6, to.y - d.y * head * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(to.x - d.x * head - d.y * head * 0.55, to.y - d.y * head + d.x * head * 0.55);
  ctx.lineTo(to.x - d.x * head + d.y * head * 0.55, to.y - d.y * head - d.x * head * 0.55);
  ctx.closePath();
  ctx.fill();
}

/** An arrow out of the ball: it starts at the ball's edge so even a short one stays visible. */
function ballArrow(ctx: CanvasRenderingContext2D, ball: Vec, v: Vec, color: string): void {
  const d = normalize(v);
  const from = { x: ball.x + d.x * (BALL_RADIUS + 2), y: ball.y + d.y * (BALL_RADIUS + 2) };
  arrow(ctx, from, v, color, 4);
}

/** Force arrow from the ball, length capped at MAX_FORCE_ARROW. */
function forceArrow(ctx: CanvasRenderingContext2D, ball: Vec, f: Vec, color: string): void {
  const shown = Math.min(len(f) * FORCE_SCALE, MAX_FORCE_ARROW);
  const d = normalize(f);
  ballArrow(ctx, ball, { x: d.x * shown, y: d.y * shown }, color);
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, align: CanvasTextAlign = "left"): void {
  ctx.font = `800 13px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  const w = ctx.measureText(text).width;
  const left = align === "left" ? x : align === "right" ? x - w : x - w / 2;
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.beginPath();
  ctx.roundRect(left - 6, y - 10, w + 12, 20, 6);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 1);
}

/** Wall footprints exactly where the physics has them (the raised tops are drawn 10 px higher). */
function drawWalls(ctx: CanvasRenderingContext2D, play: Play): void {
  ctx.lineCap = "round";
  play.walls.forEach((w, i) => {
    const glow = Math.max(0, 1 - play.trace.sinceHit(i) / HIT_GLOW);
    ctx.strokeStyle = glow > 0 ? mix("#f9a8d4", DEBUG.wallHit, glow) : DEBUG.wall;
    ctx.globalAlpha = glow > 0 ? 0.35 + 0.6 * glow : 1;
    ctx.lineWidth = WALL_THICKNESS;
    ctx.beginPath();
    ctx.moveTo(w.a.x, w.a.y);
    ctx.lineTo(w.b.x, w.b.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = DEBUG.wallLine;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(w.a.x, w.a.y);
    ctx.lineTo(w.b.x, w.b.y);
    ctx.stroke();
    ctx.setLineDash([]);
  });
}

function drawTerrain(ctx: CanvasRenderingContext2D, play: Play): void {
  const c = play.course;
  for (const s of c.slopes) {
    const d = normalize(s.dir);
    const push = { x: d.x * s.strength * FORCE_SCALE, y: d.y * s.strength * FORCE_SCALE };
    ctx.save();
    ctx.beginPath();
    ctx.rect(s.x, s.y, s.w, s.h);
    ctx.clip();
    // One line of arrows down the middle of the strip, between the art's chevron columns.
    const across = { x: -d.y, y: d.x };
    const width = Math.abs(across.x) * s.w + Math.abs(across.y) * s.h;
    const lines = Math.max(1, Math.round(width / 170));
    const reach = Math.hypot(s.w, s.h) / 2;
    for (let j = 0; j < lines; j++) {
      const off = ((j + 0.5) / lines - 0.5) * width;
      for (let k = -reach; k <= reach; k += 64) {
        const x = s.x + s.w / 2 + across.x * off + d.x * k;
        const y = s.y + s.h / 2 + across.y * off + d.y * k;
        arrow(ctx, { x: x - push.x / 2, y: y - push.y / 2 }, push, "rgba(37, 99, 235, 0.7)", 3);
      }
    }
    ctx.restore();
    ctx.strokeStyle = DEBUG.slope;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(s.x, s.y, s.w, s.h);
    ctx.setLineDash([]);
    label(ctx, `SLOPE ${s.strength} px/s²`, s.x + s.w / 2, Math.max(s.y, 108) + 22, DEBUG.slope, "center");
  }

  for (const poly of c.sand) {
    ctx.strokeStyle = DEBUG.sand;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    poly.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    const top = poly.reduce((a, b) => (b.y < a.y ? b : a));
    const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
    label(ctx, `SAND  roll ${SAND_FRICTION} · drag ${SAND_DRAG}`, cx, top.y - 14, DEBUG.sand, "center");
  }

  ctx.strokeStyle = DEBUG.cup;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(c.cup.x, c.cup.y, CUP_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  label(ctx, `drops under ${CAPTURE_SPEED} px/s`, c.cup.x, c.cup.y + CUP_RADIUS + 18, DEBUG.cup, "center");
}

/** The shot so far: coloured by speed (blue slow, red fast), with a dot every TICK seconds. */
function drawTrail(ctx: CanvasRenderingContext2D, play: Play): void {
  const pts = play.trace.points;
  if (pts.length < 2) return;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (let i = 1; i < pts.length; i++) {
    ctx.strokeStyle = mix(DEBUG.trailSlow, DEBUG.trailFast, pts[i].speed / TRAIL_FAST);
    ctx.beginPath();
    ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
    ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "rgba(31, 41, 55, 0.7)";
  ctx.lineWidth = 1.5;
  let nextTick = 0;
  for (const p of pts) {
    if (p.t + 1e-9 < nextTick) continue;
    nextTick += TICK;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/** What is acting on the ball right now: its velocity, the slope's push, and the surface's resistance. */
function drawBallForces(ctx: CanvasRenderingContext2D, play: Play): void {
  if (play.holed) return;
  const b = play.ball;
  const g = slopeAccelAt(b.pos, play.course.slopes);
  if (len(g) > 0) forceArrow(ctx, b.pos, g, DEBUG.slope);
  if (!isMoving(b)) return;
  const speed = len(b.vel);
  const { roll, drag } = resistanceAt(b.pos, play.course);
  const d = normalize(b.vel);
  const r = roll + drag * speed;
  forceArrow(ctx, b.pos, { x: -d.x * r, y: -d.y * r }, DEBUG.resistance);
  ballArrow(ctx, b.pos, { x: b.vel.x * VELOCITY_SCALE, y: b.vel.y * VELOCITY_SCALE }, DEBUG.velocity);
}

/**
 * Read-out strip in the empty band under the course (right of where the power meter appears),
 * plus a legend for the arrows and the trail.
 */
function drawPanelReadout(ctx: CanvasRenderingContext2D, play: Play): void {
  const b = play.ball;
  const moving = isMoving(b) && !play.holed;
  const speed = moving ? len(b.vel) : 0;
  const sand = inSand(b.pos, play.course);
  const { roll, drag } = resistanceAt(b.pos, play.course);
  const g = len(slopeAccelAt(b.pos, play.course.slopes));
  const state = play.holed ? "in the cup" : moving ? "rolling" : "at rest";

  // Two rows of three columns.
  const cells: [string, string][] = [
    ["state", state],
    ["speed", `${speed.toFixed(0)} px/s`],
    ["slowing", moving ? `${(roll + drag * speed).toFixed(0)} px/s²` : "-"],
    ["surface", `${sand ? "sand" : "grass"}  ${roll} / ${drag}`],
    ["slope push", g > 0 ? `${g.toFixed(0)} px/s²` : "-"],
    ["shot", `${play.trace.time.toFixed(1)} s · ${play.bounces} bounce${play.bounces === 1 ? "" : "s"}`],
  ];
  const x = 344;
  const w = VIEW_W - 24 - x;
  const h = 64;
  const y = VIEW_H - h - 10;
  const colW = 205;
  drawPanel(ctx, x, y, w, h, 16);
  ctx.textBaseline = "middle";
  cells.forEach(([k, v], i) => {
    const cx = x + 16 + (i % 3) * colW;
    const cy = y + 20 + Math.floor(i / 3) * 24;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillStyle = "#6b7280";
    ctx.fillText(k, cx, cy);
    ctx.font = `800 14px ${FONT}`;
    ctx.fillStyle = DEBUG.text;
    ctx.fillText(v, cx + 74, cy);
  });

  // Legend, in a column at the right: swatches for the arrows and the trail's speed colours.
  const legendX = x + w - 250;
  ctx.fillStyle = "rgba(107, 114, 128, 0.25)";
  ctx.fillRect(legendX - 12, y + 10, 1, h - 20);
  const row1 = y + 20;
  const row2 = y + 44;
  const item = (lx: number, ly: number, fill: string | CanvasGradient, text: string) => {
    ctx.fillStyle = fill;
    ctx.strokeStyle = "rgba(31, 41, 55, 0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(lx, ly - 5, 18, 10, 3);
    ctx.fill();
    ctx.stroke();
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillStyle = DEBUG.text;
    ctx.fillText(text, lx + 24, ly);
  };
  const trail = ctx.createLinearGradient(legendX + 92, 0, legendX + 110, 0);
  trail.addColorStop(0, DEBUG.trailSlow);
  trail.addColorStop(1, DEBUG.trailFast);
  item(legendX, row1, DEBUG.velocity, "velocity");
  item(legendX + 92, row1, DEBUG.slope, "slope push");
  item(legendX, row2, DEBUG.resistance, "slowing");
  item(legendX + 92, row2, trail, "trail slow→fast");
}

/** Everything the physics is doing, over the game. Drawn after the ball and flag, under the HUD pills. */
export function drawDebug(ctx: CanvasRenderingContext2D, play: Play): void {
  drawWalls(ctx, play);
  drawTerrain(ctx, play);
  drawTrail(ctx, play);
  drawBallForces(ctx, play);
  drawPanelReadout(ctx, play);
  // Bottom-left: clear of the HUD pills along the top and the readout panel bottom-right.
  label(ctx, "DEBUG VIEW  ·  D to hide", 34, VIEW_H - 30, DEBUG.text);
}
