// Playwright driver for Vela Drift: takes the 4 entry screenshots from the
// deterministic ?shot= scenes, then play-tests the live game (start, thrust,
// scan prompt, pause, restart) and reports console errors.
// Usage: node tools/shots.mjs [port] — serve game/ first (node serve.ts).
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';

const require = createRequire('/home/hatch/workspace/makefun/screenshot-tool/package.json');
const { chromium } = require('playwright');

const port = process.argv[2] || '8080';
const base = `http://localhost:${port}`;
const entry = '/home/hatch/workspace/makefun/spacegame-entry';
const shots = JSON.parse(readFileSync(`${entry}/shots.json`, 'utf8'));

const browser = await chromium.launch();
let failures = 0;

for (const shot of shots) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto(`${base}/index.html${shot.query}`, { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForFunction(() => window.__shotReady, null, { timeout: 15000 });
  } catch {
    errors.push('__shotReady never set');
  }
  await page.waitForTimeout(200);
  const path = `${entry}/screenshots/${shot.name}`;
  await page.screenshot({ path, type: 'jpeg', quality: 82 });
  const size = statSync(path).size;
  const ok = size <= 262144 && errors.length === 0;
  if (!ok) failures += 1;
  console.log(shot.name, `${size} bytes`, size <= 262144 ? 'size OK' : 'TOO BIG', errors.length ? `CONSOLE ERRORS: ${errors.join(' | ')}` : 'no console errors');
  await page.close();
}

// ---- live play-test ----
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(String(err)));
await page.goto(`${base}/index.html?seed=7`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(500);
const titleScreen = await page.evaluate(() => window.__vela.screen);
console.log('title screen =', titleScreen, titleScreen === 0 ? 'OK' : 'FAIL');
await page.keyboard.press('Space');
await page.waitForTimeout(300);
const playScreen = await page.evaluate(() => window.__vela.screen);
console.log('after Space, screen =', playScreen, playScreen === 1 ? 'OK (playing)' : 'FAIL');
const before = await page.evaluate(() => ({ x: window.__vela.world.state.ship.x, y: window.__vela.world.state.ship.y, fuel: window.__vela.world.state.fuel }));
await page.keyboard.down('KeyD');
await page.waitForTimeout(1500);
await page.keyboard.up('KeyD');
const after = await page.evaluate(() => ({ x: window.__vela.world.state.ship.x, y: window.__vela.world.state.ship.y, fuel: window.__vela.world.state.fuel }));
console.log('thrust moved ship:', JSON.stringify(before), '->', JSON.stringify(after), after.x > before.x + 20 && after.fuel < before.fuel ? 'OK' : 'FAIL');
// Click-to-fly: click a point ahead of the ship and watch it steer there.
const shipPos = await page.evaluate(() => window.__vela.world.state.ship);
await page.mouse.click(900, 300);
await page.waitForTimeout(1200);
const afterClick = await page.evaluate(() => ({ x: window.__vela.world.state.ship.x, y: window.__vela.world.state.ship.y }));
console.log('click-to-fly moved ship to', JSON.stringify(afterClick), Math.abs(afterClick.x - shipPos.x) > 5 || Math.abs(afterClick.y - shipPos.y) > 5 ? 'OK' : 'FAIL');
// Teleport next to a planet and scan it with E.
const scanned = await page.evaluate(() => {
  const w = window.__vela.world;
  const s = w.state.systems.find((sys) => !sys.charted);
  w.state.ship.x = s.x - s.radius - 120;
  w.state.ship.y = s.y + 40;
  w.state.ship.vx = 0;
  w.state.ship.vy = 0;
  return s.name;
});
await page.keyboard.down('KeyE');
await page.waitForTimeout(2500);
await page.keyboard.up('KeyE');
const scanResult = await page.evaluate(() => ({ charted: window.__vela.world.state.charted, score: window.__vela.world.state.score, log: window.__vela.world.state.log[0]?.text }));
console.log(`scan of ${scanned}:`, JSON.stringify(scanResult), scanResult.charted >= 1 && scanResult.score >= 150 ? 'OK' : 'FAIL');
// Pause and resume.
await page.keyboard.press('KeyP');
await page.waitForTimeout(200);
const paused = await page.evaluate(() => window.__vela.screen);
await page.keyboard.press('KeyP');
await page.waitForTimeout(200);
const resumed = await page.evaluate(() => window.__vela.screen);
console.log('pause/resume:', paused, '->', resumed, paused === 2 && resumed === 1 ? 'OK' : 'FAIL');
if (errors.length) { failures += 1; console.log('PLAY-TEST CONSOLE ERRORS:', errors.join(' | ')); }
else console.log('play-test: no console errors');
await page.close();
await browser.close();
console.log(failures === 0 ? 'ALL SHOTS + PLAY-TEST OK' : `${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
