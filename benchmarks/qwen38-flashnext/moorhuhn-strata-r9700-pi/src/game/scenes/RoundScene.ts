/** The playable round: renders the world, feeds input to the RoundController. */

import Phaser from 'phaser';
import { MAPS } from '../../config/maps';
import { VIEW, WEAPON } from '../../config/balance';
import { TARGETS } from '../../config/targets';
import { MINI_BOSSES, type MiniBossDef } from '../../config/minibosses';
import type { MapId } from '../../core/types';
import { Rng } from '../../core/rng';
import { clamp } from '../../core/math';
import { createArtPalette } from '../../art/palette';
import { mapGroundKey, mapSkyKey } from '../../art/mapFactory';
import { WEAPON_SKINS, crosshairById } from '../../config/cosmetics';
import { formationOffsets } from '../../paths/pathGenerator';
import type { SpawnOrder } from '../../systems/spawnDirector';
import type { GameContext, RoundLaunchOptions } from '../gameContext';
import type { SfxName } from '../../audio/AudioDirector';
import { makeSession } from '../gameContext';
import {
  RoundController,
  type BossHitData,
  type EnvHitData,
  type HitQuery,
  type HudSnapshot,
  type RoundHost,
  type RoundOutcome,
  type RoundSetup,
  type TargetHitData,
} from '../round/RoundController';
import { Target } from '../entities/Target';
import { EnvProp } from '../entities/EnvProp';
import { MiniBoss } from '../entities/MiniBoss';
import { Effects } from '../entities/Effects';
import { Weather } from '../../game/entities/Weather';
import { Crosshair } from '../entities/Crosshair';
import type { WeaponSkinDef } from '../../config/cosmetics';

interface ManagedTarget {
  entity: Target;
  order: SpawnOrder;
}

export class RoundScene extends Phaser.Scene {
  private targets: ManagedTarget[] = [];
  private props: EnvProp[] = [];
  private boss: MiniBoss | null = null;
  private fx!: Effects;
  private weather!: Weather;
  private crosshair!: Crosshair;
  private controller: RoundController | null = null;
  private rng!: Rng;
  private nextTargetId = 1;
  private hitstopMs = 0;
  private paused = false;
  private aimHistory: { x: number; y: number; t: number }[] = [];
  private lastOutcome: RoundOutcome | null = null;
  private fpsText: Phaser.GameObjects.Text | null = null;
  private weaponSkin: WeaponSkinDef | null = null;
  private backdrop: { clouds: Phaser.GameObjects.TileSprite; hills: Phaser.GameObjects.TileSprite } | null = null;
  private elapsed = 0;
  private setup!: RoundSetup;
  private padAim = { x: VIEW.width / 2, y: VIEW.height / 2, active: false };
  private padFireHeld = false;

  constructor(private ctx: GameContext) {
    super('round');
  }

