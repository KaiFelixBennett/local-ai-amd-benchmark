/**
 * Hall of fame: top-10 boards per mode and hunting ground, plus the diary of
 * the last fourteen daily hunts.
 */
import { MAPS, MAP_IDS } from '../../game/config/maps';
import { MODE_IDS } from '../../game/config/modes';
import { localDateKey } from '../../game/systems/daily';
import type { MapId, ModeId, TargetTypeId } from '../../game/types';
import { highscoreKey, type DailyRecord, type HighscoreEntry } from '../../save/schema';
import { button, rankBadge, screenHeader, statTile, tabs } from '../components';
import { h } from '../dom';
import { icon, MAP_ICON, MODE_ICON, type IconName } from '../icons';
import { creatureThumb } from '../thumbs';
import type { ScreenFactory, UiContext } from '../types';

/** The bird that stares at an empty board with big, disappointed eyes. */
const EMPTY_BIRD: Record<ModeId, TargetTypeId> = {
  classic: 'moorflatterer',
  blitz: 'schnellfeder',
  precision: 'panzerpelz',
  endless: 'sturmvogel',
  daily: 'goldschnabel',
  zen: 'kurvensegler',
};

const DAILY_DAYS = 14;

const isMode = (v: string | undefined): v is ModeId =>
  v !== undefined && (MODE_IDS as readonly string[]).includes(v);

const locale = (ctx: UiContext): string => (ctx.app.i18n.lang === 'de' ? 'de-DE' : 'en-GB');

