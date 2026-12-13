// Plays holes out with the real mouse in headless Chrome, clicking on from each to the next, in one game.
// Shot 1 is the hole's par route shot (tests/parRoutes.ts); after that, each putt is worked out in
// Node with the game's own physics from wherever the ball really stopped, using whole-pixel pulls
// whose neighbours also drop, so mouse rounding can't make it miss.
// Saves shots/hole<N>-start.png, hole<N>-holed.png (the banner) and hole<N>-card.png (the scorecard with its
// prompt) for each hole, and checks the card keeps every score so far.
// Usage: npm run play:hole -- [first hole] [last hole]   (defaults 1, and last = first)
//   e.g. npm run play:hole -- 1 5   plays holes 1 to 5 in a row
import { mkdirSync } from "node:fs";
import { withGamePage } from "./lib/game-page.mjs";

const firstHole = Number(process.argv[2] ?? 1);
const lastHole = Number(process.argv[3] ?? firstHole);
let failed = false;
const check = (name, ok) => {
  if (!ok) failed = true;
  console.log(`${ok ? "ok  " : "FAIL"}  ${name}`);
};

await withGamePage(`?hole=${firstHole}`, async (page, server) => {
  mkdirSync("shots", { recursive: true });
  const { HOLES } = await server.ssrLoadModule("/src/core/holes.ts");
  const { PAR_ROUTES } = await server.ssrLoadModule("/tests/parRoutes.ts");
  const { aimFromDrag, shotVelocity, MAX_DRAG } = await server.ssrLoadModule("/src/core/shot.ts");
  const { simulateShot } = await server.ssrLoadModule("/src/core/sim.ts");
  let hole = HOLES[firstHole - 1];
  const scores = [];

  const canvas = page.locator("#game");
  const putt = () => page.evaluate(() => Object.fromEntries(Object.keys(window.putt).map((k) => [k, window.putt[k]])));
  const drops = (pos, dx, dy) => {
    const aim = aimFromDrag(pos, { x: pos.x + dx, y: pos.y + dy });
    return aim !== null && simulateShot(hole, pos, shotVelocity(aim)).holed;
  };
  /** Softest whole-pixel pull straight away from the cup that drops, with every 1 px neighbour dropping too. */
  const findPutt = (pos) => {
    const d = Math.hypot(hole.cup.x - pos.x, hole.cup.y - pos.y);
    const ux = (hole.cup.x - pos.x) / d;
    const uy = (hole.cup.y - pos.y) / d;
    for (let len = 12; len <= MAX_DRAG; len++) {
      const dx = Math.round(-ux * len);
      const dy = Math.round(-uy * len);
      const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
      if (near.every(([ex, ey]) => drops(pos, dx + ex, dy + ey))) return [dx, dy];
    }
    return null;
  };
  const shoot = async (dx, dy) => {
    const b = await putt();
    await page.mouse.move(b.clientX, b.clientY);
    await page.mouse.down();
    await page.mouse.move(b.clientX + dx, b.clientY + dy, { steps: 10 });
    await page.mouse.up();
    await page.waitForFunction(() => !window.putt.moving || window.putt.holed, null, { timeout: 15000 });
  };

  for (let number = firstHole; number <= lastHole; number++) {
    hole = HOLES[number - 1];
    const route = PAR_ROUTES.find(([h]) => h === hole)?.[1];
    if (!route) throw new Error(`No par route for hole ${number}.`);
    const start = await putt();
    check(`starts on hole ${number}, par ${hole.par}`, start.hole === number && start.par === hole.par && start.strokes === 0);
    await canvas.screenshot({ path: `shots/hole${number}-start.png` });

    const first = route[0];
    const a = (first.angle * Math.PI) / 180;
    await shoot(Math.round(-Math.cos(a) * first.power * MAX_DRAG), Math.round(-Math.sin(a) * first.power * MAX_DRAG));
    for (let i = 0; i < 4 && !(await putt()).holed; i++) {
      const b = await putt();
      const pull = findPutt({ x: b.x, y: b.y });
      if (!pull) {
        console.log(`no clean putt from (${b.x.toFixed(1)}, ${b.y.toFixed(1)})`);
        break;
      }
      await shoot(...pull);
    }
    await page.waitForTimeout(550); // the drop, then the "Holed in N!" banner
    const holed = await putt();
    check(`holed in ${holed.strokes} (par ${hole.par})`, holed.holed && holed.strokes <= hole.par);
    check("banner first, no card yet", !holed.scorecard);
    await canvas.screenshot({ path: `shots/hole${number}-holed.png` });

    await page.waitForFunction(() => window.putt.scorecard, null, { timeout: 3000 });
    await page.waitForTimeout(500); // pop-in, then the prompt appears
    const card = await putt();
    scores[number - 1] = holed.strokes;
    const kept = scores.every((s, i) => s === undefined || card.scores[i] === s);
    check(`scorecard up with ${holed.strokes} on hole ${number}, earlier holes kept`, card.scorecard && kept);
    await canvas.screenshot({ path: `shots/hole${number}-card.png` });

    await page.mouse.click(10, 10);
    await page.waitForTimeout(300);
    const next = await putt();
    const want = number === HOLES.length ? 1 : number + 1;
    check(`click moves on to hole ${want}, ball on its tee`, next.hole === want && !next.scorecard && !next.holed && next.strokes === 0 && next.x === HOLES[want - 1].tee.x);
  }
});

if (failed || process.exitCode) {
  console.log("PLAY FAILED");
  process.exitCode = 1;
} else console.log("PLAY OK");
