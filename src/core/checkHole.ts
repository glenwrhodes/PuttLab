import { courseSegments } from "./course";
import { CUP_RADIUS } from "./cup";
import { closestPointOnSegment, pointInPolygon, polygonSelfCrosses } from "./geometry";
import type { Hole } from "./holes";
import { CONTACT_DIST } from "./physics";
import { inSand } from "./terrain";
import { type Vec, dist } from "./vec";

/** What a problem is about, so the editor can mark the right thing. */
export type ProblemSubject = "tee" | "cup" | "green" | "par";

export interface Problem {
  subject: ProblemSubject;
  message: string;
}

/** How far (px) a point is from the nearest wall centre line. */
function wallClearance(p: Vec, hole: Hole): number {
  return Math.min(...courseSegments(hole).map((s) => dist(p, closestPointOnSegment(p, s.a, s.b))));
}

/** Everything wrong with a hole, each tagged with what it's about; empty when it is playable. */
export function holeProblems(hole: Hole): Problem[] {
  const out: Problem[] = [];
  const add = (subject: ProblemSubject, message: string) => out.push({ subject, message });
  if (hole.outline.length < 3) return [{ subject: "green", message: "The green needs at least 3 corners." }];
  if (!Number.isInteger(hole.par) || hole.par < 1 || hole.par > 9) add("par", "Par must be a whole number from 1 to 9.");

  const o = hole.outline;
  if (o.some((p, i) => dist(p, o[(i + 1) % o.length]) === 0)) add("green", "Two corners of the green are on top of each other.");
  else if (polygonSelfCrosses(o)) add("green", "The green's edges cross each other.");

  const spots: ["tee" | "cup", Vec, number][] = [
    ["tee", hole.tee, CONTACT_DIST],
    ["cup", hole.cup, CUP_RADIUS + CONTACT_DIST],
  ];
  for (const [name, p, room] of spots) {
    if (!pointInPolygon(p, hole.outline)) add(name, `The ${name} is off the green.`);
    else if (hole.blocks.some((b) => pointInPolygon(p, b))) add(name, `The ${name} is inside a block.`);
    else if (wallClearance(p, hole) < room) add(name, `The ${name} is too close to a wall.`);
  }
  if (inSand(hole.cup, hole)) add("cup", "The cup is in sand.");
  if (inSand(hole.tee, hole)) add("tee", "The tee is in sand.");
  return out;
}

/** Everything wrong with a hole as plain sentences; empty when it is playable. */
export const checkHole = (hole: Hole): string[] => holeProblems(hole).map((p) => p.message);