  create(data: { setup?: RoundSetup } = {}): void {
    const setup =
      data.setup ??
      {
        mode: this.ctx.session.mode,
        map: this.ctx.session.map,
        seed: this.ctx.session.seed,
        quality: this.ctx.settings.quality,
      };
    this.setup = setup;
    const mapId: MapId = setup.map;
    const map = MAPS[mapId];
    const palette = createArtPalette(this.ctx.settings.colorblind);
    this.rng = new Rng(setup.seed * 2246822519);
    this.elapsed = 0;
    this.lastOutcome = null;
    this.paused = false;
    this.hitstopMs = 0;
    this.targets = [];
    this.props = [];
    this.boss = null;

    this.cameras.main.setBackgroundColor(map.sky.stops[0].color);

    // ---- backdrop -----------------------------------------------------------
    const sky = this.add.image(0, 0, mapSkyKey(map)).setOrigin(0, 0).setDepth(0);
    sky.setDisplaySize(VIEW.width, VIEW.height);
    const clouds = this.add
      .tileSprite(0, VIEW.height * 0.05, VIEW.width, 340, `tex.clouds.${mapId}`)
      .setOrigin(0, 0)
      .setDepth(1)
      .setAlpha(0.9);
    const hills = this.add
      .tileSprite(0, VIEW.height - 340, VIEW.width, 340, `tex.hills.${mapId}`)
      .setOrigin(0, 0)
      .setDepth(2);
    if (map.water.enabled) {
      this.add
        .tileSprite(0, VIEW.height - 132, VIEW.width, 132, `tex.water.${mapId}`)
        .setOrigin(0, 0)
        .setDepth(5)
        .setAlpha(1);
    }
    const ground = this.add.image(0, VIEW.height - 130, mapGroundKey(map)).setOrigin(0, 1).setDepth(4);
    ground.setDisplaySize(VIEW.width, 340);

    this.fx = new Effects(this, setup.quality, this.rng);
    for (const s of map.scenery) {
      this.props.push(new EnvProp(this, { id: s.id, x: s.x, y: s.y, depth: s.depth, flip: s.flip }, this.fx, setup.seed));
    }

    this.weather = new Weather(this, map, palette, setup.quality, setup.seed);
    this.ctx.audio.setAmbientForMap(map.ambientBeds, map.weather.rain !== 'none');
    this.crosshair = new Crosshair(
      this,
      {
        shape: crosshairById(this.ctx.settings.crosshairStyle).shape,
        color: this.ctx.settings.crosshairColor,
        palette,
        showAmmoPips: true,
      },
      VIEW.width / 2,
      VIEW.height / 2,
    );
    this.weaponSkin =
      WEAPON_SKINS.find((w) => w.id === this.ctx.save.state.progress.equippedWeaponSkin) ?? WEAPON_SKINS[0] ?? null;

    if (this.ctx.settings.showFps) {
      this.fpsText = this.add
        .text(VIEW.width - 12, 12, '', { fontFamily: 'monospace', fontSize: '16px', color: '#9fffb0' })
        .setOrigin(1, 0)
        .setDepth(300);
    }

    // parallax: the backdrop slides slightly against the reticle
    this.backdrop = { clouds, hills };

    // ---- controller ---------------------------------------------------------
    this.controller = new RoundController(setup, this.host(), this.ctx.save, this.ctx.i18n);
    this.controller.start();
    this.installDebugHook();

    // ---- input --------------------------------------------------------------
    this.input.setDefaultCursor('none');
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.crosshair.setTarget(p.worldX, p.worldY);
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.ctx.audio.unlock();
      if (p.leftButtonDown()) this.fireAt(p.worldX, p.worldY);
    });
    this.input.mouse?.disableContextMenu();

    this.input.keyboard?.on('keydown-R', () => this.controller?.reload());
    this.input.keyboard?.on('keydown-SPACE', () => this.fireAt(this.crosshair.worldX, this.crosshair.worldY));
    this.input.keyboard?.on('keydown-P', () => this.togglePause());
    this.input.keyboard?.on('keydown-ESC', () => this.togglePause());

    if (this.ctx.settings.gamepadEnabled) this.setupGamepad();

    this.game.events.on('mmf-resume', this.onExternalResume, this);
    this.events.once('shutdown', () => {
      this.game.events.off('mmf-resume', this.onExternalResume, this);
      this.cleanup();
    });
  }

  private onExternalResume(): void {
    if (this.paused) this.togglePause();
  }

  // ---------------------------------------------------------------------------
  // host implementation for the rules engine
  // ---------------------------------------------------------------------------

  private host(): RoundHost {
    return {
      spawn: (order: SpawnOrder) => {
        this.spawnFrom(order);
      },
      queryHit: (x: number, y: number): HitQuery => {
        if (this.boss && this.boss.alive) {
          const hit = this.boss.hit(x, y);
          if (hit) {
            const data: BossHitData = {
              bossId: this.boss.def.id,
              x,
              y,
              distanceRatio: hit.distanceRatio,
              weakSpot: hit.weakSpot,
              armourBlocked: hit.armourBlocked,
              apply: (_damage: number) => {
                const res = this.boss?.hit(x, y);
                return {
                  killed: res?.killed ?? false,
                  phaseChanged: res?.phaseChanged ?? false,
                  newPhase: this.boss?.phaseNumber ?? 0,
                };
              },
            };
            return { type: 'boss', data };
          }
        }
        let best: Target | null = null;
        let bestDist = Infinity;
        for (const managed of this.targets) {
          const hit = managed.entity.testHit(x, y);
          if (!hit) continue;
          const d = managed.entity.distanceFrom(x, y);
          if (d < bestDist) {
            bestDist = d;
            best = managed.entity;
          }
        }
        if (best) {
          const entity = best;
          const probe = entity.testHit(x, y);
          if (probe) {
            const data: TargetHitData = {
              kind: probe.kind,
              x,
              y,
              distanceRatio: probe.distanceRatio,
              perfect: probe.perfect,
              speed: probe.speed,
              depth: probe.depth,
              scale: probe.scale,
              decoy: probe.decoy,
              hiddenInFog: probe.hiddenInFog,
              armourPlates: entity.remainingHp - 1,
              apply: (damage: number) => {
                const res = entity.applyDamage(probe, damage);
                if (res.killed) this.fx.ring(entity.x, entity.y, '#ffffff', 0.35, 220);
                return { killed: res.killed, armourBroken: res.armourBroken };
              },
            };
            return { type: 'target', data };
          }
        }
        for (const prop of this.props) {
          const hit = prop.testHit(x, y);
          if (!hit) continue;
          const entity = prop;
          const data: EnvHitData = {
            envId: entity.def.id,
            x,
            y,
            triggered: hit.triggered,
            activate: () => {
              entity.hit();
              this.ctx.audio.play(envSound(entity.def.sound));
            },
          };
          return { type: 'env', data };
        }
        return { type: 'none' };
      },
      activeTargetCounts: (): Record<string, number> => {
        const counts: Record<string, number> = {};
        for (const managed of this.targets) {
          if (!managed.entity.alive) continue;
          counts[managed.entity.def.id] = (counts[managed.entity.def.id] ?? 0) + 1;
        }
        return counts;
      },
      activeTargetTotal: (): number => {
        return this.targets.filter((t) => t.entity.alive).length;
      },
      onShot: (x: number, y: number): void => {
        this.crosshair.onShot();
        this.fx.muzzle(x, y);
        this.fx.ring(x, y, '#ffe9a8', 0.22, 140);
        this.shake(WEAPON.screenshakePixels * 0.35, 60);
        this.ctx.audio.play('shot', { pan: pan(x) });
        if (this.weaponSkin) this.flashWeapon(this.weaponSkin.accent);
      },
      onMiss: (x: number, y: number): void => {
        this.fx.ring(x, y, '#8d95a3', 0.5, 260);
        for (const managed of this.targets) managed.entity.flee(x, y);
      },
      popup: (x: number, y: number, text: string, color: string, size?: number): void => {
        this.fx.scorePopup(x, y, text, color, size);
      },
      announce: (titleKey: string, subKey: string | null, accent: string, icon: string, ms?: number): void => {
        this.ctx.ui.announce(titleKey, subKey, accent, icon, ms);
      },
      narration: (textKey: string, params?: Record<string, string | number>): void => {
        this.ctx.ui.narration(textKey, params);
      },
      sfx: (name, opts) => {
        this.ctx.audio.play(name, opts);
      },
      shake: (px: number, ms: number): void => {
        this.shake(px, ms);
      },
      hitstop: (ms: number): void => {
        if (this.ctx.settings.reducedMotion) return;
        this.hitstopMs = Math.max(this.hitstopMs, ms);
      },
      flash: (color: string, alpha: number): void => {
        if (this.ctx.settings.reducedFlash) return;
        this.weather.screenFlash(color, alpha);
      },
      setWeather: (mod): void => {
        this.weather.setModifier(mod);
        if (mod.rain) this.weather.setRain(mod.rain);
      },
      highlightEnv: (envId: string, color: string): void => {
        this.props.find((p) => p.def.id === envId)?.flashHighlight(color);
      },
      revealEnv: (envId: string): void => {
        this.props.find((p) => p.def.id === envId)?.reveal();
      },
      activateEnv: (envId: string): EnvHitData | null => {
        const prop = this.props.find((p) => p.def.id === envId);
        if (!prop) return null;
        const info = prop.hit();
        this.fx.puff(prop.x, prop.y, 'smoke', 0.7);
        this.ctx.audio.play(envSound(prop.def.sound), { pan: pan(prop.x) });
        return {
          envId: prop.def.id,
          x: prop.x,
          y: prop.y,
          triggered: info.triggered,
          activate: () => undefined,
        };
      },
      bossAlive: () => {
        if (!this.boss || !this.boss.alive) return null;
        return {
          id: this.boss.def.id,
          nameKey: this.boss.def.nameKey,
          health: this.boss.healthRatio,
          phase: this.boss.phaseNumber,
          accent: this.boss.def.accentColor,
        };
      },
      summonBoss: (bossId: MiniBossDef['id']) => {
        const def = MINI_BOSSES.find((b) => b.id === bossId);
        if (!def) return;
        this.boss = new MiniBoss(this, def, this.fx, this.setup.seed, (req) => {
          this.controller?.requestEscort(req.kind, req.count);
        });
      },
      addTime: (): void => {
        /* time bonus is owned by the controller's clock */
      },
      setTimescale: (): void => {
        /* handled inside the controller */
      },
      music: (intensity, track): void => {
        this.ctx.audio.setIntensity(intensity);
        this.ctx.audio.startMusic(track);
      },
      hud: (snapshot: HudSnapshot): void => {
        this.ctx.ui.hud(snapshot);
      },
    };
  }

  // ---------------------------------------------------------------------------
  // spawning
  // ---------------------------------------------------------------------------

  private spawnFrom(order: SpawnOrder): void {
    const def = TARGETS[order.targetId];
    if (!def) return;
    const size = Math.max(1, order.formationSize);
    const offsets = size > 1 ? formationOffsets(size, this.rng, 112) : [{ dx: 0, dy: 0 }];
    for (let i = 0; i < size; i++) {
      const offset = offsets[i] ?? { dx: 0, dy: 0 };
      const entity = new Target(
        this,
        {
          def,
          spec: order.path,
          formationOffset: { dx: offset.dx, dy: offset.dy },
          seed: this.rng.int(0, 1e9) + i,
        },
        this.fx,
        this.nextTargetId++,
      );
      this.targets.push({ entity, order });
    }
  }

  // ---------------------------------------------------------------------------
  // input helpers
  // ---------------------------------------------------------------------------

  private fireAt(x: number, y: number): void {
    if (!this.controller || this.paused) return;
    this.crosshair.setTarget(x, y);
    const speed = this.aimSpeed();
    this.controller.shoot(x, y, speed);
    this.crosshair.onHit(false);
  }

  private aimSpeed(): number {
    const now = this.time.now;
    const x = this.crosshair.worldX;
    const y = this.crosshair.worldY;
    this.aimHistory.push({ x, y, t: now });
    const cutoff = now - 160;
    this.aimHistory = this.aimHistory.filter((s) => s.t >= cutoff);
    if (this.aimHistory.length < 2) return 0;
    const first = this.aimHistory[0];
    const last = this.aimHistory[this.aimHistory.length - 1];
    const dt = Math.max(16, last.t - first.t) / 1000;
    return Math.hypot(last.x - first.x, last.y - first.y) / dt;
  }

  private shake(px: number, ms: number): void {
    const strength = this.ctx.settings.screenShake;
    if (strength <= 0 || this.ctx.settings.reducedMotion) return;
    this.cameras.main.shake(ms, (px / VIEW.height) * strength * 0.02);
  }

  private flashWeapon(color: string): void {
    this.cameras.main.flash(90, 12, 10, 6);
    void color;
  }

  private togglePause(): void {
    if (!this.controller) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.controller.pause();
      this.ctx.audio.suspend();
      this.ctx.ui.paused(true);
    } else {
      this.controller.resume();
      this.ctx.audio.resume();
      this.ctx.ui.paused(false);
    }
  }

  requestResume(): void {
    if (this.paused) this.togglePause();
  }

  quitRound(): void {
    if (!this.controller) return;
    const outcome = this.controller.endRound('quit');
    this.finishRound(outcome);
  }

  private setupGamepad(): void {
    const plugin = this.input.gamepad as unknown as { once?: (ev: string, fn: (pad: unknown) => void) => void } | null;
    if (!plugin?.once) return;
    plugin.once('connected', (pad: unknown) => {
      this.padAim = { x: VIEW.width / 2, y: VIEW.height / 2, active: true };
      const emitter = pad as { on?: (ev: string, fn: (b: { index: number }) => void) => void };
      emitter.on?.('down', (button) => {
        if (button.index === 0) this.fireAt(this.padAim.x, this.padAim.y);
        if (button.index === 2) this.controller?.reload();
        if (button.index === 9) this.togglePause();
      });
    });
  }

  private pollGamepad(): void {
    const plugin = this.input.gamepad as unknown as { gamepads?: unknown[] } | null;
    if (!plugin?.gamepads) return;
    const pad = plugin.gamepads[0];
    if (!pad) return;
    const axes = (pad as unknown as { axes?: { x: number; y: number }[] }).axes;
    if (axes && axes.length >= 2) {
      const ax = Math.abs(axes[0].x) > 0.12 ? axes[0].x : 0;
      const ay = Math.abs(axes[0].y) > 0.12 ? axes[0].y : 0;
      if (ax !== 0 || ay !== 0) {
        this.padAim.x = clamp(this.padAim.x + ax * 14, 0, VIEW.width);
        this.padAim.y = clamp(this.padAim.y + ay * 14, 0, VIEW.height);
        this.crosshair.setTarget(this.padAim.x, this.padAim.y);
      }
    }
    const buttons = (pad as unknown as { buttons?: { value: number; pressed: boolean }[] }).buttons;
    if (buttons && buttons[7]?.pressed && !this.padFireHeld) {
      this.padFireHeld = true;
      this.fireAt(this.crosshair.worldX, this.crosshair.worldY);
    }
    if (buttons && !buttons[7]?.pressed) this.padFireHeld = false;
  }

  // ---------------------------------------------------------------------------
  // frame
  // ---------------------------------------------------------------------------

  override update(_time: number, delta: number): void {
    if (!this.controller) return;
    const dt = Math.min(delta, 50);
    this.elapsed += dt;

    if (this.paused) return;

    if (this.hitstopMs > 0) {
      this.hitstopMs -= dt;
      this.crosshair.update(dt, this.controllerWeaponView());
      return;
    }

    if (this.ctx.settings.gamepadEnabled) this.pollGamepad();

    this.controller.update(dt);

    const ctx = { windX: this.weather.windX, fogDensity: this.weather.fogDensity, timeSec: this.elapsed / 1000 };
    for (const managed of this.targets) managed.entity.update(dt, ctx);
    this.targets = this.targets.filter((managed) => managed.entity.state !== 'gone');

    for (const prop of this.props) prop.update(dt, this.weather.windX);
    this.weather.update(dt);

    if (this.boss) {
      if (this.boss.alive || this.boss.isDying) {
        this.boss.update(dt, this.crosshair.worldX, this.crosshair.worldY);
      } else if (this.boss.gone) {
        this.boss = null;
      }
    }

    this.crosshair.update(dt, this.controllerWeaponView());

    if (this.backdrop) {
      const px = this.crosshair.worldX / VIEW.width - 0.5;
      const py = this.crosshair.worldY / VIEW.height - 0.5;
      const factor = this.ctx.settings.reducedMotion ? 0.25 : 1;
      this.backdrop.clouds.x = -px * 26 * factor;
      this.backdrop.clouds.y = VIEW.height * 0.05 - py * 12 * factor;
      this.backdrop.hills.x = -px * 12 * factor;
      this.backdrop.hills.y = VIEW.height - 340 - py * 5 * factor;
    }

    if (this.fpsText) this.fpsText.setText(`${Math.round(this.game.loop.actualFps)} fps · ${this.targets.length} targets`);
  }

  private controllerWeaponView(): {
    reloading: boolean;
    reloadProgress: number;
    magazineSize: number;
    ammo: number;
  } {
    const snap = this.ctx.ui.lastHud();
    return {
      reloading: snap.reloading,
      reloadProgress: snap.reloadProgress,
      magazineSize: snap.magazine,
      ammo: snap.ammo,
    };
  }

  private finishRound(outcome: RoundOutcome): void {
    if (this.lastOutcome) return;
    this.lastOutcome = outcome;
    this.input.setDefaultCursor('default');
    this.ctx.ui.roundEnded(outcome);
  }

  /** public entry used by the UI to end the round (quit / restart) */
  forceEnd(): void {
    if (!this.controller) return;
    this.finishRound(this.controller.endRound('quit'));
  }

  currentOutcome(): RoundOutcome | null {
    return this.lastOutcome;
  }

  launchNext(opts: RoundLaunchOptions): void {
    const session = makeSession(opts, this.ctx.save);
    this.ctx.session.mode = session.mode;
    this.ctx.session.map = session.map;
    this.ctx.session.seed = session.seed;
    this.ctx.session.seedLabel = session.seedLabel;
    this.ctx.session.daily = session.daily;
    this.cleanup();
    this.scene.restart({
      setup: {
        mode: session.mode,
        map: session.map,
        seed: session.seed,
        quality: this.ctx.settings.quality,
      } satisfies RoundSetup,
    });
  }

  private installDebugHook(): void {
    // developer-only inspection surface; never present in a production build
    if (!import.meta.env.DEV) return;
    const hook: RoundDebug = {
      state: () => ({
        controller: this.controller?.currentState ?? 'none',
        score: this.controller?.currentScore ?? 0,
        timeLeft: this.controller?.remainingSeconds ?? 0,
        ammo: this.ctx.ui.lastHud().ammo,
        reloading: this.ctx.ui.lastHud().reloading,
        combo: this.ctx.ui.lastHud().combo,
        multiplier: this.ctx.ui.lastHud().multiplier,
        targets: this.targets.filter((managed) => managed.entity.alive).length,
        props: this.props.length,
        boss: this.boss
          ? {
              id: this.boss.def.id,
              hp: this.boss.healthRatio,
              phase: this.boss.phaseNumber,
              x: this.boss.x,
              y: this.boss.y,
              r: this.boss.worldRadius,
            }
          : null,
        events: (() => {
          const snapshot = this.ctx.ui.lastHud();
          return snapshot.event ? [snapshot.event.nameKey] : [];
        })(),
        fps: Math.round(this.game.loop.actualFps),
      }),
      shoot: (x: number, y: number) => this.fireAt(x, y),
      session: () => ({
        mode: this.ctx.session.mode,
        map: this.ctx.session.map,
        seedLabel: this.ctx.session.seedLabel,
        setupMode: this.setup?.mode ?? null,
        ctrlMode: this.controller?.mode?.id ?? null,
        metricsTimeSec: this.controller?.metrics?.timeSec ?? null,
        elapsed: this.controller?.elapsedSeconds ?? null,
      }),
      targets: () =>
        this.targets
          .filter((managed) => managed.entity.alive)
          .map((managed) => ({
            id: managed.entity.def.id,
            x: managed.entity.x,
            y: managed.entity.y,
            r: managed.entity.worldRadius,
          })),
      props: () =>
        this.props.map((prop) => ({
          id: prop.def.id,
          x: prop.x,
          y: prop.y,
          r: prop.worldRadius,
          hidden: prop.isHidden,
        })),
      screen: (x: number, y: number) => {
        const rect = this.game.canvas.getBoundingClientRect();
        return {
          x: Math.round(rect.left + (x / VIEW.width) * rect.width),
          y: Math.round(rect.top + (y / VIEW.height) * rect.height),
        };
      },
      reload: () => this.controller?.reload(),
      pause: () => this.togglePause(),
      end: () => this.forceEnd(),
      metrics: () => {
        const m = this.controller?.metrics;
        if (!m) return null;
        return {
          score: m.score,
          shots: m.shots,
          hits: m.hits,
          misses: m.misses,
          perfectHits: m.perfectHits,
          envHits: m.envHits,
          chainsCompleted: m.chainsCompleted,
          chainStationsMax: m.chainStationsMax,
          bossKills: m.bossKills,
          eventsSeen: m.eventsSeen,
          secretsFound: m.secretsFound,
          trickshots: m.trickshots,
          maxCombo: m.maxCombo,
        };
      },
      spawnBoss: (index = 0) => {
        const def = MINI_BOSSES[Math.min(Math.max(0, index), MINI_BOSSES.length - 1)];
        if (def && !this.boss) this.host().summonBoss(def.id);
        return def ? def.id : null;
      },
    };
    (window as unknown as { __mmf?: RoundDebug }).__mmf = hook;
  }

  debugControllerState(): string {
    return this.controller?.currentState ?? 'none';
  }
  debugScore(): number {
    return this.controller?.currentScore ?? 0;
  }
  debugTimeLeft(): number {
    return this.controller?.remainingSeconds ?? 0;
  }
  debugAmmo(): number {
    return this.ctx.ui.lastHud().ammo;
  }
  debugReloading(): boolean {
    return this.ctx.ui.lastHud().reloading;
  }
  debugCombo(): number {
    return this.ctx.ui.lastHud().combo;
  }
  debugMultiplier(): number {
    return this.ctx.ui.lastHud().multiplier;
  }
  debugEvents(): string[] {
    const snapshot = this.ctx.ui.lastHud();
    return snapshot.event ? [snapshot.event.nameKey] : [];
  }
  debugShoot(x: number, y: number): void {
    this.fireAt(x, y);
  }
  debugPause(): void {
    this.togglePause();
  }

  private cleanup(): void {
    for (const managed of this.targets) managed.entity.destroy();
    this.targets = [];
    for (const prop of this.props) prop.destroy();
    this.props = [];
    this.boss?.destroy();
    this.boss = null;
    this.weather?.destroy();
    this.crosshair?.destroy();
    this.events.off('prefilterstep');
    this.ctx.audio.stopAmbient();
    delete (window as unknown as { __mmf?: RoundDebug }).__mmf;
  }
}

