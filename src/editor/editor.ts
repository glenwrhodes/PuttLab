import { type Problem, type ProblemSubject, holeProblems } from "../core/checkHole";
import { closestPointOnSegment, pointInPolygon } from "../core/geometry";
import type { Hole } from "../core/holes";
import type { Slope } from "../core/slope";
import { type Vec, dist } from "../core/vec";
import { VIEW_H, VIEW_W } from "../core/viewport";

/** Editor grid spacing (px). Everything you drag snaps to it. */
export const GRID = 20;
/** How close (px) a press must land to the tee's or cup's centre to pick it up. */
export const HANDLE_RADIUS = 28;
/** How close (px) a press must land to an outline corner to pick it up. */
export const CORNER_RADIUS = 16;
/** How close (px) a double-click must land to an outline edge to add a corner there. */
export const EDGE_REACH = 14;
/** The green never has fewer corners than this. */
export const MIN_CORNERS = 3;
/** Smallest block you can draw (px, each side): one grid step, as thin as a wall. */
export const MIN_BLOCK = GRID;
/** Smallest sand trap you can draw (px, each side): two grid steps, so its cut corners still read. */
export const MIN_SAND = GRID * 2;
/** Smallest slope you can draw (px, each side): room for at least one chevron. */
export const MIN_SLOPE = GRID * 2;
/** A new slope tilts downhill towards the bottom of the screen this hard (px/s²), like hole 1's strip. */
export const DEFAULT_SLOPE_STRENGTH = 240;
/** [ and ] change a slope's strength by this much, between these limits (px/s²). */
export const SLOPE_STEP = 40;
export const MIN_SLOPE_STRENGTH = 80;
export const MAX_SLOPE_STRENGTH = 480;
/** Par stays in checkHole's range. */
export const MIN_PAR = 1;
export const MAX_PAR = 9;

/** Something you can drag: the tee, the cup, or outline corner number N. */
export type HandleId = "tee" | "cup" | `corner-${number}`;

/** What dragging on open green draws. */
export type Tool = "block" | "sand" | "slope";

/** A block, sand trap or slope on the hole, by index into hole.blocks, hole.sand or hole.slopes. */
export interface ItemRef {
  kind: Tool;
  index: number;
}

export const sameItem = (a: ItemRef | null, b: ItemRef | null): boolean =>
  a !== null && b !== null && a.kind === b.kind && a.index === b.index;

export const cornerHandle = (i: number): HandleId => `corner-${i}`;
/** The outline index of a corner handle, or null for the tee and cup. */
export const cornerIndex = (id: HandleId): number | null => (id.startsWith("corner-") ? Number(id.slice(7)) : null);

export const snap = (v: number): number => Math.round(v / GRID) * GRID;

/** Snap a point to the grid, kept at least one grid step inside the view. */
export function snapPoint(p: Vec): Vec {
  return {
    x: Math.min(VIEW_W - GRID, Math.max(GRID, snap(p.x))),
    y: Math.min(VIEW_H - GRID, Math.max(GRID, snap(p.y))),
  };
}

/** The rectangle spanned by two corners, as [left, top, right, bottom]. */
const span = (a: Vec, b: Vec): [number, number, number, number] => [
  Math.min(a.x, b.x),
  Math.min(a.y, b.y),
  Math.max(a.x, b.x),
  Math.max(a.y, b.y),
];

/** A rectangular block between two corners, clockwise from the top left. */
export function rectBlock(a: Vec, b: Vec): Vec[] {
  const [x0, y0, x1, y1] = span(a, b);
  return [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
}

/** A sand trap filling the rectangle between two corners: an octagon, its corners cut by a quarter of the short side. */
export function rectSand(a: Vec, b: Vec): Vec[] {
  const [x0, y0, x1, y1] = span(a, b);
  const c = Math.round(Math.min(x1 - x0, y1 - y0) / 4);
  return [
    { x: x0 + c, y: y0 },
    { x: x1 - c, y: y0 },
    { x: x1, y: y0 + c },
    { x: x1, y: y1 - c },
    { x: x1 - c, y: y1 },
    { x: x0 + c, y: y1 },
    { x: x0, y: y1 - c },
    { x: x0, y: y0 + c },
  ];
}

/** True when the rectangle between two corners is big enough to be a shape of this kind. */
export function bigEnough(tool: Tool, a: Vec, b: Vec): boolean {
  const min = tool === "block" ? MIN_BLOCK : tool === "sand" ? MIN_SAND : MIN_SLOPE;
  return Math.abs(b.x - a.x) >= min && Math.abs(b.y - a.y) >= min;
}

/** The polygon a draw from `a` to `b` would make with this tool (a slope's is its rectangle). */
export const shapeFor = (tool: Tool, a: Vec, b: Vec): Vec[] => (tool === "sand" ? rectSand(a, b) : rectBlock(a, b));

/** A new slope over the rectangle between two corners, tilting downhill towards the bottom of the screen. */
export function rectSlope(a: Vec, b: Vec): Slope {
  const [x0, y0, x1, y1] = span(a, b);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, dir: { x: 0, y: 1 }, strength: DEFAULT_SLOPE_STRENGTH };
}

