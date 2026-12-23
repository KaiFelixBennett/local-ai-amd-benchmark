/**
 * UIManager: owns the DOM overlay root, screen switching, the persistent
 * HUD host, banners, toasts, the crosshair, the confetti canvas and the
 * debug panel. Screens are plain functions returning elements.
 */
import { clear, h } from './dom';
import type { TranslateFn } from '../i18n/strings';

export type ScreenFactory = (ctx: ScreenContext) => HTMLElement;

export interface ScreenContext {
  t: TranslateFn;
  /** re-render the current screen (after language/settings changes) */
  rerender: () => void;
  /** navigate to another screen */
  go: (name: string, params?: Record<string, unknown>) => void;
  /** arbitrary params passed to go() */
  params: Record<string, unknown>;
  /** the full application context (services + flow control) */
  app: AppLike;
}

/** Minimal app surface screens may use. Implemented by App. */
export interface AppLike {
  /** current screen name for rerendering */
  currentScreen(): string;
  /** re-render whatever is on screen */
  rerenderCurrent(): void;
}

interface ScreenEntry {
  factory: ScreenFactory;
  params: Record<string, unknown>;
  el: HTMLElement;
}

export class UIManager {
  private screens = new Map<string, ScreenEntry>();
  private current: string | null = null;
  private screenHost: HTMLElement;

  // persistent overlays
  private bannerEl: HTMLElement;
  private toastHost: HTMLElement;
  private crosshairEl: HTMLElement;
  private crosshairSvgHost: HTMLElement;
  private confettiCanvas: HTMLCanvasElement;
  private debugEl: HTMLElement;
  private bannerTimer?: number;

  t: TranslateFn;

  constructor(root: HTMLElement, t: TranslateFn) {
    this.t = t;
    this.screenHost = h('div', {
      class: 'screen-host',
      style: 'position:absolute;inset:0;pointer-events:none;',
    });
    root.append(this.screenHost);

    this.bannerEl = h('div', { class: 'banner' });
    this.toastHost = h('div', { class: 'toast-stack' });
    root.append(this.bannerEl, this.toastHost);

    // crosshair
    this.crosshairEl = h('div', { class: 'crosshair hidden' });
    this.crosshairSvgHost = h('div');
    this.crosshairEl.append(this.crosshairSvgHost);
    document.body.append(this.crosshairEl);

    // confetti
    this.confettiCanvas = h('canvas', { class: 'confetti-canvas' });
    this.confettiCanvas.width = window.innerWidth;
    this.confettiCanvas.height = window.innerHeight;
    root.append(this.confettiCanvas);
    window.addEventListener('resize', () => {
      this.confettiCanvas.width = window.innerWidth;
      this.confettiCanvas.height = window.innerHeight;
    });
    // debug
    this.debugEl = h('div', { class: 'debug-panel', style: 'display:none;' });
    root.append(this.debugEl);
  }

  setTranslator(t: TranslateFn): void {
    this.t = t;
  }

  private app?: AppLike;

  setApp(app: AppLike): void {
    this.app = app;
  }

  register(name: string, factory: ScreenFactory): void {
    this.screens.set(name, { factory, params: {}, el: h('div', { class: 'screen scrim' }) });
  }

  /** Show a registered screen. */
  show(name: string, params: Record<string, unknown> = {}): void {
    const entry = this.screens.get(name);
    if (!entry) {
      console.warn(`Unknown screen: ${name}`);
      return;
    }
    if (this.current) {
      const prev = this.screens.get(this.current);
      prev?.el.classList.remove('visible');
      const old = prev?.el;
      window.setTimeout(() => old?.remove(), 300);
    }
    entry.params = params;
    const ctx: ScreenContext = {
      t: this.t,
      rerender: () => this.show(name, entry.params),
      go: (target, p) => this.show(target, p),
      params: entry.params,
      app: this.app ?? {
        currentScreen: () => name,
        rerenderCurrent: () => this.show(name, entry.params),
      },
    };
    const content = entry.factory(ctx);
    clear(entry.el);
    entry.el.append(content);
    this.screenHost.append(entry.el);
    this.current = name;
    // force reflow for the transition
    void entry.el.offsetWidth;
    entry.el.classList.add('visible');
  }

