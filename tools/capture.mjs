// Takes the entry's screenshots: opens the game's own ?shot= scenes in Chromium and saves the page as it is.
//   node tools/capture.mjs [outDir] [name ...]
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.argv[2] ?? join(root, 'screenshots');
const wanted = process.argv.slice(3);
const shots = JSON.parse(readFileSync(process.env.SHOTS ?? join(root, 'shots.json'), 'utf8')).filter((s) => wanted.length === 0 || wanted.some((w) => s.name.includes(w)));

const server = spawn(process.execPath, [join(root, 'serve.ts'), '--port', '8123'], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((resolve) => server.stdout.once('data', resolve));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  await Promise.all(shots.map(async (shot) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    page.on('console', (m) => m.text().includes('GPU stall') || console.log('console:', m.text()));
    const failed = new Promise((_, reject) => page.on('pageerror', reject));
    await page.goto(`http://localhost:8123/${shot.query}`);
    await Promise.race([failed, page.waitForFunction('window.__shotReady === true', null, { timeout: 50000 })]);
    const path = join(out, shot.name);
    let quality = 92;
    do {
      await page.screenshot({ path, type: 'jpeg', quality });
      quality -= 4;
    } while (statSync(path).size > 262144 && quality > 50);
    console.log(shot.name, statSync(path).size, 'bytes;', await page.textContent('#status'));
    await page.close();
  }))
} finally {
  await browser.close();
  server.kill();
}
