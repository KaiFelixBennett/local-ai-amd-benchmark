/**
 * E2E probe #3: mode sweep (classic/daily/zen) + daily seed determinism.
 * Run: node scripts/probe3.mjs [baseUrl]
 */
import { chromium } from 'playwright-core';

const BASE = process.argv[2] ?? 'http://localhost:4173/';
const errors = [];
const results = [];

function check(name, cond, extra = '') {
  results.push({ name, ok: Boolean(cond), extra });
  if (!cond) errors.push(`CHECK FAILED: ${name} ${extra}`);
}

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

async function startMode(cardIndex) {
  await page.getByRole('button', { name: /^(Hunt|Jagen)$/i }).click();
  await page.waitForSelector('.card-grid .card');
  await page.locator('.card-grid .card').nth(cardIndex).click();
  await page.waitForTimeout(300);
  await page.locator('.card-grid .card:not(.locked)').first().click();
  await page.waitForSelector('canvas');
}

async function quitToMenu() {
  await page.evaluate(() => {
    const scene = window.__moorland.gameScene();
    if (scene && !scene.isOver()) scene.endRound('quit');
  });
  await page.waitForSelector('#results-overlay', { timeout: 8000 });
  await page.locator('#results-overlay button').last().click();
  await page.waitForSelector('.logo', { timeout: 8000 });
}

try {
  await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
  await page.waitForSelector('.logo', { timeout: 15000 });

  // MODE_LIST order: classic(0) blitz(1) precision(2) endless(3) daily(4) zen(5)
  const modes = [
    { index: 0, id: 'classic' },
    { index: 4, id: 'daily' },
    { index: 5, id: 'zen' },
  ];

  const dailySeeds = [];
  for (const mode of modes) {
    await startMode(mode.index);
    await page.waitForFunction(() => window.__moorland.gameScene().targets.length > 0, null, {
      timeout: 45000,
    });
    const state = await page.evaluate(() => {
      const scene = window.__moorland.gameScene();
      return {
        mode: scene.mode,
        seed: scene.seed,
        duration: scene.durationMs,
        totalAmmo: scene.weapon.totalAmmo,
      };
    });
    check(`${mode.id}: scene mode matches`, state.mode === mode.id, JSON.stringify(state));
    check(
      `${mode.id}: seed assigned`,
      typeof state.seed === 'number' && state.seed > 0,
      `seed=${state.seed}`,
    );
    if (mode.id === 'classic') {
      check('classic: 120s duration', state.duration === 120_000, `duration=${state.duration}`);
    }
    if (mode.id === 'zen') {
      // zen is a gentle 3-minute session (BALANCE.zen.durationMs), ended with reason 'zen'
      check('zen: fixed gentle session', state.duration === 180_000, `duration=${state.duration}`);
    }
    if (mode.id === 'daily') dailySeeds.push(state.seed);
    await quitToMenu();
  }

  // daily determinism: a second daily run today must use the same seed
  await startMode(4);
  await page.waitForFunction(() => window.__moorland.gameScene().targets.length > 0, null, {
    timeout: 45000,
  });
  const secondSeed = await page.evaluate(() => window.__moorland.gameScene().seed);
  dailySeeds.push(secondSeed);
  check(
    'daily: same seed across runs (same day)',
    dailySeeds.length === 2 && dailySeeds[0] === dailySeeds[1],
    JSON.stringify(dailySeeds),
  );
  await quitToMenu();

  // locked modes refuse to start (blitz needs level 2, fresh save is level 1)
  await page.getByRole('button', { name: /^(Hunt|Jagen)$/i }).click();
  await page.waitForSelector('.card-grid .card');
  const blitzLocked = await page
    .locator('.card-grid .card')
    .nth(1)
    .evaluate((el) => el.classList.contains('locked'));
  check('locked mode shows lock badge', blitzLocked === true);
} catch (err) {
  errors.push(`flow: ${err.message}`);
  await page.screenshot({ path: '/tmp/shots/probe3-failure.png' }).catch(() => undefined);
}

await browser.close();

console.log('--- probe3 results ---');
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.extra ? `  (${r.extra})` : ''}`);
}
if (errors.length) {
  console.error('\nERRORS:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}
console.log('\nPROBE3 OK');
