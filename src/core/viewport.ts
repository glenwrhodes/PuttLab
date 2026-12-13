/** The game always draws in this logical resolution; the canvas is scaled to fit the window. */
export const VIEW_W = 1280;
export const VIEW_H = 720;

export interface Fit {
  /** CSS size of the canvas element, in CSS pixels. */
  cssW: number;
  cssH: number;
  /** Backing-store size, in device pixels (sharp on high-DPI screens). */
  pixelW: number;
  pixelH: number;
  /** Device pixels per logical unit: pass to ctx.setTransform. */
  scale: number;
}

/** Largest 16:9 box that fits the window, letterboxed. */
export function fitView(winW: number, winH: number, dpr = 1): Fit {
  const cssScale = Math.max(0.01, Math.min(winW / VIEW_W, winH / VIEW_H));
  const cssW = Math.floor(VIEW_W * cssScale);
  const cssH = Math.floor(VIEW_H * cssScale);
  const pixelW = Math.round(cssW * dpr);
  const pixelH = Math.round(cssH * dpr);
  return { cssW, cssH, pixelW, pixelH, scale: pixelW / VIEW_W };
}
