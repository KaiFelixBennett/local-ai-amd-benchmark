import Phaser from 'phaser';
import { feedbackPalette } from '../../core/accessibility/palette';
import type { SettingsStore } from '../../core/save/settings-store';
import type { Localization } from '../../core/i18n/localization';
import { pickHitTarget, type HitCandidate, type HitPick } from '../../core/scoring/hit-detection';
import { ComboTracker } from '../../core/scoring/combo';
import { KillTracker } from '../../core/scoring/kill-tracker';
import { computeShotScore, type ScoreInput } from '../../core/scoring/score';
import type { RoundHitInfo, RoundStats } from '../../core/round/round-stats';
import type { TargetEntity } from '../targets/TargetEntity';
import type { TargetSpawner } from '../targets/TargetSpawner';
import type { MiniBossEntity } from '../miniboss/MiniBossEntity';
import { WeaponSfx } from '../weapon/WeaponSystem';

export interface HitSystemOptions {
  scene: Phaser.Scene;
  getSpawner: () => TargetSpawner | null;
  getAimPoint: () => { x: number; y: number };
  settings: SettingsStore;
  i18n: Localization;
  stats: RoundStats;
  getTimeFactor: () => number;
  /** Live mini-boss entity, if a fight is running. */
  getBoss?: () => MiniBossEntity | null;
  /** Multiplier on the perfect-streak bonus (Precision mode); default 1. */
  perfectScoreScale?: number;
  /** Combo rule overrides from the selected game mode. */
  comboWindowMs?: number;
  comboStep?: number;
  missResetsCombo?: boolean;
  /** Called for every registered target hit (kill or non-kill). */
  onHit?: (info: RoundHitInfo & { destroyed: boolean; spawnGroupId: number }) => void;
  /** Called on every missed shot. */
  onMiss?: () => void;
}

/** A shot candidate: a normal target or the mini-boss (or one of its decoys). */
interface ShotCandidate extends HitCandidate {
  target?: TargetEntity;
  boss?: MiniBossEntity;
  decoyIndex?: number;
}

/** Small consolation score for shooting an illusion decoy. */
const DECOY_SCORE = 25;

/** Distance (px) around a miss inside which live targets flee. */
const FLEE_RADIUS = 140;
/** Depth scale below which a hit counts as a longshot. */
const LONGSHOT_DEPTH = 0.8;

/**
 * Resolves fired shots against live targets: hit detection, combo and bonus
 * tracking, score popups with breakdowns, and the score/combo HUD readout.
 */
export class HitSystem {
  private readonly scene: Phaser.Scene;
  private readonly getSpawner: () => TargetSpawner | null;
  private readonly getAimPoint: () => { x: number; y: number };
  private readonly settings: SettingsStore;
  private readonly i18n: Localization;
  private readonly stats: RoundStats;
  private readonly getTimeFactor: () => number;
  private readonly getBoss: () => MiniBossEntity | null;
  private readonly perfectScoreScale: number;

  private readonly combo: ComboTracker;
  private readonly kills = new KillTracker();
  private readonly onHit?: HitSystemOptions['onHit'];
  private readonly onMiss?: HitSystemOptions['onMiss'];
  private totalScore = 0;
  private eventMultiplier = 1;
  private eventMultiplierUntil = 0;

  private readonly scoreText: Phaser.GameObjects.Text;
  private readonly comboText: Phaser.GameObjects.Text;
  private readonly comboBar: Phaser.GameObjects.Rectangle;
  private readonly onShot: () => void;

  constructor(options: HitSystemOptions) {
    this.scene = options.scene;
    this.getSpawner = options.getSpawner;
    this.getAimPoint = options.getAimPoint;
    this.settings = options.settings;
    this.i18n = options.i18n;
    this.stats = options.stats;
    this.getTimeFactor = options.getTimeFactor;
    this.getBoss = options.getBoss ?? (() => null);
    this.perfectScoreScale = options.perfectScoreScale ?? 1;
    this.onHit = options.onHit;
    this.onMiss = options.onMiss;
    this.combo = new ComboTracker({
      windowMs: options.comboWindowMs,
      comboStep: options.comboStep,
      missResetsCombo: options.missResetsCombo,
    });

    this.scoreText = this.scene.add
      .text(24, 20, `${this.i18n.t('hud.score')}  0`, {
        fontFamily: 'monospace',
        fontSize: '26px',
        color: '#f5e9c8',
      })
      .setDepth(150);
    this.comboText = this.scene.add
      .text(24, 52, '', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#ffd766',
      })
      .setDepth(150)
      .setVisible(false);
    this.comboBar = this.scene.add
      .rectangle(24, 76, 120, 4, 0xffd766)
      .setOrigin(0, 0.5)
      .setDepth(150)
      .setVisible(false);

