import Phaser from 'phaser';
import type {
  ChainConfig,
  ChainStep,
  EventConfig,
  MapConfig,
  PropConfig,
  Settings,
  TargetKind,
} from '../config/types';
import { WORLD } from '../config/balance';
import type { AudioManager } from '../core/audio';
import type { ParticleManager } from './particles';
import { PROP_SIZES } from './artCore';

export interface MapStageHooks {
  onPropPoints: (points: number, x: number, y: number, labelKey: string, color?: number) => void;
  onTimeBonus: (seconds: number, x: number, y: number) => void;
  onMultiplier: (mult: number, duration: number, x: number, y: number) => void;
  onSlow: (duration: number) => void;
  onSpawnKind: (kind: TargetKind, count: number, x: number, y: number) => void;
  onSpawnRandom: (x: number, y: number, sourceType: string) => void;
  onEvent: (eventId: EventConfig['id'], x: number, y: number) => void;
  onChainTriggered: (chain: ChainConfig, x: number, y: number) => void;
  onChainStep: (chain: ChainConfig, step: ChainStep, x: number, y: number) => void;
  onChainComplete: (chain: ChainConfig) => void;
  onHiddenFound: (prop: PropConfig) => void;
  onPropHit: (prop: PropConfig, x: number, y: number) => void;
  onBanner: (textKey: string, tone?: string) => void;
  onLightning: () => void;
  onPropQuip: (prop: PropConfig) => void;
}

interface PropRuntime {
  config: PropConfig;
  sprite: Phaser.GameObjects.Image;
  blades?: Phaser.GameObjects.Image;
  cooldown: number;
  usedUp: boolean;
  foundHidden: boolean;
  baseX: number;
  baseY: number;
  baseAlpha: number;
  boost: number;
}

interface ChainRuntime {
  config: ChainConfig;
  elapsed: number;
  nextStep: number;
  x: number;
  y: number;
}

interface FogBand {
  sprite: Phaser.GameObjects.Image;
  baseX: number;
  speed: number;
  baseAlpha: number;
  phase: number;
  y: number;
  amplitude: number;
}

interface Mote {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  phase: number;
  baseX: number;
  baseY: number;
  rangeX: number;
  rangeY: number;
  baseAlpha: number;
  speed: number;
}

export class MapStage {
  private scene: Phaser.Scene;
  private map: MapConfig;
  private audio: AudioManager;
  private particles: ParticleManager;
  private hooks: MapStageHooks;
  private settings: () => Settings;
  private layers: Phaser.GameObjects.Image[] = [];
  private veg: Array<{
    sprite: Phaser.GameObjects.Image;
    phase: number;
    amp: number;
    baseRot: number;
  }> = [];
  private fogBands: FogBand[] = [];
  private motes: Mote[] = [];
  private props: PropRuntime[] = [];
  private chains: ChainRuntime[] = [];
  private rainPool: Phaser.GameObjects.Image[] = [];
  private windPool: Phaser.GameObjects.Image[] = [];
  private fogOverlay: Phaser.GameObjects.Image | null = null;
  private lightningBolt: Phaser.GameObjects.Image | null = null;
  private weather = { rain: false, windX: 0, fog: 0 };
  private weatherBlend = { rain: 0, wind: 0, fog: 0 };
  private lightningTimer = 2;
  private ambientSoundTimer = 6;
  private time = 0;
  private destroyed = false;
  private chainCooldown = new Map<string, number>();

  constructor(
    scene: Phaser.Scene,
    map: MapConfig,
    audio: AudioManager,
    particles: ParticleManager,
    hooks: MapStageHooks,
    settings: () => Settings
  ) {
    this.scene = scene;
    this.map = map;
    this.audio = audio;
    this.particles = particles;
    this.hooks = hooks;
    this.settings = settings;
    this.buildLayers();
    this.buildVegetation();
    this.buildFogAndMotes();
    this.buildProps();
    this.buildWeather();
  }

  private quality(): Settings['quality'] {
    return this.settings().quality;
  }

