/**
 * Hunting ground selection with painted postcards generated from the real
 * parallax painters. Selecting a card previews the map in the background.
 */
import { EVENTS } from '../../game/config/events';
import { MAPS, MAP_IDS } from '../../game/config/maps';
import type { MapId, ModeId } from '../../game/types';
import { highscoreKey } from '../../save/schema';
import { button, screenHeader } from '../components';
import { h } from '../dom';
import { EVENT_ICON, icon, MAP_ICON, MODE_ICON } from '../icons';
import { creatureThumb, mapThumb } from '../thumbs';
import type { ScreenFactory } from '../types';

export const mapsScreen: ScreenFactory = (ctx, params) => {
  const { t, app, ui } = ctx;
  const mode: ModeId = params.mode ?? 'classic';
  let selected: MapId = app.isMapAvailable(app.scene?.mapId ?? 'nebelmoor')
    ? (app.scene?.mapId ?? 'nebelmoor')
    : 'nebelmoor';
  let disposed = false;

  const cards = new Map<MapId, HTMLElement>();
  const startBtn = button(t('maps.start'), () => start(), {
    variant: 'primary',
    icon: 'play',
    class: 'start-btn',
  });

  const start = (): void => {
    if (!app.isMapAvailable(selected)) return;
    void app.startRound({ mode, map: selected });
  };

  const select = (map: MapId): void => {
    if (!app.isMapAvailable(map)) return;
    selected = map;
    for (const [id, el] of cards) el.classList.toggle('selected', id === map);
    void app.previewMap(map);
  };

  const card = (map: MapId, index: number): HTMLElement => {
    const cfg = MAPS[map];
    const available = app.isMapAvailable(map);
    const best = app.save.highscores[highscoreKey(mode, map)]?.[0]?.score;
    const postcard = h('div', { class: 'map-postcard loading' });
    void mapThumb(map, 640).then((url) => {
      if (disposed || !url) return;
      postcard.style.backgroundImage = `url(${url})`;
      postcard.classList.remove('loading');
    });
    const specials = cfg.specialEvents.map((id) =>
      h(
        'span',
        { class: 'chip', style: `--accent:${EVENTS[id].color}` },
        h('span', { html: icon(EVENT_ICON[id] ?? 'sparkle') }),
        t(`event.${id}.name`),
      ),
    );
    const el = h(
      'button',
      {
        class: `map-card card-hover ${available ? '' : 'locked'} ${map === selected ? 'selected' : ''}`,
        type: 'button',
        style: `--accent:${cfg.palette.uiAccent};--i:${index}`,
        disabled: !available,
        on: {
          click: () => select(map),
          dblclick: () => {
            select(map);
            start();
          },
        },
      },
      postcard,
      h(
        'div',
        { class: 'map-info' },
        h(
          'div',
          { class: 'map-title' },
          h('span', { class: 'map-icon', html: icon(MAP_ICON[map] ?? 'reeds') }),
          t(`map.${map}.name`),
        ),
        h('p', { class: 'map-desc' }, t(`map.${map}.desc`)),
        h('div', { class: 'map-chips' }, specials),
        h(
          'div',
          { class: 'map-exclusive' },
          cfg.exclusiveTargets.map((id) => [
            creatureThumb(id, 48),
            h('span', {}, t('maps.exclusive', { name: t(`target.${id}.name`) })),
          ]),
        ),
        h(
          'div',
          { class: 'map-best' },
          best !== undefined ? [h('span', { html: icon('trophy') }), ctx.num(best)] : t('maps.noBest'),
        ),
      ),
      available
        ? null
        : h(
            'span',
            { class: 'lock-overlay' },
            h('span', { html: icon('lock') }),
            t('common.unlockAt', { n: cfg.unlockLevel }),
          ),
    );
    cards.set(map, el);
    return el;
  };

  const el = h(
    'div',
    { class: 'maps-root' },
    screenHeader(
      t('maps.title'),
      () => ui.back(),
      t('common.back'),
      h(
        'span',
        { class: 'mode-pill' },
        h('span', { html: icon(MODE_ICON[mode] ?? 'crosshair') }),
        t(`mode.${mode}.name`),
      ),
    ),
    h(
      'div',
      { class: 'map-grid' },
      MAP_IDS.map((m, i) => card(m, i)),
    ),
    h('div', { class: 'maps-actions' }, h('span', { class: 'maps-hint' }, t('maps.hint')), startBtn),
  );

  void app.previewMap(selected);
  const onKey = (e: KeyboardEvent): void => {
    if (e.code === 'Enter') start();
  };
  window.addEventListener('keydown', onKey);
  return {
    el,
    dispose: () => {
      disposed = true;
      window.removeEventListener('keydown', onKey);
    },
  };
};
