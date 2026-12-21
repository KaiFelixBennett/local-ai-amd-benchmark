import { describe, expect, it } from 'vitest';
import { BOSS_IDS, BOSSES } from '../src/game/config/bosses';
import { BossState } from '../src/game/systems/bossState';

function fighting(id: (typeof BOSS_IDS)[number], introSec = 2.2): BossState {
  const b = new BossState(id, introSec);
  b.update(0, introSec);
  expect(b.status).toBe('fighting');
  return b;
}

describe('BossState intro', () => {
  it('starts in intro with full hp and is invulnerable', () => {
    const b = new BossState('eisenbart');
    expect(b.status).toBe('intro');
    expect(b.hp).toBe(BOSSES.eisenbart.maxHp);
    expect(b.vulnerable).toBe(false);
    const r = b.hit(true);
    expect(r).toMatchObject({ damage: 0, phaseChanged: false, defeated: false });
    expect(b.hp).toBe(BOSSES.eisenbart.maxHp);
    expect(b.hits).toBe(0);
  });

  it('starts fighting after the intro and does not count intro time', () => {
    const b = new BossState('eisenbart', 2);
    expect(b.update(1, 1)).toBeNull();
    expect(b.status).toBe('intro');
    expect(b.fightTime).toBe(0);
    b.update(0.5, 2);
    expect(b.status).toBe('fighting');
    expect(b.vulnerable).toBe(true);
    expect(b.fightTime).toBe(0.5);
    expect(b.timeLeft).toBe(BOSSES.eisenbart.timeLimitSec - 0.5);
  });
});

describe('BossState damage and phases', () => {
  it('normal hits deal 1, perfect hits deal perfectDamage', () => {
    const b = fighting('eisenbart');
    expect(b.hit(false).damage).toBe(1);
    expect(b.hp).toBe(23);
    expect(b.hit(true).damage).toBe(BOSSES.eisenbart.perfectDamage);
    expect(b.hp).toBe(21);
    expect(b.hits).toBe(2);
  });

  it('transitions phases exactly at the hp thresholds', () => {
    const cfg = BOSSES.eisenbart; // 24 hp, thresholds 0.66 and 0.33
    const b = fighting('eisenbart');
    const changes: number[] = [];
    while (b.status === 'fighting') {
      const r = b.hit(false);
      if (r.phaseChanged) changes.push(b.hp);
      expect(r.phase).toBe(cfg.phases[b.phaseIndex]);
      // phase always matches the hp fraction
      let expected = 0;
      cfg.phases.forEach((p, i) => {
        if (i > 0 && b.hpFraction <= p.hpThreshold) expected = i;
      });
      expect(b.phaseIndex).toBe(expected);
    }
    expect(changes).toEqual([15, 7]);
    expect(b.phaseIndex).toBe(2);
  });

  it('phases never go backwards and every boss reaches its last phase', () => {
    for (const id of BOSS_IDS) {
      const b = fighting(id);
      let last = 0;
      let perfect = false;
      while (b.status === 'fighting') {
        b.hit((perfect = !perfect));
        expect(b.phaseIndex).toBeGreaterThanOrEqual(last);
        last = b.phaseIndex;
      }
      expect(b.phaseIndex).toBe(BOSSES[id].phases.length - 1);
      expect(b.status).toBe('defeated');
    }
  });

  it('is defeated at 0 hp, never goes negative and ignores further hits', () => {
    const b = fighting('loopington');
    b.hp = 1;
    const r = b.hit(true);
    expect(r.defeated).toBe(true);
    expect(r.damage).toBe(BOSSES.loopington.perfectDamage);
    expect(b.hp).toBe(0);
    expect(b.status).toBe('defeated');
    expect(b.vulnerable).toBe(false);
    expect(b.hit(true)).toMatchObject({ damage: 0, defeated: false });
    expect(b.update(100, 100)).toBeNull();
    expect(b.status).toBe('defeated');
  });
});

describe('BossState escape', () => {
  it('escapes once the time limit is reached', () => {
    const cfg = BOSSES.mondmaske;
    const b = fighting('mondmaske');
    let escapedAt = -1;
    for (let i = 1; i <= 60 * 40; i++) {
      const r = b.update(1 / 60, 2.2 + i / 60);
      if (r === 'escaped') {
        expect(escapedAt).toBe(-1);
        escapedAt = i / 60;
      }
    }
    expect(escapedAt).toBeGreaterThan(cfg.timeLimitSec - 0.05);
    expect(escapedAt).toBeLessThan(cfg.timeLimitSec + 0.05);
    expect(b.status).toBe('escaped');
    expect(b.timeLeft).toBe(0);
    expect(b.hit(true).damage).toBe(0);
    expect(b.update(1, 100)).toBeNull();
  });
});