  private density(): number {
    const q = this.quality();
    const base = q === 'low' ? 0.55 : q === 'medium' ? 0.8 : 1;
    return base * Math.max(0.15, this.settings().particleDensity);
  }

  private pCount(base: number): number {
    return Math.max(1, Math.round(base * this.density()));
  }

  private buildLayers(): void {
    const id = this.map.id;
    const defs: Array<[string, number, number]> = [
      [`map_${id}_sky`, 0, 6],
      [`map_${id}_far`, 1, 14],
      [`map_${id}_mid`, 2, 22],
      [`map_${id}_near`, 3, 30],
      [`map_${id}_fg`, 16, 38],
    ];
    for (const [key, depth, parallax] of defs) {
      if (!this.scene.textures.exists(key)) continue;
      const img = this.scene.add.image(WORLD.centerX, WORLD.centerY, key).setDepth(depth);
      img.setDisplaySize(1440, 810);
      img.setData('parallax', parallax);
      img.setScrollFactor(0);
      this.layers.push(img);
    }
  }

  private buildVegetation(): void {
    const id = this.map.id;
    const reduced = this.settings().reducedMotion;
    const reedKey = `veg_reed_${id}`;
    const grassKey = `veg_grass_${id}`;
    const glowKey = `veg_glow_${id}`;
    const placements: Array<[string, number, number, number, number, number]> = [
      [reedKey, 80, 712, 0.95, 4, 1],
      [reedKey, 190, 720, 1.1, 4, -1],
      [reedKey, 1100, 718, 1.05, 4, 1],
      [reedKey, 1215, 710, 0.9, 4, -1],
      [reedKey, 360, 726, 0.7, 4, 1],
      [reedKey, 890, 724, 0.78, 4, -1],
      [grassKey, 150, 735, 1.0, 4, 1],
      [grassKey, 520, 738, 0.9, 4, -1],
      [grassKey, 760, 736, 0.85, 4, 1],
      [grassKey, 1040, 734, 1.0, 4, -1],
      [grassKey, 1240, 738, 0.9, 4, 1],
      [grassKey, 300, 738, 0.75, 4, -1],
      [reedKey, 42, 724, 1.15, 15, 1],
      [reedKey, 1245, 728, 1.2, 15, -1],
      [grassKey, 70, 740, 1.1, 15, 1],
      [grassKey, 1200, 742, 1.1, 15, -1],
    ];
    if (this.map.ambient === 'night' || this.map.ambient === 'dusk' || this.map.ambient === 'fog') {
      placements.push(
        [glowKey, 250, 650, 0.8, 4, 1],
        [glowKey, 1010, 648, 0.75, 4, -1],
        [glowKey, 630, 700, 0.62, 4, 1]
      );
    }
    let index = 0;
    for (const [key, x, y, scale, depth, dir] of placements) {
      if (!this.scene.textures.exists(key)) continue;
      const img = this.scene.add
        .image(x, y, key)
        .setOrigin(0.5, 1)
        .setDepth(depth)
        .setScale(scale * (dir > 0 ? 1 : -1), scale);
      img.setAlpha(depth === 15 ? 0.92 : 0.9);
      this.veg.push({
        sprite: img,
        phase: index * 0.73,
        amp: reduced ? 0.012 : 0.045,
        baseRot: 0,
      });
      index += 1;
    }
  }