function formatDate(ctx: UiContext, date: Date): string {
  if (Number.isNaN(date.getTime())) return '–';
  return date.toLocaleDateString(locale(ctx), { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function dayFromKey(key: string): Date {
  const [y = 1970, m = 1, d = 1] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function medal(index: number): HTMLElement {
  return index < 3
    ? h('span', { class: `hs-medal hs-medal-${index + 1}` }, String(index + 1))
    : h('span', { class: 'hs-pos' }, String(index + 1));
}

function emptyState(
  ctx: UiContext,
  bird: TargetTypeId,
  title: string,
  hint: string,
  onPlay: () => void,
): HTMLElement {
  return h(
    'div',
    { class: 'hs-empty' },
    h('div', { class: 'hs-empty-bird' }, creatureThumb(bird, 192)),
    h('h3', {}, title),
    h('p', {}, hint),
    button(ctx.t('highscores.play'), onPlay, { variant: 'primary', icon: 'play' }),
  );
}

function boardHead(iconName: IconName, title: string, subtitle: string, count: string): HTMLElement {
  return h(
    'header',
    { class: 'hs-board-head' },
    h('span', { class: 'hs-board-icon', html: icon(iconName) }),
    h('div', { class: 'hs-board-titles' }, h('h2', {}, title), h('small', {}, subtitle)),
    h('span', { class: 'hs-board-count' }, count),
  );
}

function scoreTable(ctx: UiContext, entries: readonly HighscoreEntry[]): HTMLElement {
  const { t } = ctx;
  const newest = entries.reduce((best, e, i, arr) => (e.date > arr[best]!.date ? i : best), 0);
  const cols = ['pos', 'score', 'rank', 'accuracy', 'combo', 'date'];
  return h(
    'div',
    { class: 'hs-table-wrap scroll' },
    h(
      'table',
      { class: 'hs-table' },
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          cols.map((c) => h('th', { class: `hs-col-${c}` }, t(`highscores.col.${c}`))),
        ),
      ),
      h(
        'tbody',
        {},
        entries.map((e, i) =>
          h(
            'tr',
            { class: `hs-row ${i < 3 ? 'is-podium' : ''}`, style: `--i:${i}` },
            h('td', { class: 'hs-col-pos' }, medal(i)),
            h(
              'td',
              { class: 'hs-col-score' },
              ctx.num(e.score),
              i === newest && entries.length > 1
                ? h('span', { class: 'hs-tag' }, t('highscores.latest'))
                : null,
            ),
            h('td', { class: 'hs-col-rank' }, rankBadge(e.rank)),
            h('td', { class: 'hs-col-accuracy' }, ctx.pct(e.accuracy)),
            h(
              'td',
              { class: 'hs-col-combo' },
              h('span', { class: 'hs-flame', html: icon('flame') }),
              ctx.num(e.bestCombo),
            ),
            h('td', { class: 'hs-col-date' }, formatDate(ctx, new Date(e.date))),
          ),
        ),
      ),
    ),
  );
}

function boardView(ctx: UiContext, mode: ModeId, map: MapId, onMap: (m: MapId) => void): HTMLElement {
  const { t, app } = ctx;
  const boards = app.save.highscores;
  const list = boards[highscoreKey(mode, map)] ?? [];
  const bestInMode = Math.max(0, ...MAP_IDS.map((m) => boards[highscoreKey(mode, m)]?.[0]?.score ?? 0));

  const picker = h(
    'div',
    { class: 'hs-maps' },
    h('div', { class: 'hs-aside-title' }, t('highscores.maps')),
    MAP_IDS.map((id) => {
      const best = boards[highscoreKey(mode, id)]?.[0]?.score;
      return h(
        'button',
        {
          class: `hs-map ${id === map ? 'active' : ''}`,
          type: 'button',
          style: `--map-accent:${MAPS[id].palette.uiAccent}`,
          dataset: { sfx: 'uiToggle' },
          attrs: { 'aria-pressed': String(id === map) },
          on: { click: () => onMap(id) },
        },
        h('span', { class: 'hs-map-icon', html: icon(MAP_ICON[id] ?? 'globe') }),
        h(
          'span',
          { class: 'hs-map-text' },
          h('strong', {}, t(`map.${id}.name`)),
          h('small', {}, best !== undefined ? ctx.num(best) : t('highscores.noScore')),
        ),
      );
    }),
  );

  const aside = h(
    'aside',
    { class: 'hs-aside' },
    picker,
    h(
      'div',
      { class: 'hs-summary' },
      statTile(t('highscores.best'), ctx.num(bestInMode), 'trophy'),
      statTile(t('highscores.rounds'), ctx.num(app.save.stats.roundsByMode[mode] ?? 0), 'restart'),
    ),
  );

  const board = h(
    'section',
    { class: 'hs-board paper', style: `--map-accent:${MAPS[map].palette.uiAccent}` },
    boardHead(
      MODE_ICON[mode] ?? 'crosshair',
      t(`mode.${mode}.name`),
      t(`map.${map}.name`),
      t('highscores.entries', { n: list.length }),
    ),
    list.length > 0
      ? scoreTable(ctx, list)
      : emptyState(ctx, EMPTY_BIRD[mode], t('highscores.empty'), t('highscores.emptyHint'), () =>
          ctx.ui.showScreen('modes', { mode, map }),
        ),
  );

  return h('div', { class: 'hs-layout' }, aside, board);
}

function dayCell(ctx: UiContext, key: string, isToday: boolean): HTMLElement {
  const d = dayFromKey(key);
  return h(
    'span',
    { class: 'hs-day' },
    h('strong', {}, d.toLocaleDateString(locale(ctx), { weekday: 'short' })),
    h('span', {}, d.toLocaleDateString(locale(ctx), { day: '2-digit', month: '2-digit' })),
    isToday ? h('span', { class: 'hs-tag hs-tag-today' }, ctx.t('highscores.daily.today')) : null,
  );
}

function dailyRow(ctx: UiContext, key: string, rec: DailyRecord, isToday: boolean): HTMLElement {
  const { t } = ctx;
  const mapCfg = MAPS[rec.map] as (typeof MAPS)[MapId] | undefined;
  return h(
    'tr',
    { class: `hs-row ${isToday ? 'is-today' : ''}` },
    h('td', { class: 'hs-col-date' }, dayCell(ctx, key, isToday)),
    h(
      'td',
      { class: 'hs-col-map' },
      h('span', {
        class: 'hs-daily-map',
        style: mapCfg ? `color:${mapCfg.palette.uiAccent}` : undefined,
        html: icon(MAP_ICON[rec.map] ?? 'globe'),
      }),
      t(`map.${rec.map}.name`),
    ),
    h('td', { class: 'hs-col-modifier' }, t(`daily.modifier.${rec.modifier}`)),
    h('td', { class: 'hs-col-score' }, ctx.num(rec.best)),
    h('td', { class: 'hs-col-rank' }, rankBadge(rec.rank)),
    h('td', { class: 'hs-col-attempts' }, t('highscores.daily.times', { n: ctx.num(rec.attempts) })),
  );
}

function dailyView(ctx: UiContext): HTMLElement {
  const { t, app } = ctx;
  const today = localDateKey(new Date());
  const all = Object.entries(app.save.daily).sort((a, b) => b[0].localeCompare(a[0]));
  const recent = all.slice(0, DAILY_DAYS);
  const best = all.reduce((m, [, r]) => Math.max(m, r.best), 0);
  const attempts = all.reduce((s, [, r]) => s + r.attempts, 0);

  const aside = h(
    'aside',
    { class: 'hs-aside' },
    h('div', { class: 'hs-aside-title' }, t('highscores.daily.summary')),
    h(
      'div',
      { class: 'hs-summary' },
      statTile(t('highscores.daily.days'), ctx.num(all.length), 'calendar'),
      statTile(t('highscores.daily.best'), ctx.num(best), 'trophy'),
      statTile(t('highscores.daily.attempts'), ctx.num(attempts), 'restart'),
    ),
    h('p', { class: 'hs-aside-note' }, t('highscores.daily.note')),
  );

  let body: HTMLElement;
  if (recent.length === 0) {
    body = emptyState(
      ctx,
      EMPTY_BIRD.daily,
      t('highscores.daily.empty'),
      t('highscores.daily.emptyHint'),
      () => ctx.ui.showScreen('daily'),
    );
  } else {
    const cols = ['date', 'map', 'modifier', 'score', 'rank', 'attempts'];
    const rows: HTMLElement[] = [];
    if (!app.save.daily[today]) {
      rows.push(
        h(
          'tr',
          { class: 'hs-row is-today is-open' },
          h('td', { class: 'hs-col-date' }, dayCell(ctx, today, true)),
          h('td', { class: 'hs-open-text', attrs: { colspan: '5' } }, t('highscores.daily.todayOpen')),
        ),
      );
    }
    for (const [key, rec] of recent) rows.push(dailyRow(ctx, key, rec, key === today));
    body = h(
      'div',
      { class: 'hs-table-wrap scroll' },
      h(
        'table',
        { class: 'hs-table hs-table-daily' },
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            cols.map((c) => h('th', { class: `hs-col-${c}` }, t(`highscores.daily.col.${c}`))),
          ),
        ),
        h('tbody', {}, rows),
      ),
    );
  }

  const board = h(
    'section',
    { class: 'hs-board paper', style: '--map-accent:var(--teal)' },
    boardHead(
      'calendar',
      t('highscores.daily.title'),
      formatDate(ctx, new Date()),
      t('highscores.daily.count', { n: recent.length }),
    ),
    body,
  );
  return h('div', { class: 'hs-layout' }, aside, board);
}

export const highscoresScreen: ScreenFactory = (ctx, params) => {
  const { t } = ctx;
  let mode: ModeId = isMode(params.tab) ? params.tab : (params.mode ?? 'classic');
  let map: MapId = params.map ?? 'nebelmoor';
  const nav = h('div', { class: 'hs-nav' });
  const content = h('div', { class: 'hs-content' });

  const render = (): void => {
    // Remember the selection so "back" from a later screen restores it.
    params.tab = mode;
    params.map = map;
    nav.replaceChildren(
      tabs(
        MODE_IDS.map((id) => ({ id, label: t(`mode.${id}.name`), icon: MODE_ICON[id] ?? 'crosshair' })),
        mode,
        (id) => {
          mode = id;
          render();
        },
      ),
    );
    content.replaceChildren(
      mode === 'daily'
        ? dailyView(ctx)
        : boardView(ctx, mode, map, (m) => {
            map = m;
            render();
          }),
    );
  };
  render();

  const el = h(
    'div',
    {},
    screenHeader(t('highscores.title'), () => ctx.ui.back(), t('common.back')),
    nav,
    content,
  );
  return { el };
};
