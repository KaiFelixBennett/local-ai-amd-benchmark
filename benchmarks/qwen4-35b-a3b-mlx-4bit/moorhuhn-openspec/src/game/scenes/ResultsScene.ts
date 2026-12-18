import Phaser from 'phaser';
import { particleCount } from '../../core/accessibility/particles';
import type { SettingsStore } from '../../core/save/settings-store';
import type { Localization } from '../../core/i18n/localization';
import type { RoundStatsSnapshot } from '../../core/round/round-stats';
import type { RankId } from '../../core/round/rank';
import type { GameModeId } from '../../core/modes/game-modes';
import type { MapId } from '../../core/maps/map-definitions';
import { TARGET_DEFINITIONS } from '../../core/targets/definitions';
import { MINI_BOSS_DEFINITIONS } from '../../core/miniboss/miniboss-definitions';
import { AudioSystem } from '../audio/AudioSystem';
import { MenuButton } from '../ui/MenuButton';
import { SceneKey } from './SceneKey';

export interface ResultsData {
  stats: RoundStatsSnapshot;
  score: number;
  rank: RankId;
  previousBest: number;
  isNewRecord: boolean;
  mode?: GameModeId;
  map?: MapId;
}

const RANK_COLORS: Record<RankId, string> = {
  D: '#8fa3bf',
  C: '#8fa3bf',
  B: '#9ad1a0',
  A: '#9ad1a0',
  S: '#ffd766',
  SS: '#ffd766',
  SSS: '#ff9d4d',
};

/** End-of-round screen: animated breakdown, rank, record flag, restart. */
export class ResultsScene extends Phaser.Scene {
  constructor() {
    super({ key: SceneKey.Results });
  }

  create(data: ResultsData): void {
    const { width, height } = this.scale;
    const i18n = this.registry.get('i18n') as Localization;
    const settings = this.registry.get('settings') as SettingsStore;
    const reducedMotion = settings.settings.reducedMotion;
    const mode: GameModeId = data.mode ?? 'classic';
    const map: MapId = data.map ?? 'nebelmoor';

    // Rank sting on a short-lived engine (the play scene's is already gone);
    // disposed with the scene so the context closes on restart.
    const audio = new AudioSystem(settings);
    audio.play('sfx:results-sting');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => audio.dispose(), this);

    this.add.rectangle(width / 2, height / 2, width, height, 0x0b0e14, 0.88);

    this.add
      .text(width / 2, 60, i18n.t('result.title'), {
        fontFamily: 'monospace',
        fontSize: '40px',
        color: '#e8d9b0',
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 100, `${i18n.t(`mode.${mode}`)} · ${i18n.t(`map.${map}`)}`, {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#9ad1a0',
      })
      .setOrigin(0.5);

    this.add
      .text(width - 120, height / 2 - 40, data.rank, {
        fontFamily: 'monospace',
        fontSize: '120px',
        color: RANK_COLORS[data.rank],
      })
      .setOrigin(0.5);
    this.add
      .text(width - 120, height / 2 + 50, i18n.t('result.rank'), {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#8fa3bf',
      })
      .setOrigin(0.5);

    const rows: [string, string][] = [
      [i18n.t('result.hits'), String(data.stats.hits)],
      [i18n.t('result.misses'), String(data.stats.misses)],
      [i18n.t('result.shots'), String(data.stats.shots)],
      [i18n.t('result.accuracy'), i18n.t('result.value.percent', { value: Math.round(data.stats.accuracy * 100) })],
      [i18n.t('result.perfect'), String(data.stats.perfects)],
      [i18n.t('result.bestCombo'), `x${data.stats.maxCombo}`],
      [
        i18n.t('result.bestHit'),
        data.stats.bestHit
          ? `${data.stats.bestHit.points} · ${entityLabel(i18n, data.stats.bestHit.definitionId)}`
          : '—',
      ],
      [i18n.t('result.reaction'), i18n.t('result.value.ms', { value: data.stats.avgReactionMs })],
      [
        i18n.t('result.types'),
        Object.entries(data.stats.typeCounts)
          .map(([id, n]) => `${entityLabel(i18n, id)} ×${n}`)
          .join(' · ') || '—',
      ],
      [i18n.t('result.eventBonuses'), i18n.t('result.value.bonus')],
      [i18n.t('result.record'), String(data.previousBest)],
    ];

    const scoreText = this.add.text(80, 130, '', {
      fontFamily: 'monospace',
      fontSize: '34px',
      color: '#ffd766',
    });
    this.animateScore(scoreText, data.score, reducedMotion);

    rows.forEach(([label, value], i) => {
      const y = 190 + i * 34;
      this.add.text(80, y, label, { fontFamily: 'monospace', fontSize: '18px', color: '#8fa3bf' });
      this.add
        .text(width - 240, y, value, { fontFamily: 'monospace', fontSize: '18px', color: '#e8d9b0' })
        .setOrigin(1, 0);
    });

    if (data.isNewRecord) {
      this.add
        .text(width / 2, height - 130, i18n.t('result.newRecord'), {
          fontFamily: 'monospace',
          fontSize: '26px',
          color: '#ff9d4d',
        })
        .setOrigin(0.5);
    }

    this.buildExitButtons(width, height - 64, i18n, audio, mode, map);
    if (!reducedMotion && (data.rank === 'S' || data.rank === 'SS' || data.rank === 'SSS')) {
      this.featherBurst(width / 2, height / 2);
    }
  }

