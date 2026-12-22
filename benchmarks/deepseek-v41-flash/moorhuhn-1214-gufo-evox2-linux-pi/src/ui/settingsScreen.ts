import {
  CROSSHAIR_COLORS,
  type CrosshairColorId,
  HUD_THEME_IDS,
  QUALITY_LEVELS,
  WEAPON_SKIN_IDS,
  type HudThemeId,
  type QualityLevel,
  type WeaponSkinId,
} from '../config/constants';
import { CROSSHAIR_COLOR_HEX } from '../config/cosmetics';
import { esc, screenEl, bindClick } from './components';
import type { KeyCaptureHandler, ScreenApi, ScreenView } from './types';
import type { LanguageCode, VolumeSettings } from '../core/types';

interface RangeSpec {
  key: string;
  min: number;
  max: number;
  step: number;
  value: number;
  labelKey: string;
  descKey?: string;
  display: (value: number) => string;
}

function normalizeKeyLabel(event: KeyboardEvent): string {
  if (event.key === ' ') return 'Space';
  if (event.key.length === 1) return event.key.toUpperCase();
  return event.key;
}

function displayPercent(value: number): string {
  return `${Math.round(value * 100)} %`;
}

export function renderSettings(api: ScreenApi): ScreenView {
  const t = api.t;
  const settings = api.settings;
  const volumes: VolumeSettings = { ...settings.volumes };

  const ranges: RangeSpec[] = [
    { key: 'master', min: 0, max: 1, step: 0.01, value: volumes.master, labelKey: 'settings.master', display: displayPercent },
    { key: 'music', min: 0, max: 1, step: 0.01, value: volumes.music, labelKey: 'settings.music', display: displayPercent },
    { key: 'sfx', min: 0, max: 1, step: 0.01, value: volumes.sfx, labelKey: 'settings.sfx', display: displayPercent },
    { key: 'ambient', min: 0, max: 1, step: 0.01, value: volumes.ambient, labelKey: 'settings.ambient', display: displayPercent },
    {
      key: 'screenShake',
      min: 0,
      max: 1,
      step: 0.02,
      value: settings.screenShake,
      labelKey: 'settings.screenShake',
      display: displayPercent,
    },
    {
      key: 'particleDensity',
      min: 0,
      max: 1,
      step: 0.05,
      value: settings.particleDensity,
      labelKey: 'settings.particleDensity',
      descKey: 'settings.quality.desc',
      display: displayPercent,
    },
    {
      key: 'reticleSize',
      min: 0.7,
      max: 1.6,
      step: 0.05,
      value: settings.reticleSize,
      labelKey: 'settings.reticleSize',
      display: (v) => `×${v.toFixed(2)}`,
    },
  ];
  const rangeByKey = new Map(ranges.map((spec) => [spec.key, spec]));

  const rangeRow = (spec: RangeSpec): string => `
    <div class="settings-row">
      <div class="settings-label">
        <span class="name">${esc(t(spec.labelKey))}</span>
        ${spec.descKey ? `<span class="desc">${esc(t(spec.descKey))}</span>` : ''}
      </div>
      <div class="settings-control">
        <input class="slider" type="range" data-range="${spec.key}" min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${spec.value}" aria-label="${esc(t(spec.labelKey))}" />
        <span class="val" data-range-out="${spec.key}">${esc(spec.display(spec.value))}</span>
      </div>
    </div>
  `;

  const toggleRow = (
    key: string,
    labelKey: string,
    descKey: string | undefined,
    on: boolean,
    attrs: string,
  ): string => `
    <div class="settings-row">
      <div class="settings-label">
        <span class="name">${esc(t(labelKey))}</span>
        ${descKey ? `<span class="desc">${esc(t(descKey))}</span>` : ''}
      </div>
      <button type="button" class="toggle ${on ? 'on' : ''}" data-toggle="${key}" ${attrs} role="switch" aria-checked="${on}" aria-label="${esc(t(labelKey))}"></button>
    </div>
  `;

  const segButtons = (items: ReadonlyArray<{ id: string; label: string }>, current: string, attr: string): string =>
    items
      .map(
        (item) =>
          `<button type="button" class="seg-btn ${item.id === current ? 'active' : ''}" data-${attr}="${item.id}">${esc(item.label)}</button>`,
      )
      .join('');

  const keyLabel = (k: string): string => esc(k);
  const bindKey = (which: 'reload' | 'pause' | 'fullscreen'): string => `
    <button type="button" class="btn small key-btn" data-bind="${which}">${keyLabel(settings.keyBindings[which])}</button>
  `;

  const qualityItems = QUALITY_LEVELS.map((id) => ({ id, label: t(`settings.quality.${id}`) }));
  const hudItems = HUD_THEME_IDS.map((id) => ({ id, label: t(`cosmetic.hud.${id}`) }));
  const weaponItems = WEAPON_SKIN_IDS.map((id) => ({ id, label: t(`cosmetic.weapon.${id}`) }));

  const html = `
    <div class="screen-inner">
      <div class="content-head">
        <div class="title-wrap">
          <div class="eyebrow">${esc(t('menu.settings'))}</div>
          <h2 class="title head-title">${esc(t('settings.title'))}</h2>
        </div>
        <div class="head-actions">
          <button type="button" class="btn ghost small back-btn" data-act="back">← ${esc(t('common.back'))}</button>
        </div>
      </div>
      <p class="screen-sub" style="margin-bottom: clamp(8px, 1.2cqh, 14px)">${esc(t('settings.subtitle'))}</p>

      <div class="settings-layout">
        <div class="settings-col">
        <section class="settings-section">
          <h3>${esc(t('settings.audio'))}</h3>
          ${ranges.slice(0, 4).map(rangeRow).join('')}
        </section>
        <section class="settings-section">
          <h3>${esc(t('settings.look'))}</h3>
          <div class="settings-row">
            <div class="settings-label"><span class="name">${esc(t('settings.hudTheme'))}</span></div>
            <div class="segmented">${segButtons(hudItems, settings.hudTheme, 'hudtheme')}</div>
          </div>
          <div class="settings-row">
            <div class="settings-label"><span class="name">${esc(t('settings.weaponSkin'))}</span></div>
            <div class="segmented">${segButtons(weaponItems, settings.weaponSkin, 'weaponskin')}</div>
          </div>
          <div class="settings-row">
            <div class="settings-label"><span class="name">${esc(t('settings.language'))}</span></div>
            <div class="segmented">
              <button type="button" class="seg-btn ${settings.language === 'de' ? 'active' : ''}" data-lang="de">${esc(t('settings.language.de'))}</button>
              <button type="button" class="seg-btn ${settings.language === 'en' ? 'active' : ''}" data-lang="en">${esc(t('settings.language.en'))}</button>
            </div>
          </div>
        </section>
        <section class="settings-section">
          <h3>${esc(t('settings.keys'))}</h3>
          <div class="settings-row">
            <div class="settings-label"><span class="name">${esc(t('settings.keyReload'))}</span></div>
            <div class="settings-control">${bindKey('reload')}</div>
          </div>
          <div class="settings-row">
            <div class="settings-label"><span class="name">${esc(t('settings.keyPause'))}</span></div>
            <div class="settings-control">${bindKey('pause')}</div>
          </div>
          <div class="settings-row">
            <div class="settings-label"><span class="name">${esc(t('settings.keyFullscreen'))}</span></div>
            <div class="settings-control">${bindKey('fullscreen')}</div>
          </div>
          <div class="settings-actions">
            <span class="settings-footnote">${esc(t('settings.keyHint'))}</span>
            <button type="button" class="btn ghost small" data-act="resetKeys">${esc(t('settings.resetKeys'))}</button>
          </div>
        </section>
        </div>
        <div class="settings-col">
        <section class="settings-section">
          <h3>${esc(t('settings.video'))}</h3>
          ${toggleRow('fullscreen', 'settings.fullscreen', 'settings.fullscreen.desc', settings.fullscreen, '')}
          <div class="settings-row">
            <div class="settings-label">
              <span class="name">${esc(t('settings.quality'))}</span>
              <span class="desc">${esc(t('settings.quality.desc'))}</span>
            </div>
            <div class="segmented">${segButtons(qualityItems, settings.quality, 'quality')}</div>
          </div>
          ${ranges.slice(4, 7).map(rangeRow).join('')}
          <div class="settings-row">
            <div class="settings-label">
              <span class="name">${esc(t('settings.reticleColor'))}</span>
            </div>
            <div class="swatch-row">
              ${CROSSHAIR_COLORS.map(
                (color) =>
                  `<button type="button" class="swatch ${settings.reticleColor === color ? 'active' : ''}" data-color="${color}" style="background:${CROSSHAIR_COLOR_HEX[color]}" title="${esc(t(`settings.color.${color}`))}" aria-label="${esc(t(`settings.color.${color}`))}"></button>`,
              ).join('')}
            </div>
          </div>
          ${toggleRow('colorblindMode', 'settings.colorblind', 'settings.colorblind.desc', settings.colorblindMode, '')}
          ${toggleRow('highContrastHits', 'settings.highContrastHits', 'settings.highContrastHits.desc', settings.highContrastHits, '')}
          ${toggleRow('reducedMotion', 'settings.reducedMotion', 'settings.reducedMotion.desc', settings.reducedMotion, '')}
          ${toggleRow('reducedFlashes', 'settings.reducedFlashes', 'settings.reducedFlashes.desc', settings.reducedFlashes, '')}
        </section>
        </div>
      </div>
    </div>
  `;
  const element = screenEl('solid', html);

  let listeningBtn: HTMLElement | null = null;
  let capture: KeyCaptureHandler | null = null;

  const stopCapture = (): void => {
    listeningBtn?.classList.remove('listening');
    listeningBtn = null;
    capture = null;
    api.actions.settings.setCapture(null);
  };

  const startCapture = (which: 'reload' | 'pause' | 'fullscreen', btn: HTMLElement): void => {
    listeningBtn?.classList.remove('listening');
    listeningBtn = btn;
    btn.classList.add('listening');
    capture = (event: KeyboardEvent): void => {
      event.preventDefault();
      event.stopPropagation();
      const value = normalizeKeyLabel(event);
      if (!value) return;
      const bindings = { ...api.save.settings.keyBindings, [which]: value };
      stopCapture();
      api.actions.settings.patch({ keyBindings: bindings });
      api.actions.ui.playUi('click');
      api.actions.ui.toast('toast.saved', undefined, undefined, '⌨', '#a6f4ba');
      api.rerender();
    };
    api.actions.settings.setCapture(capture);
  };

  const rangeHandlers = new Map<string, (value: number) => void>();
  for (const spec of ranges) {
    rangeHandlers.set(spec.key, (value: number) => {
      const out = element.querySelector<HTMLElement>(`[data-range-out="${spec.key}"]`);
      if (out) out.textContent = spec.display(value);
      if (spec.key === 'master' || spec.key === 'music' || spec.key === 'sfx' || spec.key === 'ambient') {
        volumes[spec.key] = value;
        api.actions.settings.patch({ volumes: { ...volumes } });
      } else if (spec.key === 'screenShake') {
        api.actions.settings.patch({ screenShake: value });
      } else if (spec.key === 'particleDensity') {
        api.actions.settings.patch({ particleDensity: value });
      } else if (spec.key === 'reticleSize') {
        api.actions.settings.patch({ reticleSize: value });
      }
    });
  }
  const rangeInputs = element.querySelectorAll<HTMLInputElement>('input[data-range]');
  for (const input of rangeInputs) {
    input.addEventListener('input', () => {
      const key = input.dataset.range ?? '';
      if (!rangeByKey.has(key)) return;
      rangeHandlers.get(key)?.(Number(input.value));
    });
  }

  const toggles = element.querySelectorAll<HTMLElement>('[data-toggle]');
  for (const btn of toggles) {
    btn.addEventListener('click', () => {
      if (btn.dataset.toggle === 'fullscreen') {
        api.actions.settings.toggleFullscreen();
        return;
      }
      const next = !btn.classList.contains('on');
      btn.classList.toggle('on', next);
      btn.setAttribute('aria-checked', String(next));
      const key = btn.dataset.toggle ?? '';
      if (key === 'colorblindMode') {
        api.actions.settings.patch({ colorblindMode: next });
      } else if (key === 'highContrastHits') {
        api.actions.settings.patch({ highContrastHits: next });
      } else if (key === 'reducedMotion') {
        api.actions.settings.patch({ reducedMotion: next });
      } else if (key === 'reducedFlashes') {
        api.actions.settings.patch({ reducedFlashes: next });
      }
      api.actions.ui.playUi('toggle');
    });
  }

  const segGroups: Array<{ attr: string; current: string; apply: (id: string) => void }> = [
    {
      attr: 'quality',
      current: settings.quality,
      apply: (id) => api.actions.settings.patch({ quality: id as QualityLevel }),
    },
    {
      attr: 'hudtheme',
      current: settings.hudTheme,
      apply: (id) => api.actions.settings.patch({ hudTheme: id as HudThemeId }),
    },
    {
      attr: 'weaponskin',
      current: settings.weaponSkin,
      apply: (id) => api.actions.settings.patch({ weaponSkin: id as WeaponSkinId }),
    },
  ];
  for (const group of segGroups) {
    const btns = element.querySelectorAll<HTMLElement>(`[data-${group.attr}]`);
    for (const btn of btns) {
      btn.addEventListener('click', () => {
        const id = btn.dataset[group.attr] ?? '';
        if (!id) return;
        for (const other of btns) other.classList.toggle('active', other === btn);
        group.apply(id);
        api.actions.ui.playUi('toggle');
      });
    }
  }

  bindClick(element, '[data-color]', (btn) => {
    const color = btn.dataset.color as CrosshairColorId | undefined;
    if (!color) return;
    element.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('active', s === btn));
    api.actions.settings.patch({ reticleColor: color });
    api.actions.ui.playUi('toggle');
  });

  bindClick(element, '[data-lang]', (btn) => {
    const lang = btn.dataset.lang as LanguageCode | undefined;
    if (!lang || lang === settings.language) return;
    api.actions.settings.patch({ language: lang });
    api.actions.ui.playUi('click');
    api.rerender();
  });

  bindClick(element, '[data-bind]', (btn) => {
    const which = btn.dataset.bind as 'reload' | 'pause' | 'fullscreen' | undefined;
    if (which) startCapture(which, btn);
  });

  bindClick(element, '[data-act="resetKeys"]', () => {
    api.actions.settings.resetKeys();
    api.actions.ui.playUi('back');
    api.rerender();
  });

  bindClick(element, '[data-act="back"]', () => {
    stopCapture();
    api.actions.nav.back();
  });

  void t;

  return {
    element,
    cleanup: () => {
      stopCapture();
    },
  };
}
