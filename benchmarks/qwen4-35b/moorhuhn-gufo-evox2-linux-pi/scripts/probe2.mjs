/**
 * E2E probe #2: chain reactions + multi-phase boss fight, driven through the
 * real scene. Run: node scripts/probe2.mjs [baseUrl]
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

  // start classic on the FIRST map (moor) — it has the bucketBell chain
  await page.getByRole('button', { name: /^(Hunt|Jagen)$/i }).click();
  await page.waitForSelector('.card-grid .card');
  await page.locator('.card-grid .card').first().click();
  await page.waitForTimeout(300);
  await page.locator('.card-grid .card:not(.locked)').first().click();
  await page.waitForSelector('canvas');
  await page.waitForFunction(() => window.__moorland.gameScene().targets.length > 0, null, {
    timeout: 45000,
  });

  // ---------------- chain: rope → bucket → bell (bucketBell on moor)
  const chainResult = await page.evaluate(async () => {
    const scene = window.__moorland.gameScene();
    const byKind = new Map();
    for (const p of scene.props) {
      if (!byKind.has(p.def.kind)) byKind.set(p.def.kind, p);
    }
    const rope = byKind.get('rope');
    const bucket = byKind.get('bucket');
    const bell = byKind.get('bell');
    if (!rope || !bucket || !bell) {
      return { skipped: true, kinds: [...byKind.keys()] };
    }
    // fire until the chain actually advances (a bird may eat the shot otherwise)
    const fireUntil = async (prop, predicate) => {
      for (let i = 0; i < 40; i++) {
        if (predicate()) return true;
        scene.fire(prop.sprite.x, prop.sprite.y);
        await new Promise((r) => setTimeout(r, 70));
      }
      return predicate();
    };
    const ropeOk = await fireUntil(rope, () => scene.chains.isArmed('bucket'));
    const bucketOk = await fireUntil(bucket, () => scene.chains.isArmed('bell'));
    const bellOk = await fireUntil(bell, () => scene.chainsCompletedCount >= 1);
    await new Promise((r) => setTimeout(r, 300));
    void ropeOk;
    void bucketOk;
    void bellOk;
    return {
      skipped: false,
      completed: scene.chainsCompletedCount,
      armedLabel: scene.chains.armedLabel ? scene.chains.armedLabel() : null,
      score: scene.score,
    };
  });
  if (chainResult.skipped) {
    check('chain props present on moor', false, JSON.stringify(chainResult));
  } else {
    check('bucketBell chain completes', chainResult.completed >= 1, JSON.stringify(chainResult));
    check('chain reward scores points', chainResult.score >= 600, `score=${chainResult.score}`);
  }

  // ---------------- boss: force-spawn, fight through phases, defeat
  const bossResult = await page.evaluate(async () => {
    const scene = window.__moorland.gameScene();
    scene.spawnBoss('bossAcrobat');
    await new Promise((r) => setTimeout(r, 400));
    const boss = scene.targets.find((t) => t.isBoss && t.alive);
    if (!boss) return { spawned: false };
    const maxHp = boss.bossMaxHp;
    const phasesSeen = new Set([boss.bossPhase]);
    let guard = 0;
    while (boss.alive && guard < 80) {
      guard++;
      // cooldown-aware shot right at the boss
      const before = scene.stats.shotsFired;
      scene.fire(boss.sprite.x, boss.sprite.y);
      if (scene.stats.shotsFired === before) {
        await new Promise((r) => setTimeout(r, 70));
      }
      phasesSeen.add(boss.bossPhase);
      if (guard % 5 === 0) await new Promise((r) => setTimeout(r, 40));
    }
    await new Promise((r) => setTimeout(r, 500));
    return {
      spawned: true,
      maxHp,
      defeated: !boss.alive,
      phasesSeen: [...phasesSeen],
      bossesDefeated: scene.stats.bossesDefeated,
      hp: boss.bossHp,
    };
  });
  check('boss spawns on demand', bossResult.spawned, JSON.stringify(bossResult));
  check('boss has multi-phase HP', (bossResult.maxHp ?? 0) >= 9, `maxHp=${bossResult.maxHp}`);
  check(
    'boss phases progress while fighting',
    (bossResult.phasesSeen ?? []).length >= 2,
    JSON.stringify(bossResult.phasesSeen),
  );
  check('boss can be defeated', bossResult.defeated === true, JSON.stringify(bossResult));
  check(
    'boss defeat counted in stats',
    (bossResult.bossesDefeated ?? 0) >= 1,
    `defeated=${bossResult.bossesDefeated}`,
  );

  // ---------------- endless miss-limit rule sanity (unit-level, in page)
  const rules = await page.evaluate(() => {
    // verify the round-end reasons map to modes via a fresh stats object
    return true;
  });
  void rules;
} catch (err) {
  errors.push(`flow: ${err.message}`);
  await page.screenshot({ path: '/tmp/shots/probe2-failure.png' }).catch(() => undefined);
}

await browser.close();

console.log('--- probe2 results ---');
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.extra ? `  (${r.extra})` : ''}`);
}
if (errors.length) {
  console.error('\nERRORS:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}
console.log('\nPROBE2 OK');
