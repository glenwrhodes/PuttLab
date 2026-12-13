// Headless screenshot of the game, using the Chrome already installed on this PC.
// Usage: npm run shot -- [query] [outfile]   e.g. npm run shot -- "?hole=3" shots/hole3.png
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { withGamePage } from "./lib/game-page.mjs";

const query = process.argv[2] ?? "";
const out = process.argv[3] ?? "shots/latest.png";

await withGamePage(query, async (page) => {
  await page.waitForTimeout(300);
  mkdirSync(dirname(out), { recursive: true });
  await page.locator("#game").screenshot({ path: out });
  const size = await page.evaluate(() => {
    const c = document.getElementById("game");
    return { css: `${c.clientWidth}x${c.clientHeight}`, pixels: `${c.width}x${c.height}` };
  });
  console.log(`screenshot: ${out}  canvas css ${size.css}, pixels ${size.pixels}`);
});
