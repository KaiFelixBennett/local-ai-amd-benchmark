import { chromium } from 'playwright';
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => {
  if (m.text().includes('no frame'))
    console.log('[console]', m.type(), JSON.stringify(m.args().map((a) => a.toString())));
  else console.log('[console]', m.type(), m.text().slice(0, 120));
});
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto('http://localhost:5199/');
await page.waitForTimeout(2000);
console.log(
  await page.evaluate(() => ({
    scenes: window.MMF.game.scene.scenes.map((s) => ({
      key: s.scene.key,
      active: s.scene.isActive(),
    })),
  })),
);
await page
  .getByText(/Click to start|Klicken zum Starten/)
  .first()
  .click();
await page.waitForTimeout(300);
await page
  .getByRole('button', { name: /^(Play|Spielen)$/ })
  .first()
  .click();
await page.waitForTimeout(200);
await page
  .getByText(/Classic Hunt/i)
  .first()
  .click();
await page.waitForTimeout(200);
await page
  .getByText(/Misty Fen|Nebelmoor/i)
  .first()
  .click();
await page.waitForTimeout(4000);
console.log(
  await page.evaluate(() => {
    const s = window.MMF.game.scene.getScene('Game');
    return {
      key: s?.scene.key,
      active: s?.scene.isActive(),
      clock: s?.clock,
      scheduleLen: s?.schedule?.length,
      nextSpawnIdx: s?.nextSpawnIdx,
      activeTargets: s?.activeTargets?.length,
      running: s?.running,
      paused: s?.paused,
      pools: s?.pools ? [...s.pools.keys()] : null,
    };
  }),
);
await page.mouse.click(300, 250);
await page.waitForTimeout(500);
console.log(
  await page.evaluate(() => {
    const s = window.MMF.game.scene.getScene('Game');
    return {
      ammo: s?.weapon?.ammo,
      state: s?.weapon?.state,
      hudAmmoPips: document.querySelectorAll('.hud-ammo .pip.full').length,
    };
  }),
);
await browser.close();
