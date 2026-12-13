// Takes one real shot in headless Chrome with the mouse, using window.putt to find the ball.
// Saves shots/putt-aim.png, putt-rolling.png, putt-stopped.png, plus putt-trace.png (the straight
// aim line dashed against the real path), and checks the ball set off the opposite way to the pull
// and came to rest on the canvas. It also replays the shot in Node with the real physics and
// checks the browser ended up in the same place.
//
// Usage: npm run try:putt -- [pullX] [pullY] [--without=sand|slopes] [--debug] [--frames=0.6,1.2]
//   pull offset from the ball in CSS px (default -150 60).
//   --without=sand also draws (blue) where the same shot would have gone with no sand on the hole.
//   --debug plays it with the physics debug view on (?debug=1).
//   --frames saves shots/putt-at-<t>s.png at those times (seconds after release).
import { mkdirSync } from "node:fs";
import { withGamePage } from "./lib/game-page.mjs";

const args = process.argv.slice(2);
const nums = args.filter((a) => !a.startsWith("--")).map(Number);
const pullX = nums[0] ?? -150;
const pullY = nums[1] ?? 60;
const without = args.find((a) => a.startsWith("--without="))?.split("=")[1];
if (without && !["sand", "slopes"].includes(without)) {
  console.error(`--without must be sand or slopes, not "${without}"`);
  process.exit(2);
}
const debug = args.includes("--debug");
const frames = (args.find((a) => a.startsWith("--frames="))?.split("=")[1] ?? "")
  .split(",")
  .filter(Boolean)
  .map(Number)
  .sort((a, b) => a - b);

await withGamePage(debug ? "?debug=1" : "", async (page, server) => {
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
  const released = Date.now();
  const at = async (seconds) => {
    const wait = released + seconds * 1000 - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
  };
  await at(0.45);
  const rolling = await putt();
  await canvas.screenshot({ path: "shots/putt-rolling.png" });
  for (const t of frames) {
    await at(t);
    const p = await putt();
    await canvas.screenshot({ path: `shots/putt-at-${t}s.png` });
    console.log(`frame   ${t}s: ball (${p.x.toFixed(0)}, ${p.y.toFixed(0)}) at ${p.speed.toFixed(0)} px/s -> shots/putt-at-${t}s.png`);
  }

  const t0 = Date.now();
  await page.waitForFunction(() => !window.putt.moving, null, { timeout: 10000 });
  const end = await putt();
  if (end.holed) await page.waitForTimeout(700); // let the drop and the banner play
  await canvas.screenshot({ path: "shots/putt-stopped.png" });

  const path = await pathDone;

  // Replay the same shot with the game's own code in Node: once as played, once without a feature.
  const { PRACTICE } = await server.ssrLoadModule("/src/core/holes.ts");
  const { aimFromDrag, shotVelocity } = await server.ssrLoadModule("/src/core/shot.ts");
  const { simulateShot } = await server.ssrLoadModule("/src/core/sim.ts");
  const tee = { x: start.x, y: start.y };
  const vel = shotVelocity(aimFromDrag(tee, { x: tee.x + pullX, y: tee.y + pullY }));
  const sim = simulateShot(PRACTICE, tee, vel);
  let ghost = null;
  if (without) {
    const ghostPath = [];
    const result = simulateShot({ ...PRACTICE, [without]: [] }, tee, vel, undefined, 20, ghostPath);
    ghost = { path: ghostPath.map((p) => [p.x, p.y]), result };
  }

  // Trace frame: straight aim line (white dashes), the real path (pink) and, with --without, the
  // path the shot would have taken without that feature (blue dashes). Drawn on a temporary overlay.
  await page.evaluate(
    ({ path, ghost, start, pull }) => {
      const game = document.getElementById("game");
      const r = game.getBoundingClientRect();
      const o = document.createElement("canvas");
      o.id = "trace-overlay";
      o.width = r.width;
      o.height = r.height;
      Object.assign(o.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, pointerEvents: "none" });
      document.body.appendChild(o);
      const g = o.getContext("2d");
      const k = r.width / 1280;
      const line = (pts, color, dash) => {
        g.setLineDash(dash);
        g.strokeStyle = color;
        g.lineWidth = 3;
        g.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x * k, y * k) : g.lineTo(x * k, y * k)));
        g.stroke();
      };
      const len = Math.hypot(pull.x, pull.y);
      line([[start.x, start.y], [start.x - (pull.x / len) * 1500, start.y - (pull.y / len) * 1500]], "rgba(255,255,255,0.95)", [10, 9]);
      if (ghost) {
        line(ghost, "rgba(70, 100, 210, 0.9)", [6, 6]);
        const [ex, ey] = ghost[ghost.length - 1];
        g.setLineDash([]);
        g.strokeStyle = "rgba(70, 100, 210, 0.9)";
        g.beginPath();
        g.arc(ex * k, ey * k, 10 * k, 0, Math.PI * 2);
        g.stroke();
      }
      line(path, "rgba(230, 90, 120, 0.9)", []);
    },
    { path, ghost: ghost?.path ?? null, start: tee, pull: { x: pullX, y: pullY } },
  );
  await canvas.screenshot({ path: "shots/putt-trace.png" });
  await page.evaluate(() => document.getElementById("trace-overlay").remove());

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
  console.log(
    end.holed ? `cup     HOLED` : `cup     not holed; closest pass ${best.d.toFixed(1)} px from centre at ~${best.speed.toFixed(0)} px/s`,
  );
  const simGap = Math.hypot(sim.end.x - end.x, sim.end.y - end.y);
  console.log(`replay  Node physics ends at ${fmt(sim.end)}${sim.holed ? " (holed)" : ""}: ${simGap.toFixed(2)} px from the browser`);
  if (ghost) {
    const r = ghost.result;
    console.log(`without ${without}: ${r.holed ? "holed" : `would have stopped at ${fmt(r.end)}`}, ${Math.hypot(r.end.x - end.x, r.end.y - end.y).toFixed(0)} px from where it did`);
  }

  // The ball must set off the opposite way to the pull (checked 450 ms in, before walls can turn it round much).
  const opposite = (rolling.x - start.x) * -pullX + (rolling.y - start.y) * -pullY > 0;
  const onCanvas = end.x >= end.radius && end.x <= 1280 - end.radius && end.y >= end.radius && end.y <= 720 - end.radius;
  const ok = aiming.aiming && rolling.moving && opposite && onCanvas && end.strokes === 1 && simGap < 0.5 && sim.holed === end.holed;
  console.log(ok ? "PASS" : "FAIL");
  if (!ok) process.exitCode = 1;
});
