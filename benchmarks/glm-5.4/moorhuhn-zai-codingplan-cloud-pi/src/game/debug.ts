/**
 * Debug-Overlay (nur in der Entwicklungsumgebung): FPS, Ziele, Partikel, Phase,
 * Schwierigkeit, Seed, Pools und optionale Hitbox-Anzeige.
 */
export class DebugOverlay {
  enabled = false;
  hitboxes = false;
  private el: HTMLElement | null = null;
  private lastUpdate = 0;

  constructor() {
    this.el = document.getElementById('debug');
    this.enabled = import.meta.env.DEV && new URLSearchParams(window.location.search).has('debug');
    this.hitboxes = this.enabled;
    this.refresh();
  }

  get available(): boolean {
    return import.meta.env.DEV;
  }

  toggle(): void {
    if (!this.available) return;
    this.enabled = !this.enabled;
    this.refresh();
  }

  toggleHitboxes(): void {
    this.hitboxes = !this.hitboxes;
  }

  private refresh(): void {
    this.el?.classList.toggle('hidden', !this.enabled);
  }

  update(text: string, nowMs: number): void {
    if (!this.enabled || !this.el) return;
    if (nowMs - this.lastUpdate < 250) return;
    this.lastUpdate = nowMs;
    this.el.textContent = text;
  }

  setVisible(v: boolean): void {
    this.el?.classList.toggle('hidden', !v || !this.enabled);
  }
}
