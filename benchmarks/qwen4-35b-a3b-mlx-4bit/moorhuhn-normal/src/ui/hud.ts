/**
 * In-game HUD overlay. `update()` is called every frame from the hunt scene
 * with a fresh HudState snapshot; every DOM write is diffed against the
 * previous state so steady frames touch nothing (timer text only changes at
 * ~10 Hz, bars animate via transform only when their fraction moves).
 */

import { getMode } from '../config/modes';
import type { GameContext, HudState, WeaponState } from '../game/context';
import type { Settings } from '../systems/save';
import { el, fmtClock, fmtNum } from './views';

interface HudRefs {
  modeChip: HTMLElement;
  mapChip: HTMLElement;
  timer: HTMLElement;
  patienceWrap: HTMLElement;
  patienceFill: HTMLElement;
  eventWrap: HTMLElement;
  eventName: HTMLElement;
  eventFill: HTMLElement;
  bossWrap: HTMLElement;
  bossName: HTMLElement;
  bossHpFill: HTMLElement;
  bossArmorFill: HTMLElement;
  bossArmorBar: HTMLElement;
  score: HTMLElement;
  deltaLayer: HTMLElement;
  comboWrap: HTMLElement;
  comboCount: HTMLElement;
  comboMult: HTMLElement;
  comboFill: HTMLElement;
  tempMult: HTMLElement;
  ammoShells: HTMLElement;
  ammoReserve: HTMLElement;
  weaponState: HTMLElement;
  reloadWrap: HTMLElement;
  reloadFill: HTMLElement;
  challenge: HTMLElement;
}

export class HudController {
  readonly root: HTMLElement;
  private ctx: GameContext;
  private refs: HudRefs;

  private prev: HudState | null = null;
  private shownScore = 0;
  private lastTimerText = '';
  private lastMagSize = -1;
  private lastAmmoInMag = -1;
  private lastWeaponState: WeaponState | null = null;
  private lastComboCount = -1;
  private lastReserve: number | null = null;
  private lastChallengeText: string | null = null;
  private lastEventName: string | null = null;
  private lastBossName: string | null = null;
  private lastModeName = '';
  private lastMapName = '';
  private popupTimers: number[] = [];

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.root = el('div', 'hud');
    this.root.setAttribute('aria-hidden', 'true');

    // -- top-left: mode & map chips -----------------------------------
    const topLeft = el('div', 'hud-corner hud-tl');
    const modeChip = el('div', 'hud-chip hud-chip-mode');
    const mapChip = el('div', 'hud-chip hud-chip-map');
    topLeft.append(modeChip, mapChip);

    // -- top-center: timer, patience, event & boss bars ----------------
    const topCenter = el('div', 'hud-top-center');
    const timer = el('div', 'hud-timer');
    const patienceWrap = el('div', 'hud-patience');
    patienceWrap.hidden = true;
    patienceWrap.append(el('span', 'hud-patience-label', ctx.i18n.t('hud.patience')));
    const patienceFill = el('div', 'hud-bar-fill');
    const patienceBar = el('div', 'hud-bar');
    patienceBar.append(patienceFill);
    patienceWrap.append(patienceBar);
    const eventWrap = el('div', 'hud-event');
    eventWrap.hidden = true;
    const eventName = el('div', 'hud-event-name');
    const eventFill = el('div', 'hud-bar-fill hud-event-fill');
    const eventBar = el('div', 'hud-bar hud-bar-thin');
    eventBar.append(eventFill);
    eventWrap.append(eventName, eventBar);
    const bossWrap = el('div', 'hud-boss');
    bossWrap.hidden = true;
    const bossName = el('div', 'hud-boss-name');
    const bossHpFill = el('div', 'hud-bar-fill hud-boss-hp');
    const bossHpBar = el('div', 'hud-bar');
    bossHpBar.append(bossHpFill);
    const bossArmorFill = el('div', 'hud-bar-fill hud-boss-armor');
    const bossArmorBar = el('div', 'hud-bar hud-bar-thin');
    bossArmorBar.append(bossArmorFill);
    bossWrap.append(bossName, bossHpBar, bossArmorBar);
    topCenter.append(timer, patienceWrap, eventWrap, bossWrap);

    // -- top-right: score, combo, temp multiplier ----------------------
    const topRight = el('div', 'hud-corner hud-tr');
    const score = el('div', 'hud-score', '0');
    const deltaLayer = el('div', 'hud-delta-layer');
    deltaLayer.setAttribute('aria-hidden', 'true');
    const comboWrap = el('div', 'hud-combo');
    comboWrap.hidden = true;
    const comboCount = el('span', 'hud-combo-count');
    const comboMult = el('span', 'hud-combo-mult');
    const comboFill = el('div', 'hud-bar-fill hud-combo-fill');
    const comboBar = el('div', 'hud-bar hud-bar-thin');
    comboBar.append(comboFill);
    comboWrap.append(comboCount, comboMult, comboBar);
    const tempMult = el('div', 'hud-tempmult');
    tempMult.hidden = true;
    topRight.append(score, deltaLayer, comboWrap, tempMult);

