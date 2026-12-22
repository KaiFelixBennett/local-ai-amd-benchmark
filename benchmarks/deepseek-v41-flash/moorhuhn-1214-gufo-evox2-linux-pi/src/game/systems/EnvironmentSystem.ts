import Phaser from 'phaser';
import type { ChainReactionConfig, EnvObjectConfig, MapConfig } from '../../config/maps';
import { envFrameCount, envTextureKey } from '../art/dimensions';
import type { EnvObjectKind } from '../../config/maps';
import { FX_TEXTURE_KEYS } from '../art/generate';

const CHAIN_STEP_DELAY_MS = 540;
const OBJECT_COOLDOWN_MS = 1950;

export interface EnvTriggerContext {
  manual: boolean;
  chainId: string | null;
  chainLabelKey: string | null;
  chainStep: number;
  chainTotal: number;
  chainCompleted: boolean;
  newlyDiscovered: boolean;
  chain: ChainReactionConfig | null;
  object: EnvObjectConfig;
}

export interface EnvClickOutcome {
  triggered: boolean;
  cooldown: boolean;
  object: EnvObjectConfig | null;
  context: EnvTriggerContext | null;
}

interface EnvActor {
  cfg: EnvObjectConfig;
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  baseScale: number;
  baseAlpha: number;
  phase: number;
  popMs: number;
  cooldownUntilMs: number;
}

interface ChainRuntime {
  chain: ChainReactionConfig;
  active: boolean;
  done: boolean;
  index: number;
  nextAtMs: number;
}

export type EnvTriggerCallback = (context: EnvTriggerContext) => void;

/**
 * Interaktive Umgebungsobjekte inklusive versteckter Fundstücke und
 * automatisch kaskadierender Kettenreaktionen.
 */
