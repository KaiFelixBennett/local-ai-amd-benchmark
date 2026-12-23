// Headless smoke check — requires a running dev server on http://localhost:5173.
// Usage: npm run dev   (terminal 1)
//        node scripts/smoke-check.mjs   (terminal 2)
import { chromium } from 'playwright';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});
const page = await (
  await browser.newContext({ viewport: { width: 1600, height: 900 } })
).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message.slice(0, 200)));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push('CONSOLE: ' + msg.text().slice(0, 200));
});

console.log('== boot ==');
await page.goto('http://localhost:5173/', { waitUntil: 'load', timeout: 30000 });
await page.waitForTimeout(2500);
console.log('boot hidden:', await page.evaluate(() => document.getElementById('screen-boot')?.classList.contains('hidden')));
console.log('main active:', await page.evaluate(() => document.querySelector('.screen.active')?.id));

console.log('== play ==');
await page.locator('[data-action="play"]').first().click();
await page.waitForTimeout(800);
// first-run tutorial overlay — dismiss it
const tutorialBtn = page.locator('[data-action="tutorial-start"]');
if (await tutorialBtn.count()) {
  console.log('tutorial overlay shown — starting run');
  await tutorialBtn.first().click();
  await page.waitForTimeout(1500);
}
await page.waitForTimeout(3000);
const state = await page.evaluate(() => {
  const scene = window.__game?.scene?.getScene('GameScene');
  return { state: scene?.state, targets: scene?.targets?.length ?? 0, score: scene?.score };
});
console.log('game state:', JSON.stringify(state));

console.log('== shots ==');
for (let i = 0; i < 6; i++) {
  await page.mouse.move(800, 450);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(500);
}
const mid = await page.evaluate(() => {
  const scene = window.__game?.scene?.getScene('GameScene');
  return { shots: scene?.stats?.shots, score: scene?.score };
});
console.log('mid:', JSON.stringify(mid));

console.log('== end round ==');
await page.locator('#hud-endround-btn').first().click();
await page.waitForTimeout(1600);
console.log('results active:', await page.evaluate(() => document.querySelector('.screen.active')?.id));
console.log('rank:', await page.evaluate(() => document.querySelector('.results-rank')?.textContent?.trim() ?? null));

console.log('errors:', errors.length ? errors.slice(0, 10) : 'NONE');
await browser.close();
process.exit(errors.length ? 1 : 0);