  private buildFogAndMotes(): void {
    const p = this.map.palette;
    const q = this.quality();
    const fogCount = q === 'low' ? 3 : q === 'medium' ? 4 : 6;
    const fogKey = 'fx_fog';
    if (this.scene.textures.exists(fogKey)) {
      for (let i = 0; i < fogCount; i++) {
        const sprite = this.scene.add.image(180 + i * 190, 430 + (i % 3) * 90, fogKey).setDepth(8);
        sprite.setDisplaySize(1150 + i * 180, 360 + (i % 2) * 90);
        sprite.setTint(p.fog).setAlpha(0.14);
        const band: FogBand = {
          sprite,
          baseX: sprite.x,
          speed: 6 + (i % 3) * 4,
          baseAlpha: this.map.ambient === 'fog' ? 0.2 : 0.12,
          phase: i * 1.7,
          y: sprite.y,
          amplitude: 8 + i * 3,
        };
        this.fogBands.push(band);
      }
      // event overlay covers playfield softly
      this.fogOverlay = this.scene.add.image(WORLD.centerX, WORLD.centerY, fogKey).setDepth(11);
      this.fogOverlay.setDisplaySize(1900, 1050).setTint(p.fog).setAlpha(0);
    }

    const moteCount = q === 'low' ? 8 : q === 'medium' ? 14 : 22;
    const glowKey = 'fx_glow';
    const leafKey = 'fx_leaf';
    const isNight = this.map.ambient === 'night' || this.map.ambient === 'dusk';
    for (let i = 0; i < moteCount; i++) {
      const useLeaf = this.map.id === 'daemmerwald' && i % 3 === 0;
      const key = useLeaf && this.scene.textures.exists(leafKey) ? leafKey : glowKey;
      if (!this.scene.textures.exists(key)) continue;
      const sprite = this.scene.add.image(0, 0, key).setDepth(6);
      const x = 60 + ((i * 137) % 1100);
      const y = 150 + ((i * 71) % 430);
      sprite.setPosition(x, y);
      sprite.setTint(useLeaf ? 0xb7a06b : this.map.palette.accent);
      sprite.setScale(isNight ? 0.25 + (i % 3) * 0.12 : 0.22);
      sprite.setAlpha(0.2);
      if (!useLeaf) sprite.setBlendMode(Phaser.BlendModes.ADD);
      this.motes.push({
        sprite,
        vx: 0,
        vy: 0,
        phase: i * 0.9,
        baseX: x,
        baseY: y,
        rangeX: useLeaf ? 120 : 50 + (i % 4) * 22,
        rangeY: useLeaf ? 80 : 24 + (i % 3) * 12,
        baseAlpha: isNight ? 0.42 : 0.18,
        speed: useLeaf ? 0.4 : 0.25 + (i % 3) * 0.08,
      });
    }
  }

  private buildProps(): void {
    for (const cfg of this.map.props) {
      const key = `prop_${cfg.type}`;
      if (!this.scene.textures.exists(key)) continue;
      const size = PROP_SIZES[cfg.type] ?? [160, 160];
      const tall = size[1] > 200;
      const scale = cfg.scale * (tall ? 0.82 : 0.9);
      const sprite = this.scene.add.image(cfg.x, cfg.y, key).setDepth(17 + (cfg.depth ?? 2) * 0.25);
      sprite.setScale(scale);
      sprite.setOrigin(0.5, 0.5);
      if (cfg.hidden) sprite.setAlpha(0.42);
      if (cfg.tint) sprite.setTint(cfg.tint);
      let blades: Phaser.GameObjects.Image | undefined;
      if (cfg.type === 'windmill' && this.scene.textures.exists('prop_windmill_blades')) {
        blades = this.scene.add
          .image(cfg.x, cfg.y - 100 * scale, 'prop_windmill_blades')
          .setDepth(17 + (cfg.depth ?? 2) * 0.25 + 0.1)
          .setScale(scale * 0.92)
          .setOrigin(0.5, 0.5);
      }
      this.props.push({
        config: cfg,
        sprite,
        blades,
        cooldown: 0,
        usedUp: false,
        foundHidden: false,
        baseX: cfg.x,
        baseY: cfg.y,
        baseAlpha: cfg.hidden ? 0.42 : 1,
        boost: 0,
      });
    }
  }

