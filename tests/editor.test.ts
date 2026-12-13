import { describe, expect, it } from "vitest";
import { simulateShot } from "../src/core/sim";
import {
  CORNER_RADIUS,
  DEFAULT_SLOPE_STRENGTH,
  MAX_PAR,
  MAX_SLOPE_STRENGTH,
  MIN_PAR,
  MIN_SLOPE_STRENGTH,
  SLOPE_STEP,
  rectSlope,
  Editor,
  GRID,
  HANDLE_RADIUS,
  MIN_BLOCK,
  MIN_SAND,
  bigEnough,
  cornerHandle,
  cornerIndex,
  editFromQuery,
  rectBlock,
  rectSand,
  snap,
  snapPoint,
} from "../src/editor/editor";
import { WALL_THICKNESS } from "../src/core/course";
import { GATE, HOLES, PRACTICE } from "../src/core/holes";
import { arrowFor, fileButtonAt, fileLayout, parButtonAt, parLayout, problemsBox, toolAt, toolbarLayout } from "../src/render/editor";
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

  it("does nothing when the press misses every handle and is off the green", () => {
    const ed = new Editor(GATE);
    const hole = ed.hole;
    drag(ed, { x: 640, y: 500 }, 200, 60); // below the neck, between the two rooms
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

describe("editor top bar", () => {
  it("tools, file buttons and the par control sit side by side without overlapping", () => {
    const t = toolbarLayout();
    const f = fileLayout();
    const par = parLayout();
    expect(t.sand.x).toBeGreaterThan(t.block.x + t.block.w);
    expect(t.slope.x).toBeGreaterThan(t.sand.x + t.sand.w);
    expect(f.export.x).toBeGreaterThan(t.slope.x + t.slope.w);
    expect(f.import.x).toBeGreaterThan(f.export.x + f.export.w);
    expect(f.reset.x).toBeGreaterThan(f.import.x + f.import.w);
    expect(par.minus.x).toBeGreaterThan(f.reset.x + f.reset.w);
    expect(par.label.x).toBeGreaterThan(par.minus.x + par.minus.w);
    expect(par.plus.x).toBeGreaterThan(par.label.x + par.label.w);
    expect(par.plus.x + par.plus.w).toBeLessThan(1040); // clear of "E: back to play"
  });

  it("finds the button under a press", () => {
    const t = toolbarLayout();
    const par = parLayout();
    expect(toolAt({ x: t.slope.x + 10, y: t.slope.y + 10 })).toBe("slope");
    expect(parButtonAt({ x: par.minus.x + 5, y: par.minus.y + 5 })).toBe(-1);
    expect(parButtonAt({ x: par.plus.x + 5, y: par.plus.y + 5 })).toBe(1);
    expect(parButtonAt({ x: par.label.x + 20, y: par.label.y + 20 })).toBeNull();
    const f = fileLayout();
    expect(fileButtonAt({ x: f.import.x + 10, y: f.import.y + 10 })).toBe("import");
    expect(fileButtonAt({ x: f.reset.x + f.reset.w + 3, y: f.reset.y + 10 })).toBeNull();
  });

  it("labels a slope with an arrow pointing downhill", () => {
    expect(arrowFor({ x: 0, y: -1 })).toBe("↑");
    expect(arrowFor({ x: 0, y: 1 })).toBe("↓");
    expect(arrowFor({ x: 1, y: 0 })).toBe("→");
    expect(arrowFor({ x: -1, y: 0 })).toBe("←");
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

describe("drawing blocks and sand", () => {
  // GATE's right room spans x 720..1140, y 130..610; its cup is at (1020, 240), its tee at (250, 500).
  it("makes a rectangle block, or an octagon trap with its corners cut by a quarter of the short side", () => {
    expect(rectBlock({ x: 900, y: 300 }, { x: 800, y: 200 })).toEqual([
      { x: 800, y: 200 }, { x: 900, y: 200 }, { x: 900, y: 300 }, { x: 800, y: 300 },
    ]);
    const trap = rectSand({ x: 0, y: 0 }, { x: 120, y: 80 });
    expect(trap).toHaveLength(8);
    expect(trap[0]).toEqual({ x: 20, y: 0 });
    expect(trap[2]).toEqual({ x: 120, y: 20 });
  });

  it("draws a block across the right room, snapped, and selects it", () => {
    const ed = new Editor(GATE);
    expect(ed.tool).toBe("block");
    drag(ed, { x: 763, y: 437 }, 335, 46);
    expect(ed.hole.blocks).toEqual([rectBlock({ x: 760, y: 440 }, { x: 1100, y: 480 })]);
    expect(ed.selected).toEqual({ kind: "block", index: 0 });
    expect(ed.problems).toEqual([]);
    expect(GATE.blocks).toEqual([]); // the built-in hole is untouched
  });

  it("shows what is being drawn until you let go", () => {
    const ed = new Editor(GATE);
    ed.pointerDown({ x: 800, y: 400 });
    ed.pointerMove({ x: 900, y: 460 });
    expect(ed.drawing).toEqual({ from: { x: 800, y: 400 }, to: { x: 900, y: 460 } });
    expect(ed.hole.blocks).toEqual([]);
    ed.pointerUp();
    expect(ed.drawing).toBeNull();
    expect(ed.hole.blocks).toHaveLength(1);
  });

  it("adds nothing for a drag too small to be a shape, or one abandoned with Escape", () => {
    expect(bigEnough("block", { x: 0, y: 0 }, { x: MIN_BLOCK, y: MIN_BLOCK })).toBe(true);
    expect(bigEnough("sand", { x: 0, y: 0 }, { x: MIN_SAND - GRID, y: MIN_SAND })).toBe(false);
    const ed = new Editor(GATE);
    drag(ed, { x: 800, y: 400 }, 6, 6);
    ed.pointerDown({ x: 800, y: 400 });
    ed.pointerMove({ x: 960, y: 500 });
    ed.cancelDrag();
    ed.pointerUp();
    expect(ed.hole.blocks).toEqual([]);
  });

  it("switches to sand and draws a trap next to the cup", () => {
    const ed = new Editor(GATE);
    ed.setTool("sand");
    drag(ed, { x: 1060, y: 200 }, 60, 100);
    expect(ed.hole.sand).toEqual([rectSand({ x: 1060, y: 200 }, { x: 1120, y: 300 })]);
    expect(ed.hole.blocks).toEqual([]);
    expect(ed.selected).toEqual({ kind: "sand", index: 0 });
    expect(ed.problems).toEqual([]);
  });

  it("warns when a trap swallows the cup, or a block covers the tee", () => {
    const ed = new Editor(GATE);
    ed.setTool("sand");
    drag(ed, { x: 960, y: 180 }, 120, 120);
    expect(ed.isBad("cup")).toBe(true);
    expect(ed.problems.map((p) => p.message)).toEqual(["The cup is in sand."]);
    ed.setTool("block");
    drag(ed, { x: 180, y: 460 }, 140, 80);
    expect(ed.problems.map((p) => p.message)).toContain("The tee is inside a block.");
  });

  it("moves a shape in grid steps by dragging it, and Escape puts it back", () => {
    const ed = new Editor(GATE);
    drag(ed, { x: 800, y: 400 }, 100, 60); // block 800..900 x 400..460
    drag(ed, { x: 850, y: 430 }, 43, 18);
    expect(ed.hole.blocks[0][0]).toEqual({ x: 840, y: 420 });
    ed.pointerDown({ x: 880, y: 440 });
    ed.pointerMove({ x: 700, y: 300 });
    expect(ed.hole.blocks[0][0]).not.toEqual({ x: 840, y: 420 });
    ed.cancelDrag();
    expect(ed.hole.blocks[0][0]).toEqual({ x: 840, y: 420 });
  });

  it("warns, and marks the shape, when a block is moved off the green or a trap spills over the edge", () => {
    const ed = new Editor(GATE);
    drag(ed, { x: 800, y: 400 }, 100, 60);
    drag(ed, { x: 850, y: 430 }, -220, 160); // into the gap below the neck, between the rooms
    expect(ed.isBadItem({ kind: "block", index: 0 })).toBe(true);
    expect(ed.problems.map((p) => p.message)).toEqual(["A block is off the green."]);
    ed.setTool("sand");
    drag(ed, { x: 1060, y: 480 }, 120, 80); // runs past the right wall at x 1140
    expect(ed.isBadItem({ kind: "sand", index: 0 })).toBe(true);
    expect(ed.problems.map((p) => p.message)).toContain("A sand trap spills off the green.");
  });

  it("Delete removes the selected shape, and only that one", () => {
    const ed = new Editor(GATE);
    expect(ed.deleteSelected()).toBe(false);
    drag(ed, { x: 760, y: 400 }, 60, 60); // block 0
    drag(ed, { x: 900, y: 400 }, 60, 60); // block 1, now selected
    const keep = ed.hole.blocks[0];
    expect(ed.deleteSelected()).toBe(true);
    expect(ed.hole.blocks).toEqual([keep]);
    expect(ed.selected).toBeNull();
  });

  it("a press on a shape picks it up rather than drawing, blocks before sand, and the cup before either", () => {
    const ed = new Editor(GATE);
    ed.setTool("sand");
    drag(ed, { x: 800, y: 400 }, 200, 120);
    ed.setTool("block");
    drag(ed, { x: 760, y: 440 }, 120, 40); // starts left of the trap (a press inside it would pick it up), ends over it
    expect(ed.hole.sand[0][0]).toEqual({ x: 830, y: 400 }); // the trap didn't move
    expect(ed.itemAt({ x: 840, y: 460 })).toEqual({ kind: "block", index: 0 });
    expect(ed.itemAt({ x: 820, y: 500 })).toEqual({ kind: "sand", index: 0 });
    ed.pointerDown({ x: 820, y: 500 });
    expect(ed.drawing).toBeNull();
    expect(ed.selected).toEqual({ kind: "sand", index: 0 });
    ed.pointerUp();
    const near = new Editor({ ...GATE, blocks: [rectBlock({ x: 980, y: 200 }, { x: 1000, y: 280 })] });
    expect(near.handleAt({ x: 1000, y: 240 })).toBe("cup");
  });

  it("keeps the tool while drawing, and clicking empty green clears the selection", () => {
    const ed = new Editor(GATE);
    ed.pointerDown({ x: 800, y: 400 });
    ed.setTool("sand");
    expect(ed.tool).toBe("block");
    ed.pointerUp();
    drag(ed, { x: 800, y: 400 }, 60, 60);
    expect(ed.selected).not.toBeNull();
    drag(ed, { x: 1000, y: 500 }, 4, 4);
    expect(ed.selected).toBeNull();
  });
});

describe("slopes and par", () => {
  /** A slope drawn in GATE's left room, between the tee (250, 500) and the room's right wall. */
  const withSlope = (): Editor => {
    const ed = new Editor(GATE);
    ed.setTool("slope");
    drag(ed, { x: 320, y: 380 }, 160, 220);
    return ed;
  };

  it("draws a slope rectangle, tilting towards the bottom at the default strength, and selects it", () => {
    const ed = withSlope();
    expect(ed.hole.slopes).toEqual([{ x: 320, y: 380, w: 160, h: 220, dir: { x: 0, y: 1 }, strength: DEFAULT_SLOPE_STRENGTH }]);
    expect(ed.selected).toEqual({ kind: "slope", index: 0 });
    expect(rectSlope({ x: 480, y: 600 }, { x: 320, y: 380 })).toEqual(ed.hole.slopes[0]);
    expect(GATE.slopes).toEqual([]);
  });

  it("arrow keys turn the selected slope; with nothing selected they do nothing", () => {
    const ed = withSlope();
    expect(ed.setSlopeDir({ x: 0, y: -1 })).toBe(true);
    expect(ed.hole.slopes[0].dir).toEqual({ x: 0, y: -1 });
    ed.setSlopeDir({ x: -1, y: 0 });
    expect(ed.hole.slopes[0].dir).toEqual({ x: -1, y: 0 });
    drag(ed, { x: 1000, y: 500 }, 4, 4); // click empty green: deselect
    const hole = ed.hole;
    expect(ed.setSlopeDir({ x: 1, y: 0 })).toBe(false);
    expect(ed.hole).toBe(hole);
  });

  it("[ and ] change the strength in steps, within limits", () => {
    const ed = withSlope();
    ed.changeSlopeStrength(2);
    expect(ed.hole.slopes[0].strength).toBe(DEFAULT_SLOPE_STRENGTH + 2 * SLOPE_STEP);
    ed.changeSlopeStrength(50);
    expect(ed.hole.slopes[0].strength).toBe(MAX_SLOPE_STRENGTH);
    ed.changeSlopeStrength(-50);
    expect(ed.hole.slopes[0].strength).toBe(MIN_SLOPE_STRENGTH);
  });

  it("moves a slope by dragging it (size unchanged) and deletes it", () => {
    const ed = withSlope();
    drag(ed, { x: 400, y: 450 }, -40, 20);
    expect(ed.hole.slopes[0]).toMatchObject({ x: 280, y: 400, w: 160, h: 220 });
    expect(ed.deleteSelected()).toBe(true);
    expect(ed.hole.slopes).toEqual([]);
  });

  it("lies under sand and blocks: a press on either picks that, not the slope", () => {
    const ed = withSlope();
    ed.setTool("sand");
    drag(ed, { x: 300, y: 420 }, 80, 60); // starts left of the slope
    expect(ed.itemAt({ x: 340, y: 450 })).toEqual({ kind: "sand", index: 0 });
    expect(ed.itemAt({ x: 440, y: 560 })).toEqual({ kind: "slope", index: 0 });
  });

  it("par goes up and down, between 1 and 9", () => {
    const ed = new Editor(GATE);
    ed.changePar(1);
    expect(ed.hole.par).toBe(GATE.par + 1);
    for (let i = 0; i < 20; i++) ed.changePar(1);
    expect(ed.hole.par).toBe(MAX_PAR);
    for (let i = 0; i < 20; i++) ed.changePar(-1);
    expect(ed.hole.par).toBe(MIN_PAR);
    expect(ed.problems).toEqual([]);
    expect(GATE.par).toBe(3);
  });

  it("a putt really bends on the new slope: same shot, straight on the real hole, curving uphill-side on the edited one", () => {
    const ed = withSlope();
    ed.setSlopeDir({ x: 0, y: -1 }); // downhill towards the top
    const shot = { x: 500, y: 0 }; // straight right from the tee, through the slope
    const plain = simulateShot(GATE, GATE.tee, shot);
    const bent = simulateShot(ed.hole, ed.hole.tee, shot);
    expect(Math.abs(plain.end.y - GATE.tee.y)).toBeLessThan(1);
    expect(bent.end.y).toBeLessThan(GATE.tee.y - 30);
  });
});
