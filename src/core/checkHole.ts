import { courseSegments } from "./course";
import { CUP_RADIUS } from "./cup";
import { closestPointOnSegment, pointInPolygon } from "./geometry";
import type { Hole } from "./holes";
import { CONTACT_DIST } from "./physics";
import { inSand } from "./terrain";
import { type Vec, dist } from "./vec";

/** How far (px) a point is from the nearest wall centre line. */
function wallClearance(p: Vec, hole: Hole): number {
  return Math.min(...courseSegments(hole).map((s) => dist(p, closestPointOnSegment(p, s.a, s.b))));
}

/** Everything wrong with a hole as plain sentences; empty when it is playable. Used by tests and, later, the editor. */
export function checkHole(hole: Hole): string[] {
  const problems: string[] = [];
  if (hole.outline.length < 3) return ["The green needs at least 3 corners."];
  if (!Number.isInteger(hole.par) || hole.par < 1 || hole.par > 9) problems.push("Par must be a whole number from 1 to 9.");

  const spots: [string, Vec, number][] = [
    ["tee", hole.tee, CONTACT_DIST],
    ["cup", hole.cup, CUP_RADIUS + CONTACT_DIST],
  ];
  for (const [name, p, room] of spots) {
    if (!pointInPolygon(p, hole.outline)) problems.push(`The ${name} is off the green.`);
    else if (hole.blocks.some((b) => pointInPolygon(p, b))) problems.push(`The ${name} is inside a block.`);
    else if (wallClearance(p, hole) < room) problems.push(`The ${name} is too close to a wall.`);
  }
  if (inSand(hole.cup, hole)) problems.push("The cup is in sand.");
  if (inSand(hole.tee, hole)) problems.push("The tee is in sand.");
  return problems;
}
