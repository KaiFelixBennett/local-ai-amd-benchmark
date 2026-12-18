/**
 * DOM crosshair that follows the mouse over the game stage.
 *
 * Pure inline-SVG art (no Phaser, no external assets). The element lives
 * directly inside #stage (above the canvas and the UI layers) with
 * pointer-events: none, so it never intercepts gameplay clicks.
 */

import type { CrosshairId } from '../core/types';
import type { Settings } from '../systems/save';

/** Static SVG templates — no user data is ever interpolated. */
const DESIGNS: Record<CrosshairId, string> = {
  classic:
    '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">' +
    '<line x1="24" y1="3" x2="24" y2="15"/>' +
    '<line x1="24" y1="33" x2="24" y2="45"/>' +
    '<line x1="3" y1="24" x2="15" y2="24"/>' +
    '<line x1="32" y1="24" x2="44" y2="24"/>' +
    '</g>' +
    '<circle cx="24" cy="24" r="2.6" fill="currentColor"/>' +
    '</svg>',
  feather:
    '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<path d="M24 3 C31.5 10 33.5 21 28.5 33 L24 45 L19.5 33 C14.5 21 16.5 10 24 3 Z" ' +
    'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<line x1="24" y1="9" x2="24" y2="39" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
    '</svg>',
  ring:
    '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<circle cx="24" cy="24" r="13.5" fill="none" stroke="currentColor" stroke-width="2.6"/>' +
    '<circle cx="24" cy="24" r="2.6" fill="currentColor"/>' +
    '</svg>',
  cross:
    '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">' +
    '<line x1="24" y1="2" x2="24" y2="46"/>' +
    '<line x1="2" y1="24" x2="46" y2="24"/>' +
    '</g>' +
    '<circle cx="24" cy="24" r="2.2" fill="currentColor"/>' +
    '</svg>',
  moon:
    '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<path d="M31 5 A19 19 0 1 0 31 43 A15 15 0 1 1 31 5 Z" fill="currentColor"/>' +
    '</svg>',
  skull:
    '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<path d="M24 6 C14.5 6 9 12.5 9 20.5 C9 25.5 11.8 29 15 31.4 L15 38 C15 39.7 16.3 41 18 41 ' +
    'L30 41 C31.7 41 33 39.7 33 38 L33 31.4 C36.2 29 39 25.5 39 20.5 C39 12.5 33.5 6 24 6 Z" ' +
    'fill="currentColor"/>' +
    '<circle cx="18.5" cy="21" r="3.4" fill="#1d2a20"/>' +
    '<circle cx="29.5" cy="21" r="3.4" fill="#1d2a20"/>' +
    '<rect x="22.2" y="28" width="3.6" height="6" rx="1.6" fill="#1d2a20"/>' +
    '</svg>',
};

/** Blue/orange palette used when the red-green accessibility mode is on. */
const REDGREEN_PRIMARY = '#5ab0ff';
const REDGREEN_ACCENT = '#ff9a3d';

const BASE_SIZE_PX = 48;

export class CrosshairController {
  private stage: HTMLElement | null = null;
  private elm: HTMLElement | null = null;
  private rect: DOMRect | null = null;
  private design: CrosshairId | null = null;
  private visible = false;

  private readonly onMove = (e: MouseEvent): void => {
    const elm = this.elm;
    const rect = this.rect;
    if (!elm || !rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    elm.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  };

  private readonly onResize = (): void => {
    this.rect = this.stage ? this.stage.getBoundingClientRect() : null;
  };

  /** Append the crosshair element to the stage and start tracking the mouse. */
  attach(stage: HTMLElement): void {
    if (this.elm) return;
    this.stage = stage;
    this.rect = stage.getBoundingClientRect();
    const elm = document.createElement('div');
    elm.className = 'ui-crosshair';
    elm.setAttribute('aria-hidden', 'true');
    elm.hidden = true;
    stage.appendChild(elm);
    this.elm = elm;
    stage.addEventListener('mousemove', this.onMove);
    window.addEventListener('resize', this.onResize);
  }

  setVisible(v: boolean): void {
    this.visible = v;
    if (this.elm) this.elm.hidden = !v;
    if (this.stage) this.stage.style.cursor = v ? 'none' : '';
  }

  isVisible(): boolean {
    return this.visible;
  }

  /** Re-render size, color and design from the live settings. */
  applySettings(settings: Settings): void {
    const elm = this.elm;
    if (!elm) return;
    const size = Math.round(BASE_SIZE_PX * settings.crosshairSize);
    elm.style.width = `${size}px`;
    elm.style.height = `${size}px`;
    const redGreen = settings.redGreenMode;
    const color = redGreen ? REDGREEN_PRIMARY : settings.crosshairColor;
    const accent = redGreen ? REDGREEN_ACCENT : settings.crosshairColor;
    elm.style.color = color;
    elm.style.setProperty('--ch-accent', accent);
    if (this.design !== settings.crosshairId) {
      this.design = settings.crosshairId;
      // Static template string only — safe to use innerHTML here.
      elm.innerHTML = DESIGNS[settings.crosshairId] ?? DESIGNS['classic'] ?? '';
    }
  }

  destroy(): void {
    if (this.stage) {
      this.stage.removeEventListener('mousemove', this.onMove);
      this.stage.style.cursor = '';
    }
    window.removeEventListener('resize', this.onResize);
    this.elm?.remove();
    this.elm = null;
    this.stage = null;
    this.rect = null;
  }
}
