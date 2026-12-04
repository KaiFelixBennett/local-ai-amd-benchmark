/**
 * Chain reaction runner: turns a ChainDef timeline into timed commands that the
 * presentation layer executes. Pure + testable.
 */

import { CHAINS, type ChainAction, type ChainDef } from '../config/envObjects';
import type { TargetKindId } from '../core/types';

export interface ChainCommand {
  action: ChainAction;
  envId?: string;
  kind?: TargetKindId;
  count?: number;
  amount?: number;
  textKey?: string;
  color?: string;
  formation?: boolean;
}

export interface ChainInstance {
  def: ChainDef;
  elapsed: number;
  nextStep: number;
  stations: number;
  done: boolean;
}

/** world-affecting steps count as chain stations (pure feedback steps do not) */
function isWorldStep(action: ChainAction): boolean {
  return action === 'hitEnv' || action === 'spawn' || action === 'particles';
}

export interface ChainTick {
  chainId: string;
  commands: ChainCommand[];
  finished: boolean;
  stations: number;
}

export class ChainRunner {
  private instances: ChainInstance[] = [];
  private completedValue = 0;
  private bestStationsValue = 0;
  private secretChainsValue: string[] = [];

  reset(): void {
    this.instances = [];
    this.completedValue = 0;
    this.bestStationsValue = 0;
    this.secretChainsValue = [];
  }

  get active(): ChainInstance[] {
    return this.instances;
  }

  get completed(): number {
    return this.completedValue;
  }

  get bestStations(): number {
    return this.bestStationsValue;
  }

  get secretChains(): string[] {
    return this.secretChainsValue;
  }

  hasActive(chainId: string): boolean {
    return this.instances.some((i) => i.def.id === chainId && !i.done);
  }

  start(chainId: string): ChainInstance | null {
    const def = CHAINS[chainId];
    if (!def) return null;
    if (this.hasActive(chainId)) return null;
    const instance: ChainInstance = { def, elapsed: 0, nextStep: 0, stations: 0, done: false };
    this.instances.push(instance);
    return instance;
  }

  update(dtSec: number): ChainTick[] {
    const ticks: ChainTick[] = [];
    for (const instance of this.instances) {
      if (instance.done) continue;
      instance.elapsed += dtSec * 1000;
      const commands: ChainCommand[] = [];
      while (
        instance.nextStep < instance.def.steps.length &&
        (instance.def.steps[instance.nextStep]?.atMs ?? 0) <= instance.elapsed
      ) {
        const step = instance.def.steps[instance.nextStep];
        if (!step) break;
        commands.push({
          action: step.action,
          envId: step.envId,
          kind: step.kind,
          count: step.count,
          amount: step.amount,
          textKey: step.textKey,
          color: step.color,
          formation: step.formation,
        });
        if (isWorldStep(step.action)) instance.stations += 1;
        instance.nextStep += 1;
      }
      const finished = instance.nextStep >= instance.def.steps.length;
      if (finished && !instance.done) {
        instance.done = true;
        this.completedValue += 1;
        this.bestStationsValue = Math.max(
          this.bestStationsValue,
          instance.stations + 1, // the initiating hit counts as a station
        );
        if (instance.def.secret && !this.secretChainsValue.includes(instance.def.id)) {
          this.secretChainsValue.push(instance.def.id);
        }
      }
      if (commands.length > 0 || finished) {
        ticks.push({
          chainId: instance.def.id,
          commands,
          finished,
          stations: instance.stations + 1,
        });
      }
    }
    this.instances = this.instances.filter((i) => !i.done);
    return ticks;
  }

  chainDef(id: string): ChainDef | undefined {
    return CHAINS[id];
  }
}