  private buildWeather(): void {
    const q = this.quality();
    const rainCount = q === 'low' ? 35 : q === 'medium' ? 60 : 85;
    if (this.scene.textures.exists('fx_rain')) {
      for (let i = 0; i < rainCount; i++) {
        const img = this.scene.add.image(0, 0, 'fx_rain').setDepth(9).setAlpha(0).setVisible(false);
        img.setTint(0xbfdcff);
        img.setData('speed', 780 + (i % 7) * 80);
        this.rainPool.push(img);
      }
    }
    const windCount = q === 'low' ? 8 : q === 'medium' ? 14 : 20;
    if (this.scene.textures.exists('fx_windline')) {
      for (let i = 0; i < windCount; i++) {
        const img = this.scene.add
          .image(0, 0, 'fx_windline')
          .setDepth(10)
          .setAlpha(0)
          .setVisible(false);
        img.setTint(0xdfeff5);
        img.setData('speed', 620 + (i % 5) * 180);
        this.windPool.push(img);
      }
    }
    if (this.scene.textures.exists('fx_lightning')) {
      this.lightningBolt = this.scene.add
        .image(0, -80, 'fx_lightning')
        .setDepth(13)
        .setAlpha(0)
        .setVisible(false);
    }
  }

  setEvent(event: EventConfig | null): void {
    this.weather.rain = !!event?.rain;
    this.weather.windX = event?.windX ?? 0;
    this.weather.fog = event?.fog ?? 0;
    if (event?.lightning) this.lightningTimer = 0.6;
  }

  setAimParallax(aimX: number, aimY: number): void {
    if (this.destroyed) return;
    const reduced = this.settings().reducedMotion ? 0.35 : 1;
    const nx = (aimX - WORLD.centerX) / WORLD.centerX;
    const ny = (aimY - WORLD.centerY) / WORLD.centerY;
    for (const layer of this.layers) {
      const factor = Number(layer.getData('parallax') ?? 0) * reduced;
      const drift = Math.sin(this.time * 0.12) * 2.2 * reduced;
      layer.x = WORLD.centerX - nx * factor + drift;
      layer.y = WORLD.centerY - ny * factor * 0.35;
    }
  }

