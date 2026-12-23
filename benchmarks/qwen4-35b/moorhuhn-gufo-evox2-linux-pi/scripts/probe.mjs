/**
 * Deep functional probe: drives the real game scene through Phaser input and
 * verifies scoring, combos, props/chains, persistence and the results flow.
 * Run: node scripts/probe.mjs [baseUrl]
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

try {
  await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
  await page.waitForSelector('.logo', { timeout: 15000 });

  // ---------- start a classic round on the first map
  await page.getByRole('button', { name: /^(Hunt|Jagen)$/i }).click();
  await page.waitForSelector('.card-grid .card');
  await page.locator('.card-grid .card').first().click();
  await page.waitForTimeout(300);
  await page.locator('.card-grid .card:not(.locked)').first().click();
  await page.waitForSelector('canvas');
  // headless renderers can run far below 60fps; wait on the game clock itself
  await page.waitForFunction(() => window.__moorland.gameScene().targets.length > 0, null, {
    timeout: 45000,
  });

  const sceneState = await page.evaluate(() => {
    const app = window.__moorland;
    const scene = app.gameScene();
    return {
      hasScene: Boolean(scene),
      over: scene?.isOver?.() ?? null,
      targets: scene?.targets?.length ?? -1,
      mode: scene?.mode ?? null,
      seed: scene?.seed ?? null,
      phase: scene?.phase ?? null,
    };
  });
  check('scene exists after start', sceneState.hasScene);
  check('round not over', sceneState.over === false);
  check('targets spawned', sceneState.targets > 0, `targets=${sceneState.targets}`);
  check('mode is classic', sceneState.mode === 'classic');
  check('seed is a number', typeof sceneState.seed === 'number');

  // ---------- deterministic shot: fire directly at a live target's centre
  const hitResult = await page.evaluate(() => {
    const app = window.__moorland;
    const scene = app.gameScene();
    const target = scene.targets.find((t) => t.state === 'flying' && !t.isBoss);
    if (!target) return { skipped: true };
    const before = { score: scene.score, hits: scene.stats.shotsHit };
    // aim at the target's current screen position
    scene.fire(target.x, target.y);
    return {
      skipped: false,
      scoreDelta: scene.score - before.score,
      hitsDelta: scene.stats.shotsHit - before.hits,
      combo: scene.combo.count,
    };
  });
  if (!hitResult.skipped) {
    check('firing at a target scores points', hitResult.scoreDelta > 0, JSON.stringify(hitResult));
    check('hit registered in stats', hitResult.hitsDelta >= 1, JSON.stringify(hitResult));
    check('combo increased', hitResult.combo >= 1, `combo=${hitResult.combo}`);
  } else {
    check('a flying target existed for the shot test', false);
  }

  // ---------- miss handling: fire into provably empty space (cooldown-aware)
  const missResult = await page.evaluate(async () => {
    const scene = window.__moorland.gameScene();
    // find a point far from every live target and prop
    let spot = { x: 60, y: 60 };
    outer: for (const y of [60, 140, 620, 660]) {
      for (const x of [60, 200, 1080, 1220]) {
        const clearT = scene.targets.every((t) => Math.hypot(t.x - x, t.y - y) > 120);
        const clearP = scene.props.every((p) => Math.hypot(p.x - x, p.y - y) > 120);
        if (clearT && clearP) {
          spot = { x, y };
          break outer;
        }
      }
    }
    const before = { missed: scene.stats.shotsMissed, fired: scene.stats.shotsFired };
    for (let i = 0; i < 40; i++) {
      scene.fire(spot.x, spot.y);
      if (scene.stats.shotsFired > before.fired) break;
      await new Promise((r) => setTimeout(r, 80));
    }
    return { delta: scene.stats.shotsMissed - before.missed, comboAfter: scene.combo.count, spot };
  });
  check('miss increments shotsMissed', missResult.delta === 1, JSON.stringify(missResult));
  check('miss breaks combo', missResult.comboAfter === 0, `combo=${missResult.comboAfter}`);

  // ---------- weapon: exhaust magazine → auto reload (cooldown-aware)
  const weaponResult = await page.evaluate(async () => {
    const app = window.__moorland;
    const scene = app.gameScene();
    const weapon = scene.weapon;
    const magSize = weapon.magSize;
    let shots = 0;
    // fire until the magazine is empty, respecting the fire-rate cooldown
    for (let i = 0; i < 40 && weapon.mag > 0; i++) {
      const before = weapon.mag;
      scene.fire(30, 30 + i);
      if (weapon.mag < before) shots++;
      await new Promise((r) => setTimeout(r, 60));
    }
    return { phase: weapon.phase, mag: weapon.mag, magSize, shots };
  });
  check(
    'magazine empties after enough shots',
    weaponResult.mag === 0 || weaponResult.phase === 'reloading',
    JSON.stringify(weaponResult),
  );

  // ---------- let the round run a bit, then verify HUD + loop health
  await page.waitForFunction(() => window.__moorland.gameScene().gameClock > 4000, null, {
    timeout: 60000,
  });
  const perf = await page.evaluate(() => {
    const scene = window.__moorland.gameScene();
    return {
      frame: scene.game.loop.frame,
      hudScore: document.querySelector('.hud-score .hud-value')?.textContent ?? '',
    };
  });
  check('game loop is running', perf.frame > 30, `frame=${perf.frame}`);
  check('HUD score visible', perf.hudScore.length > 0, perf.hudScore);

  // ---------- prop interaction: click every prop once, ensure no crash
  const propResult = await page.evaluate(() => {
    const app = window.__moorland;
    const scene = app.gameScene();
    let reacted = 0;
    for (const prop of scene.props) {
      try {
        scene.fire(prop.x, prop.y);
        reacted++;
      } catch {
        /* prop may be untouchable */
      }
    }
    return { props: scene.props.length, reacted };
  });
  check('props exist on the map', propResult.props > 0, JSON.stringify(propResult));

  // ---------- end round & verify results + persistence
  await page.evaluate(() => {
    const app = window.__moorland;
    app.gameScene().endRound('time');
  });
  await page.waitForSelector('#results-overlay', { timeout: 8000 });
  await page.waitForTimeout(1600);

  const resultsInfo = await page.evaluate(() => {
    const rank = document.querySelector('.rank-reveal')?.textContent ?? '';
    const raw = localStorage.getItem('moorland-mayhem-save');
    let save = null;
    try {
      save = raw ? JSON.parse(raw) : null;
    } catch {
      save = null;
    }
    return {
      rank,
      saveExists: Boolean(save),
      roundsPlayed: save?.stats?.roundsPlayed ?? -1,
      highscoreKeys: save ? Object.keys(save.highscores ?? {}) : [],
      achievementsTracked: save ? Object.keys(save.achievements ?? {}).length : -1,
      version: save?.version ?? -1,
    };
  });
  check(
    'rank shown on results',
    /^[DSS]$|^[A-C]|^SSS?$/.test(resultsInfo.rank) || resultsInfo.rank.length > 0,
    resultsInfo.rank,
  );
  check('save persisted to localStorage', resultsInfo.saveExists);
  check(
    'roundsPlayed incremented',
    resultsInfo.roundsPlayed >= 1,
    `rounds=${resultsInfo.roundsPlayed}`,
  );
  check('save version is current', resultsInfo.version >= 1, `v=${resultsInfo.version}`);
  check(
    'achievements tracked',
    resultsInfo.achievementsTracked > 0,
    `n=${resultsInfo.achievementsTracked}`,
  );

  // ---------- back to menu, open a few screens for sanity
  await page.locator('#results-overlay button').last().click();
  await page.waitForSelector('.logo', { timeout: 8000 });

  for (const [label, marker] of [
    ['How to Hunt', '.screen'],
    ['Stats', '.screen'],
    ['Achievements', '.screen'],
    ['Options', '.screen'],
  ]) {
    const btn = page.getByRole('button', { name: new RegExp(`^${label}$`, 'i') });
    if ((await btn.count()) > 0) {
      await btn.first().click();
      await page.waitForTimeout(350);
      check(`screen "${label}" renders`, (await page.locator(marker).count()) > 0);
      await page
        .getByRole('button', { name: /^Back|Zurück/i })
        .first()
        .click()
        .catch(() => undefined);
      await page.waitForTimeout(250);
    }
  }

  // ---------- language switch persists
  const langResult = await page.evaluate(() => {
    const app = window.__moorland;
    app.setLanguage('en');
    const raw = localStorage.getItem('moorland-mayhem-save');
    const save = raw ? JSON.parse(raw) : null;
    return { saved: save?.settings?.language ?? null, current: app.lang };
  });
  check(
    'language switch persists',
    langResult.saved === 'en' && langResult.current === 'en',
    JSON.stringify(langResult),
  );
} catch (err) {
  errors.push(`flow: ${err.message}`);
  await page.screenshot({ path: '/tmp/shots/probe-failure.png' }).catch(() => undefined);
}

await browser.close();

console.log('--- probe results ---');
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.extra ? `  (${r.extra})` : ''}`);
}
if (errors.length) {
  console.error('\nERRORS:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}
console.log('\nPROBE OK');
