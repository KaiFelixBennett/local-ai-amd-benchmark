/**
 * Anwendungskontext: verbindet Spielstand, Audio, HUD, UI-Navigation und die
 * Phaser-Szenen ohne globale Singletons.
 */
import Phaser from 'phaser';
import { AudioManager } from '../audio/audio-manager';
import { loadSave, saveGame, type SaveData } from '../core/savegame';
import { createStorage, type StorageLike } from '../core/storage';
import { dailySeed } from '../core/daily';
import { at } from '../core/safe';
import { MAPS } from '../render/maps';
import type { MapId, ModeId, RoundResult, Settings } from '../core/types';
import type { RoundRewards } from '../core/progress';
import type { Hud } from '../ui/hud';

export type RoundOptions = {
  mode: ModeId;
  map: MapId;
  seed: number;
  tutorial: boolean;
};

export type SceneBridge = {
  startRound(opts: RoundOptions): void;
  stopRound(): void;
  setPaused(paused: boolean): void;
  isActive(): boolean;
  applySettings(): void;
  showMenuBackground(): void;
  isPaused(): boolean;
  reload(): void;
  toggleCrosshair(): void;
  toggleDebug(): void;
  setShowFps(v: boolean): void;
  endRound(): void;
  /** Aktuelle Rundendaten für die Pause-Anzeige. */
  pauseStats(): Record<string, string | number>;
};

export class App {
  readonly storage: StorageLike = createStorage();
  save: SaveData;
  readonly audio: AudioManager;
  readonly hud: Hud;
  game: Phaser.Game | null = null;
  bridge: SceneBridge | null = null;
  currentView: string | null = 'title';
  lastRound: RoundOptions | null = null;
  lastResult: {
    result: RoundResult;
    rewards: RoundRewards;
    reason: 'time' | 'ammo' | 'quit';
    par: number;
  } | null = null;
  private confirmCleanup: (() => void) | null = null;
  private pauseReturnView: string | null = null;
  cosmeticsRefresh: (() => void) | null = null;

  constructor(hud: Hud) {
    this.save = loadSave(this.storage);
    this.audio = new AudioManager();
    this.audio.setSettings(this.save.settings);
    this.hud = hud;
  }

  get settings(): Settings {
    return this.save.settings;
  }

  persist(): void {
    saveGame(this.storage, this.save);
  }

  updateSettings(patch: Partial<Settings>): void {
    Object.assign(this.save.settings, patch);
    this.audio.setSettings(this.save.settings);
    this.applyBodyFlags();
    this.bridge?.applySettings();
    this.persist();
  }

  applyBodyFlags(): void {
    const s = this.save.settings;
    document.body.classList.toggle('colorblind', s.colorblindMode);
    document.body.classList.toggle('reduced-motion', s.reducedMotion);
  }

  /** Runde starten (UI ausblenden, Szene starten). */
  startRound(opts: RoundOptions): void {
    this.lastRound = opts;
    this.navigate(null);
    this.hud.hide();
    this.bridge?.startRound(opts);
  }

  restartRound(): void {
    if (this.lastRound) this.startRound(this.lastRound);
  }

  /** Runde beendet: Ergebnis speichern und anzeigen. */
  endRound(
    result: RoundResult,
    rewards: RoundRewards,
    reason: 'time' | 'ammo' | 'quit',
    par: number,
  ): void {
    this.lastResult = { result, rewards, reason, par };
    this.persist();
    this.navigate('results');
  }

  quitToMenu(): void {
    this.bridge?.stopRound();
    this.bridge?.showMenuBackground();
    this.hud.hide();
    this.navigate('menu');
  }

  dailyOptions(): RoundOptions {
    const seed = dailySeed();
    const mapIds = Object.keys(MAPS) as MapId[];
    const map = at(mapIds, seed % mapIds.length);
    return { mode: 'daily', map, seed, tutorial: false };
  }

  isRoundActive(): boolean {
    return !!this.bridge?.isActive();
  }

  togglePause(): void {
    if (!this.isRoundActive() || !this.bridge) return;
    if (this.currentView === 'pause') {
      this.navigate(null);
      this.bridge.setPaused(false);
    } else if (this.currentView === null) {
      this.bridge.setPaused(true);
      this.navigate('pause');
    }
  }

  pauseGame(paused: boolean): void {
    this.bridge?.setPaused(paused);
  }

  openSettings(from: string): void {
    this.pauseReturnView = from;
    this.navigate('settings');
  }

  closeSettings(): void {
    const back = this.pauseReturnView ?? 'menu';
    this.pauseReturnView = null;
    if (back === 'pause' && this.isRoundActive()) {
      this.navigate('pause');
    } else {
      this.navigate('menu');
    }
  }

  /** Ansicht anzeigen (null = keine, Spiel sichtbar). */
  private navListeners: ((view: string | null) => void)[] = [];

  /** Listener für Ansichtswechsel (z. B. Ergebnisbildschirm befüllen). */
  onNavigate(fn: (view: string | null) => void): void {
    this.navListeners.push(fn);
  }

  navigate(view: string | null): void {
    const views = document.querySelectorAll<HTMLElement>('#ui .view');
    views.forEach((v) => {
      v.classList.add('hidden');
    });
    document.body.classList.toggle('ui-open', view !== null);
    if (view) {
      const el = document.getElementById(`view-${view}`);
      if (el) el.classList.remove('hidden');
      else console.warn(`Ansicht ${view} nicht gefunden`);
    }
    this.currentView = view;
    for (const fn of this.navListeners) fn(view);
  }

  toast(text: string, kind: '' | 'achievement' | 'challenge' | 'unlock' = '') {
    const box = document.getElementById('toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = text;
    box.appendChild(el);
    window.setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 400ms';
      window.setTimeout(() => {
        el.remove();
      }, 400);
    }, 3800);
  }

  confirm(text: string): Promise<boolean> {
    return new Promise((resolve) => {
      const modal = document.getElementById('confirm');
      const txt = document.getElementById('confirm-text');
      const yes = document.getElementById('confirm-yes');
      const no = document.getElementById('confirm-no');
      if (!modal || !txt || !yes || !no) {
        resolve(window.confirm(text));
        return;
      }
      txt.textContent = text;
      modal.classList.remove('hidden');
      const done = (ok: boolean): void => {
        modal.classList.add('hidden');
        yes.removeEventListener('click', onYes);
        no.removeEventListener('click', onNo);
        this.confirmCleanup = null;
        resolve(ok);
      };
      const onYes = (): void => {
        done(true);
      };
      const onNo = (): void => {
        done(false);
      };
      yes.addEventListener('click', onYes);
      no.addEventListener('click', onNo);
      this.confirmCleanup = () => {
        done(false);
      };
    });
  }

  /** Schließt einen offenen Bestätigungsdialog mit „Abbrechen“. */
  cancelConfirm(): boolean {
    if (!this.confirmCleanup) return false;
    this.confirmCleanup();
    return true;
  }

  setHudVisible(v: boolean): void {
    this.hud.setVisible(v);
  }
}
