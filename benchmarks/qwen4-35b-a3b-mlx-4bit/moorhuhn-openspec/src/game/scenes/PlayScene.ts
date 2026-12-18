import Phaser from 'phaser';
import { clampPointer, smoothFollow, type Point } from '../../core/input/pointer';
import { PauseStateMachine } from '../../core/input/pause-state';
import { WeaponController } from '../../core/weapon/weapon-controller';
import type { SettingsStore } from '../../core/save/settings-store';
import type { Localization } from '../../core/i18n/localization';
import { TargetSpawner } from '../targets/TargetSpawner';
import { HitSystem } from '../scoring/HitSystem';
import { RoundController } from '../round/RoundController';
import {
  RoundStats,
  type RoundHitInfo,
  type RoundStatsSnapshot,
} from '../../core/round/round-stats';
import { DifficultyDirector } from '../../core/round/difficulty-director';
import { rankForScore } from '../../core/round/rank';
import {
  applyRoundResult,
  type ProgressionEvents,
  type RoundOutcome,
} from '../../core/progression';
import type { EnvironmentTypeId } from '../../core/environment/environment-definitions';
import type { SaveService } from '../../core/save/storage';
import { WeaponSystem } from '../weapon/WeaponSystem';
import { EnvironmentSystem } from '../environment/EnvironmentSystem';
import { EventSystem } from '../events/EventSystem';
import type { EventTypeId } from '../../core/events/event-definitions';
import { MiniBossSystem } from '../miniboss/MiniBossSystem';
import {
  MINI_BOSS_DEFINITIONS,
  type MiniBossId,
} from '../../core/miniboss/miniboss-definitions';
import {
  GAME_MODES,
  getGameMode,
  type GameModeDefinition,
  type GameModeId,
} from '../../core/modes/game-modes';
import { dailySeedFor, todayKey } from '../../core/modes/daily-seed';
import {
  MAP_DEFINITIONS,
  getMap,
  type MapDefinition,
  type MapId,
} from '../../core/maps/map-definitions';
import { MapRenderer } from '../maps/MapRenderer';
import { AudioSystem } from '../audio/AudioSystem';
import { TARGET_DEFINITIONS, type TargetTypeId } from '../../core/targets/definitions';
import { WeaponSfx } from '../weapon/WeaponSystem';
import { MenuButton } from '../ui/MenuButton';
import { buildSettingsPanel, type SettingsPanel } from '../ui/settings-panel';
import { watchLanguage } from '../ui/language-watch';
import { hudThemeFor } from '../ui/hud-theme';
import { TutorialMachine, type TutorialAction } from '../../core/ui/tutorial';
import { TutorialOverlay } from '../hud/TutorialOverlay';
import { ChallengeTracker } from '../hud/ChallengeTracker';
import { EventStatusRow } from '../hud/EventStatusRow';
import { BossStatusRow } from '../hud/BossStatusRow';
import {
  EventEvents,
  MiniBossEvents,
  PlayEvents,
  RoundEvents,
  SceneKey,
} from './SceneKey';

const SMOOTH_FACTOR = 0.5;
const SNAP_DISTANCE = 220;
/** A formation counts as a fast swarm kill when cleared within this window. */
const SWARM_FAST_KILL_MS = 3000;
/** Storm events during which Goldschnabel hits count for the challenge. */
const STORM_EVENTS: readonly string[] = ['thunderstorm', 'sturmfront'];

/** Mutable per-round signals the challenge/achievement checks consume. */
interface OutcomeTracker {
  swarmFastKills: number;
  hiddenTriggered: Set<EnvironmentTypeId>;
  chainStationsMax: number;
  goldStormHits: number;
  bossDefeated: boolean;
  bossDefeatedNoMiss: boolean;
  bossActive: boolean;
  bossMissed: boolean;
  groupKills: Map<number, { count: number; firstAt: number; lastAt: number }>;
}

function createOutcomeTracker(): OutcomeTracker {
  return {
    swarmFastKills: 0,
    hiddenTriggered: new Set(),
    chainStationsMax: 0,
    goldStormHits: 0,
    bossDefeated: false,
    bossDefeatedNoMiss: false,
    bossActive: false,
    bossMissed: false,
    groupKills: new Map(),
  };
}

/**
 * Play scene shell: animated crosshair, input bindings, pause handling.
 * Emits typed events (see PlayEvents) that later systems subscribe to.
 */
