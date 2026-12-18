import { describe, expect, it } from 'vitest';
import { KillTracker } from './kill-tracker';

describe('KillTracker', () => {
  it('reports no bonus for the first kill', () => {
    const tracker = new KillTracker();
    expect(tracker.registerKill(0, 'moorflatterer')).toEqual({ multiKill: false, swarmCount: 1 });
  });

  it('flags a multikill inside the window', () => {
    const tracker = new KillTracker();
    tracker.registerKill(0, 'moorflatterer');
    const fb = tracker.registerKill(800, 'schnellfeder');
    expect(fb.multiKill).toBe(true);
  });

  it('drops the multikill flag outside the window', () => {
    const tracker = new KillTracker({ multiKillWindowMs: 1000 });
    tracker.registerKill(0, 'moorflatterer');
    expect(tracker.registerKill(2000, 'schnellfeder').multiKill).toBe(false);
  });

  it('counts same-type kills as a swarm', () => {
    const tracker = new KillTracker();
    tracker.registerKill(0, 'schwarmvoegel');
    tracker.registerKill(300, 'schwarmvoegel');
    const fb = tracker.registerKill(600, 'schwarmvoegel');
    expect(fb.swarmCount).toBe(3);
  });

  it('does not mix different types into the swarm count', () => {
    const tracker = new KillTracker();
    tracker.registerKill(0, 'schwarmvoegel');
    tracker.registerKill(300, 'moorflatterer');
    expect(tracker.registerKill(600, 'schwarmvoegel').swarmCount).toBe(2);
  });

  it('prunes old kills', () => {
    const tracker = new KillTracker({ swarmWindowMs: 1000 });
    tracker.registerKill(0, 'schwarmvoegel');
    tracker.registerKill(5000, 'schwarmvoegel');
    expect(tracker.registerKill(5200, 'schwarmvoegel').swarmCount).toBe(2);
  });
});