/** In-game HUD controller: binds a GameScene bus to DOM elements. */
import type { GameScene } from '../game/GameScene';
import type { BossHudState, HudState } from '../game/gameEvents';
import type { TranslateFn } from '../i18n/strings';
import { h, fmtNum } from './dom';
import type { UIManager } from './UIManager';

export class HudController {
  private el: HTMLElement;
  private disposers: Array<() => void> = [];
  private t: TranslateFn;

  // refs
  private timeBox!: HTMLElement;
  private timeValue!: HTMLElement;
  private scoreValue!: HTMLElement;
  private comboBox!: HTMLElement;
  private comboCount!: HTMLElement;
  private comboMult!: HTMLElement;
  private comboFill!: HTMLElement;
  private shellRow!: HTMLElement;
  private reloadBar!: HTMLElement;
  private reloadFill!: HTMLElement;
  private ammoText!: HTMLElement;
  private ammoBox!: HTMLElement;
  private eventBox!: HTMLElement;
  private eventName!: HTMLElement;
  private eventFill!: HTMLElement;
  private bossBox!: HTMLElement;
  private bossName!: HTMLElement;
  private bossFill!: HTMLElement;
  private phaseName!: HTMLElement;
  private chainHint!: HTMLElement;
  private missBox!: HTMLElement;
  private missDots!: HTMLElement;
  private tutorialBox?: HTMLElement;

  constructor(host: HTMLElement, t: TranslateFn) {
    this.t = t;
    this.el = h('div', { class: 'hud' });

    // top bar
    const top = h('div', { class: 'hud-top' });
    this.timeBox = h('div', { class: 'hud-box hud-time' });
    this.timeValue = h('div', { class: 'hud-value', text: '0:00' });
    this.timeBox.append(h('div', { class: 'hud-label', text: t('hud.time') }), this.timeValue);

    const scoreBox = h('div', { class: 'hud-box hud-score' });
    this.scoreValue = h('div', { class: 'hud-value', text: '0' });
    scoreBox.append(h('div', { class: 'hud-label', text: t('hud.score') }), this.scoreValue);

    top.append(this.timeBox, h('div'), scoreBox);
    this.el.append(top);

    // combo
    this.comboBox = h('div', { class: 'hud-combo' });
    this.comboCount = h('div', { class: 'combo-count', text: '0' });
    this.comboMult = h('div', { class: 'combo-mult', text: '×1.00' });
    this.comboFill = h('div', { class: 'fill', style: 'width:0%' });
    this.comboBox.append(
      h('div', { class: 'hud-label', text: t('hud.combo') }),
      this.comboCount,
      this.comboMult,
      h('div', { class: 'combo-bar' }, this.comboFill),
    );
    this.el.append(this.comboBox);

    // event
    this.eventBox = h('div', { class: 'hud-event' });
    this.eventName = h('div', { class: 'event-name' });
    this.eventFill = h('div', { class: 'fill', style: 'width:0%' });
    this.eventBox.append(this.eventName, h('div', { class: 'event-bar' }, this.eventFill));
    this.el.append(this.eventBox);

    // boss
    this.bossBox = h('div', { class: 'hud-boss' });
    this.bossName = h('div', { class: 'boss-name' });
    this.bossFill = h('div', { class: 'fill', style: 'width:100%' });
    this.bossBox.append(this.bossName, h('div', { class: 'boss-bar' }, this.bossFill));
    this.el.append(this.bossBox);

    // misses (endless)
    this.missBox = h('div', { class: 'hud-misses', style: 'display:none;' });
    this.missDots = h('div', { class: 'miss-dots' });
    this.missBox.append(h('div', { text: t('hud.misses') }), this.missDots);
    this.el.append(this.missBox);

    // ammo
    this.ammoBox = h('div', { class: 'hud-ammo' });
    this.shellRow = h('div', { class: 'shell-row' });
    for (let i = 0; i < 6; i++) {
      this.shellRow.append(h('div', { class: 'shell' }));
    }
    this.reloadBar = h('div', { class: 'reload-bar' });
    this.reloadFill = h('div', { class: 'fill' });
    this.reloadBar.append(this.reloadFill);
    this.ammoText = h('div', { class: 'ammo-text' });
    this.ammoBox.append(this.shellRow, this.reloadBar, this.ammoText);
    this.el.append(this.ammoBox);

    // phase + chain hint
    const phaseBox = h('div', { class: 'hud-phase' });
    this.phaseName = h('span', { class: 'phase-name' });
    phaseBox.append(this.phaseName);
    this.el.append(phaseBox);

    this.chainHint = h('div', { class: 'hud-chain' });
    this.el.append(this.chainHint);

    host.append(this.el);
  }

