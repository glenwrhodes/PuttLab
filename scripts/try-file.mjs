// Saving and sharing in the level editor, in headless Chrome with the real mouse, download and file
// picker: edits hole 3 (moves the cup, adds a block, a trap and a slope, par 4), exports it to a JSON
// file, reloads the page (the localStorage draft brings the edits back), resets to the original (two
// clicks), imports the exported file and checks it is the same hole again. Then imports three bad
// files (not JSON, not a hole file, a two-corner green): each is turned away with a message and the
// hole stays as it was, with no page errors.
// Saves shots/putt-lab-hole-3.json, shots/file-imported.png and shots/file-rejected.png.
// Usage: npm run try:file
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { withGamePage } from "./lib/game-page.mjs";

let failed = false;
const check = (name, ok) => {
  if (!ok) failed = true;
  console.log(`${ok ? "ok  " : "FAIL"}  ${name}`);
};

mkdirSync("shots", { recursive: true });
const exported = resolve("shots/putt-lab-hole-3.json");

await withGamePage("?hole=3&edit=1", async (page, server) => {
  const canvas = page.locator("#game");
  const putt = () => page.evaluate(() => Object.fromEntries(Object.keys(window.putt).map((k) => [k, window.putt[k]])));
  /** Everything that makes up the hole on screen, as one comparable string. */
  const holeNow = async () => {
    const p = await putt();
    return JSON.stringify({ par: p.par, outline: p.corners, tee: [p.teeX, p.teeY], cup: [p.cupX, p.cupY], blocks: p.blocks, sand: p.sand, slopes: p.slopes });
  };
  const { fileLayout } = await server.ssrLoadModule("/src/render/editor.ts");
  const first = await putt();
  const client = (pt) => ({ x: first.canvasLeft + pt.x * first.canvasScale, y: first.canvasTop + pt.y * first.canvasScale });
  const dragGame = async (from, to) => {
    const a = client(from);
    const b = client(to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
  };
  const clickButton = async (action) => {
    const b = fileLayout()[action];
    const c = client({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
    await page.mouse.click(c.x, c.y);
  };
  const importFile = async (path) => {
    const chooser = page.waitForEvent("filechooser");
    await clickButton("import");
    await (await chooser).setFiles(path);
    await page.waitForFunction(() => window.putt.toast !== null && !window.putt.toast.startsWith("Click Reset"), null, { timeout: 5000 });
    await page.waitForTimeout(100);
  };

  const original = await holeNow();

  // Edit hole 3.
  await dragGame({ x: first.cupX, y: first.cupY }, { x: 980, y: 260 });
  await dragGame({ x: 760, y: 440 }, { x: 1100, y: 480 });
  await page.keyboard.press("s");
  await dragGame({ x: 1040, y: 200 }, { x: 1100, y: 300 });
  await page.keyboard.press("l");
  await dragGame({ x: 320, y: 380 }, { x: 480, y: 600 });
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("+");
  const edited = await holeNow();
  const e = await putt();
  check(`hole 3 edited: cup (${e.cupX}, ${e.cupY}), ${e.blocks.length} block, ${e.sand.length} trap, ${e.slopes.length} slope, par ${e.par}, no warnings`,
    e.cupX === 980 && e.blocks.length === 1 && e.sand.length === 1 && e.slopes.length === 1 && e.par === 4 && e.problems.length === 0);

  // Export: a real download.
  const download = page.waitForEvent("download");
  await clickButton("export");
  const file = await download;
  await file.saveAs(exported);
  const saved = JSON.parse(readFileSync(exported, "utf8"));
  check(`Export downloads ${file.suggestedFilename()}, a tagged hole file with par ${saved.hole?.par}`,
    file.suggestedFilename() === "putt-lab-hole-3.json" && saved.format === "putt-lab-hole" && saved.version === 1 && saved.hole.par === 4);
  check(`and says so: "${(await putt()).toast}"`, (await putt()).toast === "Exported putt-lab-hole-3.json");

  // The draft: reload the page and the edits come back.
  check("the edits are kept in a localStorage draft", (await page.evaluate(() => localStorage.getItem("putt-lab:draft:hole-3"))) !== null);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(() => window.putt !== undefined && window.putt.mode === "edit");
  check(`after a reload the draft restores the edited hole: "${(await putt()).toast}"`, (await holeNow()) === edited && (await putt()).toast?.startsWith("Restored"));

  // Reset: first click asks, second click goes back to the original and drops the draft.
  await clickButton("reset");
  check(`one click on Reset only asks: "${(await putt()).toast}"`, (await holeNow()) === edited && (await putt()).toast === "Click Reset again to throw away your edits");
  await clickButton("reset");
  check("a second click puts back the original hole 3 and clears the draft",
    (await holeNow()) === original && (await page.evaluate(() => localStorage.getItem("putt-lab:draft:hole-3"))) === null);

  // Import the exported file: the same hole as before the export.
  await importFile(exported);
  check(`Import brings back exactly the exported hole: "${(await putt()).toast}"`, (await holeNow()) === edited && (await putt()).toast === "Imported putt-lab-hole-3.json");
  await page.mouse.move(5, 5);
  await canvas.screenshot({ path: "shots/file-imported.png" });

  // Bad files: turned away with a reason, nothing changes, nothing crashes.
  const bad = [
    ["bad-not-json.json", "this is { not json", "That file isn't valid JSON."],
    ["bad-not-a-hole.json", JSON.stringify({ name: "my shopping list", items: ["eggs"] }), "That isn't a Putt Lab hole file."],
    ["bad-two-corners.json", JSON.stringify({ ...saved, hole: { ...saved.hole, outline: saved.hole.outline.slice(0, 2) } }), "The green's outline needs at least 3 corners."],
  ];
  for (const [name, text, error] of bad) {
    const path = resolve("shots", name);
    writeFileSync(path, text);
    await importFile(path);
    const after = await putt();
    check(`${name} is turned away: "${after.toast}", and the hole is unchanged`, after.toast === error && (await holeNow()) === edited);
    if (name === "bad-not-a-hole.json") {
      await page.mouse.move(5, 5);
      await canvas.screenshot({ path: "shots/file-rejected.png" });
    }
  }

  // The imported hole plays: P, then Esc.
  await page.keyboard.press("p");
  check("the imported hole test-plays", (await putt()).mode === "test" && (await putt()).par === 4);
  await page.keyboard.press("Escape");
});

if (failed || process.exitCode) {
  console.log("FILE FAILED");
  process.exitCode = 1;
} else console.log("FILE OK");
