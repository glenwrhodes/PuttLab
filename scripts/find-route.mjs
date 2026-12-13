// Finds a two-shot route that holes a hole, using the real game physics (loaded through Vite).
// Shot 1 is searched over a grid of angles and powers; shot 2 is a straight putt at the cup from
// wherever shot 1 stops. Only routes whose shot 1 still works when nudged ±1° and ±0.03 power are
// listed, so the route isn't a knife edge. Paste one into tests/parRoutes.ts as the hole's par route.
// It also reports what the par rule needs: whether a straight shot at the cup can ace the hole (needed
// for par 2), and how many grid shots ace it at all (must be none for par 4).
// Usage: npm run find:route -- <hole number>   (1-based, default 1)
import { createServer } from "vite";

const number = Number(process.argv[2] ?? 1);
const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
try {
  const { HOLES } = await server.ssrLoadModule("/src/core/holes.ts");
  const { simulateShot } = await server.ssrLoadModule("/src/core/sim.ts");
  const { courseSegments } = await server.ssrLoadModule("/src/core/course.ts");
  const { MAX_SHOT_SPEED } = await server.ssrLoadModule("/src/core/shot.ts");
  const hole = HOLES[number - 1];
  if (!hole) throw new Error(`No hole ${number}; there are ${HOLES.length}.`);
  const walls = courseSegments(hole);
  const vel = (angle, power) => {
    const a = (angle * Math.PI) / 180;
    return { x: Math.cos(a) * power * MAX_SHOT_SPEED, y: Math.sin(a) * power * MAX_SHOT_SPEED };
  };
  const shoot = (from, angle, power) => simulateShot(hole, from, vel(angle, power), walls);
  const angleTo = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

  /** Softest straight putt from `p` that drops, rounded to 0.01 power, or null. */
  function putt(p) {
    const angle = Math.round(angleTo(p, hole.cup) * 10) / 10;
    for (let power = 0.05; power <= 1.0001; power += 0.01) {
      const pw = Math.round(power * 100) / 100;
      if (shoot(p, angle, pw).holed) return { angle, power: pw };
    }
    return null;
  }

  /** Does shot 1 (angle, power) followed by a putt from where it stops hole out? */
  function routeWorks(angle, power) {
    const r = shoot(hole.tee, angle, power);
    if (r.holed) return true;
    return putt(r.end) !== null;
  }

  const found = [];
  for (let angle = -180; angle < 180; angle += 3) {
    for (let power = 0.3; power <= 1.0001; power += 0.1) {
      const pw = Math.round(power * 100) / 100;
      const first = shoot(hole.tee, angle, pw);
      const second = first.holed ? null : putt(first.end);
      if (!first.holed && !second) continue;
      const robust = [[-1, 0], [1, 0], [0, -0.03], [0, 0.03]].every(([da, dp]) => routeWorks(angle + da, pw + dp));
      if (robust) found.push({ shots: second ? [{ angle, power: pw }, second] : [{ angle, power: pw }] });
    }
  }
  const straight = angleTo(hole.tee, hole.cup);
  const straightAces = [];
  for (let power = 0.05; power <= 1.0001; power += 0.01) if (shoot(hole.tee, straight, power).holed) straightAces.push(power.toFixed(2));
  let gridAces = 0;
  for (let angle = -180; angle < 180; angle += 1) for (let power = 0.1; power <= 1.0001; power += 0.05) if (shoot(hole.tee, angle, power).holed) gridAces++;
  console.log(`Hole ${number} (par ${hole.par}): ${found.length} robust routes.`);
  console.log(`  straight shot aces at power: ${straightAces.length ? straightAces.join(" ") : "none"}`);
  console.log(`  aces on a 1 degree x 0.05 power grid: ${gridAces}`);
  for (const r of found.slice(0, 12)) console.log(JSON.stringify(r.shots));
} finally {
  await server.close();
}
