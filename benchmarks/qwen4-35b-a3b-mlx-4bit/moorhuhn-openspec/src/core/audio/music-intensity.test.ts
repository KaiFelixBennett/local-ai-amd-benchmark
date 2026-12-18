import { describe, expect, it } from 'vitest';
import type { SpawnPhase } from '../targets/definitions';
import {
  MUSIC_ARPEGGIO_THRESHOLD,
  MUSIC_PERCUSSION_THRESHOLD,
  musicIntensity,
  type MusicIntensityInput,
} from './music-intensity';

const base: MusicIntensityInput = {
  phase: 'buildup',
  combo: 0,
  bossActive: false,
  eventActive: false,
};

describe('musicIntensity', () => {
  it('orders phases from calm to finale', () => {
    const order: SpawnPhase[] = ['intro', 'recovery', 'buildup', 'event', 'finale'];
    const values = order.map((phase) => musicIntensity({ ...base, phase }));
    for (let i = 1; i < values.length; i++) {
      expect(values[i]!).toBeGreaterThan(values[i - 1]!);
    }
    expect(musicIntensity({ ...base, phase: null })).toBeLessThan(values[0]!);
  });

  it('raises intensity monotonically with the combo, capped', () => {
    let previous = -1;
    for (let combo = 0; combo <= 60; combo += 1) {
      const value = musicIntensity({ ...base, combo });
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
    // Combo alone reaches at most base + 0.3.
    expect(musicIntensity({ ...base, combo: 100 })).toBeCloseTo(0.45 + 0.3, 6);
  });

  it('adds boss and event boosts and stays within 0..1', () => {
    const plain = musicIntensity(base);
    const boss = musicIntensity({ ...base, bossActive: true });
    const event = musicIntensity({ ...base, eventActive: true });
    expect(boss).toBeCloseTo(plain + 0.25, 6);
    expect(event).toBeCloseTo(plain + 0.1, 6);
    const max = musicIntensity({
      phase: 'finale',
      combo: 200,
      bossActive: true,
      eventActive: true,
    });
    expect(max).toBe(1);
    expect(musicIntensity({ ...base, combo: -5 })).toBeGreaterThanOrEqual(0);
  });

  it('crosses the layer thresholds in a sensible order', () => {
    expect(MUSIC_ARPEGGIO_THRESHOLD).toBeLessThan(MUSIC_PERCUSSION_THRESHOLD);
    expect(musicIntensity({ ...base, phase: 'intro', combo: 0 })).toBeLessThan(
      MUSIC_ARPEGGIO_THRESHOLD,
    );
    expect(
      musicIntensity({ ...base, phase: 'finale', combo: 20, bossActive: true }),
    ).toBeGreaterThanOrEqual(MUSIC_PERCUSSION_THRESHOLD);
  });
});