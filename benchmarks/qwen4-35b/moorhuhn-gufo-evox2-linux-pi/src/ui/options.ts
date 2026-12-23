/** Options screen: audio, video, game feel, accessibility, controls, language. */
import type { AppContext } from '../app/context';
import type { Language, Quality } from '../core/types';
import { h } from './dom';
import type { ScreenContext } from './UIManager';

const CROSSHAIR_COLORS = ['#ffd75e', '#ffffff', '#7ae85d', '#6fb7e8', '#ff6b6b', '#c58fe8'];

export function optionsScreen(ctx: ScreenContext): HTMLElement {
  const app = ctx.app as AppContext;
  const s = app.save.data.settings;
  const wrap = h('div', {
    style: 'display:flex;flex-direction:column;align-items:center;gap:16px;width:100%;',
  });
  wrap.append(headerBar(ctx, 'options'));

  const panel = h('div', { class: 'panel', style: 'width:min(94vw,720px);' });

  // ---- audio
  panel.append(h('h2', { text: ctx.t('options.audio') }));
  panel.append(
    volumeRow(
      ctx,
      'options.master',
      () => s.masterVolume,
      (v) => {
        s.masterVolume = v;
      },
    ),
  );
  panel.append(
    volumeRow(
      ctx,
      'options.music',
      () => s.musicVolume,
      (v) => {
        s.musicVolume = v;
      },
    ),
  );
  panel.append(
    volumeRow(
      ctx,
      'options.sfx',
      () => s.sfxVolume,
      (v) => {
        s.sfxVolume = v;
      },
    ),
  );
  panel.append(
    volumeRow(
      ctx,
      'options.ambience',
      () => s.ambienceVolume,
      (v) => {
        s.ambienceVolume = v;
      },
    ),
  );

  // ---- video
  panel.append(h('h2', { text: ctx.t('options.video') }));
  panel.append(
    toggleRow(ctx, 'options.fullscreen', app.isFullscreen(), () => {
      app.toggleFullscreen();
    }),
  );
  panel.append(
    selectRow(
      ctx,
      'options.quality',
      [
        ['low', ctx.t('options.quality.low')],
        ['medium', ctx.t('options.quality.medium')],
        ['high', ctx.t('options.quality.high')],
      ],
      s.quality,
      (v) => {
        s.quality = v as Quality;
      },
    ),
  );
  panel.append(
    rangeRow(ctx, 'options.shake', 0, 1.5, 0.05, s.shakeIntensity, (v) => {
      s.shakeIntensity = v;
    }),
  );
  panel.append(
    rangeRow(ctx, 'options.particles', 0, 1.5, 0.05, s.particleDensity, (v) => {
      s.particleDensity = v;
    }),
  );
  panel.append(h('p', { class: 'muted', text: ctx.t('settings.qualityHint') }));

  // ---- game feel
  panel.append(h('h2', { text: ctx.t('options.gameplay') }));
  panel.append(
    rangeRow(ctx, 'options.crosshairSize', 0.6, 1.8, 0.05, s.crosshairSize, (v) => {
      s.crosshairSize = v;
    }),
  );
  const colorRow = h('div', { class: 'setting-row' });
  colorRow.append(h('label', { text: ctx.t('options.crosshairColor') }));
  const swatches = h('div', { class: 'color-row' });
  for (const color of CROSSHAIR_COLORS) {
    const sw = h('div', {
      class: `color-swatch${s.crosshairColor === color ? ' selected' : ''}`,
      style: `background:${color};`,
    });
    sw.addEventListener('click', () => {
      s.crosshairColor = color;
      app.audio.playUI('click');
      app.applySettings();
      ctx.rerender();
    });
    swatches.append(sw);
  }
  colorRow.append(swatches);
  panel.append(colorRow);

  // ---- accessibility
  panel.append(h('h2', { text: ctx.t('options.title') + ' · ♿' }));
  panel.append(
    toggleRow(ctx, 'options.colorBlind', s.colorBlindMode, (on) => {
      s.colorBlindMode = on;
    }),
  );
  panel.append(
    toggleRow(ctx, 'options.contrast', s.highContrastPopups, (on) => {
      s.highContrastPopups = on;
    }),
  );
  panel.append(
    toggleRow(ctx, 'options.reducedMotion', s.reducedMotion, (on) => {
      s.reducedMotion = on;
    }),
  );
  panel.append(
    toggleRow(ctx, 'options.reducedFlashes', s.reducedFlashes, (on) => {
      s.reducedFlashes = on;
    }),
  );
  panel.append(
    toggleRow(ctx, 'options.hitboxes', s.showHitboxes, (on) => {
      s.showHitboxes = on;
    }),
  );

  // ---- language
  panel.append(h('h2', { text: ctx.t('options.language') }));
  const langRow = h('div', { class: 'setting-row' });
  langRow.append(h('label', { text: ctx.t('options.language') }));
  const langSel = h('select');
  for (const [code, label] of [
    ['de', 'Deutsch'],
    ['en', 'English'],
  ] as Array<[Language, string]>) {
    const opt = h('option', { value: code, text: label });
    if (s.language === code) opt.selected = true;
    langSel.append(opt);
  }
  langSel.addEventListener('change', () => {
    app.setLanguage(langSel.value as Language);
  });
  langRow.append(langSel);
  panel.append(langRow);

  // ---- controls
  panel.append(h('h2', { text: ctx.t('options.controls') }));
  panel.append(
    keyRow(ctx, 'options.reloadKey', s.reloadKey, (code) => {
      s.reloadKey = code;
    }),
  );
  panel.append(
    keyRow(ctx, 'options.pauseKey', s.pauseKey, (code) => {
      s.pauseKey = code;
    }),
  );

  // ---- danger zone
  panel.append(h('h2', { text: ctx.t('options.danger') ?? 'Zone' }));
  const resetBtn = h('button', {
    class: 'btn small',
    style: 'border-color:var(--bad);color:var(--bad);',
    text: ctx.t('options.resetProgress'),
  });
  let confirmArmed = false;
  resetBtn.addEventListener('click', () => {
    if (!confirmArmed) {
      confirmArmed = true;
      resetBtn.textContent = ctx.t('options.resetConfirm');
      app.audio.playUI('deny');
      window.setTimeout(() => {
        confirmArmed = false;
        resetBtn.textContent = ctx.t('options.resetProgress');
      }, 3000);
      return;
    }
    app.save.reset();
    app.save.data.settings.language = app.lang;
    app.applySettings();
    app.audio.playUI('buy');
    ctx.rerender();
  });
  panel.append(resetBtn);

  wrap.append(panel);
  return wrap;
}

