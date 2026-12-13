import type { Course } from "../core/course";
import type { Vec } from "../core/vec";
import { VIEW_H, VIEW_W } from "../core/viewport";
import { mix } from "./color";
import { drawCupHole } from "./cup";
import { type Facet, facetMesh } from "./facets";
import { PALETTE } from "./palette";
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
 * Everything about a course that never moves, drawn once into an offscreen canvas at the
 * current pixel scale and blitted each frame. Rebuilt only when the scale changes.
 */
export class CourseArt {
  readonly pieces: WallPiece[];
  private readonly backdrop: Facet[];
  private readonly grass: Facet[];
  private layer: HTMLCanvasElement | null = null;
  private layerScale = 0;

  constructor(readonly course: Course, seed = 7) {
    this.pieces = wallPieces(course);
    this.backdrop = facetMesh({ x: 0, y: 0, w: VIEW_W, h: VIEW_H, cell: 110, seed: seed + 1, bump: 22, noise: 0.1 });
    const xs = course.outline.map((p) => p.x);
    const ys = course.outline.map((p) => p.y);
    const x0 = Math.min(...xs) - 10;
    const y0 = Math.min(...ys) - 10;
    this.grass = facetMesh({ x: x0, y: y0, w: Math.max(...xs) + 10 - x0, h: Math.max(...ys) + 10 - y0, cell: 58, seed, bump: 16 });
  }

  draw(ctx: CanvasRenderingContext2D, scale: number): void {
    if (!this.layer || this.layerScale !== scale) this.build(scale);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.layer!, 0, 0);
    ctx.restore();
  }

  private build(scale: number): void {
    const w = Math.round(VIEW_W * scale);
    const h = Math.round(VIEW_H * scale);
    const layer = document.createElement("canvas");
    layer.width = w;
    layer.height = h;
    const ctx = layer.getContext("2d")!;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    drawFacets(ctx, this.backdrop, PALETTE.backdropDark, PALETTE.backdropLight);

    ctx.save();
    tracePolygon(ctx, this.course.outline);
    ctx.clip();
    drawFacets(ctx, this.grass, PALETTE.grassDark, PALETTE.grassLight);
    ctx.restore();

    drawCupHole(ctx, this.course.cup);
    drawWallShadows(ctx, this.pieces, w, h, scale);
    drawWalls(ctx, this.pieces);

    this.layer = layer;
    this.layerScale = scale;
  }
}
