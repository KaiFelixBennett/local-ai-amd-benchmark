import Phaser from 'phaser';
import { audio } from '../audio';
import { MODES, MAPS } from '../config';
import { loadSave, saveSave, isMapUnlocked, getPlayerLevel } from '../save';
import { gameState } from '../game-state';
import { t, translateTemplate } from '../i18n';
import { getDailySeed, todayKey } from '../rng';
import { levelFromXp } from '../scoring';
import type { ModeId, SaveData, Language } from '../types';

type View =
  | 'main'
  | 'modes'
  | 'maps'
  | 'help'
  | 'settings'
  | 'stats'
  | 'progress'
  | 'achievements'
  | 'credits'
  | 'highscores'
  | 'tutorial';

export class MenuScene extends Phaser.Scene {
  private view: View = 'main';
  private save: SaveData = loadSave();
  private selectedMode: ModeId | null = null;
  private tutorialStep = 0;

  constructor() {
    super({ key: 'MenuScene' });
  }

  init(data: { view?: View }): void {
    if (data?.view) this.view = data.view;
    this.save = loadSave();
  }

  create(): void {
    this.drawBackground();
    this.renderView();
  }

  private drawBackground(): void {
    const grad = this.add.graphics();
    grad.fillGradientStyle(0x1a1033, 0x1a1033, 0x0a0e14, 0x0a0e14, 1);
    grad.fillRect(0, 0, 1280, 720);
    for (let i = 0; i < 60; i++) {
      const x = Math.random() * 1280;
      const y = Math.random() * 300;
      this.add.circle(x, y, Math.random() * 1.5 + 0.5, 0xffffff, 0.7).setDepth(-10);
    }
    for (let i = 0; i < 6; i++) {
      const x = 100 + i * 200 + Math.random() * 80;
      const y = 100 + Math.random() * 150;
      const circle = this.add.circle(x, y, 30, 0xf59e0b, 0.08).setDepth(-9);
      this.tweens.add({
        targets: circle,
        alpha: 0.15,
        duration: 2000 + i * 300,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private lang(): Language {
    return this.save.settings.language;
  }

  private tr(key: string): string {
    return t(key, this.lang());
  }

  private showView(view: View): void {
    this.view = view;
    this.scene.restart({ view });
  }

  private createButton(
    x: number,
    y: number,
    label: string,
    onClick: () => void,
    width = 340,
  ): void {
    const container = this.add.container(x, y);
    const bg = this.add.rectangle(0, 0, width, 50, 0x7c3aed, 0.92);
    bg.setStrokeStyle(2, 0xffffff, 0.5);
    const text = this.add
      .text(0, 0, label, {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '22px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5);
    container.add([bg, text]);
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => {
      bg.setFillStyle(0x8b5cf6, 1);
      audio.init();
      audio.playHover();
    });
    bg.on('pointerout', () => bg.setFillStyle(0x7c3aed, 0.92));
    bg.on('pointerdown', () => {
      audio.init();
      audio.playButton();
      onClick();
    });
  }

  private renderView(): void {
    switch (this.view) {
      case 'main':
        this.renderMain();
        break;
      case 'modes':
        this.renderModes();
        break;
      case 'maps':
        this.renderMaps();
        break;
      case 'help':
        this.renderHelp();
        break;
      case 'settings':
        this.renderSettings();
        break;
      case 'stats':
        this.renderStats();
        break;
      case 'progress':
        this.renderProgress();
        break;
      case 'achievements':
        this.renderAchievements();
        break;
      case 'credits':
        this.renderCredits();
        break;
      case 'highscores':
        this.renderHighscores();
        break;
      case 'tutorial':
        this.renderTutorial();
        break;
    }
  }

  private renderMain(): void {
    const title = this.add
      .text(640, 78, this.tr('app_title'), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '58px',
        color: '#fbbf24',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5);
    this.tweens.add({
      targets: title,
      scaleX: 1.03,
      scaleY: 1.03,
      duration: 1500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.add
      .text(640, 128, this.tr('menu_tagline'), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '26px',
        color: '#fca5a5',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5);
    this.add
      .text(640, 168, this.tr('menu_welcome'), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '18px',
        color: '#e5e7eb',
        wordWrap: { width: 760 },
        align: 'center',
      })
      .setOrigin(0.5, 0.5);

    this.add.text(640, 218, '🪶', { fontSize: '28px' }).setOrigin(0.5, 0);

    this.createButton(360, 300, this.tr('play'), () => this.showView('modes'), 320);
    this.createButton(360, 366, this.tr('how_to_play'), () => this.showView('help'), 320);
    this.createButton(360, 432, this.tr('tutorial'), () => this.showView('tutorial'), 320);
    this.createButton(360, 498, this.tr('settings'), () => this.showView('settings'), 320);
    this.createButton(360, 564, this.tr('highscores'), () => this.showView('highscores'), 320);
    this.createButton(920, 300, this.tr('stats'), () => this.showView('stats'), 320);
    this.createButton(920, 366, this.tr('progress'), () => this.showView('progress'), 320);
    this.createButton(920, 432, this.tr('achievements'), () => this.showView('achievements'), 320);
    this.createButton(920, 498, this.tr('credits'), () => this.showView('credits'), 320);

    const level = getPlayerLevel(this.save);
    this.add
      .text(
        640,
        712,
        `Level ${level} · ${this.save.feathers} 🪶 · ${this.tr('ui_version')} 1.0.0`,
        { fontSize: '14px', color: '#9ca3af' },
      )
      .setOrigin(0.5, 1);
  }

  private renderPanel(titleKey: string): void {
    this.add
      .text(640, 70, this.tr(titleKey), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '42px',
        color: '#fbbf24',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5);
    this.add.rectangle(640, 640, 420, 46, 0x374151, 0.9).setInteractive({
      useHandCursor: true,
    });
    const backBtn = this.add
      .text(640, 640, this.tr('back'), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '20px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5)
      .setInteractive({ useHandCursor: true });
    backBtn.on('pointerdown', () => {
      audio.init();
      audio.playButton();
      this.showView('main');
    });
  }

  private renderModes(): void {
    this.renderPanel('modes');
    this.add.rectangle(640, 360, 1160, 460, 0x111827, 0.85).setStrokeStyle(2, 0x4b5563);
    let y = 130;
    for (const mode of MODES) {
      const displayLabel = mode.id.charAt(0).toUpperCase() + mode.id.slice(1);
      this.add.text(80, y, displayLabel, {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '24px',
        color: '#fbbf24',
        fontStyle: 'bold',
      });
      this.add.text(80, y + 28, this.tr(mode.descriptionKey), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '16px',
        color: '#d1d5db',
        wordWrap: { width: 700 },
      });
      const btnY = y;
      const hit = this.add.rectangle(80, btnY, 700, 56, 0x000000, 0).setOrigin(0, 0.5);
      hit.setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        audio.init();
        audio.playButton();
        this.selectedMode = mode.id;
        this.showView('maps');
      });
      y += 78;
      if (y > 560) break;
    }
    this.add.text(80, y + 10, '→', { fontSize: '20px', color: '#9ca3af' });
  }

  private renderMaps(): void {
    this.renderPanel('maps');
    this.add.rectangle(640, 360, 1160, 460, 0x111827, 0.85).setStrokeStyle(2, 0x4b5563);
    let y = 130;
    for (const map of MAPS) {
      const locked = !isMapUnlocked(this.save, map.id);
      const name = this.tr(`map_${map.id}_name`);
      this.add.text(80, y, locked ? `🔒 ${name}` : name, {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '24px',
        color: locked ? '#9ca3af' : '#fbbf24',
        fontStyle: 'bold',
      });
      this.add.text(80, y + 28, this.tr(map.lockReasonKey), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '15px',
        color: '#d1d5db',
        wordWrap: { width: 700 },
      });
      this.add.text(80, y + 52, this.tr(`map_${map.id}_desc`), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '15px',
        color: '#9ca3af',
        wordWrap: { width: 700 },
      });
      const hitY = y;
      const hit = this.add.rectangle(80, hitY, 700, 90, 0x000000, 0).setOrigin(0, 0.5);
      if (!locked) {
        hit.setInteractive({ useHandCursor: true });
        hit.on('pointerdown', () => {
          audio.init();
          audio.playButton();
          if (this.selectedMode) {
            if (this.selectedMode === 'daily') {
              gameState.setPendingGame({
                mode: 'daily',
                map: map.id,
                isFromDaily: true,
                seedOverride: getDailySeed(todayKey()),
              });
            } else {
              gameState.setPendingGame({
                mode: this.selectedMode,
                map: map.id,
                isFromDaily: false,
              });
            }
            this.scene.start('PlayScene');
          } else {
            this.showView('modes');
          }
        });
      }
      y += 118;
      if (y > 580) break;
    }
  }

  private renderHelp(): void {
    this.renderPanel('how_to_play');
    this.add.rectangle(640, 360, 1160, 500, 0x111827, 0.85).setStrokeStyle(2, 0x4b5563);
    this.add.text(80, 130, this.tr('menu_help'), {
      fontFamily: 'ui-rounded, system-ui, sans-serif',
      fontSize: '18px',
      color: '#e5e7eb',
      wordWrap: { width: 760 },
    });
    this.add.text(
      80,
      300,
      'Controls: Mouse – aim / click to shoot · Right-click or R – reload · Esc / P – pause · F – fullscreen',
      { fontFamily: 'ui-rounded, system-ui, sans-serif', fontSize: '16px', color: '#d1d5db' },
    );
    // Target list
    const targetNames = [
      'moorflatterer',
      'schnellfeder',
      'korkenzieher',
      'panzerpelz',
      'goldschnabel',
      'nebelfluesterer',
      'taeuscher',
      'kurvensegler',
      'sturmvogel',
    ];
    let ty = 340;
    for (const tn of targetNames) {
      this.add.text(80, ty, this.tr(`target_${tn}_desc`), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '13px',
        color: '#9ca3af',
        wordWrap: { width: 760 },
      });
      ty += 22;
      if (ty > 560) break;
    }
  }

  private renderSettings(): void {
    this.renderPanel('settings_title');
    this.add.rectangle(640, 360, 1160, 500, 0x111827, 0.85).setStrokeStyle(2, 0x4b5563);
    const s = this.save.settings;
    let y = 120;
    const row = (label: string, valueText: string, onClick: () => void): void => {
      this.add.text(80, y, label, {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '20px',
        color: '#f3f4f6',
        fontStyle: 'bold',
      });
      this.add.text(520, y, valueText, {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '20px',
        color: '#fbbf24',
      });
      const hit = this.add.rectangle(80, y, 500, 34, 0x000000, 0).setOrigin(0, 0.5);
      hit.setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        audio.init();
        audio.playButton();
        onClick();
      });
      y += 42;
    };
    const toggleRow = (label: string, value: boolean, onClick: () => void): void => {
      this.add.text(80, y, label, {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '20px',
        color: '#f3f4f6',
        fontStyle: 'bold',
      });
      this.add.text(520, y, value ? this.tr('settings_on') : this.tr('settings_off'), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '20px',
        color: '#fbbf24',
      });
      const hit = this.add.rectangle(80, y, 500, 34, 0x000000, 0).setOrigin(0, 0.5);
      hit.setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        audio.init();
        audio.playButton();
        onClick();
      });
      y += 42;
    };

    row(
      `${this.tr('settings_language')} (currently: ${s.language === 'de' ? 'Deutsch' : 'English'})`,
      '→',
      () => {
        this.save.settings.language = this.save.settings.language === 'de' ? 'en' : 'de';
        saveSave(this.save);
        this.showView('settings');
      },
    );
    row(
      `${this.tr('settings_master_volume')}: ${Math.round(s.masterVolume * 100)}%`,
      'click to cycle',
      () => {
        this.save.settings.masterVolume =
          ((this.save.settings.masterVolume + 0.2) % 1.1) as number;
        if (this.save.settings.masterVolume > 1) this.save.settings.masterVolume = 0;
        saveSave(this.save);
        audio.setVolumes(
          this.save.settings.masterVolume,
          this.save.settings.musicVolume,
          this.save.settings.sfxVolume,
          this.save.settings.ambientVolume,
        );
        this.showView('settings');
      },
    );
    row(
      `${this.tr('settings_music_volume')}: ${Math.round(s.musicVolume * 100)}%`,
      'click to cycle',
      () => {
        this.save.settings.musicVolume = (this.save.settings.musicVolume + 0.2) % 1.1;
        if (this.save.settings.musicVolume > 1) this.save.settings.musicVolume = 0;
        saveSave(this.save);
        this.showView('settings');
      },
    );
    row(
      `${this.tr('settings_sfx_volume')}: ${Math.round(s.sfxVolume * 100)}%`,
      'click to cycle',
      () => {
        this.save.settings.sfxVolume = (this.save.settings.sfxVolume + 0.2) % 1.1;
        if (this.save.settings.sfxVolume > 1) this.save.settings.sfxVolume = 0;
        saveSave(this.save);
        this.showView('settings');
      },
    );
    row(
      `${this.tr('settings_ambient_volume')}: ${Math.round(s.ambientVolume * 100)}%`,
      'click to cycle',
      () => {
        this.save.settings.ambientVolume = (this.save.settings.ambientVolume + 0.2) % 1.1;
        if (this.save.settings.ambientVolume > 1) this.save.settings.ambientVolume = 0;
        saveSave(this.save);
        this.showView('settings');
      },
    );
    row(
      `${this.tr('settings_quality')}: ${this.tr(`quality_${s.quality}`)}`,
      'click to cycle',
      () => {
        const order: Array<'low' | 'medium' | 'high'> = ['low', 'medium', 'high'];
        const idx = order.indexOf(s.quality);
        this.save.settings.quality = order[(idx + 1) % order.length];
        saveSave(this.save);
        this.showView('settings');
      },
    );
    toggleRow(this.tr('settings_colorblind'), s.colorblind, () => {
      this.save.settings.colorblind = !this.save.settings.colorblind;
      saveSave(this.save);
      this.showView('settings');
    });
    toggleRow(this.tr('settings_high_contrast'), s.highContrast, () => {
      this.save.settings.highContrast = !this.save.settings.highContrast;
      saveSave(this.save);
      this.showView('settings');
    });
    toggleRow(this.tr('settings_reduced_motion'), s.reducedMotion, () => {
      this.save.settings.reducedMotion = !this.save.settings.reducedMotion;
      saveSave(this.save);
      this.showView('settings');
    });
    toggleRow(this.tr('settings_reduced_flashes'), s.reducedFlashes, () => {
      this.save.settings.reducedFlashes = !this.save.settings.reducedFlashes;
      saveSave(this.save);
      this.showView('settings');
    });
    toggleRow(this.tr('settings_fullscreen'), s.fullscreen, () => {
      this.save.settings.fullscreen = !this.save.settings.fullscreen;
      saveSave(this.save);
      if (this.save.settings.fullscreen) {
        document.documentElement.requestFullscreen().catch(() => undefined);
      } else if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => undefined);
      }
      this.showView('settings');
    });
    this.add.text(
      80,
      y + 6,
      `Shake: ${Math.round(s.shakeIntensity * 100)}% · Particles: ${Math.round(s.particleDensity * 100)}% · Crosshair size: ${s.crosshairSize}`,
      { fontSize: '15px', color: '#9ca3af' },
    );
  }

  private renderStats(): void {
    this.renderPanel('stats_title');
    this.add.rectangle(640, 360, 1160, 500, 0x111827, 0.85).setStrokeStyle(2, 0x4b5563);
    const acc =
      this.save.totalShots > 0
        ? Math.round((this.save.totalHits / this.save.totalShots) * 100)
        : 0;
    const lines = [
      `${this.tr('stat_total_games')}: ${this.save.totalGames}`,
      `${this.tr('stat_total_shots')}: ${this.save.totalShots}`,
      `${this.tr('stat_total_hits')}: ${this.save.totalHits}`,
      `${this.tr('stat_total_misses')}: ${this.save.totalMisses}`,
      `${this.tr('stat_total_perfect')}: ${this.save.totalPerfectHits}`,
      `${this.tr('stat_total_score')}: ${this.save.totalScore}`,
      `${this.tr('stat_best_score')}: ${this.save.bestScore}`,
      `${this.tr('stat_accuracy')}: ${acc}%`,
      `${this.tr('stat_games_without_miss')}: ${this.save.gamesWithoutMiss}`,
      `${this.tr('stat_hit_golden_total')}: ${this.save.hitGoldenTotal}`,
      `${this.tr('stat_bosses_defeated')}: ${this.save.bossesDefeatedTotal}`,
      `${this.tr('stat_chain_reactions')}: ${this.save.chainReactionsTotal}`,
    ];
    let y = 130;
    for (const line of lines) {
      this.add.text(80, y, line, {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '19px',
        color: '#e5e7eb',
      });
      y += 32;
      if (y > 560) break;
    }
  }

  private renderProgress(): void {
    this.renderPanel('progress_title');
    this.add.rectangle(640, 360, 1160, 500, 0x111827, 0.85).setStrokeStyle(2, 0x4b5563);
    const level = levelFromXp(this.save.xp);
    const nextXp = level * level * 100;
    this.add.text(
      80,
      130,
      translateTemplate(this.tr('progress_level_info'), {
        level,
        xp: this.save.xp,
        next: nextXp,
        feathers: this.save.feathers,
      }),
      { fontFamily: 'ui-rounded, system-ui, sans-serif', fontSize: '20px', color: '#e5e7eb', wordWrap: { width: 720 } },
    );
    this.add.text(80, 200, this.tr('progress_unlock_info'), {
      fontFamily: 'ui-rounded, system-ui, sans-serif',
      fontSize: '18px',
      color: '#d1d5db',
      wordWrap: { width: 720 },
    });
    this.add.text(80, 280, 'Unlocked maps: ' + this.save.unlockedMaps.join(', '), {
      fontSize: '16px',
      color: '#9ca3af',
    });
  }

  private renderAchievements(): void {
    this.renderPanel('achievements_title');
    this.add.rectangle(640, 360, 1160, 500, 0x111827, 0.85).setStrokeStyle(2, 0x4b5563);
    const defs = [
      { id: 'first_game' },
      { id: 'score_500' },
      { id: 'perfect_1' },
      { id: 'combo_5' },
      { id: 'hit_golden' },
      { id: 'boss' },
      { id: 'chain' },
      { id: 'accuracy' },
      { id: 'no_miss' },
    ];
    let y = 130;
    for (const d of defs) {
      const unlocked = this.save.unlockedAchievements.includes(d.id);
      const nameKey = `ach_${d.id}_name`;
      this.add.text(
        80,
        y,
        `${unlocked ? '✅' : '🔒'} ${this.tr(nameKey)}`,
        { fontFamily: 'ui-rounded, system-ui, sans-serif', fontSize: '20px', color: unlocked ? '#fbbf24' : '#9ca3af' },
      );
      y += 38;
      if (y > 560) break;
    }
    if (this.save.unlockedAchievements.length === 0) {
      this.add.text(80, 560, this.tr('achievements_none'), {
        fontSize: '16px',
        color: '#9ca3af',
        wordWrap: { width: 720 },
      });
    }
  }

  private renderCredits(): void {
    this.renderPanel('credits_title');
    this.add.rectangle(640, 360, 1160, 500, 0x111827, 0.85).setStrokeStyle(2, 0x4b5563);
    this.add.text(80, 130, this.tr('credits_text'), {
      fontFamily: 'ui-rounded, system-ui, sans-serif',
      fontSize: '18px',
      color: '#e5e7eb',
      wordWrap: { width: 720 },
    });
    this.add.text(80, 300, `${this.tr('credits_dev')}: KaiFe`, { fontSize: '17px', color: '#d1d5db' });
    this.add.text(80, 330, `${this.tr('credits_assets')}: ${this.tr('credits_assets_value')}`, {
      fontSize: '17px',
      color: '#d1d5db',
    });
    this.add.text(80, 360, `${this.tr('credits_tech')}: ${this.tr('credits_tech_value')}`, {
      fontSize: '17px',
      color: '#d1d5db',
    });
    this.add.text(80, 390, `${this.tr('credits_license')}: ${this.tr('credits_license_value')}`, {
      fontSize: '17px',
      color: '#d1d5db',
    });
  }

  private renderHighscores(): void {
    this.renderPanel('highscores_title');
    this.add.rectangle(640, 360, 1160, 500, 0x111827, 0.85).setStrokeStyle(2, 0x4b5563);
    if (this.save.highscores.length === 0) {
      this.add.text(80, 150, this.tr('highscores_empty'), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '19px',
        color: '#d1d5db',
        wordWrap: { width: 700 },
      });
      return;
    }
    let y = 130;
    const sorted = [...this.save.highscores].sort((a, b) => b.score - a.score).slice(0, 10);
    sorted.forEach((hs, idx) => {
      this.add.text(80, y, `${idx + 1}. ${hs.score} pts — ${hs.mode} (${hs.date})`, {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '19px',
        color: idx === 0 ? '#fbbf24' : '#e5e7eb',
      });
      y += 32;
    });
    this.add.text(80, y + 10, `Best: ${this.save.bestScore}`, {
      fontSize: '17px',
      color: '#9ca3af',
    });
  }

  private renderTutorial(): void {
    this.renderPanel('tutorial_title');
    this.add.rectangle(640, 360, 1160, 500, 0x111827, 0.85).setStrokeStyle(2, 0x4b5563);
    const steps = [
      { titleKey: 'tutorial_step_1_title', textKey: 'tutorial_step_1_text' },
      { titleKey: 'tutorial_step_2_title', textKey: 'tutorial_step_2_text' },
      { titleKey: 'tutorial_step_3_title', textKey: 'tutorial_step_3_text' },
      { titleKey: 'tutorial_step_4_title', textKey: 'tutorial_step_4_text' },
      { titleKey: 'tutorial_step_5_title', textKey: 'tutorial_step_5_text' },
    ];
    const step = steps[this.tutorialStep] ?? steps[0];
    this.add.text(80, 130, this.tr(step.titleKey), {
      fontFamily: 'ui-rounded, system-ui, sans-serif',
      fontSize: '26px',
      color: '#fbbf24',
      fontStyle: 'bold',
    });
    this.add.text(80, 180, this.tr(step.textKey), {
      fontFamily: 'ui-rounded, system-ui, sans-serif',
      fontSize: '18px',
      color: '#e5e7eb',
      wordWrap: { width: 760 },
    });
    this.add.text(80, 300, this.tr('tutorial_practice_prompt'), {
      fontFamily: 'ui-rounded, system-ui, sans-serif',
      fontSize: '17px',
      color: '#d1d5db',
      wordWrap: { width: 760 },
    });
    // Practice target – a moving bird sprite
    const practice = this.add.image(400, 420, 'bird-moorflatterer-up').setInteractive({
      useHandCursor: true,
    });
    this.tweens.add({
      targets: practice,
      x: 820,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    practice.on('pointerdown', () => {
      audio.init();
      audio.playHit();
      this.tweens.add({
        targets: practice,
        alpha: 0,
        y: practice.y - 30,
        duration: 200,
        onComplete: () => {
          this.add
            .text(640, 560, this.tr('tutorial_practice_success'), {
              fontFamily: 'ui-rounded, system-ui, sans-serif',
              fontSize: '20px',
              color: '#4ade80',
              fontStyle: 'bold',
            })
            .setOrigin(0.5, 0.5);
          this.time.delayedCall(1200, () => this.scene.restart({ view: 'tutorial' }));
        },
      });
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x > 300 && p.x < 980 && p.y > 360 && p.y < 480) {
        // ignore – handled by sprite
      }
    });
    const navY = 580;
    if (this.tutorialStep > 0) {
      this.createButton(320, navY, this.tr('tutorial_prev'), () => {
        this.tutorialStep = Math.max(0, this.tutorialStep - 1);
        this.scene.restart({ view: 'tutorial' });
      }, 200);
    }
    if (this.tutorialStep < steps.length - 1) {
      this.createButton(760, navY, this.tr('tutorial_next'), () => {
        this.tutorialStep = Math.min(steps.length - 1, this.tutorialStep + 1);
        this.scene.restart({ view: 'tutorial' });
      }, 200);
    } else {
      this.createButton(760, navY, this.tr('tutorial_done'), () => {
        this.save.playedTutorial = true;
        saveSave(this.save);
        this.showView('main');
      }, 200);
    }
  }
}