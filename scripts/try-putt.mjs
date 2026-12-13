// Takes one real shot in headless Chrome with the mouse, using window.putt to find the ball.
// Saves shots/putt-aim.png, putt-rolling.png, putt-stopped.png and checks the ball rolled
// the opposite way to the pull and came to rest on the canvas.
// Usage: npm run try:putt -- [pullX] [pullY]   (pull offset from the ball in CSS px, default -150 60)
import { mkdirSync } from "node:fs";
import { withGamePage } from "./lib/game-page.mjs";

const pullX = Number(process.argv[2] ?? -150);
const pullY = Number(process.argv[3] ?? 60);

await withGamePage("", async (page) => {
  mkdirSync("shots", { recursive: true });
  const canvas = page.locator("#game");
  const putt = () => page.evaluate(() => ({ ...Object.fromEntries(Object.keys(window.putt).map((k) => [k, window.putt[k]])) }));

  const start = await putt();
  await page.mouse.move(start.clientX, start.clientY);
  await page.mouse.down();
  await page.mouse.move(start.clientX + pullX, start.clientY + pullY, { steps: 12 });
  const aiming = await putt();
  await canvas.screenshot({ path: "shots/putt-aim.png" });

  // Record the ball's path every animation frame until it stops.
  const pathDone = page.evaluate(
    () =>
      new Promise((resolve) => {
        const path = [];
        const tick = () => {
          path.push([Math.round(window.putt.x), Math.round(window.putt.y), Math.round(window.putt.speed)]);
          if (path.length > 5 && !window.putt.moving) resolve(path);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
  await page.mouse.up();
  await page.waitForTimeout(450);
  const rolling = await putt();
  await canvas.screenshot({ path: "shots/putt-rolling.png" });

  const t0 = Date.now();
  await page.waitForFunction(() => !window.putt.moving, null, { timeout: 10000 });
  const end = await putt();
  if (end.holed) await page.waitForTimeout(700); // let the drop and the banner play
  await canvas.screenshot({ path: "shots/putt-stopped.png" });

  const path = await pathDone;
  const every = Math.max(1, Math.floor(path.length / 12));
  const fmt = (p) => `(${p.x.toFixed(0)}, ${p.y.toFixed(0)})`;
  console.log(`path    ${path.filter((_, i) => i % every === 0).map(([x, y]) => `${x},${y}`).join("  ")}`);
  console.log(`start   ${fmt(start)}`);
  console.log(`aiming  ${aiming.aiming}`);
  console.log(`rolling ${fmt(rolling)} at ${rolling.speed.toFixed(0)} px/s`);
  console.log(`stopped ${fmt(end)} after ~${((Date.now() - t0) / 1000 + 0.45).toFixed(1)} s, strokes ${end.strokes}, wall bounces ${end.bounces}`);
  // Closest pass over the cup, from the per-frame path.
  let best = { d: Infinity, speed: 0 };
  for (const [x, y, speed] of path) {
    const d = Math.hypot(x - end.cupX, y - end.cupY);
    if (d < best.d) best = { d, speed };
  }
  const passSpeed = best.speed;
  console.log(
    end.holed
      ? `cup     HOLED`
      : `cup     not holed; closest pass ${best.d.toFixed(1)} px from centre at ~${passSpeed.toFixed(0)} px/s`,
  );

  // The ball must set off the opposite way to the pull (checked 450 ms in, before walls can turn it round much).
  const opposite = (rolling.x - start.x) * -pullX + (rolling.y - start.y) * -pullY > 0;
  const onCanvas = end.x >= end.radius && end.x <= 1280 - end.radius && end.y >= end.radius && end.y <= 720 - end.radius;
  const ok = aiming.aiming && rolling.moving && opposite && onCanvas && end.strokes === 1;
  console.log(ok ? "PASS" : "FAIL");
  if (!ok) process.exitCode = 1;
});
