/** In-round overlay: score, clock, ammo, combo, event/boss chips, banners. */

import { el, formatScore, formatTime, meter } from './domKit';
import type { I18n } from '../i18n';
import type { SaveStore } from '../save/storage';
import { CHALLENGES } from '../config/challenges';
import { rankForScore, rankColor } from '../systems/rank';
import { xpToNextLevel } from '../systems/roundReward';
import { MODES } from '../config/modes';
import type { HudSnapshot, RoundOutcome } from '../game/round/RoundController';

const EMPTY_HUD: HudSnapshot = {
  state: 'countdown',
  score: 0,
  timeLeftSec: 0,
  elapsedSec: 0,
  durationSec: 120,
  progress: 0,
  ammo: 6,
  magazine: 6,
  reserve: null,
  reloading: false,
  reloadProgress: 0,
  combo: 0,
  multiplier: 1,
  multiplierRatio: 0,
  streak: 0,
  perfectStreak: 0,
  difficulty: 0.85,
  phaseId: 'calm',
  event: null,
  boss: null,
  chain: null,
};

export class HudController {
  readonly root: HTMLElement;
  private i18n: I18n;
  private save: SaveStore;
  private score!: HTMLElement;
  private rank!: HTMLElement;
  private xp!: HTMLElement;
  private time!: HTMLElement;
  private timeBar!: HTMLElement;
  private phase!: HTMLElement;
  private ammo!: HTMLElement;
  private weaponState!: HTMLElement;
  private combo!: HTMLElement;
  private comboBar!: HTMLElement;
  private eventChip!: HTMLElement;
  private bossChip!: HTMLElement;
  private chainChip!: HTMLElement;
  private challengeChip!: HTMLElement;
  private narrationLine!: HTMLElement;
  private banner!: HTMLElement;
  private bannerIcon!: HTMLElement;
  private bannerTitle!: HTMLElement;
  private bannerSub!: HTMLElement;
  private countdown!: HTMLElement;
  private pauseOverlay!: HTMLElement;
  private last: HudSnapshot = EMPTY_HUD;
  private narrationTimer: number | null = null;
  private bannerTimer: number | null = null;

  constructor(i18n: I18n, save: SaveStore) {
    this.i18n = i18n;
    this.save = save;
    this.root = el('div', { class: 'hud', 'aria-live': 'polite' });
    this.build();
  }

  private build(): void {
    this.score = el('div', { class: 'hud-score', text: '0' });
    this.rank = el('div', { class: 'hud-rank', text: 'D' });
    this.xp = el('div', { class: 'hud-xp' });

    this.time = el('div', { class: 'hud-time', text: '2:00' });
    this.timeBar = el('div', { class: 'hud-timebar' });
    this.phase = el('div', { class: 'hud-phase', text: '' });

    this.combo = el('div', { class: 'hud-combo', text: '' });
    this.comboBar = el('div', { class: 'hud-combobar' });

    this.ammo = el('div', { class: 'hud-ammo' });
    this.weaponState = el('div', { class: 'hud-weaponstate', text: '' });

    this.eventChip = el('div', { class: 'chip chip-event', hidden: true });
    this.bossChip = el('div', { class: 'chip chip-boss', hidden: true });
    this.chainChip = el('div', { class: 'chip chip-chain', hidden: true });
    this.challengeChip = el('div', { class: 'chip chip-challenge' });

    this.narrationLine = el('div', { class: 'hud-narration', text: '' });
    this.bannerIcon = el('div', { class: 'banner-icon', text: '' });
    this.bannerTitle = el('div', { class: 'banner-title', text: '' });
    this.bannerSub = el('div', { class: 'banner-sub', text: '' });
    this.banner = el('div', { class: 'banner', hidden: true }, [this.bannerIcon, this.bannerTitle, this.bannerSub]);
    this.countdown = el('div', { class: 'countdown', text: '' });

    this.pauseOverlay = el('div', { class: 'pause-overlay', hidden: true }, [
      el('div', { class: 'pause-card' }, [
        el('h2', { text: this.i18n.t('menu.pause.title') }),
        el('p', { class: 'pause-hint', text: this.i18n.t('howto.pauseKey') }),
      ]),
    ]);

    this.root.append(
      el('div', { class: 'hud-top' }, [
        el('div', { class: 'hud-block hud-block-left' }, [
          el('div', { class: 'hud-label', text: this.i18n.t('hud.score') }),
          this.score,
          el('div', { class: 'hud-rankrow' }, [this.rank, this.xp]),
        ]),
        el('div', { class: 'hud-block hud-block-center' }, [this.time, this.timeBar, this.phase]),
        el('div', { class: 'hud-block hud-block-right' }, [
          el('div', { class: 'hud-label', text: this.i18n.t('hud.combo') }),
          this.combo,
          this.comboBar,
        ]),
      ]),
      el('div', { class: 'hud-mid' }, [this.eventChip, this.chainChip, this.bossChip]),
      el('div', { class: 'hud-bottom' }, [
        el('div', { class: 'hud-block hud-block-left' }, [
          el('div', { class: 'hud-label', text: this.i18n.t('hud.ammo') }),
          this.ammo,
          this.weaponState,
        ]),
        el('div', { class: 'hud-block hud-block-center' }, [this.narrationLine]),
        el('div', { class: 'hud-block hud-block-right' }, [this.challengeChip]),
      ]),
      this.banner,
      this.countdown,
      this.pauseOverlay,
    );
  }

  setVisible(visible: boolean): void {
    this.root.classList.toggle('is-hidden', !visible);
  }

  lastHud(): HudSnapshot {
    return this.last;
  }

