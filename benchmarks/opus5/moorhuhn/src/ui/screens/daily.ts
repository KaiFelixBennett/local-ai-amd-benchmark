/**
 * Daily challenge briefing: today's seed, map and modifier plus recent records.
 */
import { dailySetup, localDateKey } from '../../game/systems/daily';
import { button, rankBadge, screenHeader } from '../components';
import { h } from '../dom';
import { icon, MAP_ICON } from '../icons';
import { mapThumb } from '../thumbs';
import type { ScreenFactory } from '../types';

export const dailyScreen: ScreenFactory = (ctx) => {
  const { t, app, ui } = ctx;
  const now = new Date();
  const setup = dailySetup(now);
  const record = app.save.daily[setup.dateKey];
  const locale = app.i18n.lang === 'de' ? 'de-DE' : 'en-US';
  let disposed = false;

  const postcard = h('div', { class: 'daily-postcard loading' });
  void mapThumb(setup.map, 800).then((url) => {
    if (disposed || !url) return;
    postcard.style.backgroundImage = `url(${url})`;
    postcard.classList.remove('loading');
  });

  const recent = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = localDateKey(d);
    const rec = app.save.daily[key];
    const s = dailySetup(d);
    return h(
      'li',
      { class: `daily-day ${i === 0 ? 'today' : ''}` },
      h(
        'span',
        { class: 'dd-date' },
        d.toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' }),
      ),
      h('span', { class: 'dd-map', html: icon(MAP_ICON[s.map] ?? 'reeds') }),
      h('span', { class: 'dd-mod' }, t(`daily.modifier.${s.modifier.id}`)),
      rec
        ? h('span', { class: 'dd-score' }, ctx.num(rec.best), rankBadge(rec.rank, 'small'))
        : h('span', { class: 'dd-score empty' }, '—'),
    );
  });

  const el = h(
    'div',
    { class: 'daily-root' },
    screenHeader(t('daily.title'), () => ui.back(), t('common.back')),
    h(
      'div',
      { class: 'daily-layout' },
      h(
        'section',
        { class: 'daily-main paper' },
        postcard,
        h(
          'div',
          { class: 'daily-body' },
          h(
            'div',
            { class: 'daily-date' },
            now.toLocaleDateString(locale, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }),
          ),
          h(
            'h2',
            { class: 'daily-map' },
            h('span', { html: icon(MAP_ICON[setup.map] ?? 'reeds') }),
            t(`map.${setup.map}.name`),
          ),
          h(
            'div',
            { class: 'daily-modifier' },
            h('strong', {}, t(`daily.modifier.${setup.modifier.id}`)),
            h('p', {}, t(`daily.modifierDesc.${setup.modifier.id}`)),
          ),
          h('p', { class: 'daily-note' }, h('span', { html: icon('info') }), t('daily.note')),
          h(
            'div',
            { class: 'daily-stats' },
            h(
              'div',
              {},
              h('small', {}, t('daily.best')),
              h('strong', {}, record ? ctx.num(record.best) : '—'),
            ),
            h('div', {}, h('small', {}, t('daily.attempts')), h('strong', {}, String(record?.attempts ?? 0))),
            h(
              'div',
              {},
              h('small', {}, t('daily.seed')),
              h('code', {}, setup.seed.toString(16).toUpperCase().padStart(8, '0')),
            ),
          ),
          button(t('daily.start'), () => void app.startRound({ mode: 'daily', map: setup.map }), {
            variant: 'primary',
            icon: 'play',
            class: 'start-btn',
          }),
        ),
      ),
      h(
        'aside',
        { class: 'daily-recent panel' },
        h('header', { class: 'panel-title' }, t('daily.recent')),
        h('ul', {}, recent),
      ),
    ),
  );
  return {
    el,
    dispose: () => {
      disposed = true;
    },
  };
};
