import { HOLES } from "./core/holes";
import { PHYSICS_DT } from "./core/physics";
import type { Vec } from "./core/vec";
import { fitView } from "./core/viewport";
import { attachPointer } from "./game/input";
import { startLoop } from "./game/loop";
import { SCORECARD_DELAY } from "./game/play";
import { exposePuttApi } from "./game/puttApi";
import { Round, holeFromQuery } from "./game/round";
import { debugFromQuery } from "./game/trace";
import { drawDebug } from "./render/debug";
import { drawAim, drawPowerMeter } from "./render/aim";
import { drawBall } from "./render/ball";
import { CourseArt } from "./render/course";
import { drawFlag } from "./render/cup";
import { drawHoleLabel, drawHoledBanner, drawStrokes, drawTitle, holedMessage, moveOnPrompt } from "./render/hud";
import { drawFinalScreen, finalLayout, inBox } from "./render/final";
import { drawScorecard } from "./render/scorecard";
import { drawSlopeArrows } from "./render/slope";
import { drawOccluders } from "./render/walls";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

const round = new Round(HOLES, holeFromQuery(window.location.search, HOLES.length));
/** Static art for the hole being played; rebuilt when the round moves on. */
let art = new CourseArt(round.hole);
let viewScale = 1;
/** Physics overlay: on with ?debug=1, toggled with D. */
let debug = debugFromQuery(window.location.search);

/** Tab is held down: show the scorecard over the hole. */
let tabHeld = false;
/** Seconds the scorecard has been on screen (0 when hidden), for its pop-in. */
let cardFor = 0;
/** The card is up after each hole (once the banner has had its moment) and whenever Tab is held. */
const cardShown = (): boolean => tabHeld || round.cardDue;
/** After the last hole the final screen replaces the card: total, Play again, copyright. */
const finalShown = (): boolean => round.finished && round.cardDue;
/** Last pointer position in game pixels, for the Play again button's hover. */
let pointer: Vec = { x: -1, y: -1 };
const overPlayAgain = (): boolean => finalShown() && inBox(pointer, finalLayout().button);

/** Seconds the ball takes to slide to the cup centre and sink. */
const DROP_TIME = 0.18;

function resize(): void {
  const fit = fitView(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  canvas.style.width = `${fit.cssW}px`;
  canvas.style.height = `${fit.cssH}px`;
  canvas.width = fit.pixelW;
  canvas.height = fit.pixelH;
  viewScale = fit.scale;
  ctx.setTransform(fit.scale, 0, 0, fit.scale, 0, 0);
}

function render(): void {
  const t = performance.now() / 1000;
  const play = round.play;
  if (art.course !== play.course) art = new CourseArt(play.course);
  const cup = play.course.cup;
  art.drawGround(ctx, viewScale);
  for (const s of play.course.slopes) drawSlopeArrows(ctx, s, play.course.outline, t);
  art.drawWalls(ctx, viewScale);

  let ballPos: Vec;
  let ballSize = 1;
  if (play.holed) {
    const k = Math.min(1, play.holedFor / DROP_TIME);
    ballPos = { x: play.dropFrom.x + (cup.x - play.dropFrom.x) * k, y: play.dropFrom.y + (cup.y - play.dropFrom.y) * k };
    ballSize = 1 - 0.45 * k;
  } else {
    ballPos = play.ball.pos;
    if (play.pull) drawAim(ctx, ballPos, play.pull, play.aim);
  }

  // Whichever is further south (nearer the viewer) is drawn last.
  const ballInFront = !play.holed && ballPos.y > cup.y;
  if (ballInFront) drawFlag(ctx, cup, t);
  drawBall(ctx, ballPos, ballSize);
  if (!play.holed) drawOccluders(ctx, art.pieces, ballPos);
  if (!ballInFront) drawFlag(ctx, cup, t);
  if (debug) drawDebug(ctx, play);

  drawTitle(ctx);
  drawHoleLabel(ctx, round.number, round.hole.par);
  drawStrokes(ctx, play.strokes);
  if (play.pull) drawPowerMeter(ctx, play.aim?.power ?? 0);
  if (play.holed) drawHoledBanner(ctx, play.strokes, play.holedFor, SCORECARD_DELAY);
  if (finalShown()) {
    drawFinalScreen(ctx, round.card, { appear: cardFor / 0.3, hover: overPlayAgain(), ready: round.canMoveOn });
  } else if (cardShown()) {
    // After a hole the card keeps room for its prompt from the start, so it doesn't jump when the prompt appears.
    const prompt = play.holed ? (round.canMoveOn ? moveOnPrompt(round.number + 1) : "") : null;
    drawScorecard(ctx, round.card, {
      title: play.holed ? holedMessage(play.strokes) : "Scorecard",
      current: round.index,
      prompt,
      appear: cardFor / 0.2,
    });
  }
  canvas.style.cursor = overPlayAgain() && round.canMoveOn ? "pointer" : "";
}

attachPointer(canvas, {
  down: (p) => {
    pointer = p;
    if (!finalShown()) round.pointerDown(p);
    else if (overPlayAgain()) round.playAgain();
  },
  move: (p) => {
    pointer = p;
    round.play.pointerMove(p);
  },
  up: (p) => round.play.pointerUp(p),
  cancel: () => round.play.cancelAim(),
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Tab") {
    e.preventDefault(); // keep focus where it is
    tabHeld = true;
  }
  if ((e.key === "Enter" || e.key === " ") && finalShown()) round.playAgain();
  if ((e.key === "r" || e.key === "R") && !round.finished) round.play.reset();
  if (e.key === "d" || e.key === "D") debug = !debug;
});
window.addEventListener("keyup", (e) => {
  if (e.key === "Tab") tabHeld = false;
});
window.addEventListener("blur", () => (tabHeld = false));
exposePuttApi(round, canvas, () => debug, cardShown, finalShown);

window.addEventListener("resize", resize);
resize();
startLoop(
  PHYSICS_DT,
  (dt) => {
    round.update(dt);
    cardFor = cardShown() ? cardFor + dt : 0;
  },
  render,
);
