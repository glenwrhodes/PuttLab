// Adds a slope to hole 3 in the level editor and test-plays it with the real mouse in headless Chrome:
// draws a slope in the left room with the Slope tool (L), turns it downhill towards the top (Up arrow),
// makes it steeper (] twice), raises par with the + button, presses P, turns on the debug trail and
// putts straight right from the tee. Checks the putt bends uphill-side on the slope (the same putt on the
// real hole runs straight), then Esc back to the editor as it was, and that P is refused while the hole
// has a problem.
// Saves shots/test-slope-editor.png, test-rolling.png, test-stopped.png and test-refused.png.
// Usage: npm run try:test
import { mkdirSync } from "node:fs";
import { withGamePage } from "./lib/game-page.mjs";

let failed = false;
const check = (name, ok) => {
  if (!ok) failed = true;
  console.log(`${ok ? "ok  " : "FAIL"}  ${name}`);
};

await withGamePage("?hole=3&edit=1", async (page, server) => {
  mkdirSync("shots", { recursive: true });
  const canvas = page.locator("#game");
  const putt = () => page.evaluate(() => Object.fromEntries(Object.keys(window.putt).map((k) => [k, window.putt[k]])));
  const { parLayout } = await server.ssrLoadModule("/src/render/editor.ts");
  const { HOLES } = await server.ssrLoadModule("/src/core/holes.ts");
  const { simulateShot } = await server.ssrLoadModule("/src/core/sim.ts");
  const { aimFromDrag, shotVelocity } = await server.ssrLoadModule("/src/core/shot.ts");
  const first = await putt();
  const client = (p) => ({ x: first.canvasLeft + p.x * first.canvasScale, y: first.canvasTop + p.y * first.canvasScale });
  const dragGame = async (from, to) => {
    const a = client(from);
    const b = client(to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
  };

  // A slope in the left room, then turned, steepened, and par raised.
  await page.keyboard.press("l");
  check("L picks the slope tool", (await putt()).tool === "slope");
  await dragGame({ x: 320, y: 380 }, { x: 480, y: 600 });
  const drawn = await putt();
  check(`slope drawn: ${JSON.stringify(drawn.slopes[0])}`, drawn.slopes.length === 1 && drawn.slopes[0].w === 160 && drawn.slopes[0].dir.y === 1 && drawn.selected === "slope 0");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("]");
  await page.keyboard.press("]");
  const tuned = (await putt()).slopes[0];
  check(`Up arrow turns it downhill towards the top, ] ] makes it steeper: dir (${tuned.dir.x}, ${tuned.dir.y}), strength ${tuned.strength}`,
    tuned.dir.x === 0 && tuned.dir.y === -1 && tuned.strength === 320);
  const plus = parLayout().plus;
  const pb = client({ x: plus.x + plus.w / 2, y: plus.y + plus.h / 2 });
  await page.mouse.click(pb.x, pb.y);
  check("the + button raises par to 4", (await putt()).par === 4);
  await page.mouse.move(5, 5);
  await canvas.screenshot({ path: "shots/test-slope-editor.png" });

  // P: test play, debug trail on, a putt straight right from the tee through the slope.
  await page.keyboard.press("p");
  const test = await putt();
  check("P starts test play on the edited hole: ball on the tee, par 4, no strokes", test.mode === "test" && test.par === 4 && test.strokes === 0 && test.x === 250 && test.y === 500);
  await page.keyboard.press("d");
  const pull = { x: -100, y: 0 }; // game px: pull left, so the ball goes right at 100/180 of full power
  const at = client({ x: test.x, y: test.y });
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + pull.x * first.canvasScale, at.y + pull.y * first.canvasScale, { steps: 10 });
  const path = page.evaluate(
    () =>
      new Promise((resolve) => {
        const pts = [];
        const tick = () => {
          pts.push({ x: window.putt.x, y: window.putt.y });
          if (pts.length > 5 && !window.putt.moving) resolve(pts);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
  await page.mouse.up();
  await page.waitForTimeout(450);
  await canvas.screenshot({ path: "shots/test-rolling.png" });
  const pts = await path;
  await canvas.screenshot({ path: "shots/test-stopped.png" });
  const end = await putt();
  const highest = Math.min(...pts.map((p) => p.y));
  check(`one stroke taken in test play (${end.strokes})`, end.strokes === 1);
  check(`the putt bends towards the top on the slope: from y 500 it ends at y ${end.y.toFixed(0)} (highest ${highest.toFixed(0)})`, end.y < 470);
  const straight = simulateShot(HOLES[2], HOLES[2].tee, shotVelocity(aimFromDrag(HOLES[2].tee, { x: 250 + pull.x, y: 500 + pull.y })));
  check(`the same putt on the real hole 3 runs straight: ends at y ${straight.end.y.toFixed(0)}`, Math.abs(straight.end.y - 500) < 1);
  check("the round's scores are untouched by test play", end.scores.every((s) => s === null));

  // Esc: back to the editor exactly as it was.
  await page.keyboard.press("Escape");
  const back = await putt();
  check("Esc goes back to the editor with the slope, its settings, the selection and par 4 kept",
    back.mode === "edit" && back.slopes.length === 1 && back.slopes[0].strength === 320 && back.slopes[0].dir.y === -1 && back.selected === "slope 0" && back.par === 4 && back.tool === "slope");

  // P is refused while the hole has a problem: cup dropped on the neck wall.
  await dragGame({ x: back.cupX, y: back.cupY }, { x: 640, y: 340 });
  await page.keyboard.press("p");
  const refused = await putt();
  check(`P is refused while the cup is on the wall: still "${refused.mode}", ${JSON.stringify(refused.problems)}`, refused.mode === "edit" && refused.problems.length === 1);
  await page.mouse.move(5, 5);
  await canvas.screenshot({ path: "shots/test-refused.png" });
});

if (failed || process.exitCode) {
  console.log("TEST PLAY FAILED");
  process.exitCode = 1;
} else console.log("TEST PLAY OK");
