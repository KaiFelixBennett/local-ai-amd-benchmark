/** Crosshair SVG builder (skins × colors) + pointer tracking. */
import type { Settings } from '../core/types';

export function crosshairSvg(skin: string, color: string): string {
  const c = color;
  switch (skin) {
    case 'cross':
      return `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="24" cy="24" r="3" fill="${c}"/>
        <path d="M24 4v12M24 32v12M4 24h12M32 24h12" stroke="${c}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="24" cy="24" r="15" stroke="${c}" stroke-width="1.5" opacity="0.5"/>
      </svg>`;
    case 'ring':
      return `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="24" cy="24" r="16" stroke="${c}" stroke-width="2.5"/>
        <circle cx="24" cy="24" r="2.6" fill="${c}"/>
        <path d="M24 2v8M24 38v8M2 24h8M38 24h8" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`;
    case 'feather':
      return `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g stroke="${c}" stroke-width="2.6" stroke-linecap="round">
          <path d="M24 6v10M24 32v10M6 24h10M32 24h10" opacity="0.9"/>
        </g>
        <path d="M24 14c6 2 9 6 10 10-4 1-8 0-10-2-2 2-6 3-10 2 1-4 4-8 10-10z" fill="${c}" opacity="0.85"/>
        <circle cx="24" cy="24" r="2.2" fill="#fff"/>
      </svg>`;
    default:
      return `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="24" cy="24" r="3.4" fill="${c}"/>
        <circle cx="24" cy="24" r="10" stroke="${c}" stroke-width="2" opacity="0.75"/>
        <circle cx="24" cy="24" r="17" stroke="${c}" stroke-width="1.2" opacity="0.35"/>
      </svg>`;
  }
}

/** Smoothly tracks the mouse and drives the DOM crosshair element. */
export class CrosshairTracker {
  private targetX = 0;
  private targetY = 0;
  private x = 0;
  private y = 0;
  private raf = 0;
  private enabled = false;
  private onMove: (e: PointerEvent) => void;

  constructor(private move: (x: number, y: number) => void) {
    this.onMove = (e: PointerEvent): void => {
      this.targetX = e.clientX;
      this.targetY = e.clientY;
      if (!this.enabled) {
        this.x = this.targetX;
        this.y = this.targetY;
      }
      this.enabled = true;
    };
    window.addEventListener('pointermove', this.onMove, { passive: true });
    this.loop();
  }

  private loop = (): void => {
    // gentle smoothing for a "weighted" feel without input lag on the game side
    this.x += (this.targetX - this.x) * 0.55;
    this.y += (this.targetY - this.y) * 0.55;
    if (Math.abs(this.targetX - this.x) < 0.4) this.x = this.targetX;
    if (Math.abs(this.targetY - this.y) < 0.4) this.y = this.targetY;
    this.move(this.x, this.y);
    this.raf = requestAnimationFrame(this.loop);
  };

  destroy(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('pointermove', this.onMove);
  }
}

export function applyCrosshairSettings(el: HTMLElement, settings: Settings): void {
  el.innerHTML = crosshairSvg(settings.crosshairSkin, settings.crosshairColor);
  el.style.width = `${48 * settings.crosshairSize}px`;
  el.style.height = `${48 * settings.crosshairSize}px`;
}
