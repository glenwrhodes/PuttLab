// Drives the level editor in headless Chrome with the real mouse, using only window.putt's handle
// positions: opens hole 3, presses E, drags the cup into the other room, checks it snapped to the
// grid, checks Esc puts a dragged tee back, then E back to play (the real hole is untouched) and E
// again (the edit is still there).
// Saves shots/edit-open.png, edit-dragging.png and edit-moved.png.
// Usage: npm run try:edit
import { mkdirSync } from "node:fs";
import { withGamePage } from "./lib/game-page.mjs";

let failed = false;
const check = (name, ok) => {
  if (!ok) failed = true;
  console.log(`${ok ? "ok  " : "FAIL"}  ${name}`);
};

await withGamePage("?hole=3", async (page) => {
  mkdirSync("shots", { recursive: true });
  const canvas = page.locator("#game");
  const putt = () => page.evaluate(() => Object.fromEntries(Object.keys(window.putt).map((k) => [k, window.putt[k]])));
  /** Client px per game px (the canvas is scaled to fit the window). */
  const scale = await page.evaluate(() => document.getElementById("game").getBoundingClientRect().width / 1280);

  const start = await putt();
  check("starts playing hole 3", start.mode === "play" && start.hole === 3);
  await page.keyboard.press("e");
  const open = await putt();
  check("E opens the editor on the same hole", open.mode === "edit" && open.hole === 3);
  check("handles sit on the tee and cup", open.cupX === start.cupX && open.teeX === start.teeX);
  await canvas.screenshot({ path: "shots/edit-open.png" });

  // Drag the cup from the right room to a spot in the left room (game px 353, 403: off-grid on purpose).
  const target = { x: 353, y: 403 };
  const to = { x: open.cupClientX + (target.x - open.cupX) * scale, y: open.cupClientY + (target.y - open.cupY) * scale };
  await page.mouse.move(open.cupClientX, open.cupClientY);
  await page.mouse.down();
  await page.mouse.move((open.cupClientX + to.x) / 2, (open.cupClientY + to.y) / 2, { steps: 8 });
  await canvas.screenshot({ path: "shots/edit-dragging.png" });
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
  const moved = await putt();
  check(`cup moved into the left room, snapped to the grid: (${moved.cupX}, ${moved.cupY})`, moved.cupX === 360 && moved.cupY === 400);
  check("tee left where it was", moved.teeX === start.teeX && moved.teeY === start.teeY);
  await page.mouse.move(10, 700);
  await canvas.screenshot({ path: "shots/edit-moved.png" });

  // Esc during a drag puts the tee back.
  await page.mouse.move(moved.teeClientX, moved.teeClientY);
  await page.mouse.down();
  await page.mouse.move(moved.teeClientX + 120 * scale, moved.teeClientY - 80 * scale, { steps: 6 });
  const mid = await putt();
  check("tee follows the drag", mid.teeX !== start.teeX);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  const back = await putt();
  check("Esc puts the tee back", back.teeX === start.teeX && back.teeY === start.teeY);

  await page.keyboard.press("e");
  const play = await putt();
  check("E goes back to play, and the real hole 3 is untouched", play.mode === "play" && play.cupX === start.cupX && play.cupY === start.cupY);
  await page.keyboard.press("E");
  const again = await putt();
  check("E again: the editor still has the moved cup", again.mode === "edit" && again.cupX === 360 && again.cupY === 400);
});

if (failed || process.exitCode) {
  console.log("EDIT FAILED");
  process.exitCode = 1;
} else console.log("EDIT OK");
