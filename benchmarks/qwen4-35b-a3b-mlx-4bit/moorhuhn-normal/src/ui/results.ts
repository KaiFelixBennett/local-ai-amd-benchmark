/**
 * Round results screen: animated score count-up, rank reveal, stat grid,
 * bonus breakdown, XP/level-up bar, unlock lists and the feather shower for
 * S-ranks and better. All animations respect the reducedMotion setting.
 */

import { ACHIEVEMENTS } from '../config/achievements';
import { CHALLENGES } from '../config/challenges';
import { XP, xpForLevel } from '../config/balance';
import type { GameContext, ResultsData } from '../game/context';
import { levelForXp } from '../systems/progression';
import { el, fmtMinSec, fmtNum, fmtPct, makeButton, rankBadge } from './views';

const COUNT_UP_MS = 1500;
const COUNT_TICK_MS = 80;

export function buildResults(ctx: GameContext, data: ResultsData): HTMLElement {
  const { summary, apply } = data;
  const reduced = ctx.settings().reducedMotion;

  const root = el('section', 'view view-results');
  const panel = el('div', 'results-panel');

  // Header.
  const head = el('div', 'results-head');
  head.append(
    el('h2', 'results-title', ctx.i18n.t('results.title')),
    el(
      'div',
      'results-sub',
      `${ctx.i18n.t(`modes.${summary.modeId}.name`)} · ${ctx.i18n.t(`maps.${summary.mapId}.name`)}`,
    ),
  );
  panel.append(head);

  // Feather shower for S / SS / SSS.
  const isBigRank = summary.rank === 'S' || summary.rank === 'SS' || summary.rank === 'SSS';
  if (isBigRank && !reduced) {
    const shower = el('div', 'results-feathers');
    shower.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 26; i++) {
      const f = el('span', 'feather');
      f.style.setProperty('--x', String(Math.random() * 100));
      f.style.setProperty('--delay', `${(Math.random() * 1.2).toFixed(2)}s`);
      f.style.setProperty('--dur', `${(2.4 + Math.random() * 2).toFixed(2)}s`);
      f.style.setProperty('--spin', `${(Math.random() * 720 - 360).toFixed(0)}deg`);
      shower.append(f);
    }
    root.append(shower);
  }

  const main = el('div', 'results-main');

  // -- left column: score, rank, record --------------------------------
  const left = el('div', 'results-left');
  const scoreLabel = el('div', 'results-score-label', ctx.i18n.t('results.score'));
  const scoreBig = el('div', 'results-score', '0');
  const rankWrap = el('div', 'results-rank-wrap');
  const badge = rankBadge(summary.rank);
  badge.classList.add('rank-reveal');
  if (reduced) badge.classList.add('rank-shown');
  const rankComment = el(
    'div',
    'results-rank-comment',
    ctx.i18n.t(`results.rankComment.${summary.rank.toLowerCase()}`),
  );
  rankWrap.append(badge, rankComment);

  const record = el('div', 'results-record');
  if (apply.newHighscore) {
    record.classList.add('record');
    record.append(el('span', 'record-badge', `🏆 ${ctx.i18n.t('ui.newRecord')}`));
    if (apply.previousBest > 0) {
      record.append(
        el(
          'span',
          'record-compare',
          `${ctx.i18n.t('results.compare')}: ${fmtNum(ctx, apply.previousBest)}`,
        ),
      );
    }
  } else if (apply.previousBest > 0) {
    record.append(
      el('span', 'record-compare', `${ctx.i18n.t('ui.best')}: ${fmtNum(ctx, apply.previousBest)}`),
    );
  }
  left.append(scoreLabel, scoreBig, rankWrap, record);

  // -- right column: stat grid ------------------------------------------
  const right = el('div', 'results-right');
  const grid = el('div', 'results-grid');
  const stat = (labelKey: string, value: string): void => {
    const cell = el('div', 'results-stat');
    cell.append(
      el('span', 'results-stat-value', value),
      el('span', 'results-stat-label', ctx.i18n.t(labelKey)),
    );
    grid.append(cell);
  };
  stat('results.shots', fmtNum(ctx, summary.shots));
  stat('results.hits', fmtNum(ctx, summary.hits));
  stat('results.misses', fmtNum(ctx, summary.misses));
  stat('results.accuracy', fmtPct(ctx, summary.accuracy));
  stat('results.perfects', fmtNum(ctx, summary.perfectHits));
  stat('results.maxCombo', `×${summary.maxCombo}`);
  stat(
    'results.reaction',
    summary.avgReactionMs > 0 ? `${Math.round(summary.avgReactionMs)} ms` : '—',
  );
  const species = Object.keys(summary.targetsHit).length;
  stat('results.targetsHit', fmtNum(ctx, species));

  // Best shot + humor line.
  const bestShot = el('div', 'results-bestshot');
  const bestShotText =
    data.bestShotName === null
      ? '—'
      : `${data.bestShotName} · ${fmtNum(ctx, summary.bestShot.points)}`;
  bestShot.append(
    el('span', 'results-bestshot-label', ctx.i18n.t('results.bestShot')),
    el('span', 'results-bestshot-value', bestShotText),
  );
  if (data.bestShotHumorKey !== null && ctx.i18n.has(data.bestShotHumorKey)) {
    bestShot.append(el('span', 'results-bestshot-humor', ctx.i18n.t(data.bestShotHumorKey)));
  }
  right.append(grid, bestShot);
  main.append(left, right);
  panel.append(main);

  // -- breakdown rows ------------------------------------------------------
  const breakdown = el('div', 'results-breakdown');
  const row = (labelKey: string, value: string): void => {
    const r = el('div', 'results-brow');
    r.append(el('span', '', ctx.i18n.t(labelKey)), el('span', 'results-bval', value));
    breakdown.append(r);
  };
  if (summary.eventBonuses > 0)
    row('results.eventBonuses', `+${fmtNum(ctx, summary.eventBonuses)}`);
  if (summary.chainsTriggered > 0) {
    row('results.chains', `${summary.chainsTriggered} (×${summary.chainStagesMax})`);
  }
  if (summary.secretChains.length > 0)
    row('results.secrets', fmtNum(ctx, summary.secretChains.length));
  if (summary.bossesDefeated.length > 0)
    row('results.bosses', fmtNum(ctx, summary.bossesDefeated.length));
  if (summary.hiddenFound.length > 0)
    row('results.hidden', fmtNum(ctx, summary.hiddenFound.length));
  if (summary.modeId === 'endless') {
    row('results.endlessTime', fmtMinSec(summary.durationMs));
  }
  if (summary.modeId === 'zen') {
    breakdown.append(el('div', 'results-zen', ctx.i18n.t('results.zenNote')));
  }
  if (summary.dailyKey !== null) {
    if (apply.dailyUpdated) row('results.dailyBest', fmtNum(ctx, summary.score));
    row('results.dailyStreak', String(apply.dailyStreak));
  }
  if (breakdown.childElementCount > 0) panel.append(breakdown);

  // -- XP / level section ---------------------------------------------------
  const xpSec = el('div', 'results-xp');
  const xpHead = el('div', 'results-xp-head');
  xpHead.append(
    el('span', 'results-xp-gained', ctx.i18n.t('results.xpGained', { xp: apply.xpGained })),
  );
  if (apply.newLevel > apply.oldLevel) {
    xpHead.append(
      el(
        'span',
        'results-levelup',
        `⬆ ${ctx.i18n.t('results.levelUp', { level: apply.newLevel })}`,
      ),
    );
  }
  xpSec.append(xpHead);

  const progress = ctx.data.progress;
  const level = levelForXp(progress.xp);
  const maxed = level >= XP.maxLevel;
  const floor = xpForLevel(level);
  const ceil = xpForLevel(level + 1);
  const frac = maxed
    ? 1
    : Math.min(1, Math.max(0, (progress.xp - floor) / Math.max(1, ceil - floor)));
  const xpBeforeXp = Math.max(0, progress.xp - apply.xpGained);
  const beforeLevel = levelForXp(xpBeforeXp);
  const beforeFloor = xpForLevel(beforeLevel);
  const beforeCeil = xpForLevel(beforeLevel + 1);
  const beforeFrac =
    beforeLevel >= XP.maxLevel
      ? 1
      : Math.min(
          1,
          Math.max(0, (xpBeforeXp - beforeFloor) / Math.max(1, beforeCeil - beforeFloor)),
        );
  const xpBarFill = el('div', 'results-xp-fill');
  xpBarFill.style.transform = `scaleX(${reduced ? frac : beforeFrac})`;
  const xpBar = el('div', 'results-xp-bar');
  xpBar.append(xpBarFill);
  const xpMeta = el(
    'div',
    'results-xp-meta',
    maxed
      ? ctx.i18n.t('ui.maxLevel')
      : ctx.i18n.t('ui.xpToNext', { xp: ceil - progress.xp, level: level + 1 }),
  );
  xpSec.append(xpBar, xpMeta);
  panel.append(xpSec);

  if (!reduced) {
    // Animate the bar after the score count-up finishes.
    window.setTimeout(() => {
      xpBarFill.style.transform = `scaleX(${frac})`;
    }, COUNT_UP_MS);
  }

  // -- unlock lists -----------------------------------------------------------
  const unlocks = el('div', 'results-unlocks');
  const unlockList = (titleKey: string, names: string[]): void => {
    if (names.length === 0) return;
    const sec = el('div', 'results-unlock-sec');
    sec.append(el('h4', '', `✨ ${ctx.i18n.t(titleKey)}`));
    const list = el('ul', 'results-unlock-list');
    for (const name of names) list.append(el('li', '', name));
    sec.append(list);
    unlocks.append(sec);
  };

  const achNames = apply.newAchievements
    .map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.nameKey)
    .filter((k): k is string => k !== undefined)
    .map((k) => ctx.i18n.t(k));
  unlockList('results.newAchievements', achNames);

  const chNames = apply.completedChallenges
    .map((id) => CHALLENGES.find((c) => c.id === id)?.nameKey)
    .filter((k): k is string => k !== undefined)
    .map((k) => ctx.i18n.t(k));
  unlockList('results.newChallenges', chNames);

  unlockList(
    'results.unlockedMaps',
    apply.unlockedMaps.map((id) => ctx.i18n.t(`maps.${id}.name`)),
  );
  unlockList(
    'results.unlockedModes',
    apply.unlockedModes.map((id) => ctx.i18n.t(`modes.${id}.name`)),
  );
  unlockList(
    'results.unlockedCosmetics',
    apply.unlockedCosmetics.map((entry) => {
      const [kind, id] = entry.split(':');
      if (kind === 'crosshair') return ctx.i18n.t(`settings.crosshair.${id}`);
      if (kind === 'hud') return ctx.i18n.t(`settings.hud.${id}`);
      return ctx.i18n.t(`settings.weapon.${id}`);
    }),
  );
  if (unlocks.childElementCount > 0) panel.append(unlocks);

  // -- actions ------------------------------------------------------------------
  const actions = el('div', 'results-actions');
  actions.append(
    makeButton(ctx.i18n.t('results.again'), 'btn btn-primary', () => {
      ctx.actions.restartRound();
    }),
    makeButton(ctx.i18n.t('results.menu'), 'btn btn-ghost', () => {
      ctx.actions.quitToMenu();
    }),
  );
  panel.append(actions);
  root.append(panel);

  // -- score count-up + rank reveal ----------------------------------------------
  if (reduced) {
    scoreBig.textContent = fmtNum(ctx, summary.score);
    badge.classList.add('rank-shown');
  } else {
    startCountUp(ctx, scoreBig, summary.score, () => {
      badge.classList.add('rank-shown');
    });
  }

  return root;
}

/** rAF count-up with a ticking sfx; stops itself when the node detaches. */
function startCountUp(
  ctx: GameContext,
  node: HTMLElement,
  target: number,
  onDone: () => void,
): void {
  const start = performance.now();
  let lastTick = 0;
  const step = (now: number): void => {
    if (!node.isConnected) return;
    const t = Math.min(1, (now - start) / COUNT_UP_MS);
    // Ease-out cubic.
    const eased = 1 - Math.pow(1 - t, 3);
    node.textContent = fmtNum(ctx, Math.round(target * eased));
    if (now - lastTick >= COUNT_TICK_MS && t < 1) {
      lastTick = now;
      ctx.playSfx('count');
    }
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      node.textContent = fmtNum(ctx, target);
      onDone();
    }
  };
  requestAnimationFrame(step);
}
