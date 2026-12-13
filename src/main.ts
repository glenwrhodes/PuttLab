import { HOLES } from "./core/holes";
import { PHYSICS_DT } from "./core/physics";
import type { Vec } from "./core/vec";
import { fitView } from "./core/viewport";
import { attachPointer } from "./game/input";
import { startLoop } from "./game/loop";
import { exposePuttApi } from "./game/puttApi";
import { Round, holeFromQuery } from "./game/round";
import { debugFromQuery } from "./game/trace";
import { drawDebug } from "./render/debug";
import { drawAim, drawPowerMeter } from "./render/aim";
import { drawBall } from "./render/ball";
import { CourseArt } from "./render/course";
import { drawFlag } from "./render/cup";
import { drawHoleLabel, drawHoledBanner, drawStrokes, drawTitle, moveOnPrompt } from "./render/hud";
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
  if (play.holed) {
    const prompt = round.canMoveOn ? moveOnPrompt(round.isLastHole ? null : round.number + 1) : null;
    drawHoledBanner(ctx, play.strokes, play.holedFor, prompt);
  }
}

attachPointer(canvas, {
  down: (p) => round.pointerDown(p),
  move: (p) => round.play.pointerMove(p),
  up: (p) => round.play.pointerUp(p),
  cancel: () => round.play.cancelAim(),
});
window.addEventListener("keydown", (e) => {
  if (e.key === "r" || e.key === "R") round.play.reset();
  if (e.key === "d" || e.key === "D") debug = !debug;
});
exposePuttApi(round, canvas, () => debug);

window.addEventListener("resize", resize);
resize();
startLoop(PHYSICS_DT, (dt) => round.update(dt), render);
