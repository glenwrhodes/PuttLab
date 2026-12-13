import { describe, expect, it } from "vitest";
import { checkHole } from "../src/core/checkHole";
import { GATE, HOLES, type Hole } from "../src/core/holes";
import { Editor, rectBlock, rectSand } from "../src/editor/editor";
import {
  HOLE_FILE_FORMAT,
  HOLE_FILE_VERSION,
  MAX_SHAPES,
  draftKey,
  holeFileName,
  parseHole,
  serializeHole,
} from "../src/editor/holeFile";

/** Hole 3 as edited in the earlier steps: cup moved, a block across the right room, a trap, a slope, par 4. */
function editedHole3(): Hole {
  const ed = new Editor(GATE);
  ed.pointerDown(GATE.cup);
  ed.pointerMove({ x: 980, y: 260 });
  ed.pointerUp();
  ed.pointerDown({ x: 760, y: 440 });
  ed.pointerMove({ x: 1100, y: 480 });
  ed.pointerUp();
  ed.setTool("sand");
  ed.pointerDown({ x: 1040, y: 200 });
  ed.pointerMove({ x: 1100, y: 300 });
  ed.pointerUp();
  ed.setTool("slope");
  ed.pointerDown({ x: 320, y: 380 });
  ed.pointerMove({ x: 480, y: 600 });
  ed.pointerUp();
  ed.setSlopeDir({ x: 0, y: -1 });
  ed.changePar(1);
  return ed.hole;
}

/** A good file as a plain object, to break one piece at a time. */
const goodFile = (): Record<string, unknown> & { hole: Record<string, unknown> } => JSON.parse(serializeHole(GATE));
const parseObject = (o: unknown) => parseHole(JSON.stringify(o));

