/**
 * Development-only debug overlay (F3): FPS, entities, particles, phase,
 * difficulty breakdown, seed, pools, memory and hitbox rendering.
 * Loaded through a dynamic import guarded by import.meta.env.DEV.
 */
import type { App } from '../app/App';
import { h } from './dom';

interface PerformanceMemory {
  usedJSHeapSize: number;
  totalJSHeapSize: number;
}

export class DebugOverlay {
  private readonly app: App;
  private readonly el: HTMLElement;
  private visible = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(app: App, layer: HTMLElement) {
    this.app = app;
    this.el = h('div', { class: 'debug-overlay hidden' });
    layer.appendChild(this.el);
  }

  toggle(): void {
    this.visible = !this.visible;
    this.el.classList.toggle('hidden', !this.visible);
    const scene = this.app.scene;
    if (scene) scene.showHitboxes = this.visible;
    if (this.visible) {
      this.render();
      this.timer = setInterval(() => this.render(), 250);
    } else if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private render(): void {
    const scene = this.app.scene;
    if (!scene) return;
    const d = scene.debugSnapshot();
    const mem = (performance as Performance & { memory?: PerformanceMemory }).memory;
    const lines = [
      'FEATHERSTORM DEBUG (F3)',
      `FPS         ${d.fps.toFixed(1)}`,
      `Targets     ${d.targets} active / pool ${d.pool}`,
      `Particles   ${d.particles}`,
      `Env objects ${d.env}`,
      `Audio       ${d.audioVoices} voices`,
      `Phase       ${d.phase}`,
      `Difficulty  ${d.difficulty.toFixed(3)}`,
      `  ${d.breakdown || '—'}`,
      `Events      ${d.events}`,
      `Seed        ${d.seed === null ? '—' : d.seed.toString(16).toUpperCase()}`,
      `Textures    ${this.app.game?.textures.list ? Object.keys(this.app.game.textures.list).length : 0}`,
      mem
        ? `Heap        ${(mem.usedJSHeapSize / 1048576).toFixed(1)} / ${(mem.totalJSHeapSize / 1048576).toFixed(1)} MB`
        : 'Heap        n/a',
      'Hitboxes    visible (green = hit, yellow = perfect)',
    ];
    this.el.textContent = lines.join('\n');
  }
}