function headerBar(ctx: ScreenContext, _key: string): HTMLElement {
  const bar = h('div', {
    class: 'btn-row',
    style: 'width:min(94vw,720px);justify-content:space-between;align-items:center;',
  });
  const back = h('button', {
    class: 'btn ghost small',
    text: ctx.t('menu.back'),
    onclick: () => {
      (ctx.app as AppContext).audio.playUI('back');
      ctx.go('title');
    },
  });
  bar.append(
    back,
    h('div', {
      class: 'screen-title',
      style: 'font-size:clamp(22px,3.4vw,38px);',
      text: ctx.t('options.title'),
    }),
    h('div', { style: 'width:80px;' }),
  );
  return bar;
}

function persist(app: AppContext, ctx: ScreenContext): void {
  app.save.save();
  app.applySettings();
  void ctx;
}

function volumeRow(
  ctx: ScreenContext,
  labelKey: string,
  get: () => number,
  set: (v: number) => void,
): HTMLElement {
  const app = ctx.app as AppContext;
  const row = h('div', { class: 'setting-row' });
  const label = h('label', { text: ctx.t(labelKey) });
  const valueLabel = h('span', {
    style: 'width:44px;text-align:right;font-size:13px;',
    text: `${Math.round(get() * 100)}%`,
  });
  const input = h('input', {
    type: 'range',
    min: '0',
    max: '1',
    step: '0.01',
    value: String(get()),
  });
  input.addEventListener('input', () => {
    const v = parseFloat(input.value);
    set(v);
    valueLabel.textContent = `${Math.round(v * 100)}%`;
    persist(app, ctx);
  });
  row.append(label, input, valueLabel);
  return row;
}

