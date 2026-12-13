/** Fixed-timestep update with rendering once per animation frame. */
export function startLoop(dt: number, update: (dt: number) => void, render: () => void): void {
  let last = performance.now();
  let acc = 0;
  const frame = (now: number): void => {
    // Clamp long gaps (tab in background, debugger) so the ball doesn't teleport.
    acc += Math.min(0.25, (now - last) / 1000);
    last = now;
    while (acc >= dt) {
      update(dt);
      acc -= dt;
    }
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
