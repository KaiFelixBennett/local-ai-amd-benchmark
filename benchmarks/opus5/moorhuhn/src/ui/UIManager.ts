/**
 * DOM user interface controller: layered screens, overlays, HUD, banners,
 * toasts, loading and transition curtains, keyboard navigation and UI sounds.
 */
import type { App } from '../app/App';
import type { RoundStartOptions } from '../game/RoundController';
import type { BannerPayload } from '../game/services';
import type { RoundSummary } from '../game/systems/summary';
import type { RoundOutcome } from '../progression/applyRound';
import { button } from './components';
import { clear, h, setText } from './dom';
import { Hud } from './hud/Hud';
import { EVENT_ICON, icon, type IconName } from './icons';
import { SCREENS } from './screens';
import type { ScreenId, ScreenInstance, ScreenParams, UiContext } from './types';

interface ScreenEntry {
  id: ScreenId;
  params: ScreenParams;
  instance: ScreenInstance;
}

const BANNER_ICON: Record<BannerPayload['kind'], IconName> = {
  event: 'sparkle',
  boss: 'crown',
  combo: 'flame',
  chain: 'sparkle',
  secret: 'eye',
  hidden: 'star',
  streak: 'target',
  finale: 'swirl',
  start: 'crosshair',
  penalty: 'close',
  timeup: 'clock',
};

const CALLOUT_KINDS: ReadonlySet<BannerPayload['kind']> = new Set([
  'combo',
  'chain',
  'secret',
  'hidden',
  'streak',
]);

export class UIManager {
  readonly app: App;
  readonly root: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly layers: Record<
    'screens' | 'hud' | 'banners' | 'callouts' | 'overlay' | 'toasts' | 'curtain' | 'loading' | 'debug',
    HTMLElement
  >;
  private current: ScreenEntry | null = null;
  private readonly history: { id: ScreenId; params: ScreenParams }[] = [];
  private overlay: ScreenEntry | null = null;
  private pause: ScreenInstance | null = null;
  private pauseOpenedAt = -Infinity;
  private lastTutorialStep: { step: number; total: number; key: string; done: boolean } | null = null;
  hud: Hud | null = null;
  private hudLoop = 0;
  private bootDone = false;
  private bannerTimer: ReturnType<typeof setTimeout> | null = null;
  private lastHover: Element | null = null;
  private loadingBar!: HTMLElement;
  private loadingLabel!: HTMLElement;
  private curtainBar: HTMLElement | null = null;
  private debugOverlay: { toggle(): void } | null = null;
  readonly ctx: UiContext;

  constructor(app: App, root: HTMLElement) {
    this.app = app;
    this.root = root;
    this.stage = document.getElementById('stage') ?? root;
    this.layers = {
      screens: h('div', { class: 'layer layer-screens' }),
      hud: h('div', { class: 'layer layer-hud' }),
      banners: h('div', { class: 'layer layer-banners', attrs: { 'aria-live': 'polite' } }),
      callouts: h('div', { class: 'layer layer-callouts' }),
      overlay: h('div', { class: 'layer layer-overlay' }),
      toasts: h('div', { class: 'layer layer-toasts', attrs: { 'aria-live': 'polite' } }),
      curtain: h('div', { class: 'layer layer-curtain' }),
      loading: h('div', { class: 'layer layer-loading' }),
      debug: h('div', { class: 'layer layer-debug' }),
    };
    root.replaceChildren(...Object.values(this.layers));
    const i18n = app.i18n;
    this.ctx = {
      app,
      ui: this,
      t: (key, params) => i18n.tx(key, params),
      num: (n) => i18n.number(n),
      pct: (n) => i18n.percent(n),
    };
    this.buildLoading();
    this.bindEvents();
  }

