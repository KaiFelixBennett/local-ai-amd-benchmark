// Visual smoke test: boots the game in headless Chromium, drives the menus,
// plays a few shots and captures screenshots for manual review.
import { chromium } from 'playwright';

const URL = process.env.SMOKE_URL ?? 'http://localhost:5199/';
const SHOTS = process.env.SHOT_DIR ?? '/tmp/mmf-shots';

const errors = [];
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

await page.goto(URL);
await page.waitForTimeout(2500);
await page.screenshot({ path: `${SHOTS}/01-start.png` });

// press start
await page
  .getByText('Click to start')
  .or(page.getByText('Klicken zum Starten'))
  .first()
  .click()
  .catch(() => {});
await page.waitForTimeout(800);
await page.screenshot({ path: `${SHOTS}/02-menu.png` });

// play → classic → nebelfenn
await page
  .getByText('Play', { exact: true })
  .or(page.getByText('Spielen', { exact: true }))
  .first()
  .click();
await page.waitForTimeout(400);
await page
  .getByText(/Classic Hunt/i)
  .first()
  .click();
await page.waitForTimeout(400);
await page
  .getByText(/Misty Fen|Nebelmoor/i)
  .first()
  .click();
await page.waitForTimeout(3000);
await page.screenshot({ path: `${SHOTS}/03-game.png` });

// shoot around a bit
for (const [x, y] of [
  [640, 360],
  [400, 300],
  [900, 250],
  [700, 420],
]) {
  await page.mouse.move(x, y);
  await page.waitForTimeout(350);
  await page.mouse.click(x, y);
  await page.waitForTimeout(250);
}
await page.screenshot({ path: `${SHOTS}/04-shooting.png` });

// reload (R) then shoot with empty-ish mag
await page.keyboard.press('KeyR');
await page.waitForTimeout(1200);
await page.screenshot({ path: `${SHOTS}/05-reload.png` });

// pause
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
await page.screenshot({ path: `${SHOTS}/06-pause.png` });

console.log('CONSOLE ERRORS:', errors.length ? errors : 'none');
await browser.close();