    // -- bottom-left: ammo & weapon state -------------------------------
    const bottomLeft = el('div', 'hud-corner hud-bl');
    const ammoRow = el('div', 'hud-ammo-row');
    const ammoShells = el('div', 'hud-shells');
    const ammoReserve = el('div', 'hud-reserve');
    ammoRow.append(ammoShells, ammoReserve);
    const weaponState = el('div', 'hud-weapon-state');
    const reloadWrap = el('div', 'hud-reload');
    reloadWrap.hidden = true;
    const reloadFill = el('div', 'hud-bar-fill hud-reload-fill');
    const reloadBar = el('div', 'hud-bar');
    reloadBar.append(reloadFill);
    reloadWrap.append(reloadBar);
    bottomLeft.append(ammoRow, weaponState, reloadWrap);

    // -- bottom-right: challenge ticker ---------------------------------
    const bottomRight = el('div', 'hud-corner hud-br');
    const challenge = el('div', 'hud-challenge');
    challenge.hidden = true;
    bottomRight.append(challenge);

    this.root.append(topLeft, topCenter, topRight, bottomLeft, bottomRight);
    this.refs = {
      modeChip,
      mapChip,
      timer,
      patienceWrap,
      patienceFill,
      eventWrap,
      eventName,
      eventFill,
      bossWrap,
      bossName,
      bossHpFill,
      bossArmorFill,
      bossArmorBar,
      score,
      deltaLayer,
      comboWrap,
      comboCount,
      comboMult,
      comboFill,
      tempMult,
      ammoShells,
      ammoReserve,
      weaponState,
      reloadWrap,
      reloadFill,
      challenge,
    };
  }

  /** Apply cosmetic settings (HUD skin). Cheap; safe to call every frame. */
  applySettings(settings: Settings): void {
    this.root.dataset.hud = settings.hudSkin;
  }

  /** Per-frame HUD update; diffs against the previous snapshot. */
  update(state: HudState): void {
    const { refs: r, ctx } = this;
    const prev = this.prev;
    const fresh = prev === null;

    // Mode / map chips.
    if (fresh || state.modeName !== this.lastModeName) {
      this.lastModeName = state.modeName;
      r.modeChip.textContent = state.modeName;
    }
    if (fresh || state.mapName !== this.lastMapName) {
      this.lastMapName = state.mapName;
      r.mapChip.textContent = state.mapName;
    }

    // Timer (text changes at ~10 Hz because of the 0.1 s resolution).
    const timerText =
      state.timeLeftMs === null ? ctx.i18n.t('hud.noTime') : fmtClock(state.timeLeftMs);
    if (timerText !== this.lastTimerText) {
      this.lastTimerText = timerText;
      r.timer.textContent = timerText;
      r.timer.classList.toggle('urgent', state.timeLeftMs !== null && state.timeLeftMs <= 10_000);
    }

    // Patience bar (Endless only).
    if (state.patienceFrac === null) {
      if (!r.patienceWrap.hidden) r.patienceWrap.hidden = true;
    } else {
      if (r.patienceWrap.hidden) r.patienceWrap.hidden = false;
      r.patienceFill.style.transform = `scaleX(${clamp01(state.patienceFrac)})`;
      r.patienceWrap.classList.toggle('low', state.patienceFrac < 0.3);
    }

    // Active round event.
    if (state.eventName === null) {
      if (!r.eventWrap.hidden) r.eventWrap.hidden = true;
      this.lastEventName = null;
    } else {
      if (r.eventWrap.hidden) r.eventWrap.hidden = false;
      if (state.eventName !== this.lastEventName) {
        this.lastEventName = state.eventName;
        r.eventName.textContent = state.eventName;
      }
      r.eventFill.style.transform = `scaleX(${clamp01(state.eventFrac)})`;
    }

    // Mini-boss bars.
    if (state.bossName === null) {
      if (!r.bossWrap.hidden) r.bossWrap.hidden = true;
      this.lastBossName = null;
    } else {
      if (r.bossWrap.hidden) r.bossWrap.hidden = false;
      if (state.bossName !== this.lastBossName) {
        this.lastBossName = state.bossName;
        r.bossName.textContent = state.bossName;
      }
      r.bossHpFill.style.transform = `scaleX(${clamp01(state.bossHpFrac)})`;
      r.bossArmorFill.style.transform = `scaleX(${clamp01(state.bossArmorFrac)})`;
      const showArmor = state.bossArmorFrac > 0;
      if (showArmor !== r.bossArmorBar.classList.contains('visible')) {
        r.bossArmorBar.classList.toggle('visible', showArmor);
      }
    }

    // Score: count-up lerp + floating delta popups.
    if (fresh) this.shownScore = state.score;
    if (!fresh && prev !== null && state.score > prev.score && state.scoreDelta > 0) {
      this.spawnDelta(state.scoreDelta);
    }
    const diff = state.score - this.shownScore;
    if (Math.abs(diff) < 2) {
      this.shownScore = state.score;
    } else {
      this.shownScore += diff * 0.25;
    }
    const shownInt = Math.round(this.shownScore);
    if (r.score.textContent !== String(shownInt)) {
      r.score.textContent = fmtNum(ctx, shownInt);
    }
    r.score.classList.toggle('bump', !fresh && prev !== null && state.score > prev.score);

    // Combo meter.
    const showCombo = state.comboCount >= 2;
    if (showCombo) {
      if (r.comboWrap.hidden) r.comboWrap.hidden = false;
      if (state.comboCount !== this.lastComboCount) {
        r.comboCount.textContent = `×${state.comboCount}`;
        const milestone = getMode(state.modeId).combo.milestoneEvery;
        if (
          this.lastComboCount >= 0 &&
          state.comboCount > this.lastComboCount &&
          state.comboCount % milestone === 0
        ) {
          r.comboWrap.classList.remove('milestone');
          void r.comboWrap.offsetWidth; // restart the CSS animation
          r.comboWrap.classList.add('milestone');
        }
        this.lastComboCount = state.comboCount;
      }
      r.comboMult.textContent = `×${state.comboMultiplier}`;
      r.comboFill.style.transform = `scaleX(${clamp01(state.comboFrac)})`;
    } else if (!r.comboWrap.hidden) {
      r.comboWrap.hidden = true;
      this.lastComboCount = -1;
    }

    // Temporary prop multiplier.
    const showTemp = state.tempMultiplier > 1;
    if (showTemp) {
      if (r.tempMult.hidden) r.tempMult.hidden = false;
      const text = `×${formatMult(state.tempMultiplier)}`;
      if (r.tempMult.textContent !== text) r.tempMult.textContent = text;
    } else if (!r.tempMult.hidden) {
      r.tempMult.hidden = true;
    }

    // Ammo shells.
    if (state.magazineSize !== this.lastMagSize) {
      this.lastMagSize = state.magazineSize;
      this.lastAmmoInMag = -1;
      r.ammoShells.replaceChildren();
      for (let i = 0; i < state.magazineSize; i++) {
        r.ammoShells.append(el('span', 'shell'));
      }
    }
    if (state.ammoInMag !== this.lastAmmoInMag) {
      this.lastAmmoInMag = state.ammoInMag;
      const shells = r.ammoShells.children;
      for (let i = 0; i < shells.length; i++) {
        shells[i]?.classList.toggle('spent', i >= state.ammoInMag);
      }
    }
    if (state.reserveAmmo !== this.lastReserve) {
      this.lastReserve = state.reserveAmmo;
      r.ammoReserve.textContent =
        state.reserveAmmo === null ? '' : `${ctx.i18n.t('hud.reserveLabel')} ${state.reserveAmmo}`;
    }

    // Weapon state + reload bar.
    if (state.weaponState !== this.lastWeaponState) {
      this.lastWeaponState = state.weaponState;
      const w = r.weaponState;
      w.classList.remove('ready', 'empty', 'reloading');
      w.classList.add(state.weaponState);
      w.textContent =
        state.weaponState === 'empty'
          ? ctx.i18n.t('hud.empty')
          : state.weaponState === 'reloading'
            ? ctx.i18n.t('hud.reloading')
            : '';
    }
    if (state.weaponState === 'reloading') {
      if (r.reloadWrap.hidden) r.reloadWrap.hidden = false;
      r.reloadFill.style.transform = `scaleX(${clamp01(state.reloadFrac)})`;
    } else if (!r.reloadWrap.hidden) {
      r.reloadWrap.hidden = true;
    }

    // Challenge ticker.
    if (state.challengeText !== this.lastChallengeText) {
      this.lastChallengeText = state.challengeText;
      if (state.challengeText === null) {
        r.challenge.hidden = true;
      } else {
        if (r.challenge.hidden) r.challenge.hidden = false;
        r.challenge.replaceChildren(
          el('span', 'hud-challenge-label', ctx.i18n.t('hud.challenge')),
          el('span', 'hud-challenge-text', state.challengeText),
        );
      }
    }

    this.prev = state;
  }

  /** Floating "+N" popup above the score. */
  private spawnDelta(delta: number): void {
    const pop = el('div', 'hud-delta', `+${fmtNum(this.ctx, delta)}`);
    this.refs.deltaLayer.append(pop);
    const timer = window.setTimeout(() => {
      pop.remove();
      this.popupTimers = this.popupTimers.filter((t) => t !== timer);
    }, 900);
    this.popupTimers.push(timer);
  }

  destroy(): void {
    for (const t of this.popupTimers) window.clearTimeout(t);
    this.popupTimers = [];
    this.root.remove();
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function formatMult(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}
