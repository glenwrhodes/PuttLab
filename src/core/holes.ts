import type { Course } from "./course";

/**
 * Test green: a chamfered rectangle with one block in the middle. The block stands on the straight
 * line from the tee to the cup, so you have to go round it or bank off a wall.
 */
export const PRACTICE: Course = {
  outline: [
    { x: 200, y: 100 },
    { x: 1080, y: 100 },
    { x: 1160, y: 180 },
    { x: 1160, y: 530 },
    { x: 1080, y: 610 },
    { x: 200, y: 610 },
    { x: 120, y: 530 },
    { x: 120, y: 180 },
  ],
  blocks: [
    [
      { x: 590, y: 260 },
      { x: 690, y: 260 },
      { x: 690, y: 450 },
      { x: 590, y: 450 },
    ],
  ],
  tee: { x: 280, y: 355 },
  cup: { x: 980, y: 355 },
  // A strip between the block and the cup, tilting down towards the bottom wall.
  slopes: [{ x: 730, y: 100, w: 170, h: 510, dir: { x: 0, y: 1 }, strength: 320 }],
  // Behind the cup, where the bank shot ends up if it is hit a little too hard.
  sand: [
    [
      { x: 1032, y: 252 },
      { x: 1078, y: 214 },
      { x: 1122, y: 232 },
      { x: 1136, y: 298 },
      { x: 1122, y: 368 },
      { x: 1074, y: 394 },
      { x: 1034, y: 366 },
      { x: 1018, y: 308 },
    ],
  ],
};
