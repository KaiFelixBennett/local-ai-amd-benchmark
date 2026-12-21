/**
 * Results: animated score count-up, rank stamp with celebration, detailed round
 * statistics, record comparison and progression rewards.
 */
import { BOSSES } from '../../game/config/bosses';
import { TARGET_IDS } from '../../game/config/targets';
import { rankIndex } from '../../game/systems/rank';
import type { BossId, TargetTypeId } from '../../game/types';
import { levelFromXp } from '../../progression/levels';
import { button, progressBar, quills, statTile } from '../components';
import { h } from '../dom';
import { icon, MAP_ICON, MODE_ICON } from '../icons';
import { bossThumb, creatureThumb } from '../thumbs';
import type { ScreenFactory } from '../types';

function isBoss(label: string): label is BossId {
  return label in BOSSES;
}

export const resultsScreen: ScreenFactory = (ctx, params) => {
  const { t, app, ui } = ctx;
  const s = params.summary;
  const o = params.outcome;
  if (!s || !o)
    return {
      el: h(
        'div',
        {},
        button(t('common.back'), () => ui.showScreen('main')),
      ),
    };

  const timers: ReturnType<typeof setTimeout>[] = [];
  let raf = 0;
  const later = (ms: number, fn: () => void): void => {
    timers.push(setTimeout(fn, ms));
  };
  const reduced = app.settings.reducedMotion;

  // ---------------------------------------------------------------- score card
  const scoreValue = h('div', { class: 'res-score-value' }, '0');
  const stamp = h('div', { class: `res-stamp rank-${s.rank.toLowerCase()}` }, h('span', {}, s.rank));
  const rankText = h('div', { class: 'res-rank-text' }, t(`rank.${s.rank}`));
  const record = o.isRecord
    ? h('div', { class: 'res-record' }, h('span', { html: icon('trophy') }), t('results.newRecord'))
    : null;
  const diff = o.previousBest !== null ? s.score - o.previousBest : null;
  const compare = h(
    'div',
    { class: 'res-compare' },
    o.previousBest === null
      ? t('results.firstScore')
      : [
          t('results.previousBest', { score: ctx.num(o.previousBest) }),
          ' ',
          h(
            'span',
            { class: diff !== null && diff >= 0 ? 'up' : 'down' },
            `${diff !== null && diff >= 0 ? '+' : ''}${ctx.num(diff ?? 0)}`,
          ),
        ],
    o.highscorePosition
      ? h('span', { class: 'res-position' }, t('results.position', { n: o.highscorePosition }))
      : null,
  );
  const daily =
    s.dailyKey !== null
      ? h(
          'div',
          { class: 'res-daily' },
          h('span', { html: icon('calendar') }),
          o.dailyRecord
            ? t('results.dailyRecord')
            : t('results.dailyBest', { score: ctx.num(Math.max(o.dailyPreviousBest ?? 0, s.score)) }),
        )
      : null;

  const mv = s.mostValuable;
  const mvThumb = mv
    ? isBoss(mv.label)
      ? bossThumb(mv.label, 64)
      : mv.label !== 'chain'
        ? creatureThumb(mv.label as TargetTypeId, 64)
        : null
    : null;
  const mvName = mv ? (isBoss(mv.label) ? t(`boss.${mv.label}.name`) : t(`target.${mv.label}.name`)) : '—';

  const tiles = h(
    'div',
    { class: 'res-tiles' },
    statTile(t('results.hits'), ctx.num(s.hits), 'target'),
    statTile(t('results.misses'), ctx.num(s.misses), 'close'),
    statTile(t('results.shots'), ctx.num(s.shots), 'crosshair'),
    statTile(t('results.accuracy'), ctx.pct(s.accuracy), 'eye'),
    statTile(t('results.perfects'), ctx.num(s.perfects), 'star'),
    statTile(t('results.bestCombo'), `${s.bestCombo}`, 'flame'),
    statTile(t('results.bestStreak'), `${s.bestStreak}`, 'lightning'),
    statTile(t('results.reaction'), s.avgReactionMs !== null ? `${s.avgReactionMs} ms` : '—', 'clock'),
    statTile(t('results.eventBonus'), `+${ctx.num(s.eventBonus)}`, 'sparkle'),
  );

  const species = TARGET_IDS.filter((id) => (s.typesHit[id] ?? 0) > 0).map((id) =>
    h(
      'div',
      { class: 'res-species', title: t(`target.${id}.name`) },
      creatureThumb(id, 56),
      h('span', {}, `×${s.typesHit[id]}`),
    ),
  );

  const scoreCard = h(
    'section',
    { class: 'res-card paper' },
    h(
      'header',
      { class: 'res-head' },
      h('span', { class: 'res-mode', html: icon(MODE_ICON[s.mode] ?? 'crosshair') }),
      h('span', {}, t(`mode.${s.mode}.name`)),
      h('span', { class: 'res-dot' }, '·'),
      h('span', { class: 'res-map', html: icon(MAP_ICON[s.map] ?? 'reeds') }),
      h('span', {}, t(`map.${s.map}.name`)),
    ),
    h(
      'div',
      { class: 'res-score-row' },
      h('div', { class: 'res-score' }, h('small', {}, t('results.score')), scoreValue, record),
      h('div', { class: 'res-rank' }, stamp, rankText),
    ),
    compare,
    daily,
    tiles,
    h(
      'div',
      { class: 'res-mv' },
      h('span', { class: 'res-mv-label' }, t('results.mostValuable')),
      mvThumb,
      h('strong', {}, mvName),
      mv ? h('span', { class: 'res-mv-score' }, `+${ctx.num(mv.score)}`) : null,
    ),
    h(
      'div',
      { class: 'res-species-strip' },
      species.length > 0 ? species : h('span', { class: 'res-empty' }, t('results.noSpecies')),
    ),
  );

  // ---------------------------------------------------------------- rewards panel
  const b = s.bonuses;
  const bonusRows = (
    [
      ['streak', b.streak],
      ['perfectStreak', b.perfectStreak],
      ['swarm', b.swarm],
      ['multikill', b.multikill],
      ['trickshot', b.trickshot],
      ['longshot', b.longshot],
      ['boss', b.boss],
      ['environment', b.environment],
    ] as const
  )
    .filter(([, v]) => v > 0)
    .map(([k, v]) => h('li', {}, h('span', {}, t(`results.bonus.${k}`)), h('strong', {}, `+${ctx.num(v)}`)));

  const levelBefore = levelFromXp(app.profile.xp - o.rewards.xp - o.bonusXp);
  const levelAfter = levelFromXp(app.profile.xp);
  const xpBar = progressBar(levelBefore.maxed ? 1 : levelBefore.into / levelBefore.needed, 'res-xp-bar');
  const levelLabel = h('span', { class: 'res-level' }, t('common.level', { n: levelBefore.level }));

  const discoveries: HTMLElement[] = [];
  for (const c of s.chains)
    discoveries.push(
      h(
        'li',
        {},
        h('span', { html: icon('sparkle') }),
        t('results.chain', { name: t(`chain.${c.id}`), n: c.stations }),
      ),
    );
  for (const id of s.secretsFound)
    discoveries.push(h('li', { class: 'secret' }, h('span', { html: icon('eye') }), t(`secret.${id}`)));
  if (s.hiddenFound.length > 0)
    discoveries.push(
      h('li', {}, h('span', { html: icon('star') }), t('results.hidden', { n: s.hiddenFound.length })),
    );
  for (const boss of s.bossesDefeated)
    discoveries.push(
      h(
        'li',
        {},
        h('span', { html: icon('crown') }),
        t('results.bossDefeated', { name: t(`boss.${boss}.name`) }),
      ),
    );

  const rewards = h(
    'aside',
    { class: 'res-side panel scroll' },
    bonusRows.length > 0
      ? [
          h('h3', { class: 'panel-title' }, t('results.bonuses')),
          h('ul', { class: 'res-bonus-list' }, bonusRows),
        ]
      : null,
    discoveries.length > 0
      ? [
          h('h3', { class: 'panel-title' }, t('results.discoveries')),
          h('ul', { class: 'res-discoveries' }, discoveries),
        ]
      : null,
    h('h3', { class: 'panel-title' }, t('results.rewards')),
    h(
      'div',
      { class: 'res-rewards' },
      h(
        'div',
        { class: 'res-xp' },
        h(
          'div',
          { class: 'res-xp-row' },
          levelLabel,
          h('span', {}, `+${ctx.num(o.rewards.xp + o.bonusXp)} ${t('main.xp')}`),
        ),
        xpBar,
      ),
      h(
        'div',
        { class: 'res-quills' },
        quills(o.rewards.quills + o.bonusQuills, `+${ctx.num(o.rewards.quills + o.bonusQuills)}`),
      ),
    ),
    o.unlockedMaps.length + o.unlockedModes.length > 0
      ? h(
          'ul',
          { class: 'res-unlocks' },
          o.unlockedMaps.map((m) =>
            h(
              'li',
              {},
              h('span', { html: icon('lock') }),
              t('results.unlockedMap', { name: t(`map.${m}.name`) }),
            ),
          ),
          o.unlockedModes.map((m) =>
            h(
              'li',
              {},
              h('span', { html: icon('lock') }),
              t('results.unlockedMode', { name: t(`mode.${m}.name`) }),
            ),
          ),
        )
      : null,
    o.newAchievements.length > 0
      ? [
          h('h3', { class: 'panel-title' }, t('results.achievements')),
          h(
            'ul',
            { class: 'res-achievements' },
            o.newAchievements.map((a) =>
              h(
                'li',
                {},
                h('span', { html: icon('medal') }),
                h('strong', {}, t(`achievement.${a.id}.name`)),
                quills(a.quills, `+${a.quills}`),
              ),
            ),
          ),
        ]
      : null,
    o.completedChallenges.length > 0
      ? [
          h('h3', { class: 'panel-title' }, t('results.challenges')),
          h(
            'ul',
            { class: 'res-achievements' },
            o.completedChallenges.map((c) =>
              h(
                'li',
                {},
                h('span', { html: icon('check') }),
                h('strong', {}, t(`challenge.${c.id}.name`)),
                quills(c.reward.quills, `+${c.reward.quills}`),
              ),
            ),
          ),
        ]
      : null,
  );

  const actions = h(
    'div',
    { class: 'res-actions' },
    button(t('results.again'), () => app.restartRound(), { variant: 'primary', icon: 'restart' }),
    button(
      t('results.changeMode'),
      () => {
        app.quitToMenu();
        ui.showScreen('modes');
      },
      { icon: 'crosshair' },
    ),
    button(
      t('menu.highscores'),
      () => {
        app.quitToMenu();
        ui.showScreen('highscores', { tab: s.mode });
      },
      { icon: 'trophy', variant: 'ghost' },
    ),
    button(t('results.menu'), () => app.quitToMenu(), { icon: 'home', variant: 'ghost' }),
  );

  const confetti = h('div', { class: 'res-confetti', attrs: { 'aria-hidden': 'true' } });
  const el = h(
    'div',
    { class: 'results-root' },
    h('div', { class: 'res-layout' }, scoreCard, rewards),
    actions,
    confetti,
  );

  // ---------------------------------------------------------------- choreography
  const countDuration = reduced ? 0 : Math.min(2200, 700 + s.score / 20);
  const startAt = performance.now() + 450;
  let lastTick = 0;
  const count = (now: number): void => {
    const p = countDuration <= 0 ? 1 : Math.max(0, Math.min(1, (now - startAt) / countDuration));
    const eased = 1 - Math.pow(1 - p, 3);
    scoreValue.textContent = ctx.num(Math.round(s.score * eased));
    if (p > 0 && p < 1 && now - lastTick > 70) {
      lastTick = now;
      app.audio.play('countTick', { pitch: 0.8 + p * 0.6, volume: 0.5 });
    }
    if (p < 1) raf = requestAnimationFrame(count);
    else revealRank();
  };
  raf = requestAnimationFrame(count);

  const celebrate = (pieces: number): void => {
    if (reduced) return;
    for (let i = 0; i < pieces; i++) {
      confetti.appendChild(
        h('span', {
          class: `confetti-piece ${i % 3 === 0 ? 'feather' : ''}`,
          style: `--x:${Math.random() * 100}%;--r:${Math.random() * 720 - 360}deg;--d:${1.8 + Math.random() * 1.8}s;--delay:${Math.random() * 0.6}s;--c:${['#e8553a', '#f2c14e', '#5cc3cf', '#8fd16a', '#ff7ad9', '#fff4dc'][i % 6]}`,
          html: i % 3 === 0 ? icon('feather') : '',
        }),
      );
    }
  };

  const revealRank = (): void => {
    stamp.classList.add('stamped');
    rankText.classList.add('shown');
    app.audio.play('rankStamp');
    const good = rankIndex(s.rank) >= rankIndex('S');
    app.audio.sting(good ? 'rankGood' : 'rankBad');
    if (good) celebrate(s.rank === 'SSS' ? 90 : s.rank === 'SS' ? 70 : 50);
    if (o.isRecord) {
      later(500, () => {
        app.audio.play('record');
        app.audio.sting('record');
        record?.classList.add('shown');
        celebrate(40);
      });
    }
    // XP bar fill and level ups.
    later(800, () => {
      if (levelAfter.level > levelBefore.level) {
        xpBar.querySelector<HTMLElement>('.progress-fill')!.style.width = '100%';
        later(450, () => {
          app.audio.play('levelUp');
          app.audio.sting('levelUp');
          levelLabel.textContent = t('common.level', { n: levelAfter.level });
          levelLabel.classList.add('level-up');
          xpBar.querySelector<HTMLElement>('.progress-fill')!.style.width =
            `${levelAfter.maxed ? 100 : (levelAfter.into / levelAfter.needed) * 100}%`;
          ui.toast('star', t('results.levelUp', { n: levelAfter.level }), undefined, '#ffd24d');
        });
      } else {
        xpBar.querySelector<HTMLElement>('.progress-fill')!.style.width =
          `${levelAfter.maxed ? 100 : (levelAfter.into / levelAfter.needed) * 100}%`;
      }
    });
    o.newAchievements.forEach((a, i) =>
      later(1300 + i * 700, () => {
        app.audio.play('achievement');
        ui.toast('medal', t('toast.achievement'), t(`achievement.${a.id}.name`), '#f2c14e');
      }),
    );
    o.completedChallenges.forEach((c, i) =>
      later(1300 + (o.newAchievements.length + i) * 700, () =>
        ui.toast('check', t('toast.challenge'), t(`challenge.${c.id}.name`), '#8fd16a'),
      ),
    );
  };

  return {
    el,
    dispose: () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    },
    onEscape: () => true,
  };
};
