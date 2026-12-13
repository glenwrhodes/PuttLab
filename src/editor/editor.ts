import type { Hole } from "../core/holes";
import { type Vec, dist } from "../core/vec";
import { VIEW_H, VIEW_W } from "../core/viewport";

/** Editor grid spacing (px). Everything you drag snaps to it. */
export const GRID = 20;
/** How close (px) a press must land to a handle's centre to pick it up. */
export const HANDLE_RADIUS = 28;

export type HandleId = "tee" | "cup";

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
 * Edits one hole: drag the tee and the cup, snapped to the grid. No DOM. Every change replaces
 * `hole` with a new object, so anything caching art for the old one can tell it is stale.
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

  constructor(source: Hole) {
    this.hole = cloneHole(source);
  }

  handlePos(id: HandleId): Vec {
    return id === "tee" ? this.hole.tee : this.hole.cup;
  }

  /** The handle a press at `p` would pick up: the nearest one within reach, or null. */
  handleAt(p: Vec): HandleId | null {
    const dTee = dist(p, this.hole.tee);
    const dCup = dist(p, this.hole.cup);
    const best: HandleId = dCup <= dTee ? "cup" : "tee";
    return Math.min(dTee, dCup) <= HANDLE_RADIUS ? best : null;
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
    this.hole = { ...this.hole, [id]: { ...p } };
  }
}
