/**
 * Pause overlay with a snapshot of the running round.
 */
import { formatTime } from '../../game/core/math';
import { button } from '../components';
import { h } from '../dom';
import { icon, MODE_ICON } from '../icons';
import type { ScreenFactory } from '../types';

export const pauseScreen: ScreenFactory = (ctx) => {
  const { t, app, ui } = ctx;
  const round = app.scene?.round;
  const s = round?.session;
  const mode = round?.options.mode ?? 'classic';

  const stat = (label: string, value: string): HTMLElement =>
    h('div', { class: 'pause-stat' }, h('small', {}, label), h('strong', {}, value));

  const stats = s
    ? h(
        'div',
        { class: 'pause-stats' },
        stat(t('hud.score'), ctx.num(s.score)),
        stat(
          s.timed ? t('hud.time') : t('pause.elapsed'),
          s.timed ? formatTime(s.timeLeft) : formatTime(s.elapsed),
        ),
        stat(t('results.accuracy'), ctx.pct(s.accuracy)),
        stat(t('results.bestCombo'), String(s.combo.best)),
      )
    : null;

  const el = h(
    'div',
    { class: 'pause-card panel' },
    h(
      'div',
      { class: 'pause-head' },
      h('span', { class: 'pause-mode', html: icon(MODE_ICON[mode] ?? 'crosshair') }),
      h('h2', {}, t('pause.title')),
    ),
    h(
      'p',
      { class: 'pause-sub' },
      `${t(`mode.${mode}.name`)} · ${t(`map.${round?.options.map ?? 'nebelmoor'}.name`)}`,
    ),
    stats,
    h(
      'div',
      { class: 'pause-actions' },
      button(t('pause.resume'), () => app.resumeRound(), { variant: 'primary', icon: 'play', hotkey: 'Esc' }),
      round && !round.options.tutorial
        ? button(
            t('pause.restart'),
            () => {
              ui.closePause();
              app.restartRound();
            },
            { icon: 'restart' },
          )
        : null,
      button(t('menu.settings'), () => ui.openOverlay('settings'), { icon: 'gear' }),
      button(t('menu.howto'), () => ui.openOverlay('howto'), { icon: 'book' }),
      s && !s.timed && !round?.options.tutorial
        ? button(t('pause.finish'), () => app.finishRound(), { icon: 'trophy' })
        : null,
      button(
        t('pause.quit'),
        () =>
          ui.confirm(t('pause.quitTitle'), t('pause.quitText'), t('pause.quitConfirm'), () =>
            app.quitToMenu(),
          ),
        { icon: 'home', variant: 'danger' },
      ),
    ),
  );
  return { el };
};