  private bindEvents(): void {
    const ev = this.app.events;
    ev.on('loadingProgress', ({ fraction, label }) => this.setLoading(fraction, label));
    ev.on('bootComplete', () => this.onBootComplete());
    ev.on('roundEnded', ({ summary, tutorial }) => this.app.onRoundEnded(summary, tutorial));
    ev.on('pauseRequested', () => this.app.pauseRound());
    ev.on('banner', (payload) => this.banner(payload));
    ev.on('tutorialStep', (step) => {
      this.lastTutorialStep = step;
      this.hud?.tutorialStep(step);
    });
    ev.on('touchDetected', () => this.hud?.enableTouch());
    ev.on('debugToggle', () => void this.toggleDebug());

    this.app.i18n.onChange(() => this.rerender());

    window.addEventListener('keydown', (e) => this.onKey(e));
    this.root.addEventListener('pointerover', (e) => {
      const target = (e.target as Element | null)?.closest('button:not([disabled]), .card-hover');
      if (target && target !== this.lastHover) {
        this.lastHover = target;
        this.app.audio.play('uiHover', { volume: 0.5 });
      } else if (!target) {
        this.lastHover = null;
      }
    });
    this.root.addEventListener(
      'click',
      (e) => {
        const btn = (e.target as Element | null)?.closest('button');
        if (!btn) return;
        const sfx = (btn as HTMLElement).dataset.sfx;
        if (btn.hasAttribute('disabled')) this.app.audio.play('uiDenied');
        else this.app.audio.play((sfx as Parameters<App['audio']['play']>[0]) ?? 'uiClick');
      },
      true,
    );
  }

  private onKey(e: KeyboardEvent): void {
    if (this.app.input.capturing) return;
    const action = this.app.input.actionForCode(e.code);
    const isEscape = e.code === 'Escape' || action === 'pause';
    if (!isEscape) return;
    if (this.overlay) {
      e.preventDefault();
      if (!this.overlay.instance.onEscape?.()) this.closeOverlay();
      return;
    }
    if (this.pause) {
      e.preventDefault();
      // The same key press that opened the pause menu must not close it again.
      if (performance.now() - this.pauseOpenedAt < 250) return;
      this.app.resumeRound();
      return;
    }
    if (this.app.inRound || this.hud) return;
    if (e.code !== 'Escape') return;
    if (this.current?.instance.onEscape?.()) return;
    if (
      this.current &&
      this.current.id !== 'title' &&
      this.current.id !== 'main' &&
      this.current.id !== 'results'
    ) {
      e.preventDefault();
      this.back();
    }
  }

  // ------------------------------------------------------------------ loading

  private buildLoading(): void {
    this.loadingBar = h('div', { class: 'progress-fill' });
    this.loadingLabel = h('div', { class: 'loading-label' }, this.ctx.t('loading.start'));
    this.layers.loading.replaceChildren(
      h(
        'div',
        { class: 'loading-card' },
        h('div', {
          class: 'loading-logo',
          html: logoSvg(this.ctx.t('app.title'), this.ctx.t('app.subtitle')),
        }),
        h('div', { class: 'progress progress-loading' }, this.loadingBar),
        this.loadingLabel,
        h('div', { class: 'loading-tip' }, this.ctx.t(`tip.${Math.floor(Math.random() * 8)}`)),
      ),
    );
    this.layers.loading.classList.add('visible');
  }

  setLoading(fraction: number, label: string): void {
    this.loadingBar.style.width = `${Math.round(Math.min(1, fraction) * 100)}%`;
    setText(this.loadingLabel, this.ctx.t(label));
    if (this.curtainBar && this.layers.curtain.classList.contains('visible')) {
      this.curtainBar.style.width = `${Math.round(Math.min(1, Math.max(0, (fraction - 0.62) / 0.38)) * 100)}%`;
    }
  }

  private onBootComplete(): void {
    if (this.bootDone) return;
    this.bootDone = true;
    this.layers.loading.classList.remove('visible');
    setTimeout(() => clear(this.layers.loading), 700);
    this.showScreen('title', {}, { noHistory: true });
  }

  // ------------------------------------------------------------------ screens

