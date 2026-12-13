import { PHYSICS_DT } from "./core/physics";
import { VIEW_W, VIEW_H, fitView } from "./core/viewport";
import { attachPointer } from "./game/input";
import { startLoop } from "./game/loop";
import { Play } from "./game/play";
import { exposePuttApi } from "./game/puttApi";
import { drawAim, drawPowerMeter } from "./render/aim";
import { drawBall } from "./render/ball";
import { FONT, PALETTE } from "./render/palette";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

const play = new Play({ x: 240, y: VIEW_H / 2 }, { minX: 0, minY: 0, maxX: VIEW_W, maxY: VIEW_H });

function resize(): void {
  const fit = fitView(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  canvas.style.width = `${fit.cssW}px`;
  canvas.style.height = `${fit.cssH}px`;
  canvas.width = fit.pixelW;
  canvas.height = fit.pixelH;
  ctx.setTransform(fit.scale, 0, 0, fit.scale, 0, 0);
}

function render(): void {
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.font = `800 28px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText("Putt Lab", 32, 26);

  if (play.pull) drawAim(ctx, play.ball.pos, play.pull, play.aim);
  drawBall(ctx, play.ball.pos);
  if (play.pull) drawPowerMeter(ctx, play.aim?.power ?? 0);
}

attachPointer(canvas, {
  down: (p) => play.pointerDown(p),
  move: (p) => play.pointerMove(p),
  up: (p) => play.pointerUp(p),
  cancel: () => play.cancelAim(),
});
exposePuttApi(() => play, canvas);

window.addEventListener("resize", resize);
resize();
startLoop(PHYSICS_DT, (dt) => play.update(dt), render);
