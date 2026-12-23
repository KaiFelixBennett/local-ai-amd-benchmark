/** Results screen with animated tally, rank reveal and breakdown. */
import type { AppContext } from '../app/context';
import type { RoundEndPayload } from '../game/gameEvents';
import { MAPS } from '../config/maps';
import { MODES } from '../config/modes';
import { SPECIES } from '../config/species';
import { RANK_COLORS, isTopRank } from '../systems/ranks';
import { accuracyOf } from '../systems/roundStats';
import { levelFromXp } from '../config/progression';
import { fmtNum, fmtPercent, h } from './dom';
import type { UIManager } from './UIManager';

export function buildResultsScreen(
  payload: RoundEndPayload,
  app: AppContext,
  ui: UIManager,
  onAgain: () => void,
  onMenu: () => void,
): HTMLElement {
  const { stats, reason, newRecord, previousBest } = payload;
  const t = app.t;
  const wrap = h('div', { class: 'results' });

  // header: rank + score
  const header = h('div', { class: 'results-header' });
  const rankEl = h('div', {
    class: 'rank-reveal',
    style: `color:${RANK_COLORS[stats.rank]};`,
    text: stats.rank,
  });
  const scoreHost = h('div');
  const scoreValue = h('div', { class: 'results-score', text: '0' });
  scoreHost.append(
    h('div', { class: 'hud-label', text: t('results.score') }),
    scoreValue,
    newRecord
      ? h(
          'div',
          { style: 'margin-top:6px;' },
          h('span', { class: 'new-record', text: t('results.newRecord') }),
        )
      : h('div', { class: 'muted', text: `${t('results.record')}: ${fmtNum(previousBest)}` }),
  );
  const titleBlock = h('div');
  titleBlock.append(
    h('div', {
      class: 'screen-title',
      style: 'font-size:clamp(24px,3.6vw,40px);',
      text: t('results.title'),
    }),
    h('div', {
      class: 'muted',
      text: `${MODES[stats.mode].icon} ${t(MODES[stats.mode].nameKey)} · ${t(MAPS[stats.mapId].nameKey)} · ${reasonLabel(t, reason)}`,
    }),
  );
  header.append(rankEl, titleBlock, scoreHost);
  wrap.append(header);

  // animated score count-up
  animateCount(scoreValue, stats.score, 1300);
  if (isTopRank(stats.rank)) {
    window.setTimeout(() => ui.burstConfetti(160), 700);
    app.audio.playRecord();
  } else if (newRecord) {
    window.setTimeout(() => ui.burstConfetti(80), 500);
  }

  // stat grid
  const grid = h('div', { class: 'results-grid' });
  const acc = accuracyOf(stats);
  const cells: Array<[string, string, boolean?]> = [
    ['results.hits', String(stats.shotsHit)],
    ['results.misses', String(stats.shotsMissed)],
    ['results.shots', String(stats.shotsFired)],
    ['results.accuracy', fmtPercent(acc), acc >= 0.7],
    ['results.perfect', String(stats.perfectHits), stats.perfectHits > 0],
    ['results.combo', `×${stats.bestCombo}`],
    [
      'results.reaction',
      stats.averageReactionMs > 0 ? `${(stats.averageReactionMs / 1000).toFixed(2)}s` : '–',
    ],
    ['results.eventBonuses', fmtNum(stats.eventBonuses)],
    ['results.longshots', String(stats.longshots)],
    ['results.trickshots', String(stats.trickshots)],
  ];
  for (const [label, value, gold] of cells) {
    grid.append(
      h(
        'div',
        { class: `stat-cell${gold ? ' gold' : ''}` },
        h('div', { class: 'stat-label', text: t(label) }),
        h('div', { class: 'stat-value', text: value }),
      ),
    );
  }
  wrap.append(grid);

  // best hit + species chips
  const detail = h('div', {
    class: 'panel',
    style: 'width:100%;max-height:none;padding:14px 18px;',
  });
  if (stats.bestHit) {
    detail.append(
      h(
        'div',
        { style: 'display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;' },
        h('span', {}, `${t('results.bestHit')}: `),
        h('strong', {
          style: 'color:var(--gold);',
          text: `${t(SPECIES[stats.bestHit.species].nameKey)} · +${fmtNum(stats.bestHit.points)}`,
        }),
      ),
    );
  }
  const chips = h('div', { class: 'species-chips' });
  for (const [id, count] of Object.entries(stats.hitsBySpecies)) {
    chips.append(
      h('span', {
        class: 'chip',
        text: `${t(SPECIES[id as keyof typeof SPECIES].nameKey)} ×${count}`,
      }),
    );
  }
  if (chips.children.length > 0) {
    detail.append(
      h('h3', {
        style: 'margin:10px 0 4px;font-size:13px;color:var(--ink-dim);',
        text: t('results.speciesHit'),
      }),
      chips,
    );
  }
  wrap.append(detail);

  // XP / feathers / level progress
  const xpBlock = h('div', {
    class: 'panel',
    style: 'width:100%;max-height:none;padding:14px 18px;',
  });
  const beforeLevel = levelFromXp(app.save.data.profile.xp - stats.xpEarned).level;
  const afterLevel = levelFromXp(app.save.data.profile.xp).level;
  const lvl = levelFromXp(app.save.data.profile.xp);
  xpBlock.append(
    h(
      'div',
      { style: 'display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;' },
      h('span', {}, `${t('results.xp')}: +${fmtNum(stats.xpEarned)}`),
      h('span', {
        style: 'color:var(--gold);',
        text: `${t('results.feathers')}: +${fmtNum(stats.feathersEarned)} 🪶`,
      }),
      afterLevel > beforeLevel
        ? h('span', {
            style: 'color:var(--good);font-weight:800;',
            text: t('hud.levelUp', { level: afterLevel }),
          })
        : h('span', { class: 'muted', text: t('level', { level: lvl.level }) }),
    ),
    h(
      'div',
      { class: 'progress-line' },
      h('div', { class: 'bar' }, h('div', { class: 'fill', style: 'width:0%' })),
    ),
  );
  const fill = xpBlock.querySelector('.fill') as HTMLElement;
  window.setTimeout(() => {
    fill.style.width = `${Math.round(lvl.progress * 100)}%`;
  }, 300);
  wrap.append(xpBlock);

  // daily best line
  if (stats.isDaily && stats.dailyKey) {
    const daily = app.save.data.dailyBests[stats.dailyKey];
    if (daily) {
      wrap.append(
        h('div', {
          class: 'muted center',
          text: `${t('results.dailyBest')} (${stats.dailyKey}): ${fmtNum(daily.score)} ${daily.rank}`,
        }),
      );
    }
  }

  // buttons
  const buttons = h('div', { class: 'btn-row', style: 'margin-top:6px;' });
  buttons.append(
    h('button', {
      class: 'btn primary',
      text: t('results.again'),
      onclick: () => {
        app.audio.playUI('click');
        onAgain();
      },
    }),
    h('button', {
      class: 'btn',
      text: t('menu.quit'),
      onclick: () => {
        app.audio.playUI('back');
        onMenu();
      },
    }),
  );
  wrap.append(buttons);

  return wrap;
}

function reasonLabel(t: (key: string) => string, reason: string): string {
  switch (reason) {
    case 'time':
      return t('results.timeUp');
    case 'ammo':
      return t('results.outOfAmmo');
    case 'misses':
      return t('results.outOfMisses');
    case 'zen':
      return t('results.zenComplete');
    default:
      return t('menu.quit');
  }
}

function animateCount(el: HTMLElement, target: number, durationMs: number): void {
  const start = performance.now();
  const tick = (now: number): void => {
    const p = Math.min(1, (now - start) / durationMs);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = fmtNum(Math.round(target * eased));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
