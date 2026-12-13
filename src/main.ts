import { PRACTICE } from "./core/holes";
import { PHYSICS_DT } from "./core/physics";
import { fitView } from "./core/viewport";
import { attachPointer } from "./game/input";
import { startLoop } from "./game/loop";
import { Play, RESTART_DELAY } from "./game/play";
import { exposePuttApi } from "./game/puttApi";
import { drawAim, drawPowerMeter } from "./render/aim";
import { drawBall } from "./render/ball";
import { drawCourse } from "./render/course";
import { drawCupHole, drawFlag } from "./render/cup";
import { drawHoledBanner, drawStrokes, drawTitle } from "./render/hud";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

const play = new Play(PRACTICE);

/** Seconds the ball takes to slide to the cup centre and sink. */
const DROP_TIME = 0.18;

function resize(): void {
  const fit = fitView(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  canvas.style.width = `${fit.cssW}px`;
  canvas.style.height = `${fit.cssH}px`;
  canvas.width = fit.pixelW;
  canvas.height = fit.pixelH;
  ctx.setTransform(fit.scale, 0, 0, fit.scale, 0, 0);
}

function render(): void {
  const cup = play.course.cup;
  drawCourse(ctx, play.course);
  drawCupHole(ctx, cup);
  drawTitle(ctx);
  drawStrokes(ctx, play.strokes);

  if (play.holed) {
    const t = Math.min(1, play.holedFor / DROP_TIME);
    const p = { x: play.dropFrom.x + (cup.x - play.dropFrom.x) * t, y: play.dropFrom.y + (cup.y - play.dropFrom.y) * t };
    drawBall(ctx, p, 1 - 0.45 * t);
  } else {
    if (play.pull) drawAim(ctx, play.ball.pos, play.pull, play.aim);
    drawBall(ctx, play.ball.pos);
  }
  drawFlag(ctx, cup);

  if (play.pull) drawPowerMeter(ctx, play.aim?.power ?? 0);
  if (play.holed) drawHoledBanner(ctx, play.strokes, play.holedFor, play.holedFor >= RESTART_DELAY);
}

attachPointer(canvas, {
  down: (p) => play.pointerDown(p),
  move: (p) => play.pointerMove(p),
  up: (p) => play.pointerUp(p),
  cancel: () => play.cancelAim(),
});
window.addEventListener("keydown", (e) => {
  if (e.key === "r" || e.key === "R") play.reset();
});
exposePuttApi(() => play, canvas);

window.addEventListener("resize", resize);
resize();
startLoop(PHYSICS_DT, (dt) => play.update(dt), render);
