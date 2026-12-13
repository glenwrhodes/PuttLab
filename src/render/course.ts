import type { Course } from "../core/course";
import type { Vec } from "../core/vec";
import { VIEW_H, VIEW_W } from "../core/viewport";
import { mix } from "./color";
import { drawCupHole } from "./cup";
import { type Facet, facetMesh } from "./facets";
import { PALETTE } from "./palette";
import { drawSand } from "./sand";
import { drawSlopeShading } from "./slope";
import { type WallPiece, drawWallShadows, drawWalls, wallPieces } from "./walls";

function tracePolygon(ctx: CanvasRenderingContext2D, poly: readonly Vec[]): void {
  ctx.beginPath();
  poly.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
}

/** Fill and hairline-stroke each facet in its own colour, so no seams show between triangles. */
function drawFacets(ctx: CanvasRenderingContext2D, facets: readonly Facet[], dark: string, light: string): void {
  ctx.lineWidth = 1;
  ctx.lineJoin = "round";
  for (const f of facets) {
    const color = mix(dark, light, f.shade);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(f.a.x, f.a.y);
    ctx.lineTo(f.b.x, f.b.y);
    ctx.lineTo(f.c.x, f.c.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

/**
 * Everything about a course that never moves, drawn once into two offscreen canvases at the
 * current pixel scale and blitted each frame: the ground (backdrop, grass, slopes, cup), then the
 * walls with their shadows. Anything animated on the ground (slope chevrons) goes in between.
 * Rebuilt only when the scale changes.
 */
export class CourseArt {
  readonly pieces: WallPiece[];
  private readonly backdrop: Facet[];
  private readonly grass: Facet[];
  private ground: HTMLCanvasElement | null = null;
  private walls: HTMLCanvasElement | null = null;
  private layerScale = 0;

  constructor(readonly course: Course, private readonly seed = 7) {
    this.pieces = wallPieces(course);
    this.backdrop = facetMesh({ x: 0, y: 0, w: VIEW_W, h: VIEW_H, cell: 110, seed: seed + 1, bump: 22, noise: 0.1 });
    const xs = course.outline.map((p) => p.x);
    const ys = course.outline.map((p) => p.y);
    const x0 = Math.min(...xs) - 10;
    const y0 = Math.min(...ys) - 10;
    this.grass = facetMesh({ x: x0, y: y0, w: Math.max(...xs) + 10 - x0, h: Math.max(...ys) + 10 - y0, cell: 58, seed, bump: 16 });
  }

  drawGround(ctx: CanvasRenderingContext2D, scale: number): void {
    if (!this.ground || this.layerScale !== scale) this.build(scale);
    blit(ctx, this.ground!);
  }

  drawWalls(ctx: CanvasRenderingContext2D, scale: number): void {
    if (!this.walls || this.layerScale !== scale) this.build(scale);
    blit(ctx, this.walls!);
  }

  private build(scale: number): void {
    const w = Math.round(VIEW_W * scale);
    const h = Math.round(VIEW_H * scale);
    const [ground, g] = makeLayer(w, h, scale);
    drawFacets(g, this.backdrop, PALETTE.backdropDark, PALETTE.backdropLight);
    g.save();
    tracePolygon(g, this.course.outline);
    g.clip();
    drawFacets(g, this.grass, PALETTE.grassDark, PALETTE.grassLight);
    g.restore();
    for (const s of this.course.slopes) drawSlopeShading(g, s, this.course.outline);
    this.course.sand.forEach((poly, i) => drawSand(g, poly, this.seed + 10 + i));
    drawCupHole(g, this.course.cup);

    const [walls, wctx] = makeLayer(w, h, scale);
    drawWallShadows(wctx, this.pieces, w, h, scale);
    drawWalls(wctx, this.pieces);

    this.ground = ground;
    this.walls = walls;
    this.layerScale = scale;
  }
}

function makeLayer(w: number, h: number, scale: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  return [c, ctx];
}

function blit(ctx: CanvasRenderingContext2D, layer: HTMLCanvasElement): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
}
