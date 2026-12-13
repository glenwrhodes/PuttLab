// Searches every whole-pixel pull from the tee using the real game physics (loaded through Vite),
// and prints pulls for `npm run try:putt` that hole out and that skim straight over the cup.
// Only "robust" pulls are listed: every neighbouring pixel pull gives the same outcome, so a
// scripted mouse drag can't miss by rounding.
// Usage: npm run find:shots
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
try {
  const { PRACTICE } = await server.ssrLoadModule("/src/core/holes.ts");
  const { aimFromDrag, shotVelocity, MAX_DRAG } = await server.ssrLoadModule("/src/core/shot.ts");
  const { simulateShot } = await server.ssrLoadModule("/src/core/sim.ts");
  const { courseSegments } = await server.ssrLoadModule("/src/core/course.ts");

  const course = PRACTICE;
  const walls = courseSegments(course);
  const tee = course.tee;
  const cache = new Map();
  const shoot = (px, py) => {
    const key = `${px},${py}`;
    if (!cache.has(key)) {
      const aim = aimFromDrag(tee, { x: tee.x + px, y: tee.y + py });
      cache.set(key, aim ? simulateShot(course, tee, shotVelocity(aim), walls) : null);
    }
    return cache.get(key);
  };
  const neighbours = (px, py) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => shoot(px + dx, py + dy));

  const isHole = (r) => r?.holed;
  const { CUP_RADIUS, CAPTURE_SPEED } = await server.ssrLoadModule("/src/core/cup.ts");
  const crossesFast = (r) => r && !r.holed && r.closestToCup < CUP_RADIUS && r.speedAtClosest > 1.5 * CAPTURE_SPEED;
  const isSkim = (r) => crossesFast(r) && r.closestToCup < 6;

  const holes = [];
  const skims = [];
  const seen = new Set();
  const consider = (deg, len) => {
    const px = Math.round(Math.cos((deg * Math.PI) / 180) * len);
    const py = Math.round(Math.sin((deg * Math.PI) / 180) * len);
    if (seen.has(`${px},${py}`)) return;
    seen.add(`${px},${py}`);
    const r = shoot(px, py);
    if (isHole(r) && neighbours(px, py).every(isHole)) holes.push({ px, py, r });
    if (isSkim(r) && neighbours(px, py).every(crossesFast)) skims.push({ px, py, r });
  };
  // Every power, in 1° steps.
  for (let deg = 0; deg < 360; deg += 1) for (let len = 20; len <= MAX_DRAG; len += 3) consider(deg, len);
  // Full power (any pull past MAX_DRAG) at every whole-pixel direction: the fastest, so the best skims.
  for (let deg = 0; deg < 360; deg += 0.1) consider(deg, MAX_DRAG + 20);

  const line = (kind, { px, py, r }) =>
    `${kind}  npm run try:putt -- ${px} ${py}    bounces ${r.bounces}, ${r.time.toFixed(1)} s` +
    (r.holed ? "" : `, crosses ${r.closestToCup.toFixed(1)} px from centre at ${r.speedAtClosest.toFixed(0)} px/s`);
  const all = [...seen].map((k) => cache.get(k));
  console.log(
    `${seen.size} pulls tried: ${all.filter(isHole).length} hole out, ${all.filter(crossesFast).length} cross the hole fast ` +
      `(${all.filter(isSkim).length} within 6 px of centre); robust: ${holes.length} holing, ${skims.length} skims`,
  );
  holes.sort((a, b) => a.r.bounces - b.r.bounces || a.r.time - b.r.time).slice(0, 4).forEach((h) => console.log(line("hole", h)));
  skims.sort((a, b) => a.r.closestToCup - b.r.closestToCup).slice(0, 3).forEach((s) => console.log(line("skim", s)));
} finally {
  await server.close();
}
