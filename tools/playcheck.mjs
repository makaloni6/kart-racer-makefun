// (The window is small so that software rendering keeps up with real time.)
// Plays a real race in Chromium with real key presses and checks the screens, the rules and the network.
//   node tools/playcheck.mjs [seed]
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const seed = process.argv[2] ?? '5';
const port = String(8200 + (Number(seed) % 700));
const server = spawn(process.execPath, [join(root, 'serve.ts'), '--port', port], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((resolve) => server.stdout.once('data', resolve));
const browser = await chromium.launch();
const problems = [];
const seen = { items: new Set(), used: 0, boosts: 0, spins: 0, laps: new Set(), leaps: 0, frames: 0 };
const check = (ok, what) => {
  console.log(ok ? 'ok  ' : 'FAIL', what);
  if (!ok) problems.push(what);
};

// A plain driver that looks at the road ahead and answers with keys, as a person would.
const look = () => {
  const { screen, race } = window.kiteHarbor.state();
  const { player: p, track } = race;
  const { path, line, lineBend, shortcuts } = track;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let goal;
  const leap = shortcuts[0];
  const before = leap.entryS - p.s;
  const strong = p.item === 'gust' || p.item === 'storm';
  const leaping = p.onRoute === leap || (strong && before > -14 && before < 6);
  if (leaping) goal = leap.path.at(leap.path.project(p.x, p.z).s + 10);
  else if (p.onRoute) goal = p.onRoute.path.at(p.onRoute.path.project(p.x, p.z).s + 9);
  else {
    const k = path.index(Math.round((p.s + 7 + p.speed * 0.36) / path.spacing));
    goal = path.at(k * path.spacing, line[k]);
  }
  const error = wrap(Math.atan2(goal.z - p.z, goal.x - p.x) - p.heading);
  let bend = 0;
  for (let i = 2; i < 20; i += 1) bend += lineBend[path.index(p.index + i)] * path.spacing;
  const near = race.karts.some((k) => k !== p && k.progress > p.progress && k.progress < p.progress + 45);
  return {
    screen, phase: race.phase, clock: race.clock, time: race.time, lap: p.lap, place: p.place, item: p.item, boost: p.boost, spins: p.spinsTaken, route: p.onRoute?.name ?? null, drift: p.drift,
    rank: 1 + race.karts.filter((k) => k !== p && (k.finishTime ?? 1e4 - k.progress) < (p.finishTime ?? 1e4 - p.progress)).length,
    left: error < -0.05, right: error > 0.05, slide: !leaping && (p.drift === 0 ? Math.abs(bend) > 0.7 && error * Math.sign(bend) > 0.24 : error * p.drift > -0.08),
    use: p.item !== null && (leaping ? p.onRoute === leap : strong ? !(before > 0 && before < 260) && Math.abs(bend) < 0.3 : p.item === 'top' ? near : true),
  };
};

try {
  const page = await browser.newPage({ viewport: { width: 426, height: 240 } });
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  await page.goto(`http://localhost:${port}/?seed=${seed}`);
  await page.waitForFunction('window.kiteHarbor');
  check((await page.evaluate(look)).screen === 'title', 'opens on the title screen');
  await page.waitForTimeout(500);
  if (process.env.TITLE_SHOT) await page.screenshot({ path: process.env.TITLE_SHOT });
  await page.mouse.click(213, 117);
  await page.waitForTimeout(400);
  let now = await page.evaluate(look);
  check(now.screen === 'race' && now.phase === 'countdown', 'the RACE button starts a countdown by mouse');
  await page.keyboard.press('KeyM');
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(300);
  const held = await page.evaluate(look);
  await page.waitForTimeout(300);
  check(held.screen === 'paused' && (await page.evaluate(look)).clock === held.clock, 'P freezes the race');
  await page.keyboard.press('KeyP');

  const down = new Set();
  const hold = async (key, on) => {
    if (on === down.has(key)) return;
    down[on ? 'add' : 'delete'](key);
    await page.keyboard[on ? 'down' : 'up'](key);
  };
  let last = { spins: 0 };
  const began = Date.now();
  while (Date.now() - began < 170000) {
    now = await page.evaluate(look);
    if (now.screen === 'results') break;
    seen.frames += 1;
    if (now.place !== now.rank) seen.misranked = true;
    seen.laps.add(now.lap);
    if (now.item) seen.items.add(now.item);
    if (last.item && !now.item && now.phase === 'racing') seen.used += 1;
    if (now.boost > (last.boost ?? 0)) seen.boosts += 1;
    if (now.route === 'LAGOON LEAP' && last.route === null) seen.leaps += 1;
    if (now.lap !== last.lap || now.spins !== last.spins) console.log(`   ${now.time.toFixed(1)} s: lap ${now.lap}, place ${now.place}, spins ${now.spins}`);
    last = now;
    await hold('KeyW', true);
    await hold('KeyA', now.left);
    await hold('KeyD', now.right);
    await hold('Space', now.slide);
    if (now.use) await page.keyboard.press('KeyE');
    await page.waitForTimeout(8);
  }
  for (const key of [...down]) await hold(key, false);
  check(now.screen === 'results', `three laps end on the results screen (place ${now.place}, ${now.time.toFixed(2)} s, ${seen.frames} looks in ${((Date.now() - began) / 1000).toFixed(0)} s)`);
  check([1, 2, 3].every((lap) => seen.laps.has(lap)), 'the lap counter went 1, 2, 3');
  check(!seen.misranked, 'the place shown always matched the order on the road');
  check(seen.items.size > 0 && seen.used > 0, `picked up ${[...seen.items].join(', ')} and used ${seen.used}`);
  check(seen.boosts > 0, `boosted ${seen.boosts} times; took Lagoon Leap ${seen.leaps} times; spun ${last.spins} times`);
  await page.waitForTimeout(2600);
  if (process.env.RESULT_SHOT) await page.screenshot({ path: process.env.RESULT_SHOT });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  now = await page.evaluate(look);
  check(now.screen === 'race' && now.lap === 1, 'Enter races again from lap 1');
  await page.waitForTimeout(3500);
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(300);
  now = await page.evaluate(look);
  check(now.phase === 'countdown', 'R restarts');
  check(requests.every((url) => url.startsWith(`http://localhost:${port}/`) || url.startsWith('data:')), `no request left the game (${requests.length} files)`);
} finally {
  await browser.close();
  server.kill();
}
console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'all good');
process.exitCode = problems.length ? 1 : 0;
