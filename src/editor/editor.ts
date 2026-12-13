import { type Problem, type ProblemSubject, holeProblems } from "../core/checkHole";
import { closestPointOnSegment } from "../core/geometry";
import type { Hole } from "../core/holes";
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

/** Something you can drag: the tee, the cup, or outline corner number N. */
export type HandleId = "tee" | "cup" | `corner-${number}`;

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

/** `?edit=1` opens the editor straight away. */
export const editFromQuery = (search: string): boolean => new URLSearchParams(search).get("edit") === "1";

/** A deep copy, so editing never touches the built-in holes. */
const cloneHole = (h: Hole): Hole => JSON.parse(JSON.stringify(h)) as Hole;

/**
 * Edits one hole: drag the tee, the cup and the outline's corners, snapped to the grid; add a corner
 * on an edge, remove one. No DOM. Every change replaces `hole` with a new object, so anything caching
 * art (or problems) for the old one can tell it is stale.
 */
export class Editor {
  hole: Hole;
  /** The handle being dragged, or null. */
  dragging: HandleId | null = null;
  /** The handle under the pointer when not dragging, for highlighting. */
  hover: HandleId | null = null;
  /** Handle centre minus pointer at the moment of the grab, so the handle doesn't jump to the pointer. */
  private grabOffset: Vec = { x: 0, y: 0 };
  /** Where the dragged handle started, for Escape. */
  private dragFrom: Vec = { x: 0, y: 0 };
  private problemsFor: Hole | null = null;
  private problemList: Problem[] = [];

  constructor(source: Hole) {
    this.hole = cloneHole(source);
  }

  /** What checkHole says about the hole as it stands now (worked out once per change). */
  get problems(): Problem[] {
    if (this.problemsFor !== this.hole) {
      this.problemList = holeProblems(this.hole);
      this.problemsFor = this.hole;
    }
    return this.problemList;
  }

  /** True when something is wrong with the tee, the cup, the green or par. */
  isBad(subject: ProblemSubject): boolean {
    return this.problems.some((p) => p.subject === subject);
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

  pointerDown(p: Vec): void {
    const id = this.handleAt(p);
    if (!id) return;
    const at = this.handlePos(id);
    this.dragging = id;
    this.dragFrom = { ...at };
    this.grabOffset = { x: at.x - p.x, y: at.y - p.y };
  }

  pointerMove(p: Vec): void {
    if (!this.dragging) {
      this.hover = this.handleAt(p);
      return;
    }
    this.place(this.dragging, snapPoint({ x: p.x + this.grabOffset.x, y: p.y + this.grabOffset.y }));
  }

  pointerUp(): void {
    this.dragging = null;
  }

  /** Escape: drop the handle back where the drag started. */
  cancelDrag(): void {
    if (!this.dragging) return;
    this.place(this.dragging, this.dragFrom);
    this.dragging = null;
  }

  private place(id: HandleId, p: Vec): void {
    const now = this.handlePos(id);
    if (now.x === p.x && now.y === p.y) return;
    const i = cornerIndex(id);
    if (i !== null) this.hole = { ...this.hole, outline: this.hole.outline.map((c, k) => (k === i ? { ...p } : c)) };
    else this.hole = { ...this.hole, [id]: { ...p } };
  }
}
