/**
 * HTML-HUD: Punkte, Zeit, Combo, Munition, Ereignis, Boss-Leiste, Ankündigungen,
 * Tutorial-Box und Countdown. Aktualisierungen werden gedrosselt (10 Hz für Text).
 */
import { t, tLoose, formatTime, formatNumber } from '../core/localization';
import { MODES } from '../core/config';
import type { RoundSnapshot } from '../core/round';
import type { ModeDef } from '../core/config';
import type { ModeId } from '../core/types';

function byId(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Element #${id} fehlt`);
  return el;
}

export type HudExtra = {
  chain: { nameKey: string; progress: number; total: number } | null;
  challenge: { label: string; current: number; target: number } | null;
  endless?: boolean;
};

export class Hud {
  private root = byId('hud');
  private score = byId('hud-score');
  private best = byId('hud-best');
  private fps = byId('hud-fps');
  private combo = byId('hud-combo');
  private mult = byId('hud-mult');
  private comboFill = byId('hud-combo-fill');
  private comboWrap = byId('hud-combo-wrap');
  private time = byId('hud-time');
  private phase = byId('hud-phase');
  private ammo = byId('hud-ammo');
  private reload = byId('hud-reload');
  private reserve = byId('hud-reserve');
  private event = byId('hud-event');
  private chain = byId('hud-chain');
  private challenge = byId('hud-challenge');
  private boss = byId('hud-boss');
  private bossName = byId('hud-boss-name');
  private bossFill = byId('hud-boss-fill');
  private bossHp = byId('hud-boss-hp');
  private countdownEl = byId('hud-countdown');
  private tutorial = byId('hud-tutorial');
  private tutorialTitle = byId('hud-tutorial-title');
  private tutorialText = byId('hud-tutorial-text');
  private tutorialFill = byId('hud-tutorial-fill');
  private announceEl = byId('announce');
  private announceTitle = byId('announce-title');
  private announceSub = byId('announce-sub');
  private quip = byId('quip');
  private flashEl = byId('flash');
  private shells: HTMLElement[] = [];
  private lastTextUpdate = 0;
  private lastScore = -1;
  private lastAmmo = -1;
  private lastCombo = -1;
  private announceTimer: number | null = null;
  private quipTimer: number | null = null;
  private reducedFlashes = false;
  private mode: ModeDef = MODES.classic;
  private endless = false;

  show(mode: ModeDef, theme: string, best: number, reducedFlashes: boolean): void {
    this.mode = mode;
    this.endless = mode.id === 'endless';
    this.reducedFlashes = reducedFlashes;
    this.root.classList.remove('hidden');
    this.root.className = `theme-${theme}`;
    this.root.id = 'hud';
    this.best.textContent = best > 0 ? `${t('common.lastScore')} ${formatNumber(best)}` : '';
    this.ammo.innerHTML = '';
    this.shells = [];
    for (let i = 0; i < mode.magazine; i++) {
      const s = document.createElement('div');
      s.className = 'shell';
      this.ammo.appendChild(s);
      this.shells.push(s);
    }
    this.reserve.textContent = '';
    this.event.classList.add('hidden');
    this.chain.classList.add('hidden');
    this.challenge.classList.add('hidden');
    this.boss.classList.add('hidden');
    this.tutorial.classList.add('hidden');
    this.countdownEl.classList.add('hidden');
    this.announceEl.classList.add('hidden');
    this.quip.classList.add('hidden');
    this.lastScore = -1;
    this.lastAmmo = -1;
    this.lastCombo = -1;
  }

  setVisible(v: boolean): void {
    this.root.classList.toggle('hidden', !v);
  }

  hide(): void {
    this.root.classList.add('hidden');
    this.announceEl.classList.add('hidden');
    this.quip.classList.add('hidden');
  }