  /** Attach to a running scene; returns a dispose function. */
  bind(scene: GameScene, ui: UIManager): () => void {
    const onHud = (state: HudState): void => this.render(state);
    const onBoss = (boss: BossHudState | null): void => this.renderBoss(boss);
    const onBanner = (
      banner: { text: string; color?: string; durationMs?: number } | null,
    ): void => {
      if (banner)
        ui.showBanner(banner.text, { color: banner.color, durationMs: banner.durationMs });
      else ui.hideBanner();
    };
    const onToast = (toast: { text: string; kind: 'info' | 'good' | 'bad' | 'secret' }): void => {
      ui.toast(toast.text, toast.kind);
    };
    const onTutorial = (step: { step: number; text: string } | null): void => {
      this.renderTutorial(step);
    };

    this.disposers.push(scene.bus.on('hud:update', onHud));
    this.disposers.push(scene.bus.on('hud:boss', onBoss));
    this.disposers.push(scene.bus.on('hud:banner', onBanner));
    this.disposers.push(scene.bus.on('toast', onToast));
    this.disposers.push(scene.bus.on('tutorial:step', onTutorial));
    return () => this.dispose();
  }

  private render(state: HudState): void {
    this.timeValue.textContent = state.timeText;
    this.timeBox.classList.toggle('urgent', state.timeFrac < 0.12 && state.timeFrac > 0);
    this.scoreValue.textContent = fmtNum(state.scoreDisplay);

    // combo
    const comboActive = state.combo > 0;
    this.comboBox.classList.toggle('active', comboActive);
    if (comboActive) {
      this.comboCount.textContent = String(state.combo);
      this.comboMult.textContent = `×${state.comboMult.toFixed(2)}`;
      this.comboFill.style.width = `${Math.round(state.comboWindowFrac * 100)}%`;
    }

    // ammo shells
    const shells = this.shellRow.children;
    for (let i = 0; i < shells.length; i++) {
      (shells[i] as HTMLElement).classList.toggle('spent', i >= state.mag);
    }
    this.ammoBox.classList.toggle('empty', state.weaponPhase === 'empty');
    this.reloadBar.classList.toggle('active', state.weaponPhase === 'reloading');
    this.reloadFill.style.width = `${Math.round(state.reloadFrac * 100)}%`;
    this.ammoText.textContent =
      state.totalAmmo !== undefined
        ? `${state.totalAmmo}${this.t('hud.ammoLeft')}`
        : state.weaponPhase === 'empty'
          ? this.t('hud.empty', { key: 'R' })
          : '';

    // event
    this.eventBox.classList.toggle('active', state.eventActive !== null);
    if (state.eventActive) {
      this.eventName.textContent = this.t(state.eventActive.nameKey);
      this.eventFill.style.width = `${Math.round(state.eventActive.remainFrac * 100)}%`;
    }

    // phase
    this.phaseName.textContent = this.t(state.phaseNameKey);

    // chain hint
    this.chainHint.classList.toggle('active', state.chainArmed !== null);
    if (state.chainArmed) this.chainHint.textContent = `⛓ ${this.t(state.chainArmed)}`;

    // misses (endless)
    if (state.missLimit !== undefined) {
      this.missBox.style.display = 'block';
      const needed = state.missLimit - state.misses;
      if (this.missDots.children.length !== Math.min(state.missLimit, 40)) {
        this.missDots.innerHTML = '';
        for (let i = 0; i < Math.min(state.missLimit, 40); i++) {
          this.missDots.append(h('div', { class: 'dot' }));
        }
      }
      const dots = this.missDots.children;
      for (let i = 0; i < dots.length; i++) {
        (dots[i] as HTMLElement).style.opacity = i < needed ? '0.8' : '0.15';
      }
    } else {
      this.missBox.style.display = 'none';
    }
  }

  private renderBoss(boss: BossHudState | null): void {
    this.bossBox.classList.toggle('active', boss !== null);
    if (boss) {
      this.bossName.textContent = `${this.t(boss.nameKey)} · ${this.t('boss.phase')} ${boss.phase}`;
      this.bossFill.style.width = `${Math.round((boss.hp / boss.maxHp) * 100)}%`;
    }
  }

  private renderTutorial(step: { step: number; text: string } | null): void {
    this.tutorialBox?.remove();
    this.tutorialBox = undefined;
    if (!step) return;
    const dots = h('div', { class: 'step-dots' });
    for (let i = 1; i <= 4; i++) {
      dots.append(
        h('div', {
          class: `step-dot${i < step.step ? ' done' : i === step.step ? ' current' : ''}`,
        }),
      );
    }
    this.tutorialBox = h('div', { class: 'tutorial-box' }, h('div', { text: step.text }), dots);
    this.el.append(this.tutorialBox);
  }

  dispose(): void {
    for (const dispose of this.disposers) dispose();
    this.disposers = [];
    this.el.remove();
  }
}