  hud(snapshot: HudSnapshot): void {
    this.last = snapshot;
    const t = (key: string) => this.i18n.t(key);

    this.score.textContent = formatScore(snapshot.score);
    const rank = rankForScore(snapshot.score);
    this.rank.textContent = rank.rank;
    this.rank.style.color = rankColor(rank.rank);
    const level = xpToNextLevel(this.save.state.progress.xp);
    this.xp.textContent = `${t('common.level')} ${level.level} · ${Math.round(level.ratio * 100)}%`;

    if (snapshot.durationSec > 0) {
      this.time.textContent = formatTime(snapshot.timeLeftSec);
      this.timeBar.style.setProperty('--progress', String(1 - snapshot.progress));
      this.time.classList.toggle('is-urgent', snapshot.timeLeftSec <= 10);
    } else {
      // endless modes count up and make that visible instead of faking a clock
      this.time.textContent = `∞ ${formatTime(snapshot.elapsedSec)}`;
      this.time.classList.remove('is-urgent');
      this.timeBar.style.setProperty('--progress', String(snapshot.progress));
    }
    this.phase.textContent = t(`hud.phase.${snapshot.phaseId}`);

    // combo
    if (snapshot.combo > 0) {
      this.combo.textContent = `${snapshot.combo} · ×${snapshot.multiplier.toFixed(2)}`;
      this.combo.classList.add('is-live');
      this.comboBar.style.setProperty('--progress', String(snapshot.multiplierRatio));
    } else {
      this.combo.textContent = '—';
      this.combo.classList.remove('is-live');
      this.comboBar.style.setProperty('--progress', '0');
    }

    // ammo
    this.ammo.replaceChildren();
    for (let i = 0; i < snapshot.magazine; i++) {
      this.ammo.appendChild(el('span', { class: `pip${i < snapshot.ammo ? ' is-loaded' : ''}` }));
    }
    if (snapshot.reserve !== null) {
      this.ammo.appendChild(el('span', { class: 'pip-reserve', text: `${snapshot.reserve}` }));
    }
    this.weaponState.textContent = snapshot.reloading
      ? `${t('hud.reloading')} ${Math.round(snapshot.reloadProgress * 100)}%`
      : snapshot.ammo === 0
        ? t('hud.empty')
        : snapshot.combo >= 5
          ? `${t('hud.streak')} ${snapshot.streak}`
          : '';

    // chips
    if (snapshot.event) {
      this.eventChip.hidden = false;
      this.eventChip.textContent = `${snapshot.event.icon} ${t(snapshot.event.nameKey)} · ${Math.ceil(snapshot.event.secondsLeft)}s`;
      this.eventChip.style.setProperty('--accent', snapshot.event.accent);
    } else {
      this.eventChip.hidden = true;
    }

    if (snapshot.boss) {
      this.bossChip.hidden = false;
      this.bossChip.style.setProperty('--accent', snapshot.boss.accent);
      this.bossChip.replaceChildren(
        el('span', { class: 'chip-title', text: `👹 ${t(snapshot.boss.nameKey)} · ${snapshot.boss.phase}` }),
        meter(snapshot.boss.health, snapshot.boss.accent),
      );
    } else {
      this.bossChip.hidden = true;
    }

    if (snapshot.chain) {
      this.chainChip.hidden = false;
      this.chainChip.textContent = `⛓️ ${t(snapshot.chain.nameKey)} · ${snapshot.chain.stations}`;
    } else {
      this.chainChip.hidden = true;
    }

    const open = CHALLENGES.find((c) => this.save.state.goals.challengesCompleted[c.id] === undefined);
    if (open) {
      this.challengeChip.hidden = false;
      this.challengeChip.textContent = `${t('hud.challenge')}: ${t(open.nameKey)}`;
    } else {
      this.challengeChip.hidden = true;
    }

    this.countdown.textContent =
      snapshot.state === 'countdown'
        ? t('hud.countdown')
        : snapshot.state === 'ending'
          ? t('round.timeup')
          : '';
  }

  announce(titleKey: string, subKey: string | null, accent: string, icon: string, ms = 1400): void {
    this.bannerTitle.textContent = this.i18n.t(titleKey);
    this.bannerSub.textContent = subKey ? this.i18n.t(subKey) : '';
    this.bannerIcon.textContent = icon;
    this.banner.style.setProperty('--accent', accent);
    this.banner.hidden = false;
    this.banner.classList.remove('is-pop');
    void this.banner.offsetWidth; // restart the CSS animation
    this.banner.classList.add('is-pop');
    if (this.bannerTimer !== null) window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => {
      this.banner.hidden = true;
    }, ms);
  }

  narration(textKey: string, params?: Record<string, string | number>): void {
    const text = this.i18n.t(textKey, params);
    if (!text || text === textKey) return;
    this.narrationLine.textContent = text;
    this.narrationLine.classList.add('is-live');
    if (this.narrationTimer !== null) window.clearTimeout(this.narrationTimer);
    this.narrationTimer = window.setTimeout(() => {
      this.narrationLine.classList.remove('is-live');
    }, 2600);
  }

  paused(isPaused: boolean): void {
    this.pauseOverlay.hidden = !isPaused;
  }

  roundEnded(_outcome: RoundOutcome): void {
    this.setVisible(false);
  }

  modeLabel(modeId: keyof typeof MODES): string {
    return this.i18n.t(MODES[modeId].nameKey);
  }

  destroy(): void {
    if (this.narrationTimer !== null) window.clearTimeout(this.narrationTimer);
    if (this.bannerTimer !== null) window.clearTimeout(this.bannerTimer);
    this.root.remove();
  }
}