  update(s: RoundSnapshot, extra: HudExtra, nowMs: number): void {
    // Munition & Combo jedes Frame (weiche Animation)
    if (s.ammo !== this.lastAmmo) {
      this.lastAmmo = s.ammo;
      this.shells.forEach((el, i) => el.classList.toggle('empty', i >= s.ammo));
    }
    if (s.combo !== this.lastCombo) {
      this.lastCombo = s.combo;
      this.combo.textContent = String(s.combo);
      this.mult.textContent = `x${s.multiplier}`;
      this.comboWrap.classList.toggle('hidden', s.combo <= 1);
    }
    this.comboFill.style.width = `${Math.round(s.windowFraction * 100)}%`;
    this.bossFill.style.width = s.boss ? `${Math.round((s.boss.hp / s.boss.maxHp) * 100)}%` : '0%';
    if (nowMs - this.lastTextUpdate < 100) return;
    this.lastTextUpdate = nowMs;
    if (s.score !== this.lastScore) {
      const bump = s.score > this.lastScore && this.lastScore >= 0;
      this.lastScore = s.score;
      this.score.textContent = formatNumber(s.score);
      if (bump) {
        this.score.classList.remove('bump');
        this.score.getBoundingClientRect();
        this.score.classList.add('bump');
      }
    }
    this.time.textContent = this.endless
      ? `∞ ${formatTime(s.elapsedSec)}`
      : formatTime(Math.max(0, s.timeLeftSec));
    this.time.classList.toggle('low', !this.endless && s.timeLeftSec <= 15);
    this.phase.textContent = tLoose(`hud.phase.${s.phase}`);
    if (s.reloading) {
      this.reload.textContent = `${t('hud.reload')} ${Math.round(s.reloadProgress * 100)} %`;
    } else if (s.ammo === 0) {
      this.reload.textContent = this.mode.autoReload ? t('hud.empty') : t('hud.pressReload');
    } else {
      this.reload.textContent = '';
    }
    this.reserve.textContent = s.reserve !== null ? `${t('hud.reserve')} ${s.reserve}` : '';
    if (s.event) {
      this.event.classList.remove('hidden');
      this.event.textContent = `${tLoose(s.event.def.nameKey)} · ${Math.ceil(s.event.remainingSec)} s`;
    } else {
      this.event.classList.add('hidden');
    }
    if (s.boss) {
      this.boss.classList.remove('hidden');
      this.bossName.textContent = tLoose(s.boss.nameKey);
      this.bossHp.textContent = `${t('common.bossHp')} ${s.boss.hp} / ${s.boss.maxHp}`;
    } else {
      this.boss.classList.add('hidden');
    }
    if (extra.chain) {
      this.chain.classList.remove('hidden');
      this.chain.textContent = `${tLoose(extra.chain.nameKey)} ${extra.chain.progress}/${extra.chain.total}`;
    } else {
      this.chain.classList.add('hidden');
    }
    if (extra.challenge) {
      this.challenge.classList.remove('hidden');
      this.challenge.textContent = `${t('common.challengeProgress')} ${extra.challenge.label}: ${Math.min(extra.challenge.current, extra.challenge.target)}/${extra.challenge.target}`;
    } else {
      this.challenge.classList.add('hidden');
    }
  }

  announce(
    title: string,
    subtitle = '',
    tone: 'info' | 'good' | 'great' | 'warn' = 'info',
    durationMs = 1500,
  ): void {
    this.announceTitle.textContent = title;
    this.announceSub.textContent = subtitle;
    this.announceEl.className = `tone-${tone}`;
    // Animation neu starten
    this.announceTitle.style.animation = 'none';
    this.announceTitle.getBoundingClientRect();
    this.announceTitle.style.animation = '';
    if (this.announceTimer !== null) window.clearTimeout(this.announceTimer);
    this.announceTimer = window.setTimeout(() => {
      this.announceEl.classList.add('hidden');
      this.announceTimer = null;
    }, durationMs);
  }

  quipShow(text: string, durationMs = 2200): void {
    this.quip.textContent = text;
    this.quip.classList.remove('hidden');
    if (this.quipTimer !== null) window.clearTimeout(this.quipTimer);
    this.quipTimer = window.setTimeout(() => {
      this.quip.classList.add('hidden');
      this.quipTimer = null;
    }, durationMs);
  }

  countdown(text: string | null): void {
    if (!text) {
      this.countdownEl.classList.add('hidden');
      return;
    }
    this.countdownEl.textContent = text;
    this.countdownEl.classList.remove('hidden');
    this.countdownEl.style.animation = 'none';
    this.countdownEl.getBoundingClientRect();
    this.countdownEl.style.animation = '';
  }

  tutorialStep(index: number, total: number, title: string, text: string, progress: number): void {
    this.tutorial.classList.remove('hidden');
    this.tutorialTitle.textContent = `${title} ${index + 1}/${total}`;
    this.tutorialText.textContent = text;
    this.tutorialFill.style.width = `${Math.round(progress * 100)}%`;
  }

  setFpsVisible(v: boolean): void {
    this.fps.classList.toggle('hidden', !v);
  }

  setFps(text: string): void {
    if (!this.fps.classList.contains('hidden')) this.fps.textContent = text;
  }

  tutorialHide(): void {
    this.tutorial.classList.add('hidden');
  }

  flash(alpha: number, color = '#ffffff'): void {
    const a = this.reducedFlashes ? alpha * 0.2 : alpha;
    this.flashEl.style.background = color;
    this.flashEl.style.transition = 'none';
    this.flashEl.style.opacity = String(a);
    requestAnimationFrame(() => {
      this.flashEl.style.transition = 'opacity 260ms ease-out';
      this.flashEl.style.opacity = '0';
    });
  }

  setChallenge(label: string, current: number, target: number): void {
    if (!label) {
      this.challenge.classList.add('hidden');
      return;
    }
    this.challenge.classList.remove('hidden');
    this.challenge.textContent = `${t('common.challengeProgress')} ${label}: ${Math.min(current, target)}/${target}`;
  }

  modeId(): ModeId {
    return this.mode.id;
  }
}
