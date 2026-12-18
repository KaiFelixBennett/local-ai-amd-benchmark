/**
 * UIManager — owns every HTML/CSS UI layer inside `#ui`:
 * full-screen views, the in-game HUD, event banners, toasts, tutorial
 * callouts, the pause overlay and the crosshair. Phaser only ever draws the
 * gameplay canvas; this class is the single DOM entry point.
 */

import type { GameContext, HudState, ResultsData, ViewId } from '../game/context';
import type { MapId, ModeId } from '../core/types';
import type { Settings } from '../systems/save';
import { CrosshairController } from './crosshair';
import { HudController } from './hud';
import { buildResults } from './results';
import {
  buildAchievements,
  buildCredits,
  buildHighscores,
  buildHowto,
  buildMaps,
  buildMenu,
  buildModes,
  buildPause,
  buildProgress,
  buildSettings,
  buildStats,
  buildTitle,
  el,
  makeButton,
  type PauseHooks,
  type ViewHooks,
} from './views';

/** Views that replace each other full-screen (everything except hud/pause). */
const FULLSCREEN_VIEWS: readonly ViewId[] = [
  'title',
  'menu',
  'modes',
  'maps',
  'howto',
  'settings',
  'highscores',
  'stats',
  'progress',
  'achievements',
  'credits',
  'results',
];

/** Escape goes back one level along this chain (title/results are leaves). */
function backTarget(view: ViewId): ViewId {
  if (view === 'maps') return 'modes';
  return 'menu';
}

export class UIManager {
  private ctx: GameContext;
  private root: HTMLElement | null = null;
  private viewLayer: HTMLElement | null = null;
  private bannerEl: HTMLElement | null = null;
  private toastLayer: HTMLElement | null = null;
  private tutorialEl: HTMLElement | null = null;
  private tutorialStep = -1;

  private hud: HudController | null = null;
  private crosshair: CrosshairController | null = null;

  private current: ViewId = 'title';
  private currentParams: unknown = undefined;
  private selectedMode: ModeId = 'classic';
  private settingsFromPause = false;
  private lastHudState: HudState | null = null;

  /** Cached setting fields so per-frame updates only touch the DOM on change. */
  private lastSettings: Settings | null = null;

