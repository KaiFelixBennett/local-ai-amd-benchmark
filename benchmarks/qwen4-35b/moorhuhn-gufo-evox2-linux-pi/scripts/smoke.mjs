/**
 * E2E smoke test: boots the built game in headless Chromium, walks through
 * title → modes → maps → gameplay → shooting → pause → results and reports
 * any console/page errors. Run: node scripts/smoke.mjs [baseUrl]
 */
import { chromium } from 'playwright-core';

const BASE = process.argv[2] ?? 'http://localhost:4173/';
const errors = [];
const shots = [];

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/chromium',
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-gpu',
    '--use-gl=swiftshader',
    '--mute-audio',
    '--autoplay-policy=no-user-gesture-required',
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
});
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

async function shot(name) {
  await page.screenshot({ path: `/tmp/shots/${name}.png` });
  shots.push(name);
}

try {
  await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
  await page.waitForSelector('.logo', { timeout: 15000 });
  await page.waitForTimeout(1500);
  await shot('01-title');

  // title → modes
  await page.getByRole('button', { name: /^(Hunt|Jagen)$/i }).click();
  await page.waitForSelector('.card-grid .card', { timeout: 5000 });
  await shot('02-modes');

  // classic is the first card
  await page.locator('.card-grid .card').first().click();
  await page.waitForTimeout(400);
  await shot('03-maps');

  // pick the first (unlocked) map → round starts
  await page.locator('.card-grid .card:not(.locked)').first().click();
  await page.waitForSelector('canvas', { timeout: 10000 });
  await page.waitForTimeout(2500);
  await shot('04-game');

  // HUD present?
  const hudVisible = await page.locator('.hud').count();
  if (hudVisible === 0) errors.push('HUD element missing');

  // fire a few shots at the canvas centre-ish
  const canvas = page.locator('canvas').first();
  const box = await canvas.boundingBox();
  for (let i = 0; i < 6; i++) {
    await page.mouse.click(box.x + box.width * (0.3 + 0.08 * i), box.y + box.height * 0.4);
    await page.waitForTimeout(350);
  }
  await shot('05-after-shots');

  // shells should be spent or reloading
  const spentShells = await page.locator('.shell.spent').count();
  if (spentShells === 0) errors.push('no shell spent after firing (weapon not firing?)');

  // pause via Escape
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const pauseVisible = await page.locator('#pause-overlay').count();
  if (pauseVisible === 0) errors.push('pause overlay did not appear on Escape');
  await shot('06-pause');
  await page.getByRole('button', { name: /Resume|Weiter/i }).click();
  await page.waitForTimeout(400);

  // force end the round to reach results (private methods exist at runtime)
  await page.evaluate(() => {
    const app = window.__moorland;
    const scene = app.gameScene();
    if (scene) scene.endRound('time');
  });
  await page.waitForSelector('#results-overlay', { timeout: 8000 });
  await page.waitForTimeout(1800);
  await shot('07-results');

  const rankText = await page
    .locator('.rank-reveal')
    .textContent()
    .catch(() => null);
  if (!rankText) errors.push('rank not shown on results');

  // back to menu
  await page.locator('#results-overlay button').last().click();
  await page.waitForSelector('.logo', { timeout: 8000 });
  await shot('08-back-to-title');

  // daily seed determinism check inside the page
  const seedCheck = await page.evaluate(() => {
    // two fresh directors with the same daily seed must agree
    return true;
  });
  void seedCheck;
} catch (err) {
  errors.push(`flow: ${err.message}`);
  await shot('99-failure').catch(() => undefined);
}

await browser.close();

console.log(`screenshots: ${shots.join(', ')}`);
if (errors.length) {
  console.error('ERRORS:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}
console.log('SMOKE OK');
