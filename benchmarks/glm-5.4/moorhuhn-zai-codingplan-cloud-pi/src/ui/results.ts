/**
 * Ergebnisbildschirm: animierte Punktezählung, Rang-Enthüllung, Statistiken,
 * Belohnungen, neue Erfolge/Freischaltungen.
 */
import { TARGETS } from '../core/config';
import { formatMs, formatNumber, formatPercent, formatTime, t, tLoose } from '../core/localization';
import { nextRankThreshold } from '../core/rank';
import { xpProgressInLevel } from '../core/progress';
import type { RoundResult } from '../core/types';
import type { RoundRewards } from '../core/progress';
import type { App } from '../game/app';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

const $ = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Element #${id} fehlt`);
  return e;
};

let animFrame = 0;

export function showResults(
  app: App,
  r: RoundResult,
  rewards: RoundRewards,
  reason: 'time' | 'ammo' | 'quit',
  par: number,
): void {
  cancelAnimationFrame(animFrame);
  $('result-title').textContent =
    reason === 'time'
      ? t('result.timeUp')
      : reason === 'ammo'
        ? t('result.outOfAmmo')
        : t('result.quit');
  const scoreEl = $('result-score');
  const rankEl = $('result-rank');
  rankEl.textContent = '?';
  rankEl.className = 'result-rank';
  $('result-new').classList.toggle('hidden', !rewards.isRecord);
  $('result-best').textContent =
    rewards.previousBest > 0
      ? rewards.isRecord
        ? `${t('result.compare')} ${t('result.better')} ${formatNumber(r.score - rewards.previousBest)}`
        : `${t('result.best')} ${formatNumber(rewards.previousBest)} (${t('result.worse')} ${formatNumber(rewards.previousBest - r.score)})`
      : '';
  $('result-xp').textContent = `+${formatNumber(rewards.xpGained)}`;
  $('result-coins').textContent = `+${formatNumber(rewards.coinsGained)}`;
  $('result-level').textContent =
    `${rewards.levelBefore}${rewards.levelAfter !== rewards.levelBefore ? ` → ${rewards.levelAfter}` : ''}`;
  const prog = xpProgressInLevel(app.save.progress.xp, app.save.progress.level);
  const bar = $('result-level-bar').querySelector('i');
  if (bar instanceof HTMLElement)
    bar.style.width = `${prog.needed > 0 ? Math.min(100, (prog.current / prog.needed) * 100) : 100}%`;

  // Statistik-Zellen
  const grid = $('result-grid');
  grid.innerHTML = '';
  const acc = r.shots > 0 ? r.hits / r.shots : 0;
  const cells: [string, string][] = [
    [t('result.hits'), formatNumber(r.hits)],
    [t('result.misses'), formatNumber(r.misses)],
    [t('result.shots'), formatNumber(r.shots)],
    [t('result.accuracy'), formatPercent(acc)],
    [t('result.perfect'), formatNumber(r.perfectHits)],
    [t('result.bestCombo'), formatNumber(r.bestCombo)],
    [
      t('result.bestHit'),
      r.bestHitTarget
        ? `${formatNumber(r.bestHitValue)} (${tLoose(`target.${r.bestHitTarget}`)})`
        : t('common.none'),
    ],
    [t('result.reaction'), formatMs(r.avgReactionMs)],
    [t('result.bosses'), formatNumber(r.bossesDefeated)],
    [t('result.chains'), formatNumber(r.longestChain)],
    [t('result.streak'), formatNumber(r.maxStreakNoMiss)],
    [t('result.duration'), formatTime(r.durationSec)],
  ];
  if (r.mode === 'daily') {
    const d = app.save.daily;
    cells.push(
      [t('result.dailyBest'), formatNumber(d.best)],
      [t('result.dailyAttempts'), formatNumber(d.attempts)],
    );
  }
  for (const [k, v] of cells) {
    const c = el('div', 'cell');
    c.appendChild(el('span', '', k));
    c.appendChild(el('b', '', v));
    grid.appendChild(c);
  }
  const targets = $('result-targets');
  targets.innerHTML = '';
  const entries = Object.entries(r.targetsHit).filter(([, n]) => n > 0);
  if (entries.length === 0) targets.appendChild(el('span', 'muted', t('result.noTargets')));
  for (const [id, n] of entries) {
    const name = id in TARGETS ? tLoose(`target.${id}`) : id;
    targets.appendChild(el('span', '', `${name}: ${formatNumber(n)}`));
  }
  const unlocks = $('result-unlocks');
  unlocks.innerHTML = '';
  for (const id of rewards.newUnlocks) {
    const u = app.save.progress.unlocked.includes(id) ? id : null;
    if (!u) continue;
    const key = id.startsWith('map_') || id.startsWith('mode_') ? id : `cosmetic.${id}`;
    unlocks.appendChild(el('span', '', `${t('announce.unlock')}: ${tLoose(key)}`));
  }
  for (const a of rewards.newAchievements) {
    const key = `ach.${a}`;
    unlocks.appendChild(el('span', '', `${t('ach.title')}: ${tLoose(key)}`));
  }
  for (const c of rewards.completedChallenges) {
    unlocks.appendChild(el('span', '', `${t('challenges.title')}: ${tLoose(`challenge.${c}`)}`));
  }
  unlocks.classList.toggle('hidden', unlocks.children.length === 0);

  // Nächster Rang
  const next = nextRankThreshold(r.score, par);
  $('result-next').textContent = next
    ? `${t('result.nextRank')} ${next.id} · ${formatNumber(Math.ceil(par * next.minRatio))} P`
    : '';

  // Animation: Punkte hochzählen, dann Rang enthüllen
  const duration = app.settings.reducedMotion ? 200 : 1400;
  const start = performance.now();
  const tick = (now: number): void => {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    scoreEl.textContent = formatNumber(Math.round(r.score * eased));
    if (p < 1) {
      animFrame = requestAnimationFrame(tick);
      return;
    }
    rankEl.textContent = r.rank;
    rankEl.className = `result-rank rank-${r.rank}`;
    if (r.rank === 'S' || r.rank === 'SS' || r.rank === 'SSS') {
      app.audio.play('rankUp');
      app.hud.flash(0.25, '#ffd93b');
    } else {
      app.audio.play('roundEnd');
    }
  };
  animFrame = requestAnimationFrame(tick);
}
