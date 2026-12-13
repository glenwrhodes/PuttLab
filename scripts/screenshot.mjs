// Headless screenshot of the running game, using the Chrome already installed on this PC.
// Starts its own Vite server on a free port and shuts it down afterwards.
// Usage: npm run shot -- [query] [outfile]   e.g. npm run shot -- "?hole=3" shots/hole3.png
import { createServer } from "vite";
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const query = process.argv[2] ?? "";
const out = process.argv[3] ?? "shots/latest.png";

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
await server.listen();
const url = server.resolvedUrls.local[0] + query.replace(/^\//, "");
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  mkdirSync(dirname(out), { recursive: true });
  await page.locator("#game").screenshot({ path: out });
  const size = await page.evaluate(() => {
    const c = document.getElementById("game");
    return { css: `${c.clientWidth}x${c.clientHeight}`, pixels: `${c.width}x${c.height}` };
  });
  console.log(`screenshot: ${out}  canvas css ${size.css}, pixels ${size.pixels}`);
  if (errors.length) {
    console.error("page errors:\n" + errors.join("\n"));
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await server.close();
}