  private animateScore(text: Phaser.GameObjects.Text, score: number, reducedMotion: boolean): void {
    if (reducedMotion) {
      text.setText(`${score}`);
      return;
    }
    const counter = { value: 0 };
    this.tweens.add({
      targets: counter,
      value: score,
      duration: 900,
      ease: 'Quad.easeOut',
      onUpdate: () => text.setText(String(Math.round(counter.value))),
      onComplete: () => text.setText(String(score)),
    });
  }

  /** Exit row: menu and highscores alongside the restart action. */
  private buildExitButtons(
    width: number,
    y: number,
    i18n: Localization,
    audio: AudioSystem,
    mode: GameModeId,
    map: MapId,
  ): void {
    new MenuButton(this, width / 2 - 320, y, i18n.t('result.menu'), {
      width: 280,
      height: 52,
      audio,
      onPress: () => this.scene.start(SceneKey.Menu),
    });
    new MenuButton(this, width / 2, y, i18n.t('result.highscores'), {
      width: 280,
      height: 52,
      audio,
      onPress: () => this.scene.start(SceneKey.Highscores),
    });
    new MenuButton(this, width / 2 + 320, y, i18n.t('result.restart'), {
      width: 280,
      height: 52,
      audio,
      onPress: () => {
        // Restart keeps mode and map so a round chain stays in one setting.
        this.scene.start(SceneKey.Play, { mode, map });
      },
    });
  }

  private featherBurst(x: number, y: number): void {
    const settings = this.registry.get('settings') as SettingsStore;
    const count = particleCount(40, settings.settings.particleDensity);
    if (count === 0) return;
    const emitter = this.add.particles(x, y, 'smoke', {
      speed: { min: 120, max: 320 },
      angle: { min: 0, max: 360 },
      gravityY: 240,
      lifespan: 1400,
      quantity: count,
      tint: [0xffd766, 0xff9d4d, 0xe8d9b0, 0x9ad1a0],
      scale: { start: 0.6, end: 0.2 },
      alpha: { start: 0.9, end: 0 },
      emitting: false,
    });
    emitter.setDepth(50);
    emitter.explode(count);
    this.time.delayedCall(1600, () => emitter.destroy());
  }
}
/** Resolves a target or mini-boss id to its localized label, falling back to the id. */
function entityLabel(i18n: Localization, id: string): string {
  const target = TARGET_DEFINITIONS[id as keyof typeof TARGET_DEFINITIONS];
  if (target) return target.label;
  const boss = MINI_BOSS_DEFINITIONS[id as keyof typeof MINI_BOSS_DEFINITIONS];
  if (boss) return i18n.t(boss.labelKey);
  return id;
}
