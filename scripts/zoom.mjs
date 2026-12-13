// Crops a region of a PNG and enlarges it (nearest-neighbour) for checking rendering details.
// Uses the installed Chrome headless for the image work, so no extra packages are needed.
// Usage: npm run zoom -- <in.png> <out.png> <x> <y> <w> <h> [factor=3]
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const [src, out, x, y, w, h, factor = "3"] = process.argv.slice(2);
if (!h) {
  console.error("usage: npm run zoom -- <in.png> <out.png> <x> <y> <w> <h> [factor]");
  process.exit(2);
}
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  const data = await page.evaluate(
    async ({ b64, x, y, w, h, f }) => {
      const img = new Image();
      img.src = "data:image/png;base64," + b64;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = w * f;
      c.height = h * f;
      const g = c.getContext("2d");
      g.imageSmoothingEnabled = false;
      g.drawImage(img, x, y, w, h, 0, 0, w * f, h * f);
      return c.toDataURL("image/png").split(",")[1];
    },
    { b64: readFileSync(src).toString("base64"), x: +x, y: +y, w: +w, h: +h, f: +factor },
  );
  writeFileSync(out, Buffer.from(data, "base64"));
  console.log(`zoom: ${out} (${w}x${h} at ${factor}x from ${src})`);
} finally {
  await browser.close();
}
