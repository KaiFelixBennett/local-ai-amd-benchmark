import { describe, expect, it } from 'vitest';
import { defaultSave } from '../save/schema';
import { progressRows } from './progress-rows';

function midProgressSave() {
  const save = defaultSave();
  save.progress.level = 3;
  save.progress.xp = 400; // level 3 spans 300..599 XP
  save.progress.feathers = 300;
  save.progress.badges = ['first-round', 'combo-20'];
  save.progress.achievements = ['rounds-10'];
  save.progress.challengesCompleted = ['c-no-miss-20'];
  save.progress.equipped.crosshair = 'ring';
  return save;
}

describe('progressRows', () => {
  it('summarizes level, XP within level, and feather balance', () => {
    const view = progressRows(midProgressSave());
    const summary = new Map(view.summary.map((r) => [r.labelKey, r.value]));
    expect(summary.get('progress.level')).toBe('3');
    expect(summary.get('progress.xp')).toBe('100 / 300');
    expect(summary.get('progress.feathers')).toBe('300');
  });

  it('counts badges, achievements and challenges against their totals', () => {
    const view = progressRows(midProgressSave());
    const summary = new Map(view.summary.map((r) => [r.labelKey, r.value]));
    expect(summary.get('progress.badges')).toBe('2 / 7');
    expect(summary.get('progress.achievements')).toBe('1 / 6');
    expect(summary.get('progress.challenges')).toBe('1 / 8');
  });

  it('marks a feather cosmetic affordable at 300 feathers', () => {
    const view = progressRows(midProgressSave());
    const feather = view.shop.find((r) => r.category === 'crosshair' && r.id === 'feather');
    expect(feather).toMatchObject({
      unlocked: false,
      equipped: false,
      feathers: 250,
      affordable: true,
    });
    const phantom = view.shop.find((r) => r.id === 'phantom');
    expect(phantom).toMatchObject({ feathers: 600, affordable: false });
  });

  it('reports the equipped ring crosshair as unlocked at level 3', () => {
    const view = progressRows(midProgressSave());
    const ring = view.shop.find((r) => r.category === 'crosshair' && r.id === 'ring');
    expect(ring).toMatchObject({ unlocked: true, equipped: true, level: 2 });
    const dot = view.shop.find((r) => r.category === 'crosshair' && r.id === 'dot');
    expect(dot).toMatchObject({ unlocked: true, equipped: false, level: 3 });
  });

  it('lists every award with its earned state', () => {
    const view = progressRows(midProgressSave());
    expect(view.badges.find((b) => b.id === 'first-round')?.earned).toBe(true);
    expect(view.badges.find((b) => b.id === 'map-tour')?.earned).toBe(false);
    expect(view.achievements.find((a) => a.id === 'rounds-10')?.earned).toBe(true);
    expect(view.challenges.find((c) => c.id === 'c-no-miss-20')?.completed).toBe(true);
    expect(view.challenges.find((c) => c.id === 'c-perfect-5')?.completed).toBe(false);
  });

  it('covers every catalog item exactly once', () => {
    const view = progressRows(midProgressSave());
    const ids = view.shop.map((r) => `${r.category}:${r.id}`);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(4 + 3 + 4);
  });
});