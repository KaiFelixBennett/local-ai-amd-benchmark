import { describe, expect, it } from 'vitest';
import { EventDirector } from './events';
import { SeededRandom } from './rng';
import { makeFlightPath } from './spawn';

describe('daily event determinism', () => {
  it('produces the same event and boss sequence for the same seed', () => {
    const a = new EventDirector('daily', 'bog', new SeededRandom('daily-2026-04-01'));
    const b = new EventDirector('daily', 'bog', new SeededRandom('daily-2026-04-01'));
    const simplify = (director: EventDirector) => director.update(100, 1).map((trigger) => ({ kind: trigger.kind, boss: trigger.bossKind }));
    expect(simplify(a)).toEqual(simplify(b));
  });
});

describe('flight path entries', () => {
  it('uses all four screen edges across deterministic seeds', () => {
    const edges = new Set<string>();
    for (let i = 0; i < 80; i += 1) {
      const path = makeFlightPath('moorflatterer', new SeededRandom(`edge-${i}`));
      if (path.start.x === -100) edges.add('left');
      if (path.start.x === 1380) edges.add('right');
      if (path.start.y === -100) edges.add('top');
      if (path.start.y === 820) edges.add('bottom');
    }
    expect(edges).toEqual(new Set(['left', 'right', 'top', 'bottom']));
  });
});
