import Phaser from 'phaser';
import type { GameBridge } from '../bridge';
import { BIRD_FRAME, paintBirdSheet } from '../art/birds';
import { BOSS_FRAME, paintBossSheet } from '../art/bosses';
import { paintProp, paintWindmillBlades } from '../art/props';
import { paintScenery, sceneryKey, type SceneryLayer } from '../art/scenery';
import {
  FX_KEYS,
  paintChalk,
  paintConfetti,
  paintDroplet,
  paintDust,
  paintFeather,
  paintGlow,
  paintGun,
  paintLeaf,
  paintMuzzle,
  paintRing,
  paintSplash,
  paintSpark,
  paintSmoke,
  type WeaponSkin,
} from '../art/fx';
import { MAPS, type MapId } from '../../core/config';
import { TARGETS, TARGET_ORDER, BOSSES, type BossKind, type TargetKind } from '../data/targets';
import { PROPS_BY_MAP, type PropKind } from '../data/props';
import { HUD_THEMES, WEAPON_SKINS } from '../../core/progression';

interface LoadTask {
  label: string;
  run: () => void;
}

export class BootScene extends Phaser.Scene {
  private tasks: LoadTask[] = [];
  private index = 0;
  private progressBar?: Phaser.GameObjects.Graphics;
  private progressText?: Phaser.GameObjects.Text;