/** A slope's rectangle as corners, for hit-testing and outlines. */
export const slopePoly = (s: Slope): Vec[] => rectBlock({ x: s.x, y: s.y }, { x: s.x + s.w, y: s.y + s.h });

/** `?edit=1` opens the editor straight away. */
export const editFromQuery = (search: string): boolean => new URLSearchParams(search).get("edit") === "1";

/** A deep copy, so editing never touches the built-in holes. */
const cloneHole = (h: Hole): Hole => JSON.parse(JSON.stringify(h)) as Hole;

/**
 * Edits one hole: drag the tee, the cup and the outline's corners; add and remove corners; draw,
 * move and delete blocks and sand traps. Everything snaps to the grid. No DOM. Every change replaces
 * `hole` with a new object, so anything caching art (or problems) for the old one can tell it is stale.
 */
export class Editor {
  hole: Hole;
  /** What dragging on open green draws. */
  tool: Tool = "block";
  /** The handle being dragged, or null. */
  dragging: HandleId | null = null;
  /** The handle under the pointer when nothing is being dragged, for highlighting. */
  hover: HandleId | null = null;
  /** The block or trap under the pointer when nothing is being dragged. */
  hoverItem: ItemRef | null = null;
  /** The block or trap last pressed on: Delete removes it. */
  selected: ItemRef | null = null;
  /** A shape being drawn: where the drag started and where it is now (both snapped). */
  drawing: { from: Vec; to: Vec } | null = null;
  /** A block or trap being moved: where it was pressed and its corners before the move. */
  private moving: { item: ItemRef; grab: Vec; original: Vec[] } | null = null;
  /** Handle centre minus pointer at the moment of the grab, so the handle doesn't jump to the pointer. */
  private grabOffset: Vec = { x: 0, y: 0 };
  /** Where the dragged handle started, for Escape. */
  private dragFrom: Vec = { x: 0, y: 0 };
  private problemsFor: Hole | null = null;
  private problemList: Problem[] = [];

  constructor(source: Hole) {
    this.hole = cloneHole(source);
  }

  /** Import or Reset: edit this hole instead (a copy), dropping any drag, drawing, selection or hover. */
  replaceHole(source: Hole): void {
    this.hole = cloneHole(source);
    this.dragging = null;
    this.hover = null;
    this.hoverItem = null;
    this.selected = null;
    this.drawing = null;
    this.moving = null;
  }

  /** What checkHole says about the hole as it stands now (worked out once per change). */
  get problems(): Problem[] {
    if (this.problemsFor !== this.hole) {
      this.problemList = holeProblems(this.hole);
      this.problemsFor = this.hole;
    }
    return this.problemList;
  }

  /** True when something is wrong with the tee, the cup, the green, par, or any block or trap. */
  isBad(subject: ProblemSubject): boolean {
    return this.problems.some((p) => p.subject === subject);
  }

  /** True when this particular block or trap has a problem. */
  isBadItem(item: ItemRef): boolean {
    return this.problems.some((p) => p.subject === item.kind && p.index === item.index);
  }

  /** True while a move of a block or trap is under way. */
  get movingItem(): ItemRef | null {
    return this.moving?.item ?? null;
  }

  /** The corners of a block or trap, or a slope's rectangle. */
  itemPoly(item: ItemRef): Vec[] {
    if (item.kind === "slope") return slopePoly(this.hole.slopes[item.index]);
    return item.kind === "block" ? this.hole.blocks[item.index] : this.hole.sand[item.index];
  }

  /** The selected slope, if the selection is one. */
  get selectedSlope(): Slope | null {
    return this.selected?.kind === "slope" ? this.hole.slopes[this.selected.index] : null;
  }

  /** Arrow keys: point the selected slope downhill in `dir`. True if there was a slope to turn. */
  setSlopeDir(dir: Vec): boolean {
    const s = this.selectedSlope;
    if (!s || (s.dir.x === dir.x && s.dir.y === dir.y)) return s !== null;
    this.setSlope(this.selected!.index, { ...s, dir: { ...dir } });
    return true;
  }

