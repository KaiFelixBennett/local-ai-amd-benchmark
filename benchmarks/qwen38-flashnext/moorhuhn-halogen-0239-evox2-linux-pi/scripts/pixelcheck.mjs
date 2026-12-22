import { chromium } from 'playwright';
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[e]', String(e).slice(0, 200)));
await page.goto('http://localhost:5199/', { waitUntil: 'load' });
await page.waitForTimeout(2500);
await page.screenshot({ path: '/tmp/mmf-shots/px-menu.png' });
await page
  .getByText(/Click to start|Klicken zum Starten/)
  .first()
  .click();
await page.waitForTimeout(400);
const active = await page.evaluate(() =>
  [...document.querySelectorAll('.view')]
    .filter((v) => v.classList.contains('active'))
    .map((v) => v.id),
);
console.log('active views after start click:', active);
await page
  .getByRole('button', { name: /^(Play|Spielen)$/ })
  .first()
  .click();
await page.waitForTimeout(400);
await page
  .getByText(/Endless|Endlos/i)
  .first()
  .click();
await page.waitForTimeout(7000);
await page.screenshot({ path: '/tmp/mmf-shots/px-game.png' });
await browser.close();
