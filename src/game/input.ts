import { clientToView } from "../core/viewport";
import type { Vec } from "../core/vec";

export interface PointerHandlers {
  down(p: Vec): void;
  move(p: Vec): void;
  up(p: Vec): void;
  cancel(): void;
}

/** Mouse/touch/pen on the canvas, converted to game pixels. Keeps tracking a drag outside the canvas. */
export function attachPointer(canvas: HTMLCanvasElement, h: PointerHandlers): void {
  canvas.style.touchAction = "none";
  const toView = (e: PointerEvent): Vec => clientToView(e.clientX, e.clientY, canvas.getBoundingClientRect());

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    h.down(toView(e));
  });
  canvas.addEventListener("pointermove", (e) => h.move(toView(e)));
  canvas.addEventListener("pointerup", (e) => h.up(toView(e)));
  canvas.addEventListener("pointercancel", () => h.cancel());
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") h.cancel();
  });
}
