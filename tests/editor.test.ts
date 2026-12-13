import { describe, expect, it } from "vitest";
import { Editor, GRID, HANDLE_RADIUS, editFromQuery, snap, snapPoint } from "../src/editor/editor";
import { GATE } from "../src/core/holes";
import { VIEW_H, VIEW_W } from "../src/core/viewport";

/** Press on a handle, drag by (dx, dy) in a few steps, let go. */
function drag(ed: Editor, from: { x: number; y: number }, dx: number, dy: number): void {
  ed.pointerDown(from);
  for (let i = 1; i <= 4; i++) ed.pointerMove({ x: from.x + (dx * i) / 4, y: from.y + (dy * i) / 4 });
  ed.pointerUp();
}

describe("grid snapping", () => {
  it("rounds to the nearest grid line", () => {
    expect(GRID).toBe(20);
    expect(snap(29)).toBe(20);
    expect(snap(31)).toBe(40);
    expect(snap(-4)).toBe(-0);
  });

  it("keeps snapped points at least one step inside the view", () => {
    expect(snapPoint({ x: -50, y: 9999 })).toEqual({ x: GRID, y: VIEW_H - GRID });
    expect(snapPoint({ x: VIEW_W + 5, y: 3 })).toEqual({ x: VIEW_W - GRID, y: GRID });
  });
});

describe("?edit=1", () => {
  it("opens the editor only when asked", () => {
    expect(editFromQuery("?edit=1")).toBe(true);
    expect(editFromQuery("?hole=3&edit=1")).toBe(true);
    expect(editFromQuery("")).toBe(false);
    expect(editFromQuery("?edit=0")).toBe(false);
  });
});

describe("Editor", () => {
  it("works on a copy: the built-in hole never changes", () => {
    const before = JSON.stringify(GATE);
    const ed = new Editor(GATE);
    drag(ed, GATE.cup, -600, 200);
    expect(ed.hole.cup).not.toEqual(GATE.cup);
    expect(JSON.stringify(GATE)).toBe(before);
  });

  it("picks up the tee or the cup only within reach of its centre", () => {
    const ed = new Editor(GATE);
    expect(ed.handleAt(GATE.cup)).toBe("cup");
    expect(ed.handleAt({ x: GATE.tee.x + HANDLE_RADIUS - 1, y: GATE.tee.y })).toBe("tee");
    expect(ed.handleAt({ x: GATE.tee.x + HANDLE_RADIUS + 1, y: GATE.tee.y })).toBeNull();
    expect(ed.handleAt({ x: 640, y: 370 })).toBeNull();
  });

  it("drags the cup into the other room, snapped to the grid", () => {
    const ed = new Editor(GATE); // cup (1020, 240) in the right room
    drag(ed, GATE.cup, -667, 163);
    expect(ed.hole.cup).toEqual({ x: 360, y: 400 }); // 353, 403 snapped
    expect(ed.hole.tee).toEqual(GATE.tee);
    expect(ed.dragging).toBeNull();
  });

  it("keeps the grab offset: a press off-centre moves the handle by the drag, not to the pointer", () => {
    const ed = new Editor(GATE);
    drag(ed, { x: GATE.tee.x + 15, y: GATE.tee.y - 10 }, 100, 0); // tee (250, 500)
    expect(ed.hole.tee).toEqual({ x: 360, y: 500 }); // 350 snapped up, not 365
  });

  it("does nothing when the press misses both handles", () => {
    const ed = new Editor(GATE);
    const hole = ed.hole;
    drag(ed, { x: 640, y: 370 }, 200, 100);
    expect(ed.hole).toBe(hole);
  });

  it("gives a new hole object on every change, and keeps it while nothing changes", () => {
    const ed = new Editor(GATE);
    const first = ed.hole;
    ed.pointerDown(GATE.cup);
    ed.pointerMove({ x: GATE.cup.x + 4, y: GATE.cup.y }); // still snaps to the same spot
    expect(ed.hole).toBe(first);
    ed.pointerMove({ x: GATE.cup.x + 40, y: GATE.cup.y });
    expect(ed.hole).not.toBe(first);
    expect(first.cup).toEqual(GATE.cup); // the old object is left alone
  });

  it("Escape puts the handle back where the drag started", () => {
    const ed = new Editor(GATE);
    ed.pointerDown(GATE.cup);
    ed.pointerMove({ x: 500, y: 500 });
    expect(ed.hole.cup).toEqual({ x: 500, y: 500 });
    ed.cancelDrag();
    expect(ed.hole.cup).toEqual(GATE.cup);
    expect(ed.dragging).toBeNull();
  });

  it("highlights the handle under the pointer, but not while dragging the other one", () => {
    const ed = new Editor(GATE);
    ed.pointerMove(GATE.tee);
    expect(ed.hover).toBe("tee");
    ed.pointerMove({ x: 640, y: 370 });
    expect(ed.hover).toBeNull();
  });
});
