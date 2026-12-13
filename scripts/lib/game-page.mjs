// Shared harness for headless scripts: starts Vite on a free port, opens the game in the
// Chrome already installed on this PC (headless), runs `fn(page, server)`, then shuts everything
// down. `server.ssrLoadModule("/src/...")` gives the script the real game code in Node.
// Fails (exit code 1) if the page logs any errors.
import { createServer } from "vite";
import { chromium } from "playwright-core";

export async function withGamePage(query, fn) {
  const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
  await server.listen();
  const url = server.resolvedUrls.local[0] + (query ?? "").replace(/^\//, "");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    // PUTT_DPR=2 renders like a high-DPI screen (screenshots come out 2560x1440).
    const deviceScaleFactor = Number(process.env.PUTT_DPR ?? 1);
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.putt !== undefined);
    await fn(page, server);
    if (errors.length) {
      console.error("page errors:\n" + errors.join("\n"));
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    await server.close();
  }
}