  showScreen(
    id: ScreenId,
    params: ScreenParams = {},
    opts: { noHistory?: boolean; replace?: boolean } = {},
  ): void {
    const prev = this.current;
    if (prev && !opts.noHistory && !opts.replace && prev.id !== id) {
      this.history.push({ id: prev.id, params: prev.params });
      if (this.history.length > 12) this.history.shift();
    }
    if (id === 'main' || id === 'title') this.history.length = 0;
    const instance = SCREENS[id](this.ctx, params);
    instance.el.classList.add('screen', `screen-${id}`);
    this.current = { id, params, instance };
    if (prev) this.retire(prev.instance);
    this.layers.screens.appendChild(instance.el);
    requestAnimationFrame(() => instance.el.classList.add('entered'));
    this.stage.dataset.screen = id;
  }

  private retire(instance: ScreenInstance): void {
    instance.el.classList.remove('entered');
    instance.el.classList.add('leaving');
    instance.dispose?.();
    setTimeout(() => instance.el.remove(), 320);
  }

  back(): void {
    const prev = this.history.pop();
    if (prev) this.showScreen(prev.id, prev.params, { noHistory: true });
    else this.showScreen('main', {}, { noHistory: true });
  }

  hideScreens(): void {
    if (this.current) this.retire(this.current.instance);
    this.current = null;
    this.history.length = 0;
    this.stage.dataset.screen = 'none';
  }

  get currentScreen(): ScreenId | null {
    return this.current?.id ?? null;
  }

  /** Re-create the visible screens (language change). */
  rerender(): void {
    if (this.current) {
      const { id, params } = this.current;
      const old = this.current.instance;
      const instance = SCREENS[id](this.ctx, params);
      instance.el.classList.add('screen', `screen-${id}`, 'entered', 'no-anim');
      old.dispose?.();
      old.el.replaceWith(instance.el);
      this.current = { id, params, instance };
    }
    if (this.overlay) {
      const { id, params } = this.overlay;
      this.closeOverlay();
      this.openOverlay(id, params);
    }
    if (this.pause) {
      this.closePause();
      this.openPause();
    }
    this.hud?.refreshLabels();
  }

  openOverlay(id: ScreenId, params: ScreenParams = {}): void {
    this.closeOverlay();
    const inner = SCREENS[id](this.ctx, { ...params, overlay: true });
    // Overlays are centred inside a full-size screen wrapper.
    const wrap = h('div', { class: `screen screen-${id} as-overlay` }, inner.el);
    const instance: ScreenInstance = { el: wrap, dispose: inner.dispose, onEscape: inner.onEscape };
    this.overlay = { id, params, instance };
    this.layers.overlay.appendChild(wrap);
    this.layers.overlay.classList.add('visible');
    requestAnimationFrame(() => wrap.classList.add('entered'));
  }

  closeOverlay(): void {
    if (!this.overlay) return;
    const inst = this.overlay.instance;
    this.overlay = null;
    inst.dispose?.();
    inst.el.remove();
    if (!this.pause) this.layers.overlay.classList.remove('visible');
  }

  // ------------------------------------------------------------------ round UI

