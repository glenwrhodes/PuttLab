import type { Course } from "./course";

/** One hole of the round: a course plus its par. Plain data, like Course. */
export interface Hole extends Course {
  par: number;
}

/**
 * Hole 1, the original test green: a chamfered rectangle with one block in the middle. The block stands on the straight
 * line from the tee to the cup, so you have to go round it or bank off a wall.
 */
export const PRACTICE: Hole = {
  par: 3,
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

/**
 * Hole 2, the dogleg: a long fairway along the bottom that turns up the right-hand side to the cup.
 * A diamond in the elbow splits the turn, so you either play round it or bank off it.
 */
export const DOGLEG: Hole = {
  par: 3,
  outline: [
    { x: 200, y: 440 },
    { x: 880, y: 440 },
    { x: 880, y: 170 },
    { x: 940, y: 110 },
    { x: 1080, y: 110 },
    { x: 1140, y: 170 },
    { x: 1140, y: 560 },
    { x: 1080, y: 620 },
    { x: 200, y: 620 },
    { x: 140, y: 560 },
    { x: 140, y: 500 },
  ],
  blocks: [
    [
      { x: 1010, y: 480 },
      { x: 1050, y: 520 },
      { x: 1010, y: 560 },
      { x: 970, y: 520 },
    ],
  ],
  tee: { x: 230, y: 530 },
  cup: { x: 1010, y: 200 },
  slopes: [],
  sand: [],
};

/**
 * Hole 3, the gate: two rooms joined by a narrow neck. The tee and cup are offset so the straight
 * line between them clips the neck; you have to thread it, then putt.
 */
export const GATE: Hole = {
  par: 3,
  outline: [
    { x: 200, y: 130 },
    { x: 500, y: 130 },
    { x: 560, y: 190 },
    { x: 560, y: 330 },
    { x: 720, y: 330 },
    { x: 720, y: 190 },
    { x: 780, y: 130 },
    { x: 1080, y: 130 },
    { x: 1140, y: 190 },
    { x: 1140, y: 550 },
    { x: 1080, y: 610 },
    { x: 780, y: 610 },
    { x: 720, y: 550 },
    { x: 720, y: 410 },
    { x: 560, y: 410 },
    { x: 560, y: 550 },
    { x: 500, y: 610 },
    { x: 200, y: 610 },
    { x: 140, y: 550 },
    { x: 140, y: 190 },
  ],
  blocks: [],
  tee: { x: 250, y: 500 },
  cup: { x: 1020, y: 240 },
  slopes: [],
  sand: [],
};

/**
 * Hole 4, the hairpin: a tongue of wall splits the green into two arms joined on the right. Too
 * far to go round in one, so bank off the far wall into the top arm, then putt back to the cup.
 */
export const HAIRPIN: Hole = {
  par: 3,
  outline: [
    { x: 200, y: 110 },
    { x: 1080, y: 110 },
    { x: 1140, y: 170 },
    { x: 1140, y: 570 },
    { x: 1080, y: 630 },
    { x: 200, y: 630 },
    { x: 140, y: 570 },
    { x: 140, y: 410 },
    { x: 780, y: 410 },
    { x: 800, y: 390 },
    { x: 800, y: 350 },
    { x: 780, y: 330 },
    { x: 140, y: 330 },
    { x: 140, y: 170 },
  ],
  blocks: [],
  tee: { x: 240, y: 520 },
  cup: { x: 260, y: 220 },
  slopes: [],
  sand: [],
};

/**
 * Hole 5, bumpers: a diamond sits right on the line to the cup and two squares guard the cup's
 * approach from above and below, so a ball deflected round the diamond has to come back through the middle.
 */
export const BUMPERS: Hole = {
  par: 3,
  outline: [
    { x: 200, y: 140 },
    { x: 1080, y: 140 },
    { x: 1140, y: 200 },
    { x: 1140, y: 540 },
    { x: 1080, y: 600 },
    { x: 200, y: 600 },
    { x: 140, y: 540 },
    { x: 140, y: 200 },
  ],
  blocks: [
    [
      { x: 640, y: 300 },
      { x: 710, y: 370 },
      { x: 640, y: 440 },
      { x: 570, y: 370 },
    ],
    [
      { x: 830, y: 220 },
      { x: 890, y: 220 },
      { x: 890, y: 280 },
      { x: 830, y: 280 },
    ],
    [
      { x: 830, y: 460 },
      { x: 890, y: 460 },
      { x: 890, y: 520 },
      { x: 830, y: 520 },
    ],
  ],
  tee: { x: 240, y: 370 },
  cup: { x: 1040, y: 370 },
  slopes: [],
  sand: [],
};

/** The round, in order. */
export const HOLES: readonly Hole[] = [PRACTICE, DOGLEG, GATE, HAIRPIN, BUMPERS];