export class PlayScene extends Phaser.Scene {
  private crosshairPos: Point = { x: 0, y: 0 };
  private crosshair!: Phaser.GameObjects.Image;
  private pauseOverlay!: Phaser.GameObjects.Container;
  private pauseMainMenu: Phaser.GameObjects.Container | null = null;
  private pauseHeader: Phaser.GameObjects.Container | null = null;
  private pauseSettingsLayer: Phaser.GameObjects.Container | null = null;
  private pauseSettingsViewport: Phaser.GameObjects.Container | null = null;
  private pauseSettingsPanel: SettingsPanel | null = null;
  private pauseSettingsOpen = false;
  private pauseState = new PauseStateMachine();
  private i18n!: Localization;
  private tutorialFlag = false;
  private tutorialMachine: TutorialMachine | null = null;
  private tutorialOverlay: TutorialOverlay | null = null;
  private tutorialExitScheduled = false;
  private challengeTracker: ChallengeTracker | null = null;
  private eventStatusRow: EventStatusRow | null = null;
  private bossStatusRow: BossStatusRow | null = null;
  private mode: GameModeDefinition = getGameMode('classic');
  private dailyKey: string | null = null;
  private map: MapDefinition = getMap('nebelmoor');
  private mapRenderer: MapRenderer | null = null;
  private weaponController!: WeaponController;
  private weaponSystem: WeaponSystem | null = null;
  private spawner: TargetSpawner | null = null;
  private hitSystem: HitSystem | null = null;
  private round: RoundController | null = null;
  private environment: EnvironmentSystem | null = null;
  private eventSystem: EventSystem | null = null;
  private miniBossSystem: MiniBossSystem | null = null;
  /** Procedural audio engine; public for the dev verification hook. */
  audioSystem: AudioSystem | null = null;
  private timeSlowFactor = 1;
  private timeSlowUntil = 0;
  private readonly stats = new RoundStats();
  private readonly difficulty = new DifficultyDirector();
  private outcomeTracker: OutcomeTracker = createOutcomeTracker();
  /** Progression events of the last finished round (dev hook / Results UI). */
  progressionEvents: ProgressionEvents | null = null;