  showHud(options: RoundStartOptions): void {
    this.hideScreens();
    this.hud?.destroy();
    this.hud = new Hud(this.ctx, options);
    this.layers.hud.replaceChildren(this.hud.el);
    if (options.tutorial && this.lastTutorialStep) this.hud.tutorialStep(this.lastTutorialStep);
    this.stage.classList.add('in-round');
    const loop = (): void => {
      const state = this.app.scene?.round?.hud;
      if (state && this.hud) this.hud.update(state);
      this.hudLoop = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(this.hudLoop);
    this.hudLoop = requestAnimationFrame(loop);
  }

  hideHud(): void {
    cancelAnimationFrame(this.hudLoop);
    this.hud?.destroy();
    this.hud = null;
    clear(this.layers.hud);
    clear(this.layers.callouts);
    this.stage.classList.remove('in-round', 'paused');
  }

  openPause(): void {
    if (this.pause) return;
    this.pauseOpenedAt = performance.now();
    const inner = SCREENS.pause(this.ctx, {});
    const wrap = h('div', { class: 'screen screen-pause as-overlay' }, inner.el);
    this.pause = { el: wrap, dispose: inner.dispose, onEscape: inner.onEscape };
    this.layers.overlay.appendChild(wrap);
    this.layers.overlay.classList.add('visible');
    this.stage.classList.add('paused');
    requestAnimationFrame(() => this.pause?.el.classList.add('entered'));
  }

  closePause(): void {
    this.closeOverlay();
    if (!this.pause) return;
    this.pause.dispose?.();
    this.pause.el.remove();
    this.pause = null;
    this.layers.overlay.classList.remove('visible');
    this.stage.classList.remove('paused');
  }

  showResults(summary: RoundSummary, outcome: RoundOutcome): void {
    this.showScreen('results', { summary, outcome }, { noHistory: true });
  }

  showCurtain(title: string): void {
    this.curtainBar = h('div', { class: 'progress-fill' });
    this.layers.curtain.replaceChildren(
      h(
        'div',
        { class: 'curtain-card' },
        h('div', { class: 'curtain-title' }, title),
        h('div', { class: 'progress progress-curtain' }, this.curtainBar),
        h('div', { class: 'curtain-tip' }, this.ctx.t(`tip.${Math.floor(Math.random() * 8)}`)),
      ),
    );
    this.layers.curtain.classList.add('visible');
  }

  setCurtainProgress(p: number): void {
    if (this.curtainBar) this.curtainBar.style.width = `${Math.round(Math.min(1, p) * 100)}%`;
  }

  hideCurtain(): void {
    this.layers.curtain.classList.remove('visible');
    this.curtainBar = null;
  }

  // ------------------------------------------------------------------ notifications

  banner(payload: BannerPayload): void {
    const iconName = payload.eventId
      ? (EVENT_ICON[payload.eventId] ?? BANNER_ICON[payload.kind])
      : BANNER_ICON[payload.kind];
    if (CALLOUT_KINDS.has(payload.kind)) {
      const el = h(
        'div',
        {
          class: `callout callout-${payload.kind}`,
          style: payload.color ? `--accent:${payload.color}` : undefined,
        },
        h('span', { class: 'callout-icon', html: icon(iconName) }),
        h(
          'span',
          { class: 'callout-text' },
          h('strong', {}, payload.title),
          payload.subtitle ? h('small', {}, payload.subtitle) : null,
        ),
      );
      this.layers.callouts.prepend(el);
      while (this.layers.callouts.children.length > 3) this.layers.callouts.lastElementChild?.remove();
      setTimeout(() => el.classList.add('out'), 1900);
      setTimeout(() => el.remove(), 2400);
      return;
    }
    const el = h(
      'div',
      {
        class: `banner banner-${payload.kind}`,
        style: payload.color ? `--accent:${payload.color}` : undefined,
      },
      h('span', { class: 'banner-icon', html: icon(iconName) }),
      h(
        'div',
        { class: 'banner-text' },
        h('div', { class: 'banner-title' }, payload.title),
        payload.subtitle ? h('div', { class: 'banner-sub' }, payload.subtitle) : null,
      ),
    );
    const old = this.layers.banners.firstElementChild;
    if (old) {
      old.classList.add('out');
      setTimeout(() => old.remove(), 300);
    }
    this.layers.banners.appendChild(el);
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    const long = payload.kind === 'boss' || payload.kind === 'finale' || payload.kind === 'event';
    this.bannerTimer = setTimeout(
      () => {
        el.classList.add('out');
        setTimeout(() => el.remove(), 350);
      },
      long ? 2600 : 1700,
    );
  }

  toast(iconName: IconName, title: string, subtitle?: string, accent?: string): void {
    const el = h(
      'div',
      { class: 'toast', style: accent ? `--accent:${accent}` : undefined },
      h('span', { class: 'toast-icon', html: icon(iconName) }),
      h('div', { class: 'toast-text' }, h('strong', {}, title), subtitle ? h('small', {}, subtitle) : null),
    );
    this.layers.toasts.appendChild(el);
    while (this.layers.toasts.children.length > 4) this.layers.toasts.firstElementChild?.remove();
    setTimeout(() => el.classList.add('out'), 3800);
    setTimeout(() => el.remove(), 4300);
  }

  confirm(title: string, text: string, confirmLabel: string, onConfirm: () => void): void {
    const dialog = h(
      'div',
      { class: 'dialog-backdrop' },
      h(
        'div',
        { class: 'dialog', role: 'dialog' },
        h('h2', { class: 'dialog-title' }, title),
        h('p', { class: 'dialog-text' }, text),
        h(
          'div',
          { class: 'dialog-actions' },
          button(this.ctx.t('common.cancel'), () => dialog.remove(), { variant: 'ghost', sfx: 'uiBack' }),
          button(
            confirmLabel,
            () => {
              dialog.remove();
              onConfirm();
            },
            { variant: 'danger' },
          ),
        ),
      ),
    );
    this.root.appendChild(dialog);
  }

  onFullscreenChange(): void {
    this.root.querySelectorAll<HTMLInputElement>('[data-fullscreen-toggle]').forEach((el) => {
      el.checked = !!document.fullscreenElement;
    });
  }

  private async toggleDebug(): Promise<void> {
    if (!import.meta.env.DEV) return;
    if (!this.debugOverlay) {
      const mod = await import('./DebugOverlay');
      this.debugOverlay = new mod.DebugOverlay(this.app, this.layers.debug);
    }
    this.debugOverlay.toggle();
  }
}

/** Curved hand-lettered title logo as inline SVG. */
export function logoSvg(title: string, subtitle: string): string {
  const esc = (s: string): string =>
    s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
  return `<svg class="logo" viewBox="0 0 900 360" role="img" aria-label="${esc(title)} – ${esc(subtitle)}">
  <defs>
    <path id="logoArc" d="M 70 215 Q 450 40 830 215"/>
    <linearGradient id="logoFill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff3c4"/><stop offset=".55" stop-color="#f6c24f"/><stop offset="1" stop-color="#d9772b"/>
    </linearGradient>
    <linearGradient id="logoSub" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#7fe3c6"/><stop offset="1" stop-color="#e8f6ff"/>
    </linearGradient>
  </defs>
  <g class="logo-feathers">
    <path d="M120 250 C 60 200 70 120 150 90 C 130 150 150 200 120 250 Z" fill="#e8553a" stroke="#2a1b12" stroke-width="6"/>
    <path d="M780 250 C 840 200 830 120 750 90 C 770 150 750 200 780 250 Z" fill="#5cc3cf" stroke="#2a1b12" stroke-width="6"/>
  </g>
  <text class="logo-title" font-size="92" text-anchor="middle" fill="url(#logoFill)" stroke="#2a1b12" stroke-width="13" paint-order="stroke">
    <textPath href="#logoArc" startOffset="50%" textLength="700" lengthAdjust="spacingAndGlyphs">${esc(title.toUpperCase())}</textPath>
  </text>
  <g transform="translate(450 290) rotate(-3)">
    <rect x="-250" y="-46" width="500" height="84" rx="16" fill="#2a1b12"/>
    <rect x="-240" y="-38" width="480" height="68" rx="12" fill="#35533f" stroke="#f6c24f" stroke-width="4"/>
    <text class="logo-sub" y="16" font-size="54" text-anchor="middle" fill="url(#logoSub)" letter-spacing="10">${esc(subtitle.toUpperCase())}</text>
  </g>
  <g class="logo-crosshair" transform="translate(450 150)">
    <circle r="0" fill="none"/>
  </g>
</svg>`;
}
