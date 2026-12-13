import { VIEW_W, VIEW_H, fitView } from "./core/viewport";
import { PALETTE } from "./render/palette";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

function resize(): void {
  const fit = fitView(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  canvas.style.width = `${fit.cssW}px`;
  canvas.style.height = `${fit.cssH}px`;
  canvas.width = fit.pixelW;
  canvas.height = fit.pixelH;
  ctx.setTransform(fit.scale, 0, 0, fit.scale, 0, 0);
  draw();
}

function draw(): void {
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 120px ui-rounded, "Segoe UI Rounded", "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText("Putt Lab", VIEW_W / 2 + 6, VIEW_H / 2 + 8);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText("Putt Lab", VIEW_W / 2, VIEW_H / 2);
}

window.addEventListener("resize", resize);
resize();