  constructor() {
    super('boot');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#12160f');
    const bridge = this.registry.get('bridge') as GameBridge | undefined;
    this.progressBar = this.add.graphics();
    this.progressText = this.add
      .text(960, 640, bridge?.i18n.t('common.loading') ?? 'Painting the landscape …', {
        fontFamily: 'Georgia, serif',
        fontSize: '26px',
        color: '#e8dcc0',
      })
      .setOrigin(0.5);

    this.queueTextures();
    this.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => this.step(),
    });
  }

  private queueTextures(): void {
    // FX first, everything else depends on them
    this.tasks.push(
      { label: 'spark', run: () => this.registerCanvas(FX_KEYS.spark, paintSpark()) },
      { label: 'feather', run: () => this.registerCanvas(FX_KEYS.feather, paintFeather()) },
      { label: 'smoke', run: () => this.registerCanvas(FX_KEYS.smoke, paintSmoke()) },
      { label: 'ring', run: () => this.registerCanvas(FX_KEYS.ring, paintRing()) },
      { label: 'muzzle', run: () => this.registerCanvas(FX_KEYS.muzzle, paintMuzzle()) },
      { label: 'glow', run: () => this.registerCanvas(FX_KEYS.glow, paintGlow()) },
      { label: 'droplet', run: () => this.registerCanvas(FX_KEYS.droplet, paintDroplet()) },
      { label: 'leaf', run: () => this.registerCanvas(FX_KEYS.leaf, paintLeaf()) },
      { label: 'chalk', run: () => this.registerCanvas(FX_KEYS.chalk, paintChalk()) },
      { label: 'dust', run: () => this.registerCanvas('fx-dust', paintDust()) },
      { label: 'confetti', run: () => this.registerCanvas('fx-confetti', paintConfetti()) },
      { label: 'splash', run: () => this.registerCanvas('fx-splash', paintSplash()) },
    );

    for (const kind of TARGET_ORDER) {
      const stages = kind === 'armor' ? [0, 1, 2] : [0];
      for (const stage of stages) {
        this.tasks.push({
          label: `${kind}-${stage}`,
          run: () => this.registerBird(kind, stage),
        });
      }
    }

    for (const kind of Object.keys(BOSSES) as BossKind[]) {
      this.tasks.push({
        label: `boss-${kind}`,
        run: () => this.registerBoss(kind),
      });
    }

    const propKinds = new Set<PropKind>();
    for (const props of Object.values(PROPS_BY_MAP)) {
      for (const prop of props) propKinds.add(prop.kind);
    }
    for (const kind of propKinds) {
      this.tasks.push({ label: `prop-${kind}`, run: () => this.registerCanvas(`prop-${kind}`, paintProp(kind)) });
    }
    this.tasks.push({ label: 'windmill-blades', run: () => this.registerCanvas('prop-windmill-blades', paintWindmillBlades()) });

    for (const map of MAPS) {
      for (const layer of ['far', 'mid', 'near'] as SceneryLayer[]) {
        this.tasks.push({
          label: `scenery-${map.id}-${layer}`,
          run: () => this.registerCanvas(sceneryKey(map.id as MapId, layer), paintScenery(map.id as MapId, layer, 1536, 864)),
        });
      }
    }

    for (const skin of WEAPON_SKINS) {
      this.tasks.push({
        label: `gun-${skin.id}`,
        run: () => this.registerCanvas(`gun-${skin.id}`, paintGun(skin.id as WeaponSkin)),
      });
    }

    for (const theme of HUD_THEMES) {
      this.tasks.push({
        label: `hud-${theme.id}`,
        run: () => {
          // HUD themes are CSS driven; nothing to bake. Kept for loader progress symmetry.
        },
      });
    }
  }

  private registerCanvas(key: string, canvas: HTMLCanvasElement): void {
    if (this.textures.exists(key)) return;
    this.textures.addCanvas(key, canvas);
  }

  private registerBird(kind: string, stage: number): void {
    const key = kind === 'armor' ? `bird-armor-${stage}` : `bird-${kind}`;
    if (this.textures.exists(key)) return;
    const canvas = paintBirdSheet(kind as TargetKind, stage);
    const texture = this.textures.addSpriteSheet(key, canvas as unknown as HTMLImageElement, {
      frameWidth: BIRD_FRAME,
      frameHeight: BIRD_FRAME,
      startFrame: 0,
      endFrame: 3,
    });
    if (!texture) return;
    const frames = this.anims.generateFrameNumbers(key, { start: 0, end: 3 });
    const animKey = kind === 'armor' ? `armor-${stage}-fly` : `${kind}-fly`;
    if (!this.anims.exists(animKey)) {
      this.anims.create({ key: animKey, frames, frameRate: Math.round(1000 / TARGETS[kind as keyof typeof TARGETS].flapMs), repeat: -1 });
    }
  }

  private registerBoss(kind: BossKind): void {
    const key = `boss-${kind}`;
    if (this.textures.exists(key)) return;
    const canvas = paintBossSheet(kind);
    this.textures.addSpriteSheet(key, canvas as unknown as HTMLImageElement, {
      frameWidth: BOSS_FRAME,
      frameHeight: BOSS_FRAME,
      startFrame: 0,
      endFrame: 3,
    });
    const frames = this.anims.generateFrameNumbers(key, { start: 0, end: 3 });
    const animKey = `boss-${kind}-fly`;
    if (!this.anims.exists(animKey)) {
      this.anims.create({ key: animKey, frames, frameRate: 10, repeat: -1 });
    }
  }

  private step(): void {
    if (this.index >= this.tasks.length) {
      this.progressText?.setText('100%');
      this.scene.start('play');
      return;
    }
    const task = this.tasks[this.index]!;
    task.run();
    this.index += 1;
    const ratio = this.index / this.tasks.length;
    this.drawProgress(ratio);
    void task.label;
  }

  private drawProgress(ratio: number): void {
    if (!this.progressBar) return;
    const width = 520;
    const x = 960 - width / 2;
    const y = 690;
    this.progressBar.clear();
    this.progressBar.fillStyle(0x2a2a20, 1);
    this.progressBar.fillRoundedRect(x - 4, y - 4, width + 8, 22, 8);
    this.progressBar.fillStyle(0xe8c877, 1);
    this.progressBar.fillRoundedRect(x, y, Math.max(4, width * ratio), 14, 7);
    this.progressText?.setText(`${Math.round(ratio * 100)}%`);
    this.progressText?.setPosition(960, 740);
    void 0;
  }
}