  private onBossStarted = (payload: { id: MiniBossId }): void => {
    this.outcomeTracker.bossActive = true;
    this.outcomeTracker.bossMissed = false;
    this.audioSystem?.setMusicState({ bossActive: true });
    this.audioSystem?.play('sfx:boss-announce');
    const def = MINI_BOSS_DEFINITIONS[payload.id];
    this.bossStatusRow?.setHp(1);
    this.bossStatusRow?.show(def ? this.i18n.t(def.labelKey) : payload.id);
  };
  private onBossDefeated = (): void => {
    this.outcomeTracker.bossActive = false;
    this.outcomeTracker.bossDefeated = true;
    if (!this.outcomeTracker.bossMissed) this.outcomeTracker.bossDefeatedNoMiss = true;
    this.audioSystem?.setMusicState({ bossActive: false });
    this.audioSystem?.play('sfx:boss-defeat');
    this.bossStatusRow?.hide();
    this.refreshChallenges();
  };
  private onBossEscaped = (): void => {
    this.outcomeTracker.bossActive = false;
    this.audioSystem?.setMusicState({ bossActive: false });
    this.audioSystem?.play('sfx:boss-escape');
    this.bossStatusRow?.hide();
  };
  private onVisibilityChange = (): void => {
    if (document.hidden && this.pauseState.pause()) {
      this.applyPause();
    }
  };
  private suppressContextMenu = (e: MouseEvent): void => e.preventDefault();
  // Pause/fullscreen keys live at DOM level: the Phaser keyboard queue is only
  // drained while the scene steps, so plugin-bound keys are dead while paused.
  private onWindowKeyDown = (e: KeyboardEvent): void => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (PlayScene.isFormTarget(e.target)) return;
    const bindings = (this.registry.get('settings') as SettingsStore).settings.keyBindings;
    // Esc is a fixed, non-rebindable pause key; the bound pause key is extra.
    if (e.key === 'Escape' || e.code === bindings.pause) {
      this.togglePause();
    } else if (e.code === bindings.fullscreen) {
      this.toggleFullscreen();
    } else if (e.code === bindings.reload && !this.pauseState.isPaused) {
      // Reload must not queue while paused (replaces the old Phaser kb listener).
      this.events.emit(PlayEvents.Reload);
    }
  };

  private static isFormTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return (
      target.isContentEditable ||
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT'
    );
  }

  constructor() {
    super({ key: SceneKey.Play });
  }

  /** Resolves the selected game mode and map from scene data. */
  init(data: { mode?: GameModeId; map?: MapId; tutorial?: boolean }): void {
    this.outcomeTracker = createOutcomeTracker();
    this.progressionEvents = null;
    // Scene instances are reused across runs: reset the pause machine and the
    // tutorial state so a quit/resume chain never inherits stale flags.
    this.pauseState = new PauseStateMachine();
    this.tutorialFlag = data?.tutorial === true;
    this.tutorialMachine = null;
    this.tutorialOverlay = null;
    this.tutorialExitScheduled = false;
    const requested = data?.mode;
    this.mode = requested && requested in GAME_MODES ? getGameMode(requested) : getGameMode('classic');
    this.weaponController = new WeaponController({ autoReload: this.mode.autoReload });
    this.dailyKey = this.mode.daily ? todayKey(new Date()) : null;
    const requestedMap = data?.map;
    this.map =
      requestedMap && requestedMap in MAP_DEFINITIONS ? getMap(requestedMap) : getMap('nebelmoor');
  }

  create(): void {
    const { width, height } = this.scale;
    this.crosshairPos = { x: width / 2, y: height / 2 };

    const settings = this.registry.get('settings') as SettingsStore;
    const i18n = this.registry.get('i18n') as Localization;
    const save = this.registry.get('save') as SaveService;
    this.i18n = i18n;
    const equipped = save.current.progress.equipped;

    // Equipped cosmetic crosshair skin; size and tint come from the settings.
    const skinTexture =
      equipped.crosshair === 'default' ? 'crosshair' : `crosshair-${equipped.crosshair}`;
    this.crosshair = this.add
      .image(this.crosshairPos.x, this.crosshairPos.y, skinTexture)
      .setDepth(100);
    this.crosshair.setScale(settings.settings.crosshairSize);
    this.crosshair.setTint(
      Phaser.Display.Color.HexStringToColor(settings.settings.crosshairColor).color,
    );

    this.bindInput();

    // Map backdrop: sky, parallax layers, weather and foreground occluders.
    this.mapRenderer = new MapRenderer({ scene: this, map: this.map });

    // Procedural audio: weapon SFX events, ambience bed and music scheduler.
    this.audioSystem = new AudioSystem(settings);
    const audio = this.audioSystem;
    this.events.on(WeaponSfx.Shot, () => audio.play('sfx:shot'));
    this.events.on(WeaponSfx.Empty, () => audio.play('sfx:empty'));
    this.events.on(WeaponSfx.Reload, () => audio.play('sfx:reload'));
    this.events.on(WeaponSfx.ReloadDone, () => audio.play('sfx:reload-done'));
    audio.startAmbience(this.map.id);
    audio.startMusic();

    // Pause overlay after the audio engine exists so menu buttons click audibly.
    this.buildPauseOverlay();
    watchLanguage(this, settings, () => this.rebuildForLanguage());
    const unsubscribeCrosshairStyle = settings.onChange((current, changed) => {
      if (changed.includes('crosshairSize')) this.crosshair.setScale(current.crosshairSize);
      if (changed.includes('crosshairColor')) {
        this.crosshair.setTint(Phaser.Display.Color.HexStringToColor(current.crosshairColor).color);
      }
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, unsubscribeCrosshairStyle, this);

    this.weaponSystem = new WeaponSystem({
      scene: this,
      controller: this.weaponController,
      settings,
      i18n,
      getAimPoint: () => this.crosshairPos,
    });

    // Daily mode derives every subsystem seed from today's date so two runs on
    // the same day produce identical spawns; other modes keep the fixed seed.
    const baseSeed = this.dailyKey ? dailySeedFor(this.dailyKey) : 20261217;

    this.spawner = new TargetSpawner({
      scene: this,
      seed: baseSeed,
      map: this.map.id,
      bounds: { width: this.scale.width, height: this.scale.height, margin: 40 },
    });

    this.hitSystem = new HitSystem({
      scene: this,
      getSpawner: () => this.spawner,
      getAimPoint: () => this.crosshairPos,
      settings,
      i18n,
      stats: this.stats,
      getTimeFactor: () => this.round?.remainingFraction ?? 1,
      getBoss: () => this.miniBossSystem?.boss ?? null,
      perfectScoreScale: this.mode.perfectScoreScale,
      comboWindowMs: this.mode.comboWindowMs,
      comboStep: this.mode.comboStep,
      missResetsCombo: this.mode.missResetsCombo,
      onHit: (info) => {
        this.trackHit(info);
        this.tutorialAction('hit');
      },
      onMiss: () => this.trackMiss(),
    });

    this.round = new RoundController({
      scene: this,
      getSpawner: () => this.spawner,
      i18n,
      durationMs: this.mode.durationMs,
      endless: this.mode.endless,
      onPhaseChange: (phase) => this.audioSystem?.setMusicState({ phase }),
    });
    this.events.once(RoundEvents.Ended, this.handleRoundEnd, this);

    this.environment = new EnvironmentSystem({
      scene: this,
      map: this.map.id,
      getAimPoint: () => this.crosshairPos,
      effects: {
        onTimeSlow: (factor, durationMs) => {
          this.timeSlowFactor = factor;
          this.timeSlowUntil = this.time.now + durationMs;
        },
        onBonusTime: (seconds) => this.round?.addBonusMs(seconds * 1000),
        onMultiplier: (factor, durationMs) => this.hitSystem?.setEventMultiplier(factor, durationMs),
        onHiddenSpawn: (targetId, count) => this.spawner?.spawnSpecific(targetId, count),
        onStartle: (radius) => this.spawner?.startleNear(this.crosshairPos, radius),
        onScore: (points, x, y) => this.hitSystem?.addEnvironmentScore(points, x, y),
        onObjectTriggered: (id) => {
          this.outcomeTracker.hiddenTriggered.add(id);
          this.audioSystem?.play('sfx:object');
          this.refreshChallenges();
        },
        onChain: (_chainId, stations) => {
          if (stations > this.outcomeTracker.chainStationsMax) {
            this.outcomeTracker.chainStationsMax = stations;
          }
          this.audioSystem?.play('sfx:chain');
          this.refreshChallenges();
        },
      },
    });

    this.eventSystem = new EventSystem({
      scene: this,
      settings,
      i18n,
      seed: baseSeed + 101,
      map: this.map.id,
      effects: {
        onWind: (windX) => this.spawner?.setWind(windX),
        onEventSpeedScale: (scale) => this.spawner?.setEventSpeedScale(scale),
        onSpawn: (targetId, count) => this.spawner?.spawnSpecific(targetId, count),
        onTimeSlow: (factor, durationMs) => {
          this.timeSlowFactor = factor;
          this.timeSlowUntil = this.time.now + durationMs;
        },
      },
    });

    this.miniBossSystem = new MiniBossSystem({
      scene: this,
      settings,
      i18n,
      seed: baseSeed + 111,
      effects: {
        onDefeated: (reward, x, y) => {
          this.hitSystem?.addEnvironmentScore(
            reward.score,
            x,
            y,
            reward.lines.map((line) => ({ label: i18n.t(line.labelKey), value: line.value })),
          );
          this.round?.addBonusMs(reward.bonusTimeMs);
        },
        onEscaped: () => {
          // No reward; the escape itself is the feedback (soundscape hook).
        },
        onPhaseChanged: () => {
          // Mini-boss soundscape seam (audio slice).
        },
      },
    });

    this.events.on(MiniBossEvents.Started, this.onBossStarted, this);
    this.events.on(MiniBossEvents.Defeated, this.onBossDefeated, this);
    this.events.on(MiniBossEvents.Escaped, this.onBossEscaped, this);
    this.events.on(MiniBossEvents.PhaseChanged, () => this.audioSystem?.play('sfx:boss-phase'));

    this.events.on(EventEvents.Announced, () => {
      this.audioSystem?.play('sfx:event-announce');
      this.eventStatusRow?.setStatus(this.eventSystem?.bannerText ?? null);
    });
    this.events.on(EventEvents.Started, () => this.audioSystem?.setMusicState({ eventActive: true }));
    this.events.on(EventEvents.Ended, () => {
      this.audioSystem?.setMusicState({ eventActive: false });
      this.eventStatusRow?.setStatus(null);
    });

    // HUD rows: live challenge goals, active event banner, mini-boss status.
    const hudTheme = hudThemeFor(equipped.hud);
    this.challengeTracker = new ChallengeTracker(this, 24, height - 96, i18n, hudTheme);
    this.eventStatusRow = new EventStatusRow(this, width / 2, 58, hudTheme);
    this.bossStatusRow = new BossStatusRow(this, width / 2, 96, hudTheme);
    this.refreshChallenges();

    if (this.tutorialFlag) {
      this.tutorialMachine = new TutorialMachine();
      this.tutorialOverlay = new TutorialOverlay(this, width / 2, height - 64);
      this.tutorialOverlay.setPrompt(i18n.t('tutorial.welcome'));
      // Guaranteed targets so every guided step has something to shoot.
      this.spawner?.spawnSpecific('moorflatterer', 3);
      this.events.on(WeaponSfx.Shot, () => this.tutorialAction('shoot'));
      this.events.on(WeaponSfx.Reload, () => this.tutorialAction('reload'));
    }

    this.game.canvas.style.cursor = 'none';
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('keydown', this.onWindowKeyDown);
    this.game.canvas.addEventListener('contextmenu', this.suppressContextMenu);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  update(_time: number, delta: number): void {
    if (this.pauseState.isPaused) return;

    this.weaponController.update(delta);
    // Environment time slow only affects gameplay movement, not the round clock.
    const gameDelta = this.time.now < this.timeSlowUntil ? delta * this.timeSlowFactor : delta;
    this.spawner?.update(gameDelta);
    this.hitSystem?.update();
    this.round?.update(delta);
    this.eventSystem?.update(this.round?.elapsedMs ?? 0);
    this.miniBossSystem?.update(this.round?.elapsedMs ?? 0, gameDelta);
    const boss = this.miniBossSystem?.boss ?? null;
    if (boss) this.bossStatusRow?.setHp(boss.hpFraction);
    this.updateDifficulty(delta);

    const pointer = this.input.activePointer;
    const target = clampPointer(pointer.x, pointer.y, this.scale.width, this.scale.height);
    const dtScale = Math.min(delta / (1000 / 60), 3);
    const factor = 1 - Math.pow(1 - SMOOTH_FACTOR, dtScale);
    this.crosshairPos = smoothFollow(this.crosshairPos, target, factor, SNAP_DISTANCE);
    const recoil = this.weaponSystem?.recoilOffsetY ?? 0;
    this.crosshair.setPosition(this.crosshairPos.x, this.crosshairPos.y + recoil);

    this.mapRenderer?.update(delta, pointer.x, pointer.y);
  }

  /** Dev/verification helper: force the next dynamic event. */
  forceEvent(id: EventTypeId): void {
    this.eventSystem?.forceEvent(id);
  }

  /** Dev/verification helper: force the mini-boss encounter. */
  forceMiniboss(id: MiniBossId): void {
    this.miniBossSystem?.forceBoss(id);
  }

  /** Feeds live round signals into the difficulty director each frame. */
  private updateDifficulty(delta: number): void {
    const snap = this.stats.snapshot();
    const modifiers = this.difficulty.update(delta, {
      shots: snap.shots,
      hits: snap.hits,
      misses: snap.misses,
      accuracy: snap.accuracy,
      combo: this.hitSystem?.comboCount ?? 0,
      avgReactionMs: snap.avgReactionMs,
      score: this.hitSystem?.score ?? 0,
      remainingFraction: this.round?.remainingFraction ?? 1,
    });
    // Mode interval scale and the endless pressure ramp fold into the director's
    // spawn interval modifier so the spawner itself stays mode-agnostic.
    const endlessRamp = this.round?.endless ? 1 - 0.4 * this.round.endlessPressure : 1;
    this.spawner?.setDifficultyModifiers({
      ...modifiers,
      spawnIntervalScale: modifiers.spawnIntervalScale * this.mode.spawnIntervalScale * endlessRamp,
    });
  }

  private bindInput(): void {
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (this.pauseState.isPaused) return;
      if (pointer.leftButtonDown()) {
        // The tutorial's first click only acknowledges the welcome step.
        if (
          this.tutorialMachine &&
          !this.tutorialMachine.done &&
          this.tutorialMachine.step === 'welcome'
        ) {
          this.tutorialAction('start');
          return;
        }
        this.pulseCrosshair();
        this.events.emit(PlayEvents.Shoot);
      } else if (pointer.rightButtonDown()) {
        this.events.emit(PlayEvents.Reload);
      }
    });
  }

  private pulseCrosshair(): void {
    this.tweens.add({
      targets: this.crosshair,
      scale: 1.3,
      duration: 60,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  private togglePause(): void {
    this.events.emit(PlayEvents.TogglePause);
    this.pauseState.toggle();
    if (this.pauseState.isPaused) {
      this.applyPause();
    } else {
      this.applyResume();
    }
  }

  private applyPause(): void {
    this.pauseOverlay.setVisible(true);
    this.audioSystem?.suspend();
    this.events.emit(PlayEvents.Paused);
  }

  private applyResume(): void {
    this.closePauseSettings();
    this.pauseOverlay.setVisible(false);
    this.audioSystem?.resume();
    this.events.emit(PlayEvents.Resumed);
  }

  private toggleFullscreen(): void {
    this.events.emit(PlayEvents.ToggleFullscreen);
    this.scale.toggleFullscreen();
  }

  /**
   * Pause overlay with a functional menu: resume, an inline settings panel
   * (shared `buildSettingsPanel`, scrollable) and quit-to-menu.
   */
  private buildPauseOverlay(): void {
    const { width, height } = this.scale;
    const i18n = this.registry.get('i18n') as Localization;
    const shade = this.add.rectangle(width / 2, height / 2, width, height, 0x0b0e14, 0.72);
    const title = this.add
      .text(width / 2, height / 2 - 190, i18n.t('ui.paused'), {
        fontFamily: 'monospace',
        fontSize: '42px',
        color: '#e8d9b0',
      })
      .setOrigin(0.5);
    const hint = this.add
      .text(width / 2, height / 2 - 140, i18n.t('ui.paused.hint'), {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#8fa3bf',
      })
      .setOrigin(0.5);
    const header = this.add.container(0, 0, [title, hint]);

    const mainMenu = this.add.container(width / 2, height / 2 - 40);
    const resume = new MenuButton(this, 0, 0, i18n.t('ui.resume'), {
      width: 300,
      height: 52,
      audio: this.audioSystem ?? undefined,
      onPress: () => this.togglePause(),
    });
    const settingsButton = new MenuButton(this, 0, 70, i18n.t('menu.settings'), {
      width: 300,
      height: 52,
      audio: this.audioSystem ?? undefined,
      onPress: () => this.openPauseSettings(),
    });
    const quit = new MenuButton(this, 0, 140, i18n.t('ui.quit'), {
      width: 300,
      height: 52,
      audio: this.audioSystem ?? undefined,
      onPress: () => this.quitToMenu(),
    });
    mainMenu.add([resume, settingsButton, quit]);

    const settingsLayer = this.add.container(0, 0).setVisible(false);
    const viewport = this.add.container(width / 2, height / 2 - 230);
    settingsLayer.add(viewport);
    const backButton = new MenuButton(this, width / 2, height / 2 + 250, i18n.t('menu.back'), {
      width: 220,
      height: 44,
      audio: this.audioSystem ?? undefined,
      onPress: () => this.closePauseSettings(),
    });
    settingsLayer.add(backButton);

    this.pauseMainMenu = mainMenu;
    this.pauseHeader = header;
    this.pauseSettingsLayer = settingsLayer;
    this.pauseSettingsViewport = viewport;
    this.pauseOverlay = this.add
      .container(0, 0, [shade, header, mainMenu, settingsLayer])
      .setDepth(200)
      .setVisible(false);
  }

  private openPauseSettings(): void {
    this.pauseSettingsOpen = true;
    this.pauseMainMenu?.setVisible(false);
    this.pauseHeader?.setVisible(false);
    this.pauseSettingsLayer?.setVisible(true);
    if (this.pauseSettingsPanel || !this.pauseSettingsViewport) return;
    const settings = this.registry.get('settings') as SettingsStore;
    const i18n = this.registry.get('i18n') as Localization;
    this.pauseSettingsPanel = buildSettingsPanel(this, this.pauseSettingsViewport, {
      settings,
      i18n,
      audio: this.audioSystem ?? undefined,
      viewportHeight: 420,
    });
  }

  private closePauseSettings(): void {
    this.pauseSettingsOpen = false;
    this.pauseSettingsPanel?.destroy();
    this.pauseSettingsPanel = null;
    this.pauseSettingsLayer?.setVisible(false);
    this.pauseMainMenu?.setVisible(true);
    this.pauseHeader?.setVisible(true);
  }

  /** Quits the round without persisting anything and returns to the menu. */
  private quitToMenu(): void {
    this.closePauseSettings();
    this.scene.start(SceneKey.Menu);
  }

  /** Rebuilds the pause overlay and HUD labels after a language switch. */
  private rebuildForLanguage(): void {
    const wasPaused = this.pauseState.isPaused;
    const settingsOpen = this.pauseSettingsOpen;
    this.pauseSettingsPanel?.destroy();
    this.pauseSettingsPanel = null;
    this.pauseSettingsOpen = false;
    this.pauseOverlay.destroy();
    this.buildPauseOverlay();
    if (wasPaused) {
      this.pauseOverlay.setVisible(true);
      if (settingsOpen) this.openPauseSettings();
    }
    this.refreshChallenges();
    if (this.tutorialMachine && this.tutorialOverlay) this.updateTutorialPrompt();
    if (this.eventStatusRow && this.eventSystem?.activeEvent) {
      this.eventStatusRow.setStatus(this.eventSystem.bannerText);
    }
  }

  /** Pushes the live round state into the bottom-left challenge rows. */
  private refreshChallenges(): void {
    const tracker = this.challengeTracker;
    if (!tracker) return;
    const save = this.registry.get('save') as SaveService;
    const snap = this.stats.snapshot();
    tracker.refresh(
      {
        map: this.map.id,
        bestNoMissStreak: snap.bestNoMissStreak,
        bestPerfectStreak: snap.bestPerfectStreak,
        swarmFastKills: this.outcomeTracker.swarmFastKills,
        bossDefeatedNoMiss: this.outcomeTracker.bossDefeatedNoMiss,
        hiddenTriggered: [...this.outcomeTracker.hiddenTriggered],
        shots: snap.shots,
        hits: snap.hits,
        chainStationsMax: this.outcomeTracker.chainStationsMax,
        goldStormHits: this.outcomeTracker.goldStormHits,
      },
      save.current.progress.challengesCompleted,
    );
  }

  /** Feeds one player action into the tutorial machine, if running. */
  private tutorialAction(action: TutorialAction): void {
    const machine = this.tutorialMachine;
    if (!machine || machine.done) return;
    if (!machine.advance(action)) return;
    this.updateTutorialPrompt();
  }

  private updateTutorialPrompt(): void {
    const machine = this.tutorialMachine;
    const overlay = this.tutorialOverlay;
    if (!machine || !overlay) return;
    if (machine.done) {
      overlay.complete();
      overlay.setPrompt(this.i18n.t('tutorial.done'));
      if (!this.tutorialExitScheduled) {
        this.tutorialExitScheduled = true;
        this.time.delayedCall(2200, () => {
          if (this.scene.isActive()) this.scene.start(SceneKey.Menu);
        });
      }
      return;
    }
    overlay.setPrompt(this.i18n.t(machine.promptKey));
  }

  /** Counts swarm fast-kills and Goldschnabel-during-storm hits. */
  private trackHit(info: RoundHitInfo & { destroyed: boolean; spawnGroupId: number }): void {
    this.playHitSound(info);
    if (info.destroyed) {
      const size = this.spawner?.groupSize(info.spawnGroupId) ?? 0;
      if (size > 1) {
        const now = this.time.now;
        const record = this.outcomeTracker.groupKills.get(info.spawnGroupId) ?? {
          count: 0,
          firstAt: now,
          lastAt: now,
        };
        record.count += 1;
        record.lastAt = now;
        this.outcomeTracker.groupKills.set(info.spawnGroupId, record);
        if (record.count >= size && record.lastAt - record.firstAt <= SWARM_FAST_KILL_MS) {
          this.outcomeTracker.swarmFastKills += 1;
          this.outcomeTracker.groupKills.delete(info.spawnGroupId);
        }
      }
    }
    if (info.definitionId === 'goldschnabel') {
      const active = this.eventSystem?.activeEvent;
      if (active != null && STORM_EVENTS.includes(active)) {
        this.outcomeTracker.goldStormHits += 1;
      }
    }
    this.refreshChallenges();
    if (this.tutorialMachine && !this.tutorialMachine.done && info.destroyed) {
      // Keep guaranteed targets available for the remaining guided steps.
      this.spawner?.spawnSpecific('moorflatterer', 2);
    }
  }

  /** Flags a miss during a live mini-boss fight (clean-fight challenge). */
  private trackMiss(): void {
    if (this.outcomeTracker.bossActive) this.outcomeTracker.bossMissed = true;
    this.refreshChallenges();
  }

  /** Dispatches hit/perfect/rare/combo-milestone sounds for one hit. */
  private playHitSound(info: RoundHitInfo): void {
    const audio = this.audioSystem;
    if (!audio) return;
    if (info.definitionId in TARGET_DEFINITIONS) {
      const def = TARGET_DEFINITIONS[info.definitionId as TargetTypeId];
      audio.play(def.sfxId);
      if (def.spawn.rare) audio.play('sfx:rare');
    } else {
      audio.play('sfx:hit.boss');
    }
    if (info.perfect) audio.play('sfx:perfect');
    const combo = this.hitSystem?.comboCount ?? 0;
    if (combo > 0 && combo % 5 === 0) audio.play('sfx:combo');
  }

  /** Assembles the round outcome from the snapshot and tracker state. */
  private buildOutcome(
    snap: RoundStatsSnapshot,
    score: number,
    isNewRecord: boolean,
  ): RoundOutcome {
    return {
      mode: this.mode.id,
      map: this.map.id,
      durationMs: this.round?.elapsedMs ?? 0,
      score,
      shots: snap.shots,
      hits: snap.hits,
      misses: snap.misses,
      perfects: snap.perfects,
      accuracy: snap.accuracy,
      maxCombo: snap.maxCombo,
      bestNoMissStreak: snap.bestNoMissStreak,
      bestPerfectStreak: snap.bestPerfectStreak,
      typeCounts: snap.typeCounts,
      swarmFastKills: this.outcomeTracker.swarmFastKills,
      bossDefeated: this.outcomeTracker.bossDefeated,
      bossDefeatedNoMiss: this.outcomeTracker.bossDefeatedNoMiss,
      hiddenTriggered: [...this.outcomeTracker.hiddenTriggered],
      chainStationsMax: this.outcomeTracker.chainStationsMax,
      goldStormHits: this.outcomeTracker.goldStormHits,
      rank: rankForScore(score),
      newHighscore: isNewRecord,
    };
  }

  private handleRoundEnd(): void {
    // Tutorial rounds never persist scores, stats or progression.
    if (this.tutorialFlag) {
      this.scene.start(SceneKey.Menu);
      return;
    }
    const save = this.registry.get('save') as SaveService;
    const stats = this.stats.snapshot();
    const score = this.hitSystem?.score ?? 0;
    const previousBest = save.current.stats.bestScore;
    const isNewRecord = score > previousBest;
    const rank = rankForScore(score);
    const outcome = this.buildOutcome(stats, score, isNewRecord);

    save.update((data) => {
      const list = data.highscores[this.mode.id] ?? [];
      list.push({ score, date: new Date().toISOString(), accuracy: stats.accuracy });
      list.sort((a, b) => b.score - a.score);
      data.highscores[this.mode.id] = list.slice(0, 10);
      if (this.dailyKey) {
        data.daily[this.dailyKey] = Math.max(data.daily[this.dailyKey] ?? 0, score);
      }
      this.progressionEvents = applyRoundResult(data, outcome);
    });

    this.scene.start(SceneKey.Results, {
      stats,
      score,
      rank,
      previousBest,
      isNewRecord,
      mode: this.mode.id,
      map: this.map.id,
    });
  }

  private cleanup(): void {
    this.events.off(MiniBossEvents.Started, this.onBossStarted, this);
    this.events.off(MiniBossEvents.Defeated, this.onBossDefeated, this);
    this.events.off(MiniBossEvents.Escaped, this.onBossEscaped, this);
    this.weaponSystem?.dispose();
    this.weaponSystem = null;
    this.spawner?.dispose();
    this.spawner = null;
    this.hitSystem?.dispose();
    this.hitSystem = null;
    this.round?.dispose();
    this.round = null;
    this.environment?.dispose();
    this.environment = null;
    this.eventSystem?.dispose();
    this.eventSystem = null;
    this.miniBossSystem?.dispose();
    this.miniBossSystem = null;
    this.audioSystem?.dispose();
    this.audioSystem = null;
    this.mapRenderer?.dispose();
    this.mapRenderer = null;
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('keydown', this.onWindowKeyDown);
    this.game.canvas.removeEventListener('contextmenu', this.suppressContextMenu);
    this.game.canvas.style.cursor = '';
    this.input.removeAllListeners();
    // Never call events.removeAllListeners() here: Phaser's ScenePlugin listens
    // for the START event on this emitter to restart scene plugins (cameras and
    // friends). Removing it permanently would leave a restarted scene without a
    // main camera. Every other listener is removed by its owner (system dispose,
    // plugin shutdown); only our own round-end hook needs an explicit off.
    this.events.off(RoundEvents.Ended, this.handleRoundEnd, this);
  }
}