import { describe, expect, it } from "vitest";
import { CORNER_RADIUS, Editor, GRID, HANDLE_RADIUS, cornerHandle, cornerIndex, editFromQuery, snap, snapPoint } from "../src/editor/editor";
import { WALL_THICKNESS } from "../src/core/course";
import { GATE, HOLES, PRACTICE } from "../src/core/holes";
import { problemsBox } from "../src/render/editor";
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

  it("warns the moment the cup lands on the neck wall, and clears when it's dragged off", () => {
    const ed = new Editor(GATE);
    expect(ed.problems).toEqual([]);
    ed.pointerDown(GATE.cup);
    ed.pointerMove({ x: 640, y: 340 });
    expect(ed.isBad("cup")).toBe(true);
    expect(ed.problems.map((p) => p.message)).toEqual(["The cup is too close to a wall."]);
    ed.pointerMove({ x: 400, y: 400 }); // off the wall into the left room
    expect(ed.problems).toEqual([]);
    expect(ed.isBad("cup")).toBe(false);
  });

  it("highlights the handle under the pointer, but not while dragging the other one", () => {
    const ed = new Editor(GATE);
    ed.pointerMove(GATE.tee);
    expect(ed.hover).toBe("tee");
    ed.pointerMove({ x: 640, y: 370 });
    expect(ed.hover).toBeNull();
  });
});

describe("problems panel", () => {
  it("one warning sits below the lowest wall of every hole, so it never covers the green or a corner", () => {
    const lowestWall = Math.max(...HOLES.flatMap((h) => h.outline.map((p) => p.y))) + WALL_THICKNESS / 2;
    const box = problemsBox(1, 400);
    expect(box.y).toBeGreaterThan(lowestWall);
    expect(box.y + box.h).toBeLessThanOrEqual(VIEW_H);
  });
});

describe("outline corners", () => {
  // PRACTICE's outline: 8 corners, starting (200,100) → (1080,100) along the top.
  it("names corner handles by outline index", () => {
    expect(cornerHandle(3)).toBe("corner-3");
    expect(cornerIndex("corner-3")).toBe(3);
    expect(cornerIndex("tee")).toBeNull();
  });

  it("drags a corner, snapped to the grid, and leaves the others alone", () => {
    const ed = new Editor(PRACTICE);
    expect(ed.handleAt({ x: 203, y: 104 })).toBe("corner-0");
    drag(ed, { x: 200, y: 100 }, -43, 22);
    expect(ed.hole.outline[0]).toEqual({ x: 160, y: 120 });
    expect(ed.hole.outline.slice(1)).toEqual(PRACTICE.outline.slice(1));
  });

  it("only picks up a corner within its smaller reach, and prefers the tee or cup when they overlap", () => {
    const ed = new Editor(PRACTICE);
    expect(ed.handleAt({ x: 200 + CORNER_RADIUS + 1, y: 100 })).toBeNull();
    const crowded = new Editor({ ...PRACTICE, tee: { x: 214, y: 112 } });
    expect(crowded.handleAt({ x: 200, y: 100 })).toBe("tee");
  });

  it("Escape puts a dragged corner back", () => {
    const ed = new Editor(PRACTICE);
    ed.pointerDown({ x: 1160, y: 180 });
    ed.pointerMove({ x: 1240, y: 60 });
    expect(ed.hole.outline[2]).toEqual({ x: 1240, y: 60 });
    ed.cancelDrag();
    expect(ed.hole.outline[2]).toEqual({ x: 1160, y: 180 });
  });

  it("double-click on an edge adds a corner there, snapped, in the right place in the outline", () => {
    const ed = new Editor(PRACTICE);
    expect(ed.addCornerAt({ x: 643, y: 106 })).toBe(true);
    expect(ed.hole.outline).toHaveLength(9);
    expect(ed.hole.outline[1]).toEqual({ x: 640, y: 100 });
    expect(ed.hole.outline[2]).toEqual({ x: 1080, y: 100 });
    expect(ed.problems).toEqual([]); // a corner on a straight edge changes nothing
  });

  it("double-click away from any edge, or right on a corner, adds nothing", () => {
    const ed = new Editor(PRACTICE);
    expect(ed.addCornerAt({ x: 640, y: 360 })).toBe(false); // middle of the green
    expect(ed.addCornerAt({ x: 205, y: 102 })).toBe(false); // that's a corner, not an edge
    expect(ed.hole.outline).toHaveLength(8);
  });

  it("right-click on a corner removes it, but never below three corners", () => {
    const ed = new Editor(PRACTICE);
    expect(ed.removeCornerAt({ x: 1158, y: 182 })).toBe(true);
    expect(ed.hole.outline).toHaveLength(7);
    expect(ed.hole.outline).not.toContainEqual({ x: 1160, y: 180 });
    expect(ed.removeCornerAt({ x: 640, y: 360 })).toBe(false);
    const triangle = new Editor({ ...PRACTICE, outline: [{ x: 100, y: 100 }, { x: 1100, y: 100 }, { x: 600, y: 650 }] });
    expect(triangle.removeCornerAt({ x: 100, y: 100 })).toBe(false);
    expect(triangle.hole.outline).toHaveLength(3);
  });

  it("warns when a corner is dragged so the green's edges cross", () => {
    const ed = new Editor(PRACTICE);
    ed.pointerDown({ x: 200, y: 100 });
    ed.pointerMove({ x: 1100, y: 660 }); // past the opposite side: a twisted outline
    expect(ed.isBad("green")).toBe(true);
    ed.cancelDrag();
    expect(ed.isBad("green")).toBe(false);
  });

  it("warns when the green is pulled in so the cup ends up outside it", () => {
    const ed = new Editor(PRACTICE); // cup (980, 355)
    drag(ed, { x: 1160, y: 180 }, -260, 0);
    drag(ed, { x: 1160, y: 530 }, -260, 0);
    expect(ed.isBad("cup")).toBe(true);
    expect(ed.problems.map((p) => p.message)).toContain("The cup is off the green.");
  });
});
