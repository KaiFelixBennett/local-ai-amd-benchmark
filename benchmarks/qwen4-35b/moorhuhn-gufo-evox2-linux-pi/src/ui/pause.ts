/** Pause overlay shown on top of the frozen game. */
import type { AppContext } from '../app/context';
import { h } from './dom';

export function buildPauseOverlay(
  app: AppContext,
  onResume: () => void,
  onRestart: () => void,
  onQuit: () => void,
): HTMLElement {
  const wrap = h('div', {
    style: 'display:flex;flex-direction:column;align-items:center;gap:20px;',
  });
  wrap.append(h('div', { class: 'screen-title', text: app.t('menu.paused') }));
  wrap.append(
    h(
      'div',
      { class: 'panel', style: 'width:min(92vw,420px);text-align:center;' },
      h('p', { class: 'muted', style: 'margin-bottom:14px;', text: app.t('howto.aim') }),
      h(
        'p',
        { class: 'muted' },
        `${app.t('options.reloadKey')}: `,
        h('span', { class: 'kbd', text: app.save.data.settings.reloadKey.replace('Key', '') }),
        '  ·  ',
        `${app.t('options.pauseKey')}: `,
        h('span', { class: 'kbd', text: app.save.data.settings.pauseKey.replace('Key', '') }),
      ),
    ),
  );
  wrap.append(
    h(
      'div',
      { class: 'btn-row', style: 'flex-direction:column;width:min(92vw,320px);' },
      h('button', {
        class: 'btn primary',
        text: app.t('menu.resume'),
        onclick: () => {
          app.audio.playUI('click');
          onResume();
        },
      }),
      h('button', {
        class: 'btn',
        text: app.t('menu.restart'),
        onclick: () => {
          app.audio.playUI('click');
          onRestart();
        },
      }),
      h('button', {
        class: 'btn ghost',
        text: app.t('menu.quit'),
        onclick: () => {
          app.audio.playUI('back');
          onQuit();
        },
      }),
    ),
  );
  return wrap;
}