export class EnvironmentSystem {
  private readonly actors: EnvActor[] = [];
  private readonly cfgById = new Map<string, EnvObjectConfig>();
  private readonly chains: ChainRuntime[];
  private readonly discovered = new Set<string>();
  private readonly triggered = new Set<string>();
  private readonly hiddenIds: string[] = [];
  private readonly accentTint: number;
  private visualMs = 0;
  private revealActive = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: MapConfig,
    private readonly onTrigger: EnvTriggerCallback,
  ) {
    this.accentTint = Phaser.Display.Color.HexStringToColor(map.palette.accent).color;
    this.chains = map.chains.map((chain) => ({ chain, active: false, done: false, index: 0, nextAtMs: 0 }));
    map.objects.forEach((cfg, index) => {
      this.cfgById.set(cfg.id, cfg);
      const scale = cfg.scale ?? 1;
      const baseAlpha = cfg.alpha ?? 1;
      const depth = cfg.foreground ? 27 : 6.4 + cfg.y * 0.004;
      const glow = this.scene.add
        .image(cfg.x, cfg.y, FX_TEXTURE_KEYS.mote)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(this.accentTint)
        .setAlpha(0)
        .setDepth(depth - 0.1)
        .setDisplaySize(cfg.radius * 3.2, cfg.radius * 3.2);
      const sprite = this.scene.add
        .image(cfg.x, cfg.y, envTextureKey(this.map.id, cfg.kind, 0))
        .setScale(scale)
        .setAlpha(baseAlpha)
        .setDepth(depth);
      const actor: EnvActor = {
        cfg,
        sprite,
        glow,
        baseScale: scale,
        baseAlpha,
        phase: index * 1.37,
        popMs: 0,
        cooldownUntilMs: 0,
      };
      this.actors.push(actor);
      if (cfg.hidden) this.hiddenIds.push(cfg.id);
    });
  }

  get hiddenTotal(): number {
    return this.hiddenIds.length;
  }

  get hiddenFound(): number {
    return this.hiddenIds.filter((id) => this.discovered.has(id)).length;
  }

  get discoveredObjectIds(): string[] {
    return Array.from(this.discovered);
  }

  get envObjectsHit(): number {
    return this.triggered.size;
  }

  get envObjectsTotal(): number {
    return this.actors.length;
  }

  setRevealActive(active: boolean): void {
    this.revealActive = active;
  }

  /** Aktuell erwartete Ketten-Schritte (für Hinweis-Glühen). */
  private expectedObjectIds(): Set<string> {
    const expected = new Set<string>();
    for (const state of this.chains) {
      if (!state.active || state.done) continue;
      const id = state.chain.steps[state.index];
      if (id) expected.add(id);
    }
    return expected;
  }

  update(dtMs: number, elapsedMs: number): void {
    this.visualMs += dtMs;
    const expected = this.expectedObjectIds();

    for (const actor of this.actors) {
      const { cfg, sprite, glow } = actor;
      // Frame-Animation für bewegte Objekte.
      const frameCount = envFrameCount(cfg.kind as EnvObjectKind);
      let frame = 0;
      if (frameCount > 1) {
        if (cfg.kind === 'windmill') frame = Math.floor(this.visualMs / 150) % frameCount;
        else if (cfg.kind === 'water') frame = Math.floor(this.visualMs / 720 + actor.phase) % frameCount;
        else if (cfg.kind === 'firefly') frame = Math.floor(this.visualMs / 280 + actor.phase) % frameCount;
        else frame = Math.floor(this.visualMs / 420 + actor.phase) % frameCount;
      }
      sprite.setTexture(envTextureKey(this.map.id, cfg.kind, frame));

      // Kurzes Aufhüpfen beim Auslösen.
      if (actor.popMs > 0) {
        actor.popMs = Math.max(0, actor.popMs - dtMs);
        const progress = 1 - actor.popMs / 430;
        const curve = Math.sin(progress * Math.PI);
        sprite.setScale(actor.baseScale * (1 + curve * 0.19));
        sprite.setRotation(Math.sin(progress * Math.PI * 3) * 0.1 * curve);
      } else {
        sprite.setScale(actor.baseScale);
        sprite.setRotation(0);
      }

      // Deckkraft verborgener Objekte.
      const isDiscovered = this.discovered.has(cfg.id);
      const reveal = this.revealActive && cfg.hidden && !isDiscovered;
      if (cfg.hidden && !isDiscovered) {
        sprite.setAlpha(reveal ? 0.86 + Math.sin(this.visualMs / 210 + actor.phase) * 0.09 : actor.baseAlpha);
      } else {
        sprite.setAlpha(actor.baseAlpha);
      }

      // Abklingzeit visuell abdunkeln.
      const cooling = actor.cooldownUntilMs > elapsedMs;
      if (cooling) sprite.setTint(0xbcb9b2);
      else sprite.clearTint();

      const isExpected = expected.has(cfg.id);
      if (reveal || isExpected) {
        const pulse = 0.32 + Math.sin(this.visualMs / 180 + actor.phase) * 0.16;
        glow.setAlpha(pulse);
      } else if (cfg.hidden && isDiscovered) {
        glow.setAlpha(0.08);
      } else {
        glow.setAlpha(0);
      }
    }

    // Automatische Kettenschritte auslösen.
    for (const state of this.chains) {
      if (!state.active || state.done) continue;
      if (elapsedMs < state.nextAtMs) continue;
      const nextId = state.chain.steps[state.index];
      if (!nextId) {
        state.active = false;
        state.done = true;
        continue;
      }
      const cfg = this.cfgById.get(nextId);
      const actor = cfg ? this.findActor(cfg.id) : undefined;
      if (!cfg || !actor) {
        state.active = false;
        continue;
      }
      if (actor.cooldownUntilMs > elapsedMs) {
        state.nextAtMs = elapsedMs + 120;
        continue;
      }
      const stepIndex = state.index;
      const completed = this.completeChainStep(state, elapsedMs);
      this.triggerActor(actor, {
        manual: false,
        chainId: state.chain.id,
        chainLabelKey: state.chain.labelKey,
        chainStep: stepIndex,
        chainTotal: state.chain.steps.length,
        chainCompleted: completed,
        newlyDiscovered: false,
        chain: state.chain,
        object: cfg,
      }, elapsedMs);
    }
  }

  /** Linksklick auf ein Umgebungsobjekt. */
  clickAt(x: number, y: number, elapsedMs: number): EnvClickOutcome {
    let best: EnvActor | null = null;
    let bestScore = Infinity;
    for (const actor of this.actors) {
      const cfg = actor.cfg;
      const scale = cfg.scale ?? 1;
      const radius = cfg.radius * Math.max(0.88, scale * 0.93);
      const dist = Math.hypot(x - cfg.x, y - cfg.y);
      if (dist <= radius) {
        const normalized = dist / radius;
        if (normalized < bestScore) {
          bestScore = normalized;
          best = actor;
        }
      }
    }
    if (!best) return { triggered: false, cooldown: false, object: null, context: null };
    const cfg = best.cfg;
    if (best.cooldownUntilMs > elapsedMs) {
      return { triggered: false, cooldown: true, object: cfg, context: null };
    }

    const context = this.prepareManualContext(cfg, elapsedMs);
    this.triggerActor(best, context, elapsedMs);
    return { triggered: true, cooldown: false, object: cfg, context };
  }

  private prepareManualContext(cfg: EnvObjectConfig, elapsedMs: number): EnvTriggerContext {
    // 1) Startet dieses Objekt eine noch nicht begonnene Kette?
    const startable = this.chains.find(
      (state) => !state.active && !state.done && state.chain.id === cfg.chainId && state.chain.steps[0] === cfg.id,
    );
    if (startable) {
      const total = startable.chain.steps.length;
      if (total <= 1) {
        startable.active = false;
        startable.done = true;
        startable.index = total;
      } else {
        startable.active = true;
        startable.index = 1;
        startable.nextAtMs = elapsedMs + CHAIN_STEP_DELAY_MS;
      }
      return {
        manual: true,
        chainId: startable.chain.id,
        chainLabelKey: startable.chain.labelKey,
        chainStep: 0,
        chainTotal: total,
        chainCompleted: total <= 1,
        newlyDiscovered: false,
        chain: startable.chain,
        object: cfg,
      };
    }

    // 2) Ist dieses Objekt der nächste erwartete Schritt einer aktiven Kette?
    const active = this.chains.find(
      (state) => state.active && !state.done && state.chain.steps[state.index] === cfg.id,
    );
    if (active) {
      const stepIndex = active.index;
      const completed = this.completeChainStep(active, elapsedMs);
      return {
        manual: true,
        chainId: active.chain.id,
        chainLabelKey: active.chain.labelKey,
        chainStep: stepIndex,
        chainTotal: active.chain.steps.length,
        chainCompleted: completed,
        newlyDiscovered: false,
        chain: active.chain,
        object: cfg,
      };
    }

    return {
      manual: true,
      chainId: null,
      chainLabelKey: null,
      chainStep: 0,
      chainTotal: 1,
      chainCompleted: false,
      newlyDiscovered: false,
      chain: null,
      object: cfg,
    };
  }

  private completeChainStep(state: ChainRuntime, elapsedMs: number): boolean {
    const total = state.chain.steps.length;
    const stepIndex = state.index;
    if (stepIndex >= total - 1) {
      state.active = false;
      state.done = true;
      state.index = total;
      state.nextAtMs = 0;
      return true;
    }
    state.index = stepIndex + 1;
    state.nextAtMs = elapsedMs + CHAIN_STEP_DELAY_MS;
    return false;
  }

  private triggerActor(actor: EnvActor, context: EnvTriggerContext, elapsedMs: number): void {
    const cfg = actor.cfg;
    actor.cooldownUntilMs = elapsedMs + OBJECT_COOLDOWN_MS;
    actor.popMs = 430;
    const newlyDiscovered = Boolean(cfg.hidden) && !this.discovered.has(cfg.id);
    if (cfg.hidden) this.discovered.add(cfg.id);
    this.triggered.add(cfg.id);
    this.onTrigger({ ...context, newlyDiscovered });
  }

  private findActor(id: string): EnvActor | undefined {
    return this.actors.find((actor) => actor.cfg.id === id);
  }

  destroy(): void {
    for (const actor of this.actors) {
      actor.sprite.destroy();
      actor.glow.destroy();
    }
    this.actors.length = 0;
  }
}
