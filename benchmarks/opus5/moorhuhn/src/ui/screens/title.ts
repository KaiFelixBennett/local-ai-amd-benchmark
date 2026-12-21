/**
 * Animated title screen over the living moor. Any click or key starts the game
 * (and unlocks audio through the App's first-gesture listener).
 */
import type { Lang } from '../../game/types';
import { h } from '../dom';
import { icon } from '../icons';
import type { ScreenFactory } from '../types';
import { logoSvg } from '../UIManager';

export const titleScreen: ScreenFactory = (ctx) => {
  const { t, app } = ctx;
  let done = false;
  const go = (): void => {
    if (done) return;
    done = true;
    app.audio.play('roundStart', { volume: 0.6 });
    ctx.ui.showScreen('main', {}, { noHistory: true });
  };

  const langButton = (lang: Lang, label: string): HTMLElement =>
    h(
      'button',
      {
        class: `lang-chip ${app.i18n.lang === lang ? 'active' : ''}`,
        type: 'button',
        on: {
          click: (e) => {
            e.stopPropagation();
            app.updateSettings((s) => {
              s.language = lang;
            });
          },
        },
      },
      label,
    );

  const birds = h(
    'div',
    { class: 'title-birds', attrs: { 'aria-hidden': 'true' } },
    Array.from({ length: 7 }, (_, i) =>
      h('span', {
        class: 'title-bird',
        style: `--i:${i};--y:${10 + ((i * 37) % 60)}%;--d:${9 + ((i * 13) % 7)}s`,
        html: icon('feather'),
      }),
    ),
  );

  const el = h(
    'div',
    { class: 'title-root', on: { click: go } },
    birds,
    h(
      'div',
      { class: 'title-center' },
      h('div', { class: 'title-logo', html: logoSvg(t('app.title'), t('app.subtitle')) }),
      h('p', { class: 'title-tagline' }, t('title.tagline')),
      h(
        'div',
        { class: 'title-press' },
        h('span', { class: 'title-press-icon', html: icon('crosshair') }),
        t('title.press'),
      ),
    ),
    h(
      'footer',
      { class: 'title-footer' },
      h('span', { class: 'title-version' }, 'v1.0 · ', t('title.original')),
      h(
        'div',
        { class: 'lang-switch' },
        h('span', { html: icon('globe') }),
        langButton('de', 'Deutsch'),
        langButton('en', 'English'),
      ),
    ),
  );

  const onKey = (e: KeyboardEvent): void => {
    if (e.repeat || e.code === 'F3') return;
    go();
  };
  window.addEventListener('keydown', onKey);

  return {
    el,
    dispose: () => window.removeEventListener('keydown', onKey),
    onEscape: () => true,
  };
};
