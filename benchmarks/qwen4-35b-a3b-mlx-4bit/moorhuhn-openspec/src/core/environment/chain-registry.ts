import {
  ENVIRONMENT_DEFINITIONS,
  type EnvironmentTypeId,
} from './environment-definitions';
import { TARGET_DEFINITIONS } from '../targets/definitions';
import { effectBoundsError, type EnvironmentEffect } from './effects';
import type { MapId } from '../maps/map-definitions';

/** One scheduled step of a chain: activates another object or applies an effect. */
export type ChainStep =
  | { delayMs: number; activate: EnvironmentTypeId }
  | { delayMs: number; effect: EnvironmentEffect };

export interface ChainDefinition {
  id: string;
  trigger: EnvironmentTypeId;
  /** Delays are relative to the trigger hit and must not decrease. */
  steps: readonly ChainStep[];
  /** Maps this secret chain belongs to; omitted means available everywhere. */
  maps?: readonly MapId[];
}

export const CHAIN_DEFINITIONS: Record<string, ChainDefinition> = {
  'bucket-bell-swarm': {
    id: 'bucket-bell-swarm',
    trigger: 'bucket',
    steps: [
      { delayMs: 250, activate: 'bucket' },
      { delayMs: 550, activate: 'bell' },
      { delayMs: 950, effect: { kind: 'hiddenSpawn', targetId: 'goldschnabel', count: 4 } },
    ],
  },
  'lantern-scarecrow-cache': {
    id: 'lantern-scarecrow-cache',
    trigger: 'lantern',
    steps: [
      { delayMs: 250, activate: 'lantern' },
      { delayMs: 550, activate: 'scarecrow' },
      { delayMs: 900, effect: { kind: 'hiddenSpawn', targetId: 'korkenzieher', count: 1 } },
    ],
  },
  'can-rattle-startle': {
    id: 'can-rattle-startle',
    trigger: 'cans',
    steps: [
      { delayMs: 150, activate: 'cans' },
      { delayMs: 350, effect: { kind: 'startle', radius: 260 } },
    ],
  },
  'mushroom-spores-slow': {
    id: 'mushroom-spores-slow',
    trigger: 'mushroom',
    steps: [
      { delayMs: 200, activate: 'mushroom' },
      { delayMs: 300, effect: { kind: 'timeSlow', factor: 0.5, durationMs: 3000 } },
    ],
  },
  'water-splash-bonus': {
    id: 'water-splash-bonus',
    trigger: 'water',
    steps: [
      { delayMs: 200, activate: 'water' },
      { delayMs: 250, effect: { kind: 'bonusTime', seconds: 5 } },
    ],
  },
  'windmill-gust-multiplier': {
    id: 'windmill-gust-multiplier',
    trigger: 'windmill',
    steps: [
      { delayMs: 300, activate: 'windmill' },
      { delayMs: 350, effect: { kind: 'multiplier', factor: 2, durationMs: 6000 } },
    ],
  },
  // Nebelmoor secret: rotten crates collapse into a spore cache that
  // startles two reed stalk ambushers out of hiding.
  'crate-spore-cache': {
    id: 'crate-spore-cache',
    trigger: 'holzkasten',
    maps: ['nebelmoor'],
    steps: [
      { delayMs: 250, activate: 'holzkasten' },
      { delayMs: 550, activate: 'mushroom' },
      { delayMs: 950, effect: { kind: 'hiddenSpawn', targetId: 'schilfschleicher', count: 2 } },
    ],
  },
  // Sturmklippen secret: the lighthouse beam flickers, a gale rattles the
  // cans and two divers burst out of the surf.
  'lighthouse-gale-startle': {
    id: 'lighthouse-gale-startle',
    trigger: 'leuchtturm',
    maps: ['sturmklippen'],
    steps: [
      { delayMs: 200, activate: 'leuchtturm' },
      { delayMs: 450, effect: { kind: 'startle', radius: 300 } },
      { delayMs: 800, effect: { kind: 'hiddenSpawn', targetId: 'klippentaucher', count: 2 } },
    ],
  },
  // Mondbruch secret: touching the glow plant wakes the wisp ritual —
  // three wisps circle and the hunter gains bonus time.
  'glowplant-wisp-ritual': {
    id: 'glowplant-wisp-ritual',
    trigger: 'lichtpflanze',
    maps: ['mondbruch'],
    steps: [
      { delayMs: 250, activate: 'lichtpflanze' },
      { delayMs: 600, effect: { kind: 'hiddenSpawn', targetId: 'irlewicht', count: 3 } },
      { delayMs: 900, effect: { kind: 'bonusTime', seconds: 3 } },
    ],
  },
  // Global five-station cascade: the bucket knock rings the bell, which
  // wakes the scarecrow, which spins the windmill, which flushes a pair of
  // corkscrews. Available on every map so the five-station challenge is
  // achievable anywhere.
  'grand-cascade': {
    id: 'grand-cascade',
    trigger: 'bucket',
    steps: [
      { delayMs: 250, activate: 'bucket' },
      { delayMs: 550, activate: 'bell' },
      { delayMs: 850, activate: 'scarecrow' },
      { delayMs: 1150, activate: 'windmill' },
      { delayMs: 1500, effect: { kind: 'hiddenSpawn', targetId: 'korkenzieher', count: 2 } },
    ],
  },
};

export const MIN_CHAIN_COUNT = 5;

/** Chains triggered by the given object (empty when it triggers nothing). */
export function chainsFor(trigger: EnvironmentTypeId): readonly ChainDefinition[] {
  return Object.values(CHAIN_DEFINITIONS).filter((chain) => chain.trigger === trigger);
}

/** Validates the whole registry; returns a list of violations (empty = ok). */
export function validateChainRegistry(): string[] {
  const errors: string[] = [];
  const chains = Object.values(CHAIN_DEFINITIONS);
  if (chains.length < MIN_CHAIN_COUNT) {
    errors.push(`registry has ${chains.length} chains, needs >= ${MIN_CHAIN_COUNT}`);
  }
  for (const chain of chains) {
    if (!ENVIRONMENT_DEFINITIONS[chain.trigger]) {
      errors.push(`${chain.id}: unknown trigger ${chain.trigger}`);
    }
    let previousDelay = 0;
    for (const step of chain.steps) {
      if (step.delayMs < previousDelay) {
        errors.push(`${chain.id}: step delay ${step.delayMs} decreases`);
      }
      previousDelay = step.delayMs;
      if ('activate' in step) {
        if (!ENVIRONMENT_DEFINITIONS[step.activate]) {
          errors.push(`${chain.id}: unknown activate ${step.activate}`);
        }
      } else {
        const boundsError = effectBoundsError(step.effect);
        if (boundsError) errors.push(`${chain.id}: ${boundsError}`);
        if (
          step.effect.kind === 'hiddenSpawn' &&
          !TARGET_DEFINITIONS[step.effect.targetId]
        ) {
          errors.push(`${chain.id}: unknown hiddenSpawn target ${step.effect.targetId}`);
        }
      }
    }
  }
  return errors;
}