  /** [ and ]: make the selected slope gentler or steeper by `steps` steps, within the limits. True if there was a slope. */
  changeSlopeStrength(steps: number): boolean {
    const s = this.selectedSlope;
    if (!s) return false;
    const strength = Math.min(MAX_SLOPE_STRENGTH, Math.max(MIN_SLOPE_STRENGTH, s.strength + steps * SLOPE_STEP));
    if (strength !== s.strength) this.setSlope(this.selected!.index, { ...s, strength });
    return true;
  }

  /** Par − and +: within 1 to 9. */
  changePar(delta: number): void {
    const par = Math.min(MAX_PAR, Math.max(MIN_PAR, this.hole.par + delta));
    if (par !== this.hole.par) this.hole = { ...this.hole, par };
  }

  private setSlope(index: number, s: Slope): void {
    this.hole = { ...this.hole, slopes: this.hole.slopes.map((old, i) => (i === index ? s : old)) };
  }

  setTool(tool: Tool): void {
    if (!this.drawing) this.tool = tool;
  }

  handlePos(id: HandleId): Vec {
    const i = cornerIndex(id);
    if (i !== null) return this.hole.outline[i];
    return id === "tee" ? this.hole.tee : this.hole.cup;
  }

  /** The outline corner within reach of `p` (nearest first), or null. */
  cornerAt(p: Vec): number | null {
    let best: number | null = null;
    let bestD = CORNER_RADIUS;
    this.hole.outline.forEach((c, i) => {
      const d = dist(p, c);
      if (d <= bestD) {
        best = i;
        bestD = d;
      }
    });
    return best;
  }

  /** The handle a press at `p` would pick up: the tee or cup if within reach, else a corner, else null. */
  handleAt(p: Vec): HandleId | null {
    const dTee = dist(p, this.hole.tee);
    const dCup = dist(p, this.hole.cup);
    if (Math.min(dTee, dCup) <= HANDLE_RADIUS) return dCup <= dTee ? "cup" : "tee";
    const c = this.cornerAt(p);
    return c === null ? null : cornerHandle(c);
  }

  /**
   * The shape under `p`: blocks first (they stand above everything), then sand, then slopes (which lie
   * under both); the most recently added on top within each.
   */
  itemAt(p: Vec): ItemRef | null {
    for (let i = this.hole.blocks.length - 1; i >= 0; i--) if (pointInPolygon(p, this.hole.blocks[i])) return { kind: "block", index: i };
    for (let i = this.hole.sand.length - 1; i >= 0; i--) if (pointInPolygon(p, this.hole.sand[i])) return { kind: "sand", index: i };
    for (let i = this.hole.slopes.length - 1; i >= 0; i--) if (pointInPolygon(p, slopePoly(this.hole.slopes[i]))) return { kind: "slope", index: i };
    return null;
  }

  /** Index of the outline edge (from corner i to corner i+1) within reach of `p`, away from its corners; or null. */
  edgeAt(p: Vec): number | null {
    if (this.cornerAt(p) !== null) return null;
    const o = this.hole.outline;
    let best: number | null = null;
    let bestD = EDGE_REACH;
    o.forEach((a, i) => {
      const d = dist(p, closestPointOnSegment(p, a, o[(i + 1) % o.length]));
      if (d <= bestD) {
        best = i;
        bestD = d;
      }
    });
    return best;
  }

  /** Double-click: put a new corner on the edge under `p`, snapped to the grid. True if one was added. */
  addCornerAt(p: Vec): boolean {
    const i = this.edgeAt(p);
    if (i === null) return false;
    const o = this.hole.outline;
    const at = snapPoint(p);
    const a = o[i];
    const b = o[(i + 1) % o.length];
    if ((at.x === a.x && at.y === a.y) || (at.x === b.x && at.y === b.y)) return false;
    this.hole = { ...this.hole, outline: [...o.slice(0, i + 1), at, ...o.slice(i + 1)] };
    return true;
  }

  /** Right-click: remove the corner under `p`, as long as the green keeps at least three. True if one went. */
  removeCornerAt(p: Vec): boolean {
    const i = this.cornerAt(p);
    if (i === null || this.hole.outline.length <= MIN_CORNERS) return false;
    this.hole = { ...this.hole, outline: this.hole.outline.filter((_, k) => k !== i) };
    this.hover = null;
    return true;
  }

