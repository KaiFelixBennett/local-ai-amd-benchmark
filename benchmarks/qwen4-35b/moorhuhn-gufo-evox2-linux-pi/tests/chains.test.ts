import { describe, expect, it } from 'vitest';
import { ChainTracker } from '../src/systems/chains';
import { MAPS } from '../src/config/maps';

describe('ChainTracker', () => {
  it('starts a chain at station 0 and arms the next', () => {
    const t = new ChainTracker(MAPS.moor);
    const res = t.hit('rope', 1000);
    expect(res.accepted).toBe(true);
    expect(res.chainId).toBe('bucketBell');
    expect(res.armedNow).toContain('bucket');
    expect(t.isArmed('bucket')).toBe(true);
  });

  it('completes the bucket-bell chain and reports reward', () => {
    const t = new ChainTracker(MAPS.moor);
    t.hit('rope', 1000);
    const r2 = t.hit('bucket', 1500);
    expect(r2.accepted).toBe(true);
    expect(r2.armedNow).toContain('bell');
    const r3 = t.hit('bell', 2500);
    expect(r3.completedChain).not.toBeNull();
    expect(r3.completedChain!.rewardEffect).toBe('goldenSwarm');
  });

  it('out-of-order shots do not complete chains', () => {
    const t = new ChainTracker(MAPS.moor);
    t.hit('rope', 1000);
    // shoot the bell before the bucket: bell is not armed → starts nothing
    const r = t.hit('bell', 1200);
    expect(r.completedChain).toBeNull();
  });

  it('chains expire after the window', () => {
    const t = new ChainTracker(MAPS.moor);
    t.hit('rope', 0);
    const expired = t.update(100_000);
    expect(expired).toContain('bucketBell');
    expect(t.isArmed('bucket')).toBe(false);
  });

  it('can chain reacts within window resets progress', () => {
    const t = new ChainTracker(MAPS.moor);
    t.hit('rope', 0);
    t.update(20_000); // expired
    const res = t.hit('rope', 21_000);
    expect(res.accepted).toBe(true);
  });

  it('non-chain props are rejected', () => {
    const t = new ChainTracker(MAPS.moor);
    const r = t.hit('scarecrow', 100);
    expect(r.accepted).toBe(false);
  });

  it('all maps have at least one chain and rewards', () => {
    for (const map of Object.values(MAPS)) {
      expect(map.chains.length).toBeGreaterThanOrEqual(2);
      for (const chain of map.chains) {
        expect(chain.stations.length).toBeGreaterThanOrEqual(1);
        expect(chain.rewardScore).toBeGreaterThan(0);
      }
    }
  });

  it('station prop ids exist on their map', () => {
    for (const map of Object.values(MAPS)) {
      const propIds = new Set(map.props.map((p) => p.id));
      for (const chain of map.chains) {
        for (const station of chain.stations) {
          expect(propIds.has(station.propId)).toBe(true);
          for (const next of station.leadsTo) {
            expect(propIds.has(next)).toBe(true);
          }
        }
      }
    }
  });

  it('reset clears state', () => {
    const t = new ChainTracker(MAPS.moor);
    t.hit('rope', 0);
    t.reset();
    expect(t.isArmed('bucket')).toBe(false);
  });
});
