/**
 * Settings: audio, video, controls (rebindable keys), accessibility, language, data.
 */
import { keyLabel } from '../../input/InputManager';
import { CROSSHAIR_COLORS } from '../../progression/cosmetics';
import {
  DEFAULT_KEYBINDS,
  type ActionId,
  type ColorVisionMode,
  type QualityLevel,
  type Settings,
} from '../../save/schema';
import { button, iconButton, screenHeader, segmented, slider, tabs, toggle } from '../components';
import { h } from '../dom';
import { icon } from '../icons';
import { crosshairThumb } from '../thumbs';
import type { ScreenFactory } from '../types';
import type { CrosshairStyle } from '../../progression/cosmetics';

type Tab = 'audio' | 'video' | 'controls' | 'access' | 'language' | 'data';

const REBINDABLE: readonly ActionId[] = ['fire', 'reload', 'pause', 'panLeft', 'panRight', 'fullscreen'];

export const settingsScreen: ScreenFactory = (ctx, params) => {
  const { t, app, ui } = ctx;
  let tab: Tab = (params.tab as Tab | undefined) ?? 'audio';
  const body = h('div', { class: 'settings-body scroll' });
  const tabBar = h('div', { class: 'settings-tabs' });
  const pct = (v: number): string => `${Math.round(v * 100)}%`;
  const set = (mutator: (s: Settings) => void): void => app.updateSettings(mutator);

  const renderTabs = (): void => {
    tabBar.replaceChildren(
      tabs<Tab>(
        [
          { id: 'audio', label: t('settings.tab.audio'), icon: 'volume' },
          { id: 'video', label: t('settings.tab.video'), icon: 'eye' },
          { id: 'controls', label: t('settings.tab.controls'), icon: 'keyboard' },
          { id: 'access', label: t('settings.tab.access'), icon: 'badge' },
          { id: 'language', label: t('settings.tab.language'), icon: 'globe' },
          { id: 'data', label: t('settings.tab.data'), icon: 'book' },
        ],
        tab,
        (id) => {
          tab = id;
          renderTabs();
          render();
        },
      ),
    );
  };

  const section = (title: string, ...children: (HTMLElement | null)[]): HTMLElement =>
    h('section', { class: 'settings-section' }, h('h3', { class: 'settings-heading' }, title), ...children);

  const render = (): void => {
    const s = app.settings;
    switch (tab) {
      case 'audio':
        body.replaceChildren(
          section(
            t('settings.section.volume'),
            slider(t('settings.master'), s.volumes.master, (v) => set((x) => (x.volumes.master = v)), {
              min: 0,
              max: 1,
              step: 0.01,
              format: pct,
            }),
            slider(t('settings.music'), s.volumes.music, (v) => set((x) => (x.volumes.music = v)), {
              min: 0,
              max: 1,
              step: 0.01,
              format: pct,
            }),
            slider(t('settings.sfx'), s.volumes.sfx, (v) => set((x) => (x.volumes.sfx = v)), {
              min: 0,
              max: 1,
              step: 0.01,
              format: pct,
            }),
            slider(t('settings.ambience'), s.volumes.ambience, (v) => set((x) => (x.volumes.ambience = v)), {
              min: 0,
              max: 1,
              step: 0.01,
              format: pct,
            }),
            h(
              'div',
              { class: 'settings-row' },
              button(t('settings.testSound'), () => app.audio.play('shot'), {
                icon: 'volume',
                variant: 'ghost',
                sfx: 'uiToggle',
              }),
              h('small', { class: 'field-hint' }, t('settings.audioHint')),
            ),
          ),
        );
        break;
      case 'video': {
        const fs = toggle(
          t('settings.fullscreen'),
          !!document.fullscreenElement,
          () => app.toggleFullscreen(),
          t('settings.fullscreenHint'),
        );
        fs.querySelector('input')?.setAttribute('data-fullscreen-toggle', '');
        body.replaceChildren(
          section(
            t('settings.section.display'),
            fs,
            segmented<QualityLevel>(
              t('settings.quality'),
              [
                { value: 'low', label: t('settings.quality.low') },
                { value: 'medium', label: t('settings.quality.medium') },
                { value: 'high', label: t('settings.quality.high') },
              ],
              s.quality,
              (v) => set((x) => (x.quality = v)),
            ),
            h('small', { class: 'field-hint settings-note' }, t('settings.qualityHint')),
          ),
          section(
            t('settings.section.effects'),
            slider(t('settings.particles'), s.particles, (v) => set((x) => (x.particles = v)), {
              min: 0,
              max: 1,
              step: 0.05,
              format: pct,
            }),
            slider(t('settings.screenshake'), s.screenshake, (v) => set((x) => (x.screenshake = v)), {
              min: 0,
              max: 1,
              step: 0.05,
              format: pct,
            }),
            toggle(
              t('settings.showGun'),
              s.showGun,
              (v) => set((x) => (x.showGun = v)),
              t('settings.showGunHint'),
            ),
          ),
        );
        break;
      }
      case 'controls': {
        const rows = REBINDABLE.map((action) => {
          const chips = [0, 1].map((slot) => {
            const code = app.settings.keybinds[action][slot] ?? '';
            const chip = h(
              'button',
              {
                class: 'bind-chip',
                type: 'button',
                on: {
                  click: () => {
                    chip.classList.add('capturing');
                    chip.textContent = t('settings.pressKey');
                    app.input.captureNextKey((newCode) => {
                      set((x) => {
                        const list = [...x.keybinds[action]];
                        if (newCode === '') list.splice(slot, 1);
                        else {
                          // Remove the key from other actions to avoid conflicts.
                          for (const other of Object.keys(x.keybinds) as ActionId[]) {
                            x.keybinds[other] = x.keybinds[other].filter(
                              (c) => c !== newCode || other === action,
                            );
                          }
                          list[slot] = newCode;
                        }
                        x.keybinds[action] = list.filter(Boolean);
                        if (x.keybinds[action].length === 0)
                          x.keybinds[action] = [...DEFAULT_KEYBINDS[action]];
                      });
                      render();
                    });
                  },
                },
              },
              code ? keyLabel(code) : '—',
            );
            return chip;
          });
          return h(
            'div',
            { class: 'bind-row' },
            h('span', { class: 'field-label' }, t(`settings.action.${action}`)),
            h('div', { class: 'bind-chips' }, chips),
          );
        });
        body.replaceChildren(
          section(
            t('settings.section.keys'),
            h('div', { class: 'bind-table' }, rows),
            h(
              'div',
              { class: 'settings-row' },
              button(
                t('settings.resetKeys'),
                () => {
                  set((x) => {
                    for (const a of Object.keys(DEFAULT_KEYBINDS) as ActionId[])
                      x.keybinds[a] = [...DEFAULT_KEYBINDS[a]];
                  });
                  render();
                },
                { variant: 'ghost', icon: 'restart' },
              ),
              h('small', { class: 'field-hint' }, t('settings.mouseHint')),
            ),
          ),
          section(
            t('settings.section.pointer'),
            toggle(
              t('settings.edgePan'),
              s.edgePan,
              (v) => set((x) => (x.edgePan = v)),
              t('settings.edgePanHint'),
            ),
            slider(
              t('settings.gamepadSensitivity'),
              s.gamepadSensitivity,
              (v) => set((x) => (x.gamepadSensitivity = v)),
              {
                min: 0.3,
                max: 3,
                step: 0.1,
                format: (v) => `${v.toFixed(1)}×`,
              },
            ),
            h(
              'div',
              { class: 'control-help' },
              h('div', {}, h('span', { html: icon('controller') }), t('settings.gamepadHelp')),
              h('div', {}, h('span', { html: icon('touch') }), t('settings.touchHelp')),
            ),
          ),
        );
        break;
      }
      case 'access': {
        const swatches = h(
          'div',
          { class: 'swatches' },
          Object.entries(CROSSHAIR_COLORS).map(([name, color]) =>
            h('button', {
              class: `swatch ${s.crosshairColor === name ? 'active' : ''}`,
              type: 'button',
              title: t(`settings.color.${name}`),
              style: `--swatch:#${color.toString(16).padStart(6, '0')}`,
              dataset: { sfx: 'uiToggle' },
              on: {
                click: () => {
                  set((x) => (x.crosshairColor = name));
                  render();
                },
              },
            }),
          ),
        );
        const preview = crosshairThumb(app.profile.equipped.crosshair as CrosshairStyle, 96);
        const previewWrap = h('div', {
          class: 'crosshair-preview',
          style: `--swatch:#${(CROSSHAIR_COLORS[s.crosshairColor] ?? 0xffffff).toString(16).padStart(6, '0')};--size:${s.crosshairSize}`,
        });
        previewWrap.style.setProperty('--mask', `url(${preview.src})`);
        body.replaceChildren(
          section(
            t('settings.section.crosshair'),
            h(
              'div',
              { class: 'crosshair-settings' },
              previewWrap,
              h(
                'div',
                { class: 'crosshair-fields' },
                slider(
                  t('settings.crosshairSize'),
                  s.crosshairSize,
                  (v) => {
                    set((x) => (x.crosshairSize = v));
                    previewWrap.style.setProperty('--size', String(v));
                  },
                  { min: 0.5, max: 2, step: 0.05, format: pct },
                ),
                h(
                  'div',
                  { class: 'field' },
                  h('span', { class: 'field-label' }, t('settings.crosshairColor')),
                  swatches,
                ),
                button(
                  t('settings.crosshairStyle'),
                  () =>
                    params.overlay
                      ? ui.toast('info', t('settings.styleInProgress'))
                      : ui.showScreen('progress', { tab: 'shop' }),
                  {
                    variant: 'ghost',
                    icon: 'crosshair',
                  },
                ),
              ),
            ),
          ),
          section(
            t('settings.section.vision'),
            segmented<ColorVisionMode>(
              t('settings.colorVision'),
              [
                { value: 'off', label: t('settings.cv.off') },
                { value: 'deuteranopia', label: t('settings.cv.deuteranopia') },
                { value: 'protanopia', label: t('settings.cv.protanopia') },
                { value: 'tritanopia', label: t('settings.cv.tritanopia') },
              ],
              s.colorVision,
              (v) => set((x) => (x.colorVision = v)),
            ),
            toggle(
              t('settings.highContrast'),
              s.highContrastHits,
              (v) => set((x) => (x.highContrastHits = v)),
              t('settings.highContrastHint'),
            ),
            toggle(
              t('settings.reducedMotion'),
              s.reducedMotion,
              (v) => set((x) => (x.reducedMotion = v)),
              t('settings.reducedMotionHint'),
            ),
            toggle(
              t('settings.reducedFlashes'),
              s.reducedFlashes,
              (v) => set((x) => (x.reducedFlashes = v)),
              t('settings.reducedFlashesHint'),
            ),
            toggle(
              t('settings.autoPause'),
              s.autoPause,
              (v) => set((x) => (x.autoPause = v)),
              t('settings.autoPauseHint'),
            ),
          ),
        );
        break;
      }
      case 'language':
        body.replaceChildren(
          section(
            t('settings.section.language'),
            segmented<Settings['language']>(
              t('settings.language'),
              [
                { value: 'auto', label: t('settings.lang.auto') },
                { value: 'de', label: 'Deutsch' },
                { value: 'en', label: 'English' },
              ],
              s.language,
              (v) => set((x) => (x.language = v)),
            ),
            h('small', { class: 'field-hint settings-note' }, t('settings.languageHint')),
          ),
        );
        break;
      case 'data':
        body.replaceChildren(
          section(
            t('settings.section.gameplay'),
            toggle(
              t('settings.freePlay'),
              s.freePlay,
              (v) => set((x) => (x.freePlay = v)),
              t('settings.freePlayHint'),
            ),
          ),
          section(
            t('settings.section.data'),
            h(
              'div',
              { class: 'settings-row' },
              button(
                t('settings.replayTutorial'),
                () => {
                  app.store.update((d) => {
                    d.profile.tutorialDone = false;
                  }, true);
                  ui.toast('check', t('settings.tutorialReset'));
                },
                { variant: 'ghost', icon: 'restart' },
              ),
            ),
            h(
              'div',
              { class: 'settings-row' },
              button(
                t('settings.resetProgress'),
                () =>
                  ui.confirm(
                    t('settings.resetTitle'),
                    t('settings.resetText'),
                    t('settings.resetConfirm'),
                    () => {
                      app.resetProgress();
                      ui.toast('restart', t('settings.resetDone'));
                    },
                  ),
                { variant: 'danger', icon: 'close' },
              ),
              h('small', { class: 'field-hint' }, t('settings.resetHint')),
            ),
            h('p', { class: 'field-hint settings-note' }, t('settings.storageNote')),
          ),
        );
        break;
    }
  };

  renderTabs();
  render();

  const header = params.overlay
    ? h(
        'header',
        { class: 'screen-header' },
        h('span'),
        h('h1', { class: 'screen-heading' }, t('settings.title')),
        iconButton('close', () => ui.closeOverlay(), t('common.close')),
      )
    : screenHeader(t('settings.title'), () => ui.back(), t('common.back'));

  const el = h(
    'div',
    { class: `settings-root ${params.overlay ? 'overlay-card panel' : ''}` },
    header,
    tabBar,
    body,
  );
  return {
    el,
    onEscape: () => {
      if (app.input.capturing) return true;
      return false;
    },
  };
};
