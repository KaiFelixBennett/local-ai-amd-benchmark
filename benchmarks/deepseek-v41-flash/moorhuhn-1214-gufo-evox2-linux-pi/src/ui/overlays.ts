import type { BannerPayload, ToastPayload } from '../game/events';
import { esc } from './components';
import type { TranslateFn } from './types';

const BANNER_SHOW_MS = 1750;
const BANNER_OUT_MS = 260;
const TOAST_LIFE_MS = 3200;
const TOAST_OUT_MS = 220;
const MAX_TOASTS = 5;
const MAX_BANNER_QUEUE = 5;

/**
 * Steuert Banner (oben mittig) und Toast-Hinweise (unten links) über dem Spiel.
 * Banner werden nacheinander gezeigt, Toasts stapeln sich und räumen sich selbst auf.
 */
export class OverlayController {
  private layer: HTMLElement;
  private t: TranslateFn;
  private toastLayer: HTMLElement;
  private bannerQueue: BannerPayload[] = [];
  private bannerEl: HTMLElement | null = null;
  private bannerActive = false;
  private bannerTimers: number[] = [];
  private toastTimers = new Map<HTMLElement, number[]>();

  constructor(layer: HTMLElement, t: TranslateFn) {
    this.layer = layer;
    this.t = t;
    this.toastLayer = document.createElement('div');
    this.toastLayer.className = 'toast-layer';
    this.layer.appendChild(this.toastLayer);
  }

  setTranslations(t: TranslateFn): void {
    this.t = t;
  }

  showBanner(payload: BannerPayload): void {
    if (this.bannerQueue.length >= MAX_BANNER_QUEUE) this.bannerQueue.shift();
    this.bannerQueue.push(payload);
    this.processBanner();
  }

  private processBanner(): void {
    if (this.bannerActive) return;
    const payload = this.bannerQueue.shift();
    if (!payload) return;
    this.bannerActive = true;
    const accent = payload.accent ?? '#ffd166';
    const icon = payload.icon ?? '🪶';
    const subtitle = payload.subtitleKey ? this.t(payload.subtitleKey, payload.subtitleVars) : '';
    const el = document.createElement('div');
    el.className = 'banner';
    el.style.setProperty('--banner-accent', accent);
    el.innerHTML = `
      <span class="banner-icon">${esc(icon)}</span>
      <div class="banner-text">
        <span class="banner-title">${esc(this.t(payload.titleKey))}</span>
        ${subtitle ? `<span class="banner-sub">${esc(subtitle)}</span>` : ''}
      </div>
    `;
    this.layer.appendChild(el);
    this.bannerEl = el;
    window.requestAnimationFrame(() => {
      el.classList.add('show');
    });
    const showTimer = window.setTimeout(() => {
      el.classList.remove('show');
      el.classList.add('out');
      const outTimer = window.setTimeout(() => {
        el.remove();
        if (this.bannerEl === el) this.bannerEl = null;
        this.bannerActive = false;
        this.bannerTimers = [];
        this.processBanner();
      }, BANNER_OUT_MS);
      this.bannerTimers.push(outTimer);
    }, BANNER_SHOW_MS);
    this.bannerTimers.push(showTimer);
  }

  clearBanners(): void {
    this.bannerQueue = [];
    for (const timer of this.bannerTimers) window.clearTimeout(timer);
    this.bannerTimers = [];
    this.bannerEl?.remove();
    this.bannerEl = null;
    this.bannerActive = false;
  }

  showToast(payload: ToastPayload): void {
    const rawText = payload.text !== undefined ? payload.text : payload.textKey ? this.t(payload.textKey, payload.vars) : '';
    if (!rawText) return;
    const accent = payload.accent ?? '#ffd166';
    const icon = payload.icon ?? '•';
    const el = document.createElement('div');
    el.className = 'toast';
    el.style.setProperty('--toast-accent', accent);
    el.innerHTML = `
      <span class="toast-icon">${esc(icon)}</span>
      <span class="toast-text">${esc(rawText)}</span>
    `;
    this.toastLayer.appendChild(el);
    const existing = Array.from(this.toastLayer.children) as HTMLElement[];
    while (existing.length > MAX_TOASTS) {
      const oldest = existing.shift();
      if (oldest) this.removeToast(oldest, true);
    }
    const timers: number[] = [];
    const lifeTimer = window.setTimeout(() => {
      el.classList.add('out');
      const outTimer = window.setTimeout(() => this.removeToast(el), TOAST_OUT_MS);
      timers.push(outTimer);
      this.toastTimers.set(el, timers);
    }, TOAST_LIFE_MS);
    timers.push(lifeTimer);
    this.toastTimers.set(el, timers);
  }

  private removeToast(el: HTMLElement, instant = false): void {
    for (const timer of this.toastTimers.get(el) ?? []) window.clearTimeout(timer);
    this.toastTimers.delete(el);
    if (instant) {
      el.remove();
      return;
    }
    el.classList.add('out');
    window.setTimeout(() => el.remove(), TOAST_OUT_MS);
  }

  clearToasts(): void {
    for (const el of Array.from(this.toastLayer.children) as HTMLElement[]) {
      for (const timer of this.toastTimers.get(el) ?? []) window.clearTimeout(timer);
      el.remove();
    }
    this.toastTimers.clear();
  }

  clearAll(): void {
    this.clearBanners();
    this.clearToasts();
  }
}
