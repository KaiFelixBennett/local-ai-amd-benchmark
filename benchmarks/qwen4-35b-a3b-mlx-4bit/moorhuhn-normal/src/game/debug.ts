/**
 * Dev-only debug overlay (F3). Shows FPS, entity/particle counts, round
 * phase, difficulty-director state, seed and pool info as a small DOM panel.
 * Never rendered in normal gameplay — the hunt scene only instantiates this
 * when `import.meta.env.DEV` is true or the user toggles it.
 */

export interface DebugInfo {
  fps: number;
  targets: number;
  particles: number;
  phase: string;
  intensity: number;
  reason: string;
  seed: string;
  pendingFormations: number;
  worldScale: number;
  event: string | null;
  ammo: string;
  timeLeftMs: number | null;
}

const UPDATE_INTERVAL_MS = 250; // ~4 Hz

export class DebugOverlay {
  private el: HTMLDivElement;
  private enabled = false;
  private lastUpdateMs = 0;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'debug-overlay';
    Object.assign(this.el.style, {
      position: 'absolute',
      top: '8px',
      left: '8px',
      zIndex: '50',
      padding: '8px 10px',
      background: 'rgba(0, 0, 0, 0.72)',
      color: '#9dffa0',
      font: '12px/1.5 monospace',
      whiteSpace: 'pre',
      borderRadius: '6px',
      pointerEvents: 'none',
      display: 'none',
    } satisfies Partial<CSSStyleDeclaration>);
    parent.appendChild(this.el);
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  toggle(): void {
    this.setEnabled(!this.enabled);
  }

  setEnabled(v: boolean): void {
    this.enabled = v;
    this.el.style.display = v ? 'block' : 'none';
  }

  update(nowMs: number, info: DebugInfo): void {
    if (!this.enabled || nowMs - this.lastUpdateMs < UPDATE_INTERVAL_MS) return;
    this.lastUpdateMs = nowMs;
    const timeLeft =
      info.timeLeftMs === null ? '—' : `${(info.timeLeftMs / 1000).toFixed(1)}s`;
    this.el.textContent = [
      `fps        ${info.fps.toFixed(0)}`,
      `targets    ${info.targets}  (pending ${info.pendingFormations})`,
      `particles  ${info.particles}`,
      `phase      ${info.phase}`,
      `director   ${info.intensity.toFixed(2)}  ${info.reason}`,
      `seed       ${info.seed}`,
      `event      ${info.event ?? '—'}`,
      `worldScale ${info.worldScale.toFixed(2)}`,
      `ammo       ${info.ammo}`,
      `timeLeft   ${timeLeft}`,
    ].join('\n');
  }

  destroy(): void {
    this.el.remove();
  }
}