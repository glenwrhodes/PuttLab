// Draws blocks and sand in the level editor with the real mouse in headless Chrome: opens hole 3 in
// the editor, draws a block across the right room, clicks the Sand button and draws a trap next to the
// cup. Then draws a second trap over the cup (a warning), deletes it with Delete (the warning clears),
// moves the block, switches back with B, and checks play mode's hole 3 never changed.
// Saves shots/shapes-drawing.png, shapes-done.png and shapes-warning.png.
// Usage: npm run try:shapes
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
  const { toolbarLayout } = await server.ssrLoadModule("/src/render/editor.ts");
  const first = await putt();
  /** Game px to client px, from window.putt's canvas position and scale. */
  const client = (p) => ({ x: first.canvasLeft + p.x * first.canvasScale, y: first.canvasTop + p.y * first.canvasScale });
  const press = async (p) => {
    const c = client(p);
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
  };
  const moveTo = async (p) => {
    const c = client(p);
    await page.mouse.move(c.x, c.y, { steps: 8 });
  };
  const dragGame = async (from, to) => {
    await press(from);
    await moveTo(to);
    await page.mouse.up();
  };
  const away = () => page.mouse.move(5, 5);

  check("editor open on hole 3 with the block tool, no shapes yet", first.mode === "edit" && first.tool === "block" && first.blocks.length === 0 && first.sand.length === 0);

  // A block across the right room (walls at x 720 and 1140).
  await press({ x: 760, y: 440 });
  await moveTo({ x: 1100, y: 480 });
  await canvas.screenshot({ path: "shots/shapes-drawing.png" });
  await page.mouse.up();
  const afterBlock = await putt();
  check(`block drawn across the right room: ${JSON.stringify(afterBlock.blocks[0]?.[0])} to ${JSON.stringify(afterBlock.blocks[0]?.[2])}`,
    afterBlock.blocks.length === 1 && afterBlock.blocks[0][0].x === 760 && afterBlock.blocks[0][0].y === 440 && afterBlock.blocks[0][2].x === 1100 && afterBlock.blocks[0][2].y === 480);
  check("the new block is selected, and the hole is still fine", afterBlock.selected === "block 0" && afterBlock.problems.length === 0);

  // The Sand button, then a trap just right of the cup (1020, 240).
  const sandButton = toolbarLayout().sand;
  const sb = client({ x: sandButton.x + sandButton.w / 2, y: sandButton.y + sandButton.h / 2 });
  await page.mouse.click(sb.x, sb.y);
  check("the Sand button switches the tool", (await putt()).tool === "sand");
  await dragGame({ x: 1060, y: 200 }, { x: 1120, y: 300 });
  const afterSand = await putt();
  check(`sand trap drawn next to the cup (${afterSand.sand[0]?.length} corners)`, afterSand.sand.length === 1 && afterSand.sand[0].length === 8 && afterSand.selected === "sand 0");
  check("block and trap together: no warnings", afterSand.problems.length === 0);
  await away();
  await canvas.screenshot({ path: "shots/shapes-done.png" });

  // A second trap right over the cup: warned about, then deleted.
  await dragGame({ x: 960, y: 180 }, { x: 1040, y: 300 });
  const swallowed = await putt();
  check(`a trap over the cup is flagged: ${JSON.stringify(swallowed.problems)}`, swallowed.sand.length === 2 && swallowed.problems.join() === "The cup is in sand.");
  await away();
  await canvas.screenshot({ path: "shots/shapes-warning.png" });
  await page.keyboard.press("Delete");
  const deleted = await putt();
  check("Delete removes that trap and the warning clears", deleted.sand.length === 1 && deleted.problems.length === 0 && deleted.selected === null);

  // Move the block down 60 px by dragging it.
  await dragGame({ x: 930, y: 460 }, { x: 930, y: 520 });
  const movedBlock = await putt();
  check(`dragging the block moves it: top now at y ${movedBlock.blocks[0][0].y}`, movedBlock.blocks[0][0].y === 500 && movedBlock.blocks[0][0].x === 760);

  await page.keyboard.press("b");
  check("B switches back to blocks", (await putt()).tool === "block");
  await page.keyboard.press("e");
  const play = await putt();
  check("back in play, the real hole 3 still has no blocks or sand", play.mode === "play" && play.blocks.length === 0 && play.sand.length === 0);
});

if (failed || process.exitCode) {
  console.log("SHAPES FAILED");
  process.exitCode = 1;
} else console.log("SHAPES OK");