  private bannerTimer = 0;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
  }

  // ------------------------------------------------------------- lifecycle

  init(root: HTMLElement): void {
    this.root = root;
    this.viewLayer = el('div', 'ui-layer ui-views');
    this.bannerEl = el('div', 'ui-banner');
    this.bannerEl.hidden = true;
    this.toastLayer = el('div', 'ui-toasts');
    this.toastLayer.setAttribute('aria-live', 'polite');
    this.tutorialEl = el('div', 'ui-tutorial');
    this.tutorialEl.hidden = true;
    root.append(this.viewLayer, this.bannerEl, this.toastLayer, this.tutorialEl);

    this.crosshair = new CrosshairController();
    const stage = root.parentElement ?? root;
    this.crosshair.attach(stage);
    this.crosshair.applySettings(this.ctx.settings());
    this.crosshair.setVisible(false);

    this.applyMotionAttr();
    window.addEventListener('keydown', this.onKeyDown);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.clearTimeout(this.bannerTimer);
    this.hud?.destroy();
    this.hud = null;
    this.crosshair?.destroy();
    this.crosshair = null;
    this.viewLayer?.replaceChildren();
    this.bannerEl?.remove();
    this.toastLayer?.remove();
    this.tutorialEl?.remove();
    this.viewLayer = null;
    this.bannerEl = null;
    this.toastLayer = null;
    this.tutorialEl = null;
    this.root = null;
    this.lastHudState = null;
    this.lastSettings = null;
  }

  // -------------------------------------------------------------- navigation

  show(view: ViewId, params?: unknown): void {
    if (!this.viewLayer) return;
    this.current = view;
    this.currentParams = params;

    // The tutorial bubble only belongs to the gameplay view; hide it on
    // pause/menus and bring it back when the round view returns.
    if (view === 'hud') {
      if (this.tutorialEl && this.tutorialStep >= 0) this.tutorialEl.hidden = false;
      this.viewLayer.replaceChildren();
      this.ensureHud();
      this.setHudVisible(true);
      this.hud?.applySettings(this.ctx.settings());
      this.crosshair?.setVisible(true);
      return;
    } else if (this.tutorialEl && !this.tutorialEl.hidden) {
      this.tutorialEl.hidden = true;
    }

    this.crosshair?.setVisible(false);

    if (view === 'pause') {
      // The pause overlay coexists with the HUD (it dims it).
      this.viewLayer.replaceChildren();
      this.setHudVisible(true);
      this.renderPause();
      return;
    }

    // Full-screen view: replaces everything; the HUD is hidden (but stays
    // mounted so its state survives) and the crosshair is off.
    this.viewLayer.replaceChildren();
    this.setHudVisible(false);
    this.renderFullscreen(view, params);
  }

  private setHudVisible(visible: boolean): void {
    if (this.hud) this.hud.root.hidden = !visible;
  }

  currentView(): ViewId {
    return this.current;
  }

  /** Re-render the current view (after language/settings changes). */
  refresh(): void {
    if (!this.root || !this.viewLayer) return;
    if (this.current === 'hud') {
      // Rebuild the HUD so localized labels update, then re-push state.
      this.hud?.destroy();
      this.hud = null;
      const hud = this.ensureHud();
      if (hud) {
        hud.applySettings(this.ctx.settings());
        if (this.lastHudState !== null) hud.update(this.lastHudState);
      }
      return;
    }
    this.show(this.current, this.currentParams);
  }

  // -------------------------------------------------------------------- HUD

  updateHud(state: HudState): void {
    this.lastHudState = state;
    this.syncSettings();
    this.ensureHud();
    this.hud?.update(state);
  }

  private ensureHud(): HudController | null {
    if (!this.hud && this.root) {
      const hud = new HudController(this.ctx);
      hud.applySettings(this.ctx.settings());
      // Only visible while playing or paused.
      hud.root.hidden = this.current !== 'hud' && this.current !== 'pause';
      this.root.append(hud.root);
      this.hud = hud;
    }
    return this.hud;
  }

  /** Diff settings every frame; only touch the DOM when something changed. */
  private syncSettings(): void {
    const s = this.ctx.settings();
    const prev = this.lastSettings;
    if (
      prev !== null &&
      prev.hudSkin === s.hudSkin &&
      prev.crosshairId === s.crosshairId &&
      prev.crosshairSize === s.crosshairSize &&
      prev.crosshairColor === s.crosshairColor &&
      prev.redGreenMode === s.redGreenMode &&
      prev.reducedMotion === s.reducedMotion
    ) {
      return;
    }
    this.lastSettings = s;
    this.hud?.applySettings(s);
    this.crosshair?.applySettings(s);
    this.applyMotionAttr();
  }

  private applyMotionAttr(): void {
    this.root?.setAttribute('data-reduced-motion', String(this.ctx.settings().reducedMotion));
  }

  // ------------------------------------------------------- banners & toasts

  announceEvent(nameKey: string, descKey: string): void {
    if (!this.bannerEl) return;
    const title = el('div', 'banner-title', this.ctx.i18n.t(nameKey));
    const desc = el('div', 'banner-desc', this.ctx.i18n.t(descKey));
    this.bannerEl.replaceChildren(title, desc);
    this.bannerEl.hidden = false;
    this.bannerEl.classList.remove('show');
    void this.bannerEl.offsetWidth; // restart the CSS animation
    this.bannerEl.classList.add('show');
    window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => {
      this.bannerEl?.classList.remove('show');
      if (this.bannerEl) this.bannerEl.hidden = true;
    }, 2600);
  }

  toast(message: string, icon?: string): void {
    if (!this.toastLayer) return;
    const t = el('div', 'ui-toast');
    if (icon !== undefined && icon !== '') t.append(el('span', 'toast-icon', icon));
    t.append(el('span', 'toast-text', message));
    this.toastLayer.append(t);
    while (this.toastLayer.children.length > 4) {
      this.toastLayer.firstElementChild?.remove();
    }
    window.setTimeout(() => {
      t.classList.add('out');
      window.setTimeout(() => t.remove(), 350);
    }, 3000);
  }

  // --------------------------------------------------------------- tutorial

  showTutorialStep(step: number): void {
    if (!this.tutorialEl) return;
    this.tutorialStep = step;
    if (step < 0) {
      this.tutorialEl.hidden = true;
      this.tutorialEl.replaceChildren();
      return;
    }
    const key = `tutorial.step${step}`;
    if (!this.ctx.i18n.has(key)) {
      this.tutorialEl.hidden = true;
      return;
    }
    this.tutorialEl.replaceChildren();
    const bubble = el('div', 'tutorial-bubble');
    bubble.append(el('div', 'tutorial-text', this.ctx.i18n.t(key)));
    const next = makeButton(this.ctx.i18n.t('ui.continue'), 'btn-primary btn-small', () => {
      this.ctx.actions.markTutorialDone();
      this.showTutorialStep(-1);
    });
    bubble.append(next);
    this.tutorialEl.append(bubble);
    this.tutorialEl.hidden = false;
  }

  // -------------------------------------------------------------- internals

  private makeHooks(): ViewHooks {
    return {
      back: () => this.goBack(),
      refresh: () => this.refresh(),
      selectMode: (modeId: ModeId) => {
        this.selectedMode = modeId;
      },
      startRound: (modeId: ModeId, mapId: MapId) => {
        this.ctx.actions.startRound(modeId, mapId);
      },
      currentMode: () => this.selectedMode,
    };
  }

  private goBack(): void {
    if (this.current === 'settings' && this.settingsFromPause) {
      this.settingsFromPause = false;
      this.ctx.actions.navigate('pause');
      return;
    }
    if (FULLSCREEN_VIEWS.includes(this.current)) {
      this.ctx.actions.navigate(backTarget(this.current));
    }
  }

  private renderFullscreen(view: ViewId, params?: unknown): void {
    if (!this.viewLayer) return;
    const hooks = this.makeHooks();
    let node: HTMLElement | null = null;
    switch (view) {
      case 'title':
        node = buildTitle(this.ctx, hooks);
        break;
      case 'menu':
        node = buildMenu(this.ctx, hooks);
        break;
      case 'modes':
        node = buildModes(this.ctx, hooks);
        break;
      case 'maps':
        node = buildMaps(this.ctx, hooks);
        break;
      case 'howto':
        node = buildHowto(this.ctx, hooks);
        break;
      case 'settings':
        node = buildSettings(this.ctx, hooks);
        break;
      case 'highscores':
        node = buildHighscores(this.ctx, hooks);
        break;
      case 'stats':
        node = buildStats(this.ctx, hooks);
        break;
      case 'progress':
        node = buildProgress(this.ctx, hooks);
        break;
      case 'achievements':
        node = buildAchievements(this.ctx, hooks);
        break;
      case 'credits':
        node = buildCredits(this.ctx, hooks);
        break;
      case 'results': {
        const data = params as ResultsData | undefined;
        node = data === undefined ? buildMenu(this.ctx, hooks) : buildResults(this.ctx, data);
        break;
      }
      default:
        node = null;
    }
    if (node !== null) this.viewLayer.append(node);
  }

  private renderPause(): void {
    if (!this.viewLayer) return;
    const hooks: PauseHooks = {
      score: this.lastHudState?.score ?? 0,
      onResume: () => this.ctx.actions.resumeRound(),
      onRestart: () => this.ctx.actions.restartRound(),
      onSettings: () => {
        this.settingsFromPause = true;
        this.show('settings');
      },
      onQuit: () => this.ctx.actions.quitToMenu(),
    };
    this.viewLayer.append(buildPause(this.ctx, hooks));
  }

  /**
   * Bubble-phase listener: the settings key-rebind capture listener runs
   * earlier (capture phase) and calls stopImmediatePropagation, so an
   * in-progress rebind never triggers a back-navigation here.
   */
  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape') return;
    // HUD and pause are scene-owned (Escape is the default pause key there);
    // title and results are leaves with explicit buttons.
    if (this.current === 'hud' || this.current === 'pause') return;
    if (this.current === 'title' || this.current === 'results') return;
    this.goBack();
  };
}
