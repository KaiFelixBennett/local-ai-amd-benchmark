/**
 * Lifetime statistics: hunting-log tiles, rank distribution, rounds per mode and
 * map on the left; the field guide of species, bosses and chain reactions on the right.
 */
import { BOSS_IDS } from '../../game/config/bosses';
import { MAPS, MAP_IDS } from '../../game/config/maps';
import { MODE_IDS } from '../../game/config/modes';
import { TARGET_IDS } from '../../game/config/targets';
import { RANKS } from '../../game/systems/rank';
import type { Rank } from '../../game/types';
import { panel, rankBadge, screenHeader, statTile } from '../components';
import { h, type Child } from '../dom';
import { icon, MAP_ICON, MODE_ICON, type IconName } from '../icons';
import { bossThumb, creatureThumb } from '../thumbs';
import type { ScreenFactory, UiContext } from '../types';

const RANK_COLOR: Record<Rank, string> = {
  D: '#8c8577',
  C: '#9fbf8a',
  B: '#6fc6c9',
  A: '#7fa9ff',
  S: '#f2b441',
  SS: '#ff7a3c',
  SSS: '#ff7ad9',
};

interface BarRow {
  icon: IconName;
  label: string;
  value: number;
  color?: string;
}

function playTime(ctx: UiContext, sec: number): string {
  const total = Math.floor(sec / 60);
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  return hours > 0
    ? ctx.t('stats.time.hm', { h: ctx.num(hours), m: mins })
    : ctx.t('stats.time.m', { m: mins });
}

function titled(title: string, extra?: Child): HTMLElement {
  return h(
    'span',
    { class: 'st-title' },
    h('span', {}, title),
    extra ? h('span', { class: 'st-count' }, extra) : null,
  );
}

function overview(ctx: UiContext): HTMLElement {
  const { t, num, pct } = ctx;
  const s = ctx.app.save.stats;
  const dash = t('stats.none');
  const tiles: [string, string, IconName][] = [
    ['rounds', num(s.roundsPlayed), 'play'],
    ['totalScore', num(s.totalScore), 'trophy'],
    ['playTime', playTime(ctx, s.playTimeSec), 'clock'],
    ['shots', num(s.shots), 'shell'],
    ['hits', num(s.hits), 'target'],
    ['accuracy', s.shots > 0 ? pct(s.hits / s.shots) : dash, 'crosshair'],
    ['perfects', num(s.perfects), 'star'],
    ['bestCombo', num(s.bestCombo), 'flame'],
    ['bestStreak', num(s.bestStreak), 'lightning'],
    [
      'fastestReaction',
      s.fastestReactionMs !== null ? t('stats.ms', { n: num(s.fastestReactionMs) }) : dash,
      'hourglass',
    ],
    ['bestAccuracy', s.roundsPlayed > 0 ? pct(s.bestAccuracy) : dash, 'eye'],
    ['envHits', num(s.envHits), 'reeds'],
    ['goldHits', num(s.goldHits), 'sparkle'],
    ['pranks', num(s.pranks), 'swirl'],
  ];
  return panel(
    titled(t('stats.lifetime')),
    h(
      'div',
      { class: 'st-tiles' },
      tiles.map(([key, value, iconName]) => statTile(t(`stats.${key}`), value, iconName)),
    ),
    s.roundsPlayed === 0 ? h('p', { class: 'st-note' }, t('stats.emptyNote')) : null,
  );
}

function rankChart(ctx: UiContext): HTMLElement {
  const { t, num } = ctx;
  const ranks = ctx.app.save.stats.ranks;
  const counts = RANKS.map((r) => ranks[r] ?? 0);
  const max = Math.max(0, ...counts);
  const total = counts.reduce((a, b) => a + b, 0);
  return panel(
    titled(t('stats.rankDist'), t('stats.rankTotal', { n: num(total) })),
    h(
      'div',
      { class: 'st-ranks' },
      RANKS.map((r, i) => {
        const n = counts[i] ?? 0;
        return h(
          'div',
          { class: `st-rank ${n === 0 ? 'is-zero' : ''}`, style: `--i:${i}` },
          h(
            'div',
            { class: 'st-rank-track' },
            h('span', { class: 'st-rank-count' }, num(n)),
            h('span', {
              class: 'st-rank-bar',
              style: `--h:${max > 0 ? Math.round((n / max) * 100) : 0}%;--bar:${RANK_COLOR[r]}`,
            }),
          ),
          rankBadge(r),
        );
      }),
    ),
    total === 0 ? h('p', { class: 'st-note' }, t('stats.rankEmpty')) : null,
  );
}

function barRows(ctx: UiContext, rows: readonly BarRow[]): HTMLElement {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return h(
    'div',
    { class: 'st-bars' },
    rows.map((r) =>
      h(
        'div',
        {
          class: `st-bar-row ${r.value === 0 ? 'is-zero' : ''}`,
          style: r.color ? `--bar-c:${r.color}` : undefined,
        },
        h('span', { class: 'st-bar-icon', html: icon(r.icon) }),
        h('span', { class: 'st-bar-label' }, r.label),
        h(
          'span',
          { class: 'st-bar' },
          h('span', { style: `--w:${Math.round((r.value / max) * 1000) / 10}%` }),
        ),
        h('span', { class: 'st-bar-value' }, ctx.num(r.value)),
      ),
    ),
  );
}