describe("hole files", () => {
  it("round-trips every built-in hole exactly", () => {
    for (const hole of HOLES) {
      const parsed = parseHole(serializeHole(hole));
      expect(parsed).toEqual({ ok: true, hole: JSON.parse(JSON.stringify(hole)) });
    }
  });

  it("round-trips an edited hole 3: same outline, tee, cup, block, trap, slope and par", () => {
    const hole = editedHole3();
    expect(hole.blocks).toEqual([rectBlock({ x: 760, y: 440 }, { x: 1100, y: 480 })]);
    expect(hole.sand).toEqual([rectSand({ x: 1040, y: 200 }, { x: 1100, y: 300 })]);
    expect(checkHole(hole)).toEqual([]);
    const parsed = parseHole(serializeHole(hole));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.hole).toEqual(hole);
  });

  it("writes a tagged, readable file", () => {
    const text = serializeHole(GATE);
    const data = JSON.parse(text);
    expect(data.format).toBe(HOLE_FILE_FORMAT);
    expect(data.version).toBe(HOLE_FILE_VERSION);
    expect(text).toContain("\n  "); // pretty-printed
    expect(holeFileName(3)).toBe("putt-lab-hole-3.json");
    expect(draftKey(3)).toBe("putt-lab:draft:hole-3");
  });

  it("turns away anything that isn't a hole file, with a reason, and never throws", () => {
    const cases: [string, string][] = [
      ["not json at all {", "That file isn't valid JSON."],
      ["", "That file isn't valid JSON."],
      ["[1, 2, 3]", "That isn't a Putt Lab hole file."],
      ['{"hello": "world"}', "That isn't a Putt Lab hole file."],
      ["null", "That isn't a Putt Lab hole file."],
      ['"putt-lab-hole"', "That isn't a Putt Lab hole file."],
    ];
    for (const [text, error] of cases) expect(parseHole(text)).toEqual({ ok: false, error });
    expect(parseHole("x".repeat(300_000))).toEqual({ ok: false, error: "That file is far too big to be a hole." });
  });

  it("rejects a file from another version, or with no hole in it", () => {
    expect(parseObject({ ...goodFile(), version: 2 })).toEqual({ ok: false, error: "That hole file is version 2; this game reads version 1." });
    const noHole = goodFile();
    delete (noHole as Record<string, unknown>).hole;
    expect(parseObject(noHole)).toEqual({ ok: false, error: "The file has no hole in it." });
  });

  it("rejects broken pieces of a hole, saying which", () => {
    const broken = (change: (h: Record<string, unknown>) => void) => {
      const f = goodFile();
      change(f.hole);
      const r = parseObject(f);
      return r.ok ? "accepted" : r.error;
    };
    expect(broken((h) => (h.par = 0))).toBe("Par must be between 1 and 9.");
    expect(broken((h) => (h.par = 2.5))).toBe("Par must be a whole number.");
    expect(broken((h) => (h.par = "three"))).toBe("Par must be a number.");
    expect(broken((h) => (h.outline = [{ x: 1, y: 1 }, { x: 2, y: 2 }]))).toBe("The green's outline needs at least 3 corners.");
    expect(broken((h) => (h.outline = "square"))).toBe("The green's outline must be a list of points.");
    expect(broken((h) => (h.tee = { x: 250 }))).toBe("The tee y must be a number.");
    expect(broken((h) => (h.cup = { x: 5000, y: 100 }))).toBe("The cup x must be between 0 and 1280.");
    expect(broken((h) => (h.cup = null))).toBe("The cup must be a point with x and y.");
    expect(broken((h) => (h.blocks = [[{ x: 1, y: 1 }, null, { x: 3, y: 3 }]]))).toBe("Block 1, corner 2, must be a point with x and y.");
    expect(broken((h) => (h.sand = {}))).toBe('"sand traps" must be a list.');
    expect(broken((h) => (h.slopes = [{ x: 10, y: 10, w: 100, h: 100, dir: { x: 0, y: 0 }, strength: 200 }]))).toBe("Slope 1 has no downhill direction.");
    expect(broken((h) => (h.slopes = [{ x: 10, y: 10, w: 100, h: 100, dir: { x: 0, y: 1 }, strength: -5 }]))).toBe("Slope 1 strength must be between 1 and 2000.");
    expect(broken((h) => (h.slopes = [{ x: 1200, y: 10, w: 500, h: 100, dir: { x: 0, y: 1 }, strength: 200 }]))).toBe("Slope 1 width must be between 1 and 80.");
    expect(broken((h) => (h.blocks = Array.from({ length: MAX_SHAPES + 1 }, () => rectBlock({ x: 10, y: 10 }, { x: 30, y: 30 }))))).toBe(
      "There are too many blocks (more than 50).",
    );
  });

  it("drops fields it doesn't know about", () => {
    const f = goodFile();
    f.hole.secret = "<script>";
    (f.hole.tee as Record<string, unknown>).colour = "red";
    const r = parseObject(f);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.hole).not.toHaveProperty("secret");
      expect(r.hole.tee).toEqual({ x: GATE.tee.x, y: GATE.tee.y });
    }
  });

  it("still loads a well-formed hole with design problems, so the editor can show and fix them", () => {
    const r = parseHole(serializeHole({ ...GATE, cup: { x: 640, y: 340 } }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(checkHole(r.hole)).toEqual(["The cup is too close to a wall."]);
  });
});

describe("Editor.replaceHole", () => {
  it("takes the imported hole as a copy and drops anything in progress", () => {
    const ed = new Editor(GATE);
    ed.pointerDown({ x: 800, y: 400 });
    ed.pointerMove({ x: 900, y: 460 });
    const hole = editedHole3();
    ed.replaceHole(hole);
    expect(ed.hole).toEqual(hole);
    expect(ed.hole).not.toBe(hole);
    expect(ed.drawing).toBeNull();
    expect(ed.selected).toBeNull();
    ed.pointerUp();
    expect(ed.hole.blocks).toEqual(hole.blocks); // the abandoned drawing didn't sneak in
  });
});
