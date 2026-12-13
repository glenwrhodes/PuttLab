// Browser smoke test in headless Chrome: the game loads without page errors, exposes window.putt,
// and the debug view starts off, turns on with ?debug=1, and toggles with the D key.
// Usage: npm run smoke
import { withGamePage } from "./lib/game-page.mjs";

const checks = [];
const check = (name, ok) => {
  checks.push(ok);
  console.log(`${ok ? "ok  " : "FAIL"}  ${name}`);
};

await withGamePage("", async (page) => {
  check("window.putt is there, ball on the tee", (await page.evaluate(() => window.putt.strokes)) === 0);
  check("debug view starts off", (await page.evaluate(() => window.putt.debug)) === false);
  await page.keyboard.press("d");
  check("D turns it on", (await page.evaluate(() => window.putt.debug)) === true);
  await page.keyboard.press("D");
  check("D again turns it off", (await page.evaluate(() => window.putt.debug)) === false);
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

if (checks.some((ok) => !ok) || process.exitCode) {
  console.log("SMOKE FAILED");
  process.exitCode = 1;
} else console.log("SMOKE OK");
