/**
 * First-run interactive tutorial. Guides the player through aiming, shooting,
 * reloading, perfect hits, the interactive environment and camera panning.
 */
import { VIEW_W } from './config/world';
import { blankPath } from './paths/trajectory';
import type { RoundDeps } from './RoundController';
import type { RoundSession } from './systems/roundSession';
import type { SpawnOrder } from './systems/spawnDirector';

const STEPS = ['aim', 'shoot', 'reload', 'perfect', 'environment', 'pan', 'done'] as const;
type Step = (typeof STEPS)[number];

export class TutorialController {
  private readonly deps: RoundDeps;
  private readonly session: RoundSession;
  private index = 0;
  private progress = 0;
  private lastAim = { x: 960, y: 540 };
  private advancing = false;
  private spawnTimer = 0;
  private startScroll = 0;
  private hits = 0;
  private orderIndex = 0;
  private disposed = false;

  constructor(deps: RoundDeps, session: RoundSession) {
    this.deps = deps;
    this.session = session;
  }

  private get step(): Step {
    return STEPS[this.index]!;
  }

  start(): void {
    this.emit(false);
  }

  private emit(done: boolean): void {
    this.deps.services.ui.emit('tutorialStep', {
      step: this.index,
      total: STEPS.length - 1,
      key: `tutorial.${this.step}`,
      done,
    });
  }

  private complete(): void {
    if (this.advancing || this.disposed) return;
    this.advancing = true;
    this.emit(true);
    this.deps.services.audio.play('achievement', { volume: 0.6 });
    this.deps.scene.time.delayedCall(1100, () => {
      if (this.disposed) return;
      this.index = Math.min(STEPS.length - 1, this.index + 1);
      this.progress = 0;
      this.hits = 0;
      this.advancing = false;
      this.startScroll = this.deps.scene.cameras.main.scrollX;
      this.emit(false);
      if (this.step === 'done') {
        this.deps.scene.time.delayedCall(2600, () => {
          if (!this.disposed) this.session.beginEnd('tutorial');
        });
      }
    });
  }

  private spawnTrainingBird(perfectPractice: boolean): void {
    const cam = this.deps.scene.cameras.main;
    const dir = this.orderIndex % 2 === 0 ? 1 : -1;
    const path = blankPath('sine');
    path.x0 = dir > 0 ? cam.scrollX - 120 : cam.scrollX + VIEW_W + 120;
    path.x1 = dir > 0 ? cam.scrollX + VIEW_W + 160 : cam.scrollX - 160;
    path.y0 = path.y1 = 330 + (this.orderIndex % 3) * 90;
    path.amp = 30;
    path.freq = 2;
    path.depth0 = path.depth1 = perfectPractice ? 0.05 : 0.12;
    path.travelSec = perfectPractice ? 9 : 8;
    const order: SpawnOrder = {
      orderIndex: this.orderIndex++,
      type: 'moorflatterer',
      variant: 0,
      speed: 220,
      path,
      groupId: 0,
      groupSize: 1,
      scripted: true,
    };
    this.deps.targets.spawn(order);
  }

  update(dt: number, aim: { x: number; y: number }): void {
    if (this.disposed || this.advancing) return;
    switch (this.step) {
      case 'aim': {
        this.progress += Math.hypot(aim.x - this.lastAim.x, aim.y - this.lastAim.y);
        if (this.progress > 900) this.complete();
        break;
      }
      case 'shoot':
      case 'perfect': {
        this.spawnTimer -= dt;
        if (this.deps.targets.activeCount === 0 && this.spawnTimer <= 0) {
          this.spawnTimer = 1.2;
          this.spawnTrainingBird(this.step === 'perfect');
        }
        break;
      }
      case 'pan': {
        if (Math.abs(this.deps.scene.cameras.main.scrollX - this.startScroll) > 280) this.complete();
        break;
      }
      default:
        break;
    }
    this.lastAim.x = aim.x;
    this.lastAim.y = aim.y;
  }

  onShot(): void {
    // Shooting during the aim step is fine – count it as aiming.
    if (this.step === 'aim') this.progress += 300;
  }

  onHit(perfect: boolean): void {
    if (this.step === 'shoot') this.complete();
    if (this.step === 'perfect') {
      this.hits++;
      if (perfect || this.hits >= 3) this.complete();
    }
  }

  onReload(): void {
    if (this.step === 'reload') this.complete();
  }

  onEnvironment(): void {
    if (this.step === 'environment') this.complete();
  }

  dispose(): void {
    this.disposed = true;
  }
}