function roundsPanel(ctx: UiContext): HTMLElement {
  const { t } = ctx;
  const s = ctx.app.save.stats;
  const modes: BarRow[] = MODE_IDS.map((m) => ({
    icon: MODE_ICON[m] ?? 'crosshair',
    label: t(`mode.${m}.name`),
    value: s.roundsByMode[m] ?? 0,
  }));
  const maps: BarRow[] = MAP_IDS.map((m) => ({
    icon: MAP_ICON[m] ?? 'globe',
    label: t(`map.${m}.name`),
    value: s.roundsByMap[m] ?? 0,
    color: MAPS[m].palette.uiAccent,
  }));
  return panel(
    titled(t('stats.roundsTitle')),
    h(
      'div',
      { class: 'st-split' },
      h('div', {}, h('h4', { class: 'st-sub' }, t('stats.byMode')), barRows(ctx, modes)),
      h('div', {}, h('h4', { class: 'st-sub' }, t('stats.byMap')), barRows(ctx, maps)),
    ),
  );
}

function fieldGuide(ctx: UiContext): HTMLElement {
  const { t, num } = ctx;
  const byType = ctx.app.save.stats.targetsByType;
  const seen = TARGET_IDS.filter((id) => (byType[id] ?? 0) > 0).length;
  return panel(
    titled(t('stats.fieldGuide'), t('stats.fieldGuideCount', { n: seen, total: TARGET_IDS.length })),
    h(
      'div',
      { class: 'st-guide' },
      TARGET_IDS.map((id, i) => {
        const hits = byType[id] ?? 0;
        const known = hits > 0;
        return h(
          'div',
          {
            class: `st-bird ${known ? 'is-seen' : 'is-unknown'}`,
            style: `--tilt:${[-1.5, 1, -0.5, 1.5, -1, 0.5][i % 6]}deg`,
            title: known ? t(`target.${id}.name`) : t('stats.unknown'),
          },
          h(
            'div',
            { class: 'st-bird-pic' },
            creatureThumb(id, 96),
            known ? null : h('span', { class: 'st-bird-q' }, '?'),
          ),
          h('span', { class: 'st-bird-name' }, known ? t(`target.${id}.name`) : '???'),
          h('span', { class: 'st-bird-count' }, known ? t('stats.hitsCount', { n: num(hits) }) : '–'),
        );
      }),
    ),
  );
}

function bossesPanel(ctx: UiContext): HTMLElement {
  const { t, num } = ctx;
  const defeated = ctx.app.save.stats.bossesDefeated;
  const distinct = BOSS_IDS.filter((b) => (defeated[b] ?? 0) > 0).length;
  return panel(
    titled(t('stats.bosses'), `${distinct} / ${BOSS_IDS.length}`),
    h(
      'div',
      { class: 'st-bosses' },
      BOSS_IDS.map((id) => {
        const n = defeated[id] ?? 0;
        return h(
          'div',
          { class: `st-boss ${n > 0 ? 'is-defeated' : 'is-unknown'}` },
          bossThumb(id, 128),
          h(
            'div',
            {},
            h('strong', {}, n > 0 ? t(`boss.${id}.name`) : '???'),
            h('small', {}, n > 0 ? t('stats.bossDefeated', { n: num(n) }) : t('stats.bossUnknown')),
          ),
        );
      }),
    ),
  );
}

function chainsPanel(ctx: UiContext): HTMLElement {
  const { t, num } = ctx;
  const done = ctx.app.save.stats.chainsCompleted;
  const all = MAP_IDS.flatMap((m) => MAPS[m].chains);
  const distinct = all.filter((c) => (done[c.id] ?? 0) > 0).length;
  return panel(
    titled(t('stats.chains'), `${distinct} / ${all.length}`),
    h(
      'div',
      { class: 'st-chains' },
      MAP_IDS.map((m) =>
        h(
          'div',
          { class: 'st-chain-map', style: `--map-accent:${MAPS[m].palette.uiAccent}` },
          h('h4', {}, h('span', { html: icon(MAP_ICON[m] ?? 'globe') }), t(`map.${m}.name`)),
          MAPS[m].chains.map((c) => {
            const n = done[c.id] ?? 0;
            const hidden = c.secret && n === 0;
            return h(
              'div',
              { class: `st-chain ${hidden ? 'is-hidden' : ''} ${n > 0 ? 'is-done' : ''}` },
              h('span', {}, hidden ? t('stats.chainSecret') : t(`stats.chain.${c.id}`)),
              h('b', {}, n > 0 ? `×${num(n)}` : '–'),
            );
          }),
        ),
      ),
    ),
  );
}

export const statsScreen: ScreenFactory = (ctx) => {
  const { t } = ctx;
  const left = h('div', { class: 'st-col scroll' }, overview(ctx), rankChart(ctx), roundsPanel(ctx));
  const right = h('div', { class: 'st-col scroll' }, fieldGuide(ctx), bossesPanel(ctx), chainsPanel(ctx));
  const el = h(
    'div',
    {},
    screenHeader(t('stats.title'), () => ctx.ui.back(), t('common.back')),
    h('div', { class: 'st-layout' }, left, right),
  );
  return { el };
};
