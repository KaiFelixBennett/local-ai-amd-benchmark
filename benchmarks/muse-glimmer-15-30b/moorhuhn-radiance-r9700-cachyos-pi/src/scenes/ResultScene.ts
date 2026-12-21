import Phaser from 'phaser';
import { audio } from '../audio';
import { gameState } from '../game-state';
import { loadSave } from '../save';
import { t } from '../i18n';
import { rankPoints } from '../scoring';

export class ResultScene extends Phaser.Scene {
  constructor() {
    super({ key: 'ResultScene' });
  }

  create(): void {
    const stats = gameState.lastResult;
    const rank = gameState.lastResultRank ?? 'D';
    const isNewRecord = gameState.lastResultIsNewRecord;
    const save = loadSave();
    const lang = save.settings.language;

    const grad = this.add.graphics();
    grad.fillGradientStyle(0x1a1033, 0x1a1033, 0x0a0e14, 0x0a0e14, 1);
    grad.fillRect(0, 0, 1280, 720);

    this.add
      .text(640, 60, t('result_title', lang), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '48px',
        color: '#fbbf24',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5);

    if (!stats) {
      this.add
        .text(640, 200, t('result_thanks', lang), {
          fontFamily: 'ui-rounded, system-ui, sans-serif',
          fontSize: '24px',
          color: '#e5e7eb',
        })
        .setOrigin(0.5, 0.5);
      const btn = this.add
        .rectangle(640, 300, 260, 52, 0x7c3aed, 0.9)
        .setInteractive({ useHandCursor: true });
      btn.on('pointerdown', () => {
        audio.playButton();
        this.scene.start('MenuScene');
      });
      this.add
        .text(640, 300, t('back', lang), {
          fontFamily: 'ui-rounded, system-ui, sans-serif',
          fontSize: '22px',
          color: '#ffffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5, 0.5);
      return;
    }

    const accuracyPct = Math.round(stats.accuracy * 100);
    const lines: Array<{ label: string; value: string }> = [
      { label: t('final_score', lang), value: String(stats.score) },
      { label: t('rank', lang), value: rank },
      { label: t('hits', lang), value: String(stats.hits) },
      { label: t('misses', lang), value: String(stats.misses) },
      { label: t('shots', lang), value: String(stats.shots) },
      { label: t('accuracy', lang), value: `${accuracyPct}%` },
      { label: t('perfect_hits', lang), value: String(stats.perfectHits) },
      { label: t('max_combo', lang), value: String(stats.maxCombo) },
      { label: t('most_valuable_hit', lang), value: String(stats.mostValuableHit) },
      {
        label: t('avg_reaction', lang),
        value: stats.avgReactionMs > 0 ? `${stats.avgReactionMs} ms` : '—',
      },
      { label: t('duration', lang), value: `${stats.durationSec}s` },
      { label: t('best_score', lang), value: String(save.bestScore) },
    ];

    if (isNewRecord) {
      this.add
        .text(640, 130, `🎉 ${t('new_record', lang)}`, {
          fontFamily: 'ui-rounded, system-ui, sans-serif',
          fontSize: '36px',
          color: '#4ade80',
          fontStyle: 'bold',
        })
        .setOrigin(0.5, 0.5);
      audio.playGolden();
    }

    // Rank display with confetti for S+
    const rankColor =
      rank === 'SSS' || rank === 'SS'
        ? '#fbbf24'
        : rank === 'S'
          ? '#fb923c'
          : rank === 'A'
            ? '#4ade80'
            : '#9ca3af';
    this.add
      .text(640, 150, `Rang: ${rank}`, {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '40px',
        color: rankColor,
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5);

    if (rank === 'S' || rank === 'SS' || rank === 'SSS') {
      for (let i = 0; i < 30; i++) {
        this.add.circle(
          Math.random() * 1280,
          Math.random() * 300,
          5,
          Math.random() > 0.5 ? 0xfbbf24 : 0x4ade80,
          0.9,
        );
      }
    }

    let y = 200;
    for (const line of lines) {
      if (line.label === t('rank', lang)) continue;
      this.add.text(80, y, `${line.label}:`, {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '20px',
        color: '#9ca3af',
      });
      this.add.text(420, y, line.value, {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '20px',
        color: '#ffffff',
        fontStyle: 'bold',
      });
      y += 32;
      if (y > 560) break;
    }

    this.add.text(80, y + 10, t('result_text', lang), {
      fontFamily: 'ui-rounded, system-ui, sans-serif',
      fontSize: '16px',
      color: '#9ca3af',
      wordWrap: { width: 700 },
    });

    // Buttons
    const menuBtn = this.add
      .rectangle(340, 640, 240, 50, 0x7c3aed, 0.9)
      .setInteractive({ useHandCursor: true });
    menuBtn.on('pointerdown', () => {
      audio.playButton();
      this.scene.start('MenuScene');
    });
    this.add
      .text(340, 640, t('back', lang), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '20px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5);

    const retryBtn = this.add
      .rectangle(620, 640, 240, 50, 0x059669, 0.9)
      .setInteractive({ useHandCursor: true });
    retryBtn.on('pointerdown', () => {
      audio.playButton();
      // Re-request same mode/map if pending was consumed – use lastResult
      gameState.setPendingGame({
        mode: stats.mode,
        map: stats.map,
        isFromDaily: stats.mode === 'daily',
      });
      this.scene.start('PlayScene');
    });
    this.add
      .text(620, 640, t('restart', lang), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '20px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5);

    const scoresBtn = this.add
      .rectangle(900, 640, 240, 50, 0x374151, 0.9)
      .setInteractive({ useHandCursor: true });
    scoresBtn.on('pointerdown', () => {
      audio.playButton();
      this.scene.start('MenuScene', { view: 'highscores' });
    });
    this.add
      .text(900, 640, t('highscores', lang), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '20px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5);

    void rankPoints;
  }
}