  hideAll(): void {
    for (const entry of this.screens.values()) {
      entry.el.classList.remove('visible');
      const el = entry.el;
      window.setTimeout(() => el.remove(), 300);
    }
    this.current = null;
  }

  getScreenHost(): HTMLElement {
    return this.screenHost;
  }

  // ------------------------------------------------------- banner ----

  showBanner(text: string, opts?: { color?: string; durationMs?: number; sub?: string }): void {
    if (this.bannerTimer !== undefined) window.clearTimeout(this.bannerTimer);
    this.bannerEl.textContent = text;
    this.bannerEl.style.color = opts?.color ?? '';
    this.bannerEl.classList.add('visible');
    const dur = opts?.durationMs ?? 1600;
    this.bannerTimer = window.setTimeout(() => {
      this.bannerEl.classList.remove('visible');
    }, dur);
  }

  hideBanner(): void {
    if (this.bannerTimer !== undefined) window.clearTimeout(this.bannerTimer);
    this.bannerEl.classList.remove('visible');
  }

  // -------------------------------------------------------- toasts ----

  toast(text: string, kind: 'info' | 'good' | 'bad' | 'secret' = 'info'): void {
    const el = h('div', { class: `toast ${kind}`, text });
    this.toastHost.append(el);
    // limit stack
    while (this.toastHost.children.length > 5) {
      this.toastHost.firstChild?.remove();
    }
    window.setTimeout(() => el.classList.add('fade'), 3400);
    window.setTimeout(() => el.remove(), 3900);
  }

  // ----------------------------------------------------- crosshair ----

  setCrosshair(svg: string, color: string, size: number): void {
    this.crosshairSvgHost.innerHTML = svg;
    this.crosshairEl.style.width = `${48 * size}px`;
    this.crosshairEl.style.height = `${48 * size}px`;
    this.crosshairEl.style.color = color;
  }

  moveCrosshair(x: number, y: number): void {
    this.crosshairEl.style.left = `${x}px`;
    this.crosshairEl.style.top = `${y}px`;
  }

  showCrosshair(show: boolean): void {
    this.crosshairEl.classList.toggle('hidden', !show);
    document.body.style.cursor = show ? 'none' : 'default';
  }

  crosshairImpulse(): void {
    this.crosshairEl.classList.remove('impulse');
    void this.crosshairEl.offsetWidth;
    this.crosshairEl.classList.add('impulse');
  }

  // ------------------------------------------------------- confetti ----

  private confettiParts: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vr: number;
    color: string;
    size: number;
    life: number;
  }> = [];
  private confettiRunning = false;

  burstConfetti(count = 120): void {
    const colors = ['#ffd75e', '#f2a541', '#e8734a', '#7ae85d', '#6fb7e8', '#c58fe8', '#ffffff'];
    for (let i = 0; i < count; i++) {
      this.confettiParts.push({
        x: Math.random() * this.confettiCanvas.width,
        y: -20 - Math.random() * 200,
        vx: (Math.random() - 0.5) * 3,
        vy: 2 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.3,
        color: colors[i % colors.length],
        size: 5 + Math.random() * 7,
        life: 260 + Math.random() * 160,
      });
    }
    if (!this.confettiRunning) {
      this.confettiRunning = true;
      requestAnimationFrame(this.confettiTick);
    }
  }

  private confettiTick = (): void => {
    const ctx = this.confettiCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, this.confettiCanvas.width, this.confettiCanvas.height);
    this.confettiParts = this.confettiParts.filter(
      (p) => p.life > 0 && p.y < this.confettiCanvas.height + 30,
    );
    for (const p of this.confettiParts) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.05;
      p.vx *= 0.995;
      p.rot += p.vr;
      p.life -= 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.min(1, p.life / 60);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    if (this.confettiParts.length > 0) {
      requestAnimationFrame(this.confettiTick);
    } else {
      this.confettiRunning = false;
      ctx.clearRect(0, 0, this.confettiCanvas.width, this.confettiCanvas.height);
    }
  };

  // ---------------------------------------------------------- debug ----

  setDebugVisible(visible: boolean): void {
    this.debugEl.style.display = visible ? 'block' : 'none';
  }

  setDebugText(text: string): void {
    this.debugEl.textContent = text;
  }
}