  /** Delete: remove the selected block or trap. True if one went. */
  deleteSelected(): boolean {
    const s = this.selected;
    if (!s || this.moving || this.drawing) return false;
    if (s.kind === "block") this.hole = { ...this.hole, blocks: this.hole.blocks.filter((_, i) => i !== s.index) };
    else if (s.kind === "sand") this.hole = { ...this.hole, sand: this.hole.sand.filter((_, i) => i !== s.index) };
    else this.hole = { ...this.hole, slopes: this.hole.slopes.filter((_, i) => i !== s.index) };
    this.selected = null;
    this.hoverItem = null;
    return true;
  }

  /**
   * A press: picks up a handle if one is in reach, else selects and starts moving the block or trap
   * under it, else (on the green) starts drawing a new shape with the current tool.
   */
  pointerDown(p: Vec): void {
    const id = this.handleAt(p);
    if (id) {
      const at = this.handlePos(id);
      this.dragging = id;
      this.dragFrom = { ...at };
      this.grabOffset = { x: at.x - p.x, y: at.y - p.y };
      return;
    }
    const item = this.itemAt(p);
    if (item) {
      this.selected = item;
      this.moving = { item, grab: { ...p }, original: this.itemPoly(item).map((c) => ({ ...c })) };
      return;
    }
    this.selected = null;
    if (pointInPolygon(p, this.hole.outline)) {
      const at = snapPoint(p);
      this.drawing = { from: at, to: at };
    }
  }

  pointerMove(p: Vec): void {
    if (this.drawing) {
      this.drawing = { from: this.drawing.from, to: snapPoint(p) };
      return;
    }
    if (this.moving) {
      const { item, grab, original } = this.moving;
      const dx = snap(p.x - grab.x);
      const dy = snap(p.y - grab.y);
      const moved = original.map((c) => ({ x: c.x + dx, y: c.y + dy }));
      const now = this.itemPoly(item);
      if (now[0].x !== moved[0].x || now[0].y !== moved[0].y) this.setItem(item, moved);
      return;
    }
    if (this.dragging) {
      this.place(this.dragging, snapPoint({ x: p.x + this.grabOffset.x, y: p.y + this.grabOffset.y }));
      return;
    }
    this.hover = this.handleAt(p);
    this.hoverItem = this.hover ? null : this.itemAt(p);
  }

  /** Let go: finishes a drag or move, or adds the drawn shape if it is big enough (and selects it). */
  pointerUp(): void {
    if (this.drawing) {
      const { from, to } = this.drawing;
      this.drawing = null;
      if (bigEnough(this.tool, from, to)) {
        const poly = shapeFor(this.tool, from, to);
        if (this.tool === "block") {
          this.hole = { ...this.hole, blocks: [...this.hole.blocks, poly] };
          this.selected = { kind: "block", index: this.hole.blocks.length - 1 };
        } else if (this.tool === "sand") {
          this.hole = { ...this.hole, sand: [...this.hole.sand, poly] };
          this.selected = { kind: "sand", index: this.hole.sand.length - 1 };
        } else {
          this.hole = { ...this.hole, slopes: [...this.hole.slopes, rectSlope(from, to)] };
          this.selected = { kind: "slope", index: this.hole.slopes.length - 1 };
        }
      }
    }
    this.moving = null;
    this.dragging = null;
  }

  /** Escape: puts a dragged handle or moved shape back, or abandons a shape being drawn. */
  cancelDrag(): void {
    if (this.drawing) this.drawing = null;
    if (this.moving) {
      this.setItem(this.moving.item, this.moving.original);
      this.moving = null;
    }
    if (this.dragging) {
      this.place(this.dragging, this.dragFrom);
      this.dragging = null;
    }
  }

  /** Put a moved shape's corners back into the hole (a slope only takes its new top-left; its size never changes). */
  private setItem(item: ItemRef, poly: Vec[]): void {
    if (item.kind === "block") this.hole = { ...this.hole, blocks: this.hole.blocks.map((b, i) => (i === item.index ? poly : b)) };
    else if (item.kind === "sand") this.hole = { ...this.hole, sand: this.hole.sand.map((s, i) => (i === item.index ? poly : s)) };
    else {
      const s = this.hole.slopes[item.index];
      this.setSlope(item.index, { ...s, x: poly[0].x, y: poly[0].y });
    }
  }

  private place(id: HandleId, p: Vec): void {
    const now = this.handlePos(id);
    if (now.x === p.x && now.y === p.y) return;
    const i = cornerIndex(id);
    if (i !== null) this.hole = { ...this.hole, outline: this.hole.outline.map((c, k) => (k === i ? { ...p } : c)) };
    else this.hole = { ...this.hole, [id]: { ...p } };
  }
}
