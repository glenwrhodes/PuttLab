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
};
