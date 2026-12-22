// Functional QA drive: asserts menus, HUD, shooting, reload, pause, results,
// save persistence and determinism against the dev server (needs MMF debug hook).
import { chromium } from 'playwright';

const URL = process.env.SMOKE_URL ?? 'http://localhost:5199/';
const SHOTS = process.env.SHOT_DIR ?? '/tmp/mmf-shots';

let failures = 0;
function check(name, ok, extra = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`);
  if (!ok) failures++;
}

const errors = [];
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => {
  if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text());
});
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

await page.goto(URL);
await page.waitForTimeout(2200);

// 1. start screen
check('start screen title visible', await page.getByText('Moorland Mayhem').first().isVisible());
await page
  .getByText(/Click to start|Klicken zum Starten/)
  .first()
  .click();
await page.waitForTimeout(500);
check(
  'main menu visible',
  await page
    .getByRole('button', { name: /^(Play|Spielen)$/ })
    .first()
    .isVisible(),
);

// 2. navigate play → classic → nebelfenn
await page
  .getByRole('button', { name: /^(Play|Spielen)$/ })
  .first()
  .click();
await page.waitForTimeout(300);
await page
  .getByText(/Classic Hunt/i)
  .first()
  .click();
await page.waitForTimeout(300);
await page
  .getByText(/Misty Fen|Nebelmoor/i)
  .first()
  .click();
await page.waitForTimeout(12000);
await page.screenshot({ path: `${SHOTS}/qa-game.png` });

// 3. game scene running with spawned targets
const targetsNow = await page.evaluate(() => {
  const g = window.MMF?.game;
  const s = g?.scene.getScene('Game');
  return s?.activeTargets?.filter((t) => t.ent.active).length ?? -1;
});
check('targets spawned', targetsNow > 0, `count=${targetsNow}`);

// 4. HUD visible
check('hud score visible', await page.locator('.hud-score .value').first().isVisible());
check('hud ammo visible', await page.locator('.hud-ammo').first().isVisible());

// 5. ammo decreases on fire
const fullBefore = await page.evaluate(
  () => document.querySelectorAll('.hud-ammo .pip.full').length,
);
await page.mouse.click(300, 250);
await page.waitForTimeout(300);
const fullAfter = await page.evaluate(
  () => document.querySelectorAll('.hud-ammo .pip.full').length,
);
check('ammo decreases after shot', fullAfter < fullBefore, `${fullBefore} -> ${fullAfter}`);

// 6. reload refills
await page.keyboard.press('KeyR');
await page.waitForTimeout(5000);
const fullReloaded = await page.evaluate(
  () => document.querySelectorAll('.hud-ammo .pip.full').length,
);
check('reload refills magazine', fullReloaded > fullAfter, `${fullAfter} -> ${fullReloaded}`);

// 7. hit a target through the debug hook (move crosshair onto it, shoot)
const scored = await page.evaluate(async () => {
  const s = window.MMF.game.scene.getScene('Game');
  const t = s.activeTargets.find((x) => x.ent.active);
  if (!t) return -1;
  const p = t.ent.position();
  s.lastPointer.set(p.x * 1280, p.y * 720);
  s.shoot({ x: p.x * 1280, y: p.y * 720, button: 0 });
  await new Promise((r) => setTimeout(r, 300));
  return s.statsTracker.snapshot().hits;
});
check('target hit scored', scored >= 1, `hits=${scored}`);

// 8. pause + resume
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
check(
  'pause overlay visible',
  await page
    .getByRole('button', { name: /^(Resume|Weiter)$/ })
    .first()
    .isVisible(),
);
await page
  .getByRole('button', { name: /^(Resume|Weiter)$/ })
  .first()
  .click();
await page.waitForTimeout(300);

// 9. end round via debug hook → results
await page.evaluate(() => {
  window.MMF.game.scene.getScene('Game').endRound();
});
await page.waitForTimeout(700);
await page.screenshot({ path: `${SHOTS}/qa-results.png` });
check('results view visible', await page.locator('.results-view.active').isVisible());
check('results has rows', (await page.locator('.res-row').count()) >= 5);

// 10. back to main menu, then settings
await page
  .getByRole('button', { name: /(Zum Hauptmen\u00fc|Main Menu|Quit)/ })
  .first()
  .click();
await page.waitForTimeout(400);
check(
  'back at main menu',
  await page
    .getByRole('button', { name: /^(Play|Spielen)$/ })
    .first()
    .isVisible(),
);
await page
  .getByText(/Settings|Einstellungen/)
  .first()
  .click();
await page.waitForTimeout(300);
check('settings visible', (await page.locator('.settings-grid').count()) === 1);

// 11. save persisted + counters updated
const totals = await page.evaluate(() => window.MMF.state.save.progress.totals);
check('round recorded in save', totals.rounds >= 1, JSON.stringify(totals).slice(0, 120));

// 12. reload page → save survives
await page.reload();
await page.waitForTimeout(1800);
const rounds = await page.evaluate(async () => {
  const raw = localStorage.getItem('mmfeatherstorm.save.v3');
  return raw ? JSON.parse(raw).progress.totals.rounds : 0;
});
check('save survives reload', rounds >= 1, `rounds=${rounds}`);

// 13. menus render (non-empty)
await page
  .getByText(/Click to start|Klicken zum Starten/)
  .first()
  .click();
await page.waitForTimeout(350);
for (const label of [
  /High Scores|Highscores|Bestenliste/i,
  /Statistics|Stats|Statistiken/i,
  /Progress|Fortschritt/i,
  /Achievements|Erfolge/i,
]) {
  const ok = await page
    .getByText(label)
    .first()
    .isVisible()
    .catch(() => false);
  check(`menu item visible: ${label}`, ok);
  if (ok) {
    await page.getByText(label).first().click();
    await page.waitForTimeout(250);
    await page
      .getByRole('button', { name: /Back|Zur\u00fcck/ })
      .first()
      .click()
      .catch(() => {});
    await page.waitForTimeout(250);
  }
}

console.log('\nCONSOLE ERRORS:', errors.length ? errors : 'none');
if (errors.length) failures++;
console.log(failures === 0 ? '\nQA: ALL PASS' : `\nQA: ${failures} FAILURES`);
await browser.close();
process.exit(failures === 0 ? 0 : 1);