/** machine-readable state for automated end-to-end testing */
export interface RoundDebug {
  state: () => {
    controller: string;
    score: number;
    timeLeft: number;
    ammo: number;
    reloading: boolean;
    combo: number;
    multiplier: number;
    targets: number;
    props: number;
    boss: { id: string; hp: number; phase: number; x: number; y: number; r: number } | null;
    events: string[];
    fps: number;
  };
  shoot: (x: number, y: number) => void;
  session: () => Record<string, unknown>;
  metrics: () => Record<string, number | string[]> | null;
  spawnBoss: (index?: number) => string | null;
  reload: () => void;
  pause: () => void;
  end: () => void;
  targets: () => { id: string; x: number; y: number; r: number }[];
  props: () => { id: string; x: number; y: number; r: number; hidden: boolean }[];
  screen: (x: number, y: number) => { x: number; y: number };
}

function pan(x: number): number {
  return clamp((x / VIEW.width) * 2 - 1, -1, 1);
}

const ENV_SOUND_MAP: Record<string, SfxName> = {
  bell: 'gold',
  chime: 'gold',
  splash: 'splash',
  explode: 'explode',
  wood: 'hit',
  thud: 'hit',
  glass: 'hitArmour',
  metal: 'hitArmour',
  whoosh: 'event',
  rustle: 'swarm',
  hoot: 'ghost',
  croak: 'swarm',
};

function envSound(sound: string): SfxName {
  return ENV_SOUND_MAP[sound] ?? 'hit';
}
