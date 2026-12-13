import type { Hole } from "../core/holes";
import type { Slope } from "../core/slope";
import type { Vec } from "../core/vec";
import { VIEW_H, VIEW_W } from "../core/viewport";

/** Every hole file says what it is, so a random JSON file is turned away with a clear message. */
export const HOLE_FILE_FORMAT = "putt-lab-hole";
export const HOLE_FILE_VERSION = 1;

/** Limits that keep a hand-edited or hostile file from swamping the game. */
export const MAX_FILE_CHARS = 200_000;
export const MAX_POINTS = 100;
export const MAX_SHAPES = 50;
export const MAX_SLOPE_STRENGTH_IN_FILE = 2000;

export type ParseResult = { ok: true; hole: Hole } | { ok: false; error: string };

/** The JSON for a hole file: a small header, then the hole itself. Pretty-printed so it diffs and reads well. */
export function serializeHole(hole: Hole): string {
  const clean: Hole = {
    par: hole.par,
    outline: hole.outline.map(pt),
    blocks: hole.blocks.map((b) => b.map(pt)),
    tee: pt(hole.tee),
    cup: pt(hole.cup),
    slopes: hole.slopes.map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h, dir: pt(s.dir), strength: s.strength })),
    sand: hole.sand.map((s) => s.map(pt)),
  };
  return `${JSON.stringify({ format: HOLE_FILE_FORMAT, version: HOLE_FILE_VERSION, hole: clean }, null, 2)}\n`;
}

const pt = (p: Vec): Vec => ({ x: p.x, y: p.y });

/** Thrown inside the parser with a message for the player; caught at the top and turned into { ok: false }. */
class BadFile extends Error {}

const fail = (message: string): never => {
  throw new BadFile(message);
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function num(v: unknown, what: string, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) fail(`${what} must be a number.`);
  if ((v as number) < min || (v as number) > max) fail(`${what} must be between ${min} and ${max}.`);
  return v as number;
}

/** A point on the screen: both coordinates inside the 1280 x 720 view. */
function point(v: unknown, what: string): Vec {
  if (!isObject(v)) fail(`${what} must be a point with x and y.`);
  const o = v as Record<string, unknown>;
  return { x: num(o.x, `${what} x`, 0, VIEW_W), y: num(o.y, `${what} y`, 0, VIEW_H) };
}

function polygon(v: unknown, what: string): Vec[] {
  if (!Array.isArray(v)) fail(`${what} must be a list of points.`);
  const a = v as unknown[];
  if (a.length < 3) fail(`${what} needs at least 3 corners.`);
  if (a.length > MAX_POINTS) fail(`${what} has too many corners (more than ${MAX_POINTS}).`);
  return a.map((p, i) => point(p, `${what}, corner ${i + 1},`));
}

function list<T>(v: unknown, what: string, item: (x: unknown, i: number) => T): T[] {
  if (!Array.isArray(v)) fail(`"${what}" must be a list.`);
  const a = v as unknown[];
  if (a.length > MAX_SHAPES) fail(`There are too many ${what} (more than ${MAX_SHAPES}).`);
  return a.map(item);
}

function slope(v: unknown, i: number): Slope {
  const what = `Slope ${i + 1}`;
  if (!isObject(v)) fail(`${what} must be an object.`);
  const o = v as Record<string, unknown>;
  const x = num(o.x, `${what} x`, 0, VIEW_W);
  const y = num(o.y, `${what} y`, 0, VIEW_H);
  const w = num(o.w, `${what} width`, 1, VIEW_W - x);
  const h = num(o.h, `${what} height`, 1, VIEW_H - y);
  if (!isObject(o.dir)) fail(`${what} needs a downhill direction.`);
  const d = o.dir as Record<string, unknown>;
  const dir = { x: num(d.x, `${what} direction x`, -1e6, 1e6), y: num(d.y, `${what} direction y`, -1e6, 1e6) };
  if (dir.x === 0 && dir.y === 0) fail(`${what} has no downhill direction.`);
  const strength = num(o.strength, `${what} strength`, 1, MAX_SLOPE_STRENGTH_IN_FILE);
  return { x, y, w, h, dir, strength };
}

/**
 * Read a hole file. Never throws: anything that isn't a well-formed Putt Lab hole comes back as
 * { ok: false, error } with a sentence for the player. Unknown fields are dropped. A hole that is
 * well formed but has design problems (a cup in sand, say) still loads; the editor shows those.
 */
export function parseHole(text: string): ParseResult {
  try {
    if (text.length > MAX_FILE_CHARS) fail("That file is far too big to be a hole.");
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      fail("That file isn't valid JSON.");
    }
    if (!isObject(data) || data.format !== HOLE_FILE_FORMAT) fail("That isn't a Putt Lab hole file.");
    const file = data as Record<string, unknown>;
    if (file.version !== HOLE_FILE_VERSION) fail(`That hole file is version ${String(file.version)}; this game reads version ${HOLE_FILE_VERSION}.`);
    if (!isObject(file.hole)) fail("The file has no hole in it.");
    const h = file.hole as Record<string, unknown>;
    const par = num(h.par, "Par", 1, 9);
    if (!Number.isInteger(par)) fail("Par must be a whole number.");
    const hole: Hole = {
      par,
      outline: polygon(h.outline, "The green's outline"),
      blocks: list(h.blocks, "blocks", (b, i) => polygon(b, `Block ${i + 1}`)),
      tee: point(h.tee, "The tee"),
      cup: point(h.cup, "The cup"),
      slopes: list(h.slopes, "slopes", slope),
      sand: list(h.sand, "sand traps", (s, i) => polygon(s, `Sand trap ${i + 1}`)),
    };
    return { ok: true, hole };
  } catch (e) {
    if (e instanceof BadFile) return { ok: false, error: e.message };
    return { ok: false, error: "That file couldn't be read." };
  }
}

/** File name for an exported hole: putt-lab-hole-3.json. */
export const holeFileName = (holeNumber: number): string => `putt-lab-hole-${holeNumber}.json`;

/** localStorage key for the editor's draft of hole N. */
export const draftKey = (holeNumber: number): string => `putt-lab:draft:hole-${holeNumber}`;
