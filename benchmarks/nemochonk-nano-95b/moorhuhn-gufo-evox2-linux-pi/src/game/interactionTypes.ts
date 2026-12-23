import type { ChainStation } from './chains';

export interface ChainTask {
  at: number;
  station: ChainStation;
  x: number;
  y: number;
  step: number;
  total: number;
}

export interface FlockTracker {
  ids: Set<number>;
  startedAt: number;
  awarded: boolean;
}