function rangeRow(
  ctx: ScreenContext,
  labelKey: string,
  min: number,
  max: number,
  step: number,
  initial: number,
  set: (v: number) => void,
): HTMLElement {
  const app = ctx.app as AppContext;
  const row = h('div', { class: 'setting-row' });
  const valueLabel = h('span', {
    style: 'width:44px;text-align:right;font-size:13px;',
    text: initial.toFixed(2),
  });
  const input = h('input', {
    type: 'range',
    min: String(min),
    max: String(max),
    step: String(step),
    value: String(initial),
  });
  input.addEventListener('input', () => {
    const v = parseFloat(input.value);
    set(v);
    valueLabel.textContent = v.toFixed(2);
    persist(app, ctx);
  });
  row.append(h('label', { text: ctx.t(labelKey) }), input, valueLabel);
  return row;
}

function toggleRow(
  ctx: ScreenContext,
  labelKey: string,
  initial: boolean,
  set: (on: boolean) => void,
): HTMLElement {
  const app = ctx.app as AppContext;
  const row = h('div', { class: 'setting-row' });
  const toggle = h('div', { class: `toggle${initial ? ' on' : ''}` }, h('div', { class: 'knob' }));
  toggle.addEventListener('click', () => {
    const on = !toggle.classList.contains('on');
    toggle.classList.toggle('on', on);
    set(on);
    app.audio.playUI('click');
    persist(app, ctx);
  });
  row.append(h('label', { text: ctx.t(labelKey) }), toggle);
  return row;
}

function selectRow(
  ctx: ScreenContext,
  labelKey: string,
  options: Array<[string, string]>,
  initial: string,
  set: (v: string) => void,
): HTMLElement {
  const app = ctx.app as AppContext;
  const row = h('div', { class: 'setting-row' });
  const sel = h('select');
  for (const [value, label] of options) {
    const opt = h('option', { value, text: label });
    if (value === initial) opt.selected = true;
    sel.append(opt);
  }
  sel.addEventListener('change', () => {
    set(sel.value);
    app.audio.playUI('click');
    persist(app, ctx);
  });
  row.append(h('label', { text: ctx.t(labelKey) }), sel);
  return row;
}

function keyRow(
  ctx: ScreenContext,
  labelKey: string,
  initial: string,
  set: (code: string) => void,
): HTMLElement {
  const app = ctx.app as AppContext;
  const row = h('div', { class: 'setting-row' });
  const btn = h('button', { class: 'keybtn', text: keyLabel(initial) });
  let capturing = false;
  btn.addEventListener('click', () => {
    if (capturing) return;
    capturing = true;
    btn.textContent = ctx.t('options.pressKey');
    const handler = (e: KeyboardEvent): void => {
      e.preventDefault();
      e.stopPropagation();
      window.removeEventListener('keydown', handler, true);
      if (e.code && e.code !== 'Escape') {
        set(e.code);
        btn.textContent = keyLabel(e.code);
        app.save.save();
        app.applySettings();
      } else {
        btn.textContent = keyLabel(initial);
      }
      capturing = false;
    };
    window.addEventListener('keydown', handler, true);
  });
  row.append(h('label', { text: ctx.t(labelKey) }), btn);
  return row;
}

function keyLabel(code: string): string {
  return code.replace('Key', '').replace('Digit', '');
}