    this.onShot = () => this.handleShot();
    this.scene.events.on(WeaponSfx.Shot, this.onShot);
  }

  get score(): number {
    return this.totalScore;
  }

  get comboCount(): number {
    return this.combo.combo;
  }

  /** Active event multiplier from environment effects, 1 when none. */
  get currentEventMultiplier(): number {
    return this.scene.time.now < this.eventMultiplierUntil ? this.eventMultiplier : 1;
  }

  /** Starts a bounded score multiplier (environment effects). */
  setEventMultiplier(factor: number, durationMs: number): void {
    this.eventMultiplier = factor;
    this.eventMultiplierUntil = this.scene.time.now + durationMs;
  }

  update(): void {
    const now = this.scene.time.now;
    if (this.combo.update(now)) this.renderCombo();
    if (this.combo.combo > 0) {
      this.comboBar.setVisible(true);
      this.comboBar.width = 120 * this.combo.windowRemainingFraction(now);
    }
  }

  dispose(): void {
    this.scene.events.off(WeaponSfx.Shot, this.onShot);
    this.scoreText.destroy();
    this.comboText.destroy();
    this.comboBar.destroy();
  }

  private handleShot(): void {
    const now = this.scene.time.now;
    this.stats.registerShot();
    const spawner = this.getSpawner();
    const boss = this.getBoss();
    const aim = this.getAimPoint();
    const candidates: ShotCandidate[] = spawner
      ? spawner.liveEntities
          .filter((e) => !e.isDestroyed)
          .map((e) => ({ x: e.container.x, y: e.container.y, radius: e.hitRadius, target: e }))
      : [];
    if (boss && !boss.isDestroyed && !boss.isInvulnerable) {
      for (const c of boss.getHitCandidates()) {
        candidates.push({ x: c.x, y: c.y, radius: c.radius, boss, decoyIndex: c.decoyIndex });
      }
    }

    const pick = pickHitTarget(aim, candidates);
    if (!pick) {
      this.stats.registerMiss();
      this.combo.registerMiss(now);
      this.renderCombo();
      boss?.registerMiss();
      this.onMiss?.();
      for (const c of candidates) {
        if (c.target && Math.hypot(aim.x - c.x, aim.y - c.y) <= FLEE_RADIUS) {
          c.target.startEscape();
        }
      }
      return;
    }

    const candidate = candidates[pick.index];
    if (!candidate) return;
    if (candidate.boss) {
      this.handleBossHit(candidate, pick, now);
      return;
    }
    const target = candidate.target;
    if (!target) return;
    const info = target.registerHit();
    if (!info) return;

    const snap = this.combo.registerHit(now, pick.perfect);
    const kill = info.destroyed ? this.kills.registerKill(now, info.definitionId) : null;

    const input: ScoreInput = {
      baseScore: target.definition.baseScore,
      speed: target.speed,
      depth: target.depthScale,
      size: target.definition.size,
      precision: pick.precision,
      comboMultiplier: snap.multiplier,
      timeFactor: this.getTimeFactor(),
      eventMultiplier: this.currentEventMultiplier,
      perfectStreakScale: this.perfectScoreScale,
      bonuses: {
        perfectStreak: snap.perfectStreak,
        multiKill: kill?.multiKill ?? false,
        swarmCount: kill?.swarmCount ?? 0,
        noMissStreak: snap.noMissStreak,
        longshot: target.depthScale < LONGSHOT_DEPTH,
        trickshot: false,
      },
    };
    const breakdown = computeShotScore(input);
    this.totalScore += breakdown.total;
    this.stats.setCombo(snap.combo);
    const hitInfo: RoundHitInfo & { destroyed: boolean; spawnGroupId: number } = {
      perfect: pick.perfect,
      points: breakdown.total,
      definitionId: info.definitionId,
      reactionMs: info.destroyed ? now - target.spawnedAtMs : 0,
      destroyed: info.destroyed,
      spawnGroupId: target.spawnGroupId,
    };
    this.stats.registerHit(hitInfo);
    this.onHit?.(hitInfo);

    this.spawnHitMarker(info.x, info.y);
    this.spawnPopup(
      info.x,
      info.y,
      breakdown.total,
      pick.perfect,
      breakdown.parts.map((p) => ({ label: this.i18n.t(`score.bonus.${p.label}`), value: p.value })),
    );
    this.renderScore();
    this.renderCombo();
  }

  /** Resolves a shot against the mini-boss or one of its illusion decoys. */
  private handleBossHit(candidate: ShotCandidate, pick: HitPick, now: number): void {
    const boss = candidate.boss!;
    const perfect = pick.perfect;
    const isDecoy = candidate.decoyIndex !== undefined && candidate.decoyIndex >= 0;
    const info = boss.registerHit(isDecoy ? 'decoy' : 'boss', candidate.decoyIndex ?? -1);
    if (!info) return;

    if (info.decoy) {
      // Illusion absorbed the shot: small consolation score, no combo change.
      this.addEnvironmentScore(DECOY_SCORE, info.x, info.y);
      return;
    }

    const snap = this.combo.registerHit(now, perfect);
    const input: ScoreInput = {
      baseScore: boss.definition.baseScore,
      speed: boss.speed,
      depth: boss.depthScale,
      size: boss.definition.size,
      precision: pick.precision,
      comboMultiplier: snap.multiplier,
      timeFactor: this.getTimeFactor(),
      eventMultiplier: this.currentEventMultiplier,
      perfectStreakScale: this.perfectScoreScale,
      bonuses: {
        perfectStreak: snap.perfectStreak,
        multiKill: false,
        swarmCount: 0,
        noMissStreak: snap.noMissStreak,
        longshot: false,
        trickshot: false,
      },
    };
    const breakdown = computeShotScore(input);
    this.totalScore += breakdown.total;
    this.stats.setCombo(snap.combo);
    this.stats.registerHit({
      perfect,
      points: breakdown.total,
      definitionId: info.id,
      reactionMs: info.destroyed ? now - boss.spawnedAtMs : 0,
    });

    this.spawnHitMarker(info.x, info.y);
    this.spawnPopup(
      info.x,
      info.y,
      breakdown.total,
      perfect,
      breakdown.parts.map((p) => ({ label: this.i18n.t(`score.bonus.${p.label}`), value: p.value })),
    );
    this.renderScore();
    this.renderCombo();
  }

  /**
   * Adds environment/mini-boss award points with a popup and optional
   * breakdown lines. No combo or stats side effects — these are not target
   * kills (mini-boss hits are registered separately by handleBossHit).
   */
  addEnvironmentScore(
    points: number,
    x: number,
    y: number,
    bonusLines: { label: string; value: number }[] = [],
  ): void {
    if (points <= 0) return;
    this.totalScore += points;
    this.spawnPopup(x, y, points, false, bonusLines);
    this.renderScore();
  }

  /** Floating score popup; also used by environment score awards. */
  spawnPopup(
    x: number,
    y: number,
    points: number,
    perfect: boolean,
    bonusLines: { label: string; value: number }[],
  ): void {
    const motionScale = this.settings.settings.reducedMotion ? 0.4 : 1;
    const pal = feedbackPalette(this.settings.settings.colorblindMode);
    const color = perfect ? pal.perfect : pal.hit;
    const stroke = this.settings.settings.highContrastHits
      ? { stroke: '#0b0e14', strokeThickness: 4 }
      : {};
    const head = this.scene.add
      .text(x, y - 24, `${perfect ? `${this.i18n.t('score.perfect')} ` : ''}+${points}`, {
        fontFamily: 'monospace',
        fontSize: perfect ? '24px' : '20px',
        color,
        ...stroke,
      })
      .setOrigin(0.5)
      .setDepth(160);
    const objects: Phaser.GameObjects.Text[] = [head];
    bonusLines.forEach((line, i) => {
      objects.push(
        this.scene.add
          .text(x, y - 2 + i * 16, `${line.label} +${line.value}`, {
            fontFamily: 'monospace',
            fontSize: '13px',
            color: pal.bonus,
            ...stroke,
          })
          .setOrigin(0.5)
          .setDepth(160),
      );
    });

    const travel = 46 * motionScale;
    this.scene.tweens.add({
      targets: objects,
      y: `-=${travel}`,
      alpha: 0,
      duration: 900,
      ease: 'Quad.easeOut',
      onComplete: () => {
        for (const o of objects) o.destroy();
      },
    });
  }

  private renderScore(): void {
    this.scoreText.setText(`${this.i18n.t('hud.score')}  ${this.totalScore}`);
  }

  /**
   * Double-ring high-contrast impact marker at a hit point; a no-op while
   * `highContrastHits` is disabled.
   */
  spawnHitMarker(x: number, y: number): void {
    if (!this.settings.settings.highContrastHits) return;
    const ring = this.scene.add.graphics();
    ring.setPosition(x, y);
    ring.setDepth(150);
    ring.lineStyle(3, 0xffffff, 1).strokeCircle(0, 0, 10);
    ring.lineStyle(2, 0x0b0e14, 1).strokeCircle(0, 0, 13);
    ring.lineStyle(2, 0xffffff, 1).strokeCircle(0, 0, 16);
    const grow = this.settings.settings.reducedMotion ? 1 : 1.35;
    this.scene.tweens.add({
      targets: ring,
      alpha: 0,
      scaleX: grow,
      scaleY: grow,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  private renderCombo(): void {
    const pal = feedbackPalette(this.settings.settings.colorblindMode);
    this.comboText.setColor(pal.combo);
    this.comboBar.setFillStyle(pal.comboBar);
    const snap = this.combo.snapshot();
    if (snap.combo === 0) {
      this.comboText.setVisible(false);
      this.comboBar.setVisible(false);
      return;
    }
    this.comboText
      .setVisible(true)
      .setText(
        `${this.i18n.t('hud.combo')} x${snap.combo}  ·  ${snap.multiplier.toFixed(1)}×`,
      );
    this.comboBar.setVisible(true);
  }
}