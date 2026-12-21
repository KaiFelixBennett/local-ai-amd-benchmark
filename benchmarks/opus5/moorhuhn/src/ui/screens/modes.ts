/**
 * Game mode selection with personal bests and unlock state.
 */
import { MAP_IDS } from '../../game/config/maps';
import { MODES, MODE_IDS } from '../../game/config/modes';
import { WEAPON } from '../../game/config/balance';
import type { ModeId } from '../../game/types';
import { highscoreKey } from '../../save/schema';
import { screenHeader } from '../components';
import { h } from '../dom';
import { icon, MODE_ICON } from '../icons';
import type { ScreenFactory, UiContext } from '../types';

export function bestForMode(ctx: UiContext, mode: ModeId): number | null {
  let best: number | null = null;
  for (const map of MAP_IDS) {
    const list = ctx.app.save.highscores[highscoreKey(mode, map)];
    if (list && list.length > 0 && (best === null || list[0]!.score > best)) best = list[0]!.score;
  }
  return best;
}

export const modesScreen: ScreenFactory = (ctx) => {
  const { t, app, ui } = ctx;

  const card = (mode: ModeId, index: number): HTMLElement => {
    const cfg = MODES[mode];
    const available = app.isModeAvailable(mode);
    const best = bestForMode(ctx, mode);
    const facts: string[] = [];
    if (cfg.durationSec !== null) facts.push(t('modes.fact.duration', { n: cfg.durationSec }));
    else if (cfg.timeBank) facts.push(t('modes.fact.timeBank'));
    else facts.push(t('modes.fact.noTimer'));
    const ammo = cfg.weapon.reserveAmmo ?? WEAPON.reserveAmmo;
    facts.push(
      ammo === null ? t('modes.fact.unlimitedAmmo') : t('modes.fact.ammo', { n: ammo + WEAPON.magazineSize }),
    );
    if (!cfg.adaptiveDifficulty && mode === 'daily') facts.push(t('modes.fact.fixedSeed'));
    else if (cfg.adaptiveDifficulty) facts.push(t('modes.fact.adaptive'));

    return h(
      'button',
      {
        class: `mode-card card-hover mode-${mode} ${available ? '' : 'locked'}`,
        type: 'button',
        style: `--i:${index}`,
        disabled: !available,
        on: {
          click: () => {
            if (!available) return;
            if (mode === 'daily') ui.showScreen('daily');
            else ui.showScreen('maps', { mode });
          },
        },
      },
      h('span', { class: 'mode-icon', html: icon(MODE_ICON[mode] ?? 'crosshair') }),
      h('span', { class: 'mode-name' }, t(`mode.${mode}.name`)),
      h('span', { class: 'mode-tagline' }, t(`mode.${mode}.tagline`)),
      h('span', { class: 'mode-desc' }, t(`mode.${mode}.desc`)),
      h(
        'ul',
        { class: 'mode-facts' },
        facts.map((f) => h('li', {}, f)),
      ),
      h(
        'span',
        { class: 'mode-best' },
        best !== null ? [h('span', { html: icon('trophy') }), ctx.num(best)] : t('modes.noBest'),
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
  };

  const el = h(
    'div',
    { class: 'modes-root' },
    screenHeader(t('modes.title'), () => ui.back(), t('common.back')),
    h(
      'div',
      { class: 'mode-grid' },
      MODE_IDS.map((m, i) => card(m, i)),
    ),
  );
  return { el };
};
