import Phaser from 'phaser';
import type { Localization } from '../../core/i18n/localization';
import {
  ENDLESS_CYCLE_MS,
  ENDLESS_SCHEDULE,
  phaseAt,
  remainingFraction,
} from '../../core/round/round-timeline';
import type { SpawnPhase } from '../../core/targets/definitions';
import type { TargetSpawner } from '../targets/TargetSpawner';
import { RoundEvents } from '../scenes/SceneKey';

export interface RoundControllerOptions {
  scene: Phaser.Scene;
  getSpawner: () => TargetSpawner | null;
  i18n: Localization;
  /** Round duration in ms; `null` means the round never ends (Endless). */
  durationMs: number | null;
  /** Endless rounds count up, cycle phases and never end. */
  endless: boolean;
  /** Seam for the audio/music layer; fires once per phase transition. */
  onPhaseChange?: (phase: SpawnPhase) => void;
}

/** Elapsed time until the endless difficulty ramp reaches its maximum. */
export const ENDLESS_RAMP_MS = 240_000;

const formatTime = (ms: number): string => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

/**
 * Drives the ~120 s round: elapsed time, dramaturgic spawn phases, the HUD
 * time readout and the round-end event.
 */
export class RoundController {
  private elapsed = 0;
  private ended = false;
  private currentPhase: SpawnPhase | null = null;

  private readonly scene: Phaser.Scene;
  private readonly getSpawner: () => TargetSpawner | null;
  private readonly durationMs: number | null;
  /** Public so the Play scene can fold the endless ramp into difficulty. */
  readonly endless: boolean;
  private readonly onPhaseChange: ((phase: SpawnPhase) => void) | undefined;
  private readonly timeText: Phaser.GameObjects.Text;

  constructor(options: RoundControllerOptions) {
    this.scene = options.scene;
    this.getSpawner = options.getSpawner;
    this.durationMs = options.durationMs;
    this.endless = options.endless;
    this.onPhaseChange = options.onPhaseChange;

    const { width } = this.scene.scale;
    this.timeText = this.scene.add
      .text(width / 2, 24, formatTime(this.durationMs ?? 0), {
        fontFamily: 'monospace',
        fontSize: '26px',
        color: '#f5e9c8',
      })
      .setOrigin(0.5, 0)
      .setDepth(150);
  }

  get elapsedMs(): number {
    return this.elapsed;
  }

  get remainingMs(): number {
    if (this.durationMs === null) return 0;
    return Math.max(0, this.durationMs - this.elapsed);
  }

  get remainingFraction(): number {
    if (this.durationMs === null) return 1;
    return remainingFraction(this.elapsed, this.durationMs);
  }

  /** 0 at round start, 1 once the endless ramp horizon is reached. */
  get endlessPressure(): number {
    return Math.min(1, this.elapsed / ENDLESS_RAMP_MS);
  }

  get isEnded(): boolean {
    return this.ended;
  }

  /** Environment bonus time: pushes the round end further away. */
  addBonusMs(ms: number): void {
    if (this.ended || this.durationMs === null) return;
    this.elapsed = Math.max(0, this.elapsed - Math.max(0, ms));
  }

  update(delta: number): void {
    if (this.ended) return;
    this.elapsed += delta;

    const phase = this.endless
      ? phaseAt(this.elapsed % ENDLESS_CYCLE_MS, ENDLESS_SCHEDULE)
      : phaseAt(this.elapsed);
    if (phase !== this.currentPhase) {
      this.currentPhase = phase;
      this.getSpawner()?.setPhase(phase);
      this.onPhaseChange?.(phase);
    }

    if (this.endless) {
      this.timeText.setText(formatTime(this.elapsed));
    } else {
      this.timeText.setText(formatTime(this.remainingMs));
      if (this.remainingMs <= 10_000) this.timeText.setColor('#e4572e');
    }

    if (!this.endless && this.durationMs !== null && this.elapsed >= this.durationMs) {
      this.ended = true;
      this.scene.events.emit(RoundEvents.Ended);
    }
  }

  dispose(): void {
    this.timeText.destroy();
  }
}