  update(dt: number, time: number): void {
    if (this.destroyed) return;
    this.time = time;
    const reduced = this.settings().reducedMotion;
    const blend = Math.min(1, dt * 2.2);
    const rainTarget = this.weather.rain ? 1 : 0;
    this.weatherBlend.rain += (rainTarget - this.weatherBlend.rain) * blend;
    this.weatherBlend.rain = Math.max(0, Math.min(1, this.weatherBlend.rain));
    this.weatherBlend.wind +=
      (Math.min(1, Math.abs(this.weather.windX) / 180) - this.weatherBlend.wind) * blend;
    this.weatherBlend.fog += (Math.min(1, this.weather.fog) - this.weatherBlend.fog) * blend;

    // vegetation sway
    for (const v of this.veg) {
      v.sprite.rotation =
        v.baseRot + Math.sin(time * 0.85 + v.phase) * v.amp * (reduced ? 0.35 : 1);
    }
    // fog bands drift
    for (const band of this.fogBands) {
      band.baseX += band.speed * dt * (reduced ? 0.3 : 1);
      if (band.baseX > 1600) band.baseX = -220;
      band.sprite.x = band.baseX + Math.sin(time * 0.3 + band.phase) * 24;
      band.sprite.y = band.y + Math.sin(time * 0.22 + band.phase) * band.amplitude;
      band.sprite.setAlpha(band.baseAlpha + this.weatherBlend.fog * 0.2);
    }
    if (this.fogOverlay) {
      this.fogOverlay.setAlpha(Math.min(0.62, this.weatherBlend.fog * 0.72));
    }
    // ambient motes
    for (const m of this.motes) {
      const a = time * m.speed + m.phase;
      m.sprite.x = m.baseX + Math.sin(a * 0.7) * m.rangeX;
      m.sprite.y = m.baseY + Math.cos(a * 0.9) * m.rangeY + this.weatherBlend.wind * 22;
      m.sprite.setAlpha(m.baseAlpha * (0.65 + 0.35 * Math.sin(a * 2.2)));
    }

    // weather visuals
    this.updateWeather(dt, time);

    // props: windmill rotation & cooldowns
    for (const p of this.props) {
      if (p.cooldown > 0) {
        p.cooldown -= dt;
        if (p.cooldown <= 0 && !p.usedUp) {
          p.sprite.setAlpha(p.foundHidden ? 1 : p.baseAlpha);
        }
      }
      if (p.blades) {
        const windBoost = 1 + Math.min(4, Math.abs(this.weather.windX) / 90);
        p.boost = Math.max(0, p.boost - dt * 0.8);
        p.blades.rotation += dt * (0.55 + p.boost * 5) * windBoost;
      }
    }
    // chain progression
    this.updateChains(dt);

    // ambient animal calls
    this.ambientSoundTimer -= dt;
    if (this.ambientSoundTimer <= 0) {
      this.ambientSoundTimer = 5.5 + Math.random() * 7;
      this.playAmbientCall();
    }
    // random lightning when weather active
    if (this.weather.rain && this.weatherBlend.rain > 0.4) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 2.4 + Math.random() * 3.2;
        this.triggerLightningVisual();
        this.hooks.onLightning();
      }
    }
  }

  private updateWeather(dt: number, time: number): void {
    const windX = this.weather.windX;
    const rainActive = this.weatherBlend.rain > 0.05;
    for (let i = 0; i < this.rainPool.length; i++) {
      const img = this.rainPool[i];
      if (!img) continue;
      if (!rainActive) {
        if (img.visible) img.setVisible(false);
        continue;
      }
      if (!img.visible) {
        img.setVisible(true);
        img.setPosition(
          Math.random() * (WORLD.width + 240) - 120,
          Math.random() * WORLD.height - 80
        );
        img.setAlpha(0);
      }
      const speed = Number(img.getData('speed') ?? 800);
      img.y += speed * dt;
      img.x += windX * dt * 0.45;
      img.setAlpha(Math.min(0.5, this.weatherBlend.rain * 0.55));
      img.setRotation(Math.atan2(1, windX / speed) * 0.1 + 0.12);
      if (img.y > WORLD.height + 40) {
        img.y = -40;
        img.x = Math.random() * (WORLD.width + 240) - 120;
      }
    }
    const windActive = this.weatherBlend.wind > 0.08;
    for (let i = 0; i < this.windPool.length; i++) {
      const img = this.windPool[i];
      if (!img) continue;
      if (!windActive) {
        if (img.visible) img.setVisible(false);
        continue;
      }
      if (!img.visible) {
        img.setVisible(true);
        img.setPosition(Math.random() * WORLD.width, 100 + Math.random() * 500);
        img.setAlpha(0);
        img.setScale(1 + Math.random() * 1.4, 1);
      }
      const dir = windX >= 0 ? 1 : -1;
      const speed =
        Number(img.getData('speed') ?? 700) * Math.min(1.4, Math.abs(windX) / 130 + 0.4);
      img.x += dir * speed * dt;
      img.y += Math.sin(time * 1.3 + i) * 12 * dt;
      img.setAlpha(Math.min(0.42, this.weatherBlend.wind * 0.45));
      img.setFlipX(dir < 0);
      if ((dir > 0 && img.x > WORLD.width + 120) || (dir < 0 && img.x < -120)) {
        img.x = dir > 0 ? -120 : WORLD.width + 120;
        img.y = 100 + Math.random() * 500;
      }
    }
  }

  private triggerLightningVisual(): void {
    if (!this.lightningBolt) return;
    const bolt = this.lightningBolt;
    bolt.setPosition(220 + Math.random() * 840, -100);
    bolt.setScale(0.7 + Math.random() * 0.5, 1.7);
    bolt.setFlipX(Math.random() < 0.5);
    bolt.setAlpha(0.95).setVisible(true);
    this.scene.tweens.add({ targets: bolt, alpha: 0, duration: 260, ease: 'Expo.easeIn' });
  }

  private playAmbientCall(): void {
    const id = this.map.id;
    if (id === 'nebelmoor') {
      this.audio.playAmbientOneShot(Math.random() < 0.45 ? 'frog' : 'bird');
    } else if (id === 'sturmklippen') {
      if (Math.random() < 0.5) this.audio.playAmbientOneShot('bird');
    } else if (id === 'mondbruch') {
      this.audio.playAmbientOneShot(Math.random() < 0.55 ? 'owl' : 'cricket');
    } else {
      this.audio.playAmbientOneShot(Math.random() < 0.5 ? 'owl' : 'cricket');
    }
  }

  // ---------- Props / hit testing ----------

  findPropAt(x: number, y: number): PropConfig | null {
    let best: PropRuntime | null = null;
    for (const p of this.props) {
      if (p.cooldown > 0 || p.usedUp) continue;
      const cfg = p.config;
      const dx = x - cfg.x;
      const dy = y - cfg.y;
      const radius = cfg.radius * (cfg.scale > 1 ? 1 : 1.05) + 6;
      if (dx * dx + dy * dy <= radius * radius) {
        if (!best || (cfg.depth ?? 2) > (best.config.depth ?? 2)) best = p;
      }
    }
    return best ? best.config : null;
  }

  isOccluded(x: number, y: number, depth: number): boolean {
    if (depth >= 0.94) return false;
    for (const occ of this.map.occluders) {
      if (x >= occ.x && x <= occ.x + occ.w && y >= occ.y && y <= occ.y + occ.h) return true;
    }
    return false;
  }

  hitProp(propId: string, hitX: number, hitY: number): boolean {
    const runtime = this.props.find((p) => p.config.id === propId);
    if (!runtime || runtime.cooldown > 0 || runtime.usedUp) return false;
    const cfg = runtime.config;
    const fx = cfg.x;
    const fy = cfg.y;
    this.audio.playProp(cfg.sound);
    this.hooks.onPropHit(cfg, hitX, hitY);
    this.animateProp(cfg.id, false);
    this.emitPropParticles(cfg, hitX, hitY);
    if (cfg.hidden && !runtime.foundHidden) {
      runtime.foundHidden = true;
      runtime.sprite.setAlpha(1);
      runtime.sprite.clearTint();
      this.hooks.onHiddenFound(cfg);
      this.particles.glowBurst(fx, fy, this.map.palette.accent, this.pCount(6), 1.2);
    }
    // Chain trigger check first.
    const chain = this.map.chains.find((c) => c.triggerPropId === cfg.id);
    const activeChain = this.chains.find((c) => c.config.id === chain?.id);
    if (chain && !activeChain) {
      const chainCooldownKey = `chain-${chain.id}`;
      const ready =
        !this.chainCooldown.has(chainCooldownKey) ||
        (this.chainCooldown.get(chainCooldownKey) ?? 0) <= this.time;
      if (ready) {
        this.chainCooldown.set(chainCooldownKey, this.time + chain.cooldown);
        runtime.cooldown = chain.cooldown;
        this.hooks.onPropPoints(
          cfg.points,
          fx,
          fy,
          `prop.${cfg.type}.name`,
          this.map.palette.accent
        );
        this.startChain(chain, fx, fy);
        this.hooks.onChainTriggered(chain, fx, fy);
        return true;
      }
    }
    if (chain && activeChain) {
      // Chain already running: normal prop feedback only.
    }
    runtime.cooldown = cfg.cooldown;
    if (cfg.oneTime) runtime.usedUp = true;
    if (cfg.oneTime) runtime.sprite.setAlpha(0.2);
    else if (cfg.cooldown >= 20) runtime.sprite.setAlpha(0.55);
    this.applyPropEffect(cfg, fx, fy);
    if (cfg.quipKey) this.hooks.onPropQuip(cfg);
    return true;
  }

  private applyPropEffect(cfg: PropConfig, x: number, y: number): void {
    this.hooks.onPropPoints(cfg.points, x, y, `prop.${cfg.type}.name`);
    switch (cfg.effect) {
      case 'time':
        this.hooks.onTimeBonus(cfg.value ?? 1, x, y);
        break;
      case 'multiplier':
        this.hooks.onMultiplier(cfg.value ?? 1.5, cfg.duration ?? 6, x, y);
        break;
      case 'spawn':
        this.hooks.onSpawnRandom(x, y, cfg.type);
        break;
      case 'slow':
        this.hooks.onSlow(cfg.duration ?? 2);
        break;
      case 'fun':
        this.hooks.onBanner('chain.msg.pumpkin', '#ffb347');
        break;
      case 'reveal':
        this.hooks.onSpawnRandom(x, y, cfg.type);
        break;
      case 'points':
      default:
        break;
    }
  }

  private animateProp(propId: string, strong: boolean): void {
    const runtime = this.props.find((p) => p.config.id === propId);
    if (!runtime) return;
    const sprite = runtime.sprite;
    const type = runtime.config.type;
    const reduced = this.settings().reducedMotion;
    if (reduced) {
      sprite.setTintFill(0xffffff);
      this.scene.time.delayedCall(100, () => {
        if (sprite.active) sprite.clearTint();
      });
      if (runtime.blades) runtime.boost = 1.2;
      return;
    }
    const depth = 17 + (runtime.config.depth ?? 2) * 0.25;
    switch (type) {
      case 'bucket': {
        this.scene.tweens.add({
          targets: sprite,
          y: runtime.baseY + 58 * (strong ? 1.15 : 1),
          duration: 380,
          ease: 'Bounce.easeOut',
          yoyo: true,
          hold: 1600,
        });
        break;
      }
      case 'bell': {
        this.scene.tweens.add({
          targets: sprite,
          rotation: { from: -0.32, to: 0.32 },
          duration: 110,
          yoyo: true,
          repeat: 3,
          ease: 'Sine.easeInOut',
        });
        break;
      }
      case 'scarecrow':
        this.scene.tweens.add({
          targets: sprite,
          rotation: 0.22,
          scaleX: sprite.scaleX * 1.08,
          duration: 180,
          yoyo: true,
          repeat: 2,
          ease: 'Sine.easeInOut',
        });
        break;
      case 'vane':
        this.scene.tweens.add({
          targets: sprite,
          rotation: sprite.rotation + Math.PI * 2,
          duration: 650,
          ease: 'Cubic.easeOut',
        });
        break;
      case 'windmill':
        runtime.boost = strong ? 2.6 : 1.8;
        break;
      case 'pumpkin':
        this.scene.tweens.add({
          targets: sprite,
          y: runtime.baseY - 28,
          scaleX: sprite.scaleX * 1.12,
          duration: 190,
          yoyo: true,
          ease: 'Quad.easeOut',
        });
        break;
      case 'wagon':
        this.scene.tweens.add({
          targets: sprite,
          x: runtime.baseX + 9,
          duration: 80,
          yoyo: true,
          repeat: 3,
          ease: 'Sine.easeInOut',
        });
        break;
      case 'reeds':
        this.scene.tweens.add({
          targets: sprite,
          rotation: { from: -0.08, to: 0.08 },
          duration: 160,
          yoyo: true,
          repeat: 2,
          ease: 'Sine.easeInOut',
        });
        break;
      case 'sign':
        this.scene.tweens.add({
          targets: sprite,
          rotation: { from: -0.1, to: 0.12 },
          duration: 160,
          yoyo: true,
          repeat: 1,
          ease: 'Sine.easeInOut',
        });
        break;
      case 'moongate':
      case 'lighthouse':
      case 'ghostlight':
      case 'firefly':
      case 'mushroom':
      case 'water':
      case 'cans':
      default: {
        this.scene.tweens.add({
          targets: sprite,
          scaleX: sprite.scaleX * (strong ? 1.15 : 1.09),
          scaleY: sprite.scaleY * (strong ? 1.15 : 1.09),
          duration: 140,
          yoyo: true,
          ease: 'Quad.easeOut',
        });
        sprite.setDepth(depth + 0.2);
        this.scene.time.delayedCall(180, () => {
          if (sprite.active) sprite.setDepth(depth);
        });
        break;
      }
    }
  }

  private emitPropParticles(cfg: PropConfig, x: number, y: number): void {
    const pal = this.map.palette;
    const type = cfg.type;
    const px = cfg.x;
    const py = cfg.y;
    const c = (n: number): number => this.pCount(n);
    switch (type) {
      case 'water':
        this.particles.splash(px, py, c(12));
        break;
      case 'mushroom':
        this.particles.smoke(px, py - 12, c(6), pal.fog);
        this.particles.glowBurst(px, py - 10, pal.accent, c(5), 0.8);
        break;
      case 'bell':
        this.particles.glowBurst(px, py, pal.accent, c(5), 1.1);
        break;
      case 'bottle':
      case 'cans':
      case 'lighthouse':
      case 'moongate':
      case 'ghostlight':
      case 'firefly':
      case 'rope':
      case 'bucket':
      case 'windmill':
      case 'lantern':
        this.particles.sparks(px, py, c(8), type === 'firefly' ? pal.accent : 0xffd166, 0.9);
        break;
      case 'pumpkin':
        this.particles.sparks(px, py, c(6), 0xff9a4a, 0.8);
        break;
      case 'reeds':
      case 'treehollow':
      case 'wagon':
      case 'sign':
      case 'scarecrow':
        this.particles.leaves(px, py, c(7), [pal.near, pal.mid, pal.accent]);
        break;
      case 'vane':
        this.particles.smoke(px, py, c(4), pal.fog);
        break;
      default:
        this.particles.feathers(x, y, c(4), [pal.ground, pal.fog, pal.accent], 0.6);
    }
  }

  private startChain(chain: ChainConfig, x: number, y: number): void {
    this.chains.push({ config: chain, elapsed: 0, nextStep: 0, x, y });
    this.audio.playProp('prop_chain');
  }

  private updateChains(dt: number): void {
    for (let ci = this.chains.length - 1; ci >= 0; ci--) {
      const chain = this.chains[ci];
      if (!chain) continue;
      chain.elapsed += dt;
      while (chain.nextStep < chain.config.steps.length) {
        const step = chain.config.steps[chain.nextStep];
        if (!step || chain.elapsed < step.delay) break;
        chain.nextStep += 1;
        const propRuntime = step.propId
          ? this.props.find((p) => p.config.id === step.propId)
          : undefined;
        const sx = propRuntime?.config.x ?? chain.x;
        const sy = propRuntime?.config.y ?? chain.y;
        if (propRuntime) {
          propRuntime.cooldown = Math.max(propRuntime.cooldown, 0.3);
          this.animateProp(step.propId ?? '', true);
          this.emitPropParticles(propRuntime.config, sx, sy);
        }
        if (step.sound) this.audio.playProp(step.sound);
        this.hooks.onChainStep(chain.config, step, sx, sy);
        if (step.value) {
          this.hooks.onPropPoints(step.value, sx, sy, step.textKey, this.map.palette.accent);
        }
      }
      const lastStep = chain.config.steps[chain.config.steps.length - 1];
      if (lastStep && chain.elapsed >= lastStep.delay + 0.45) {
        this.hooks.onChainComplete(chain.config);
        if (chain.config.rewardKey) this.hooks.onBanner(chain.config.rewardKey, '#ffd166');
        this.particles.glowBurst(chain.x, chain.y, this.map.palette.accent, this.pCount(10), 1.5);
        this.chains.splice(ci, 1);
      }
    }
  }

  getPropRuntimeCount(): number {
    return this.props.length;
  }

  isChainRunning(): boolean {
    return this.chains.length > 0;
  }

  getActiveChainNameKey(): string | null {
    return this.chains[0]?.config.nameKey ?? null;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const layer of this.layers) layer.destroy();
    for (const v of this.veg) v.sprite.destroy();
    for (const band of this.fogBands) band.sprite.destroy();
    for (const m of this.motes) m.sprite.destroy();
    for (const p of this.props) {
      p.sprite.destroy();
      p.blades?.destroy();
    }
    for (const img of this.rainPool) img.destroy();
    for (const img of this.windPool) img.destroy();
    this.fogOverlay?.destroy();
    this.lightningBolt?.destroy();
    this.layers = [];
    this.veg = [];
    this.fogBands = [];
    this.motes = [];
    this.props = [];
    this.chains = [];
    this.rainPool = [];
    this.windPool = [];
    this.fogOverlay = null;
    this.lightningBolt = null;
    this.chainCooldown.clear();
  }
}
