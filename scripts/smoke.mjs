// Browser smoke test in headless Chrome: the game loads without page errors, exposes window.putt,
// the debug view starts off, turns on with ?debug=1, and toggles with the D key, Tab shows the scorecard, ?hole=N picks the hole,
// and ?edit=1 or E opens the level editor.
// Usage: npm run smoke
import { mkdirSync } from "node:fs";
import { withGamePage } from "./lib/game-page.mjs";

mkdirSync("shots", { recursive: true });

const checks = [];
const check = (name, ok) => {
  checks.push(ok);
  console.log(`${ok ? "ok  " : "FAIL"}  ${name}`);
};

await withGamePage("", async (page) => {
  check("window.putt is there, ball on the tee", (await page.evaluate(() => window.putt.strokes)) === 0);
  check("starts on hole 1, par 3", (await page.evaluate(() => [window.putt.hole, window.putt.par].join())) === "1,3");
  check("debug view starts off", (await page.evaluate(() => window.putt.debug)) === false);
  await page.keyboard.press("d");
  check("D turns it on", (await page.evaluate(() => window.putt.debug)) === true);
  await page.keyboard.press("D");
  check("D again turns it off", (await page.evaluate(() => window.putt.debug)) === false);
  check("no scorecard to start with", (await page.evaluate(() => window.putt.scorecard)) === false);
  await page.keyboard.down("Tab");
  await page.waitForTimeout(100);
  check("holding Tab shows the scorecard", (await page.evaluate(() => window.putt.scorecard)) === true);
  await page.locator("#game").screenshot({ path: "shots/scorecard-tab.png" });
  await page.keyboard.up("Tab");
  check("letting go of Tab hides it", (await page.evaluate(() => window.putt.scorecard)) === false);
  check("window.putt is read-only", await page.evaluate(() => {
    try { window.putt = null; } catch { /* strict mode throws */ }
    return window.putt !== null && Object.isFrozen(window.putt);
  }));
});

await withGamePage("?debug=1", async (page) => {
  check("?debug=1 starts with it on", (await page.evaluate(() => window.putt.debug)) === true);
  await page.keyboard.press("d");
  check("D still turns it off", (await page.evaluate(() => window.putt.debug)) === false);
});

await withGamePage("?hole=2", async (page) => {
  check("?hole=2 starts on hole 2", (await page.evaluate(() => window.putt.hole)) === 2);
});

await withGamePage("?hole=99", async (page) => {
  check("?hole=99 falls back to hole 1", (await page.evaluate(() => window.putt.hole)) === 1);
});

await withGamePage("?hole=4&edit=1", async (page) => {
  const mode = () => page.evaluate(() => window.putt.mode);
  check("?edit=1 opens the editor, on the ?hole=N hole", (await mode()) === "edit" && (await page.evaluate(() => window.putt.hole)) === 4);
  check("tee and cup handle positions are given in client px", await page.evaluate(() =>
    [window.putt.teeClientX, window.putt.teeClientY, window.putt.cupClientX, window.putt.cupClientY].every(Number.isFinite)));
  await page.keyboard.down("Tab");
  await page.waitForTimeout(100);
  check("Tab does nothing in the editor", (await page.evaluate(() => window.putt.scorecard)) === false);
  await page.keyboard.up("Tab");
  await page.keyboard.press("e");
  check("E goes back to play", (await mode()) === "play");
  await page.keyboard.press("e");
  check("E opens the editor again", (await mode()) === "edit");
});

if (checks.some((ok) => !ok) || process.exitCode) {
  console.log("SMOKE FAILED");
  process.exitCode = 1;
} else console.log("SMOKE OK");
