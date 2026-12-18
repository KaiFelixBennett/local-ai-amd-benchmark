import { describe, expect, it } from 'vitest';
import { evaluateAchievements } from './achievements';
import { freshStats, makeResult } from '../game/result';
import { createDefaultSave } from './save';
import { translate } from '../i18n';

function resultWith(overrides: Partial<ReturnType<typeof makeResult>> = {}) {
  const stats = freshStats();
  stats.hits = 6; stats.shots = 6; stats.perfectHits = 5; stats.maxCombo = 20; stats.score = 7000;
  return { ...makeResult({ mode: 'classic', map: 'bog', seed: 'test' }, stats, 0), ...overrides };
}

describe('achievements', () => {
  it('unlocks only conditions met by the round', () => {
    const save = createDefaultSave();
    const unlocked = evaluateAchievements(save, resultWith());
    expect(unlocked).toContain('first-blood');
    expect(unlocked).toContain('perfect-five');
    expect(unlocked).toContain('combo-twenty');
    expect(unlocked).not.toContain('boss-slayer');
  });
});

describe('localization', () => {
  it('translates both languages and falls back to the key', () => {
    expect(translate('game.title', 'de')).toBe('Moorland Mayhem');
    expect(translate('menu.play', 'en')).toBe('Start hunt');
    expect(translate('not.a.real.key', 'de')).toBe('not.a.real.key');
  });

  it('interpolates values safely', () => {
    expect(translate('event.fog', 'de', { unused: 4 })).toBe('Dichter Nebel');
  });
});
