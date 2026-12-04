import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ACHIEVEMENTS, CHALLENGES } from '../src/config/challenges';
import { CHAINS, ENV_OBJECTS, SECRET_ENV_IDS } from '../src/config/envObjects';
import { ROUND_EVENTS } from '../src/config/events';
import { MAPS, MAP_IDS } from '../src/config/maps';
import { MINI_BOSSES } from '../src/config/minibosses';
import { MODES, MODE_IDS } from '../src/config/modes';
import { TARGETS, TARGET_IDS } from '../src/config/targets';
import { CROSSHAIRS, CROSSHAIR_COLORS, HUD_SKINS, WEAPON_SKINS } from '../src/config/cosmetics';
import { DICTIONARIES } from '../src/i18n';

const keys = Object.keys(DICTIONARIES.de);
const has = (key: string | undefined): boolean => (key ? keys.includes(key) : false);

describe('content configuration integrity', () => {
  it('ships the promised amount of content', () => {
    expect(TARGET_IDS.length).toBeGreaterThanOrEqual(14);
    expect(MODE_IDS.length).toBeGreaterThanOrEqual(6);
    expect(MAP_IDS.length).toBe(3);
    expect(ROUND_EVENTS.length).toBeGreaterThanOrEqual(12);
    expect(MINI_BOSSES.length).toBeGreaterThanOrEqual(3);
    expect(CHALLENGES.length).toBeGreaterThanOrEqual(12);
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(12);
    expect(Object.keys(CHAINS).length).toBeGreaterThanOrEqual(5);
  });

  it('every target has localised name, blurb and humor lines', () => {
    for (const id of TARGET_IDS) {
      const def = TARGETS[id];
      expect(has(def.nameKey), `name ${id}`).toBe(true);
      expect(has(def.blurbKey), `blurb ${id}`).toBe(true);
      for (const line of def.humor.deaths) expect(has(line), `death ${id}:${line}`).toBe(true);
      for (const line of def.humor.onHit ?? []) expect(has(line)).toBe(true);
      expect(def.hitboxRadius).toBeGreaterThan(8);
      expect(def.baseScore).toBeGreaterThan(0);
      expect(def.pathKinds.length).toBeGreaterThan(0);
    }
  });

  it('modes, maps, events, bosses, chains and goals are all localised', () => {
    for (const id of MODE_IDS) expect(has(MODES[id].nameKey) && has(MODES[id].blurbKey)).toBe(true);
    for (const id of MAP_IDS) expect(has(MAPS[id].nameKey) && has(MAPS[id].blurbKey)).toBe(true);
    for (const ev of ROUND_EVENTS) expect(has(ev.nameKey) && has(ev.blurbKey)).toBe(true);
    for (const boss of MINI_BOSSES) {
      expect(has(boss.nameKey) && has(boss.blurbKey)).toBe(true);
      for (const line of [...boss.humor.intro, ...boss.humor.death, ...boss.humor.phase]) expect(has(line)).toBe(true);
      expect(boss.phases.length).toBeGreaterThanOrEqual(2);
    }
    for (const chain of Object.values(CHAINS)) expect(has(chain.nameKey) && has(chain.blurbKey)).toBe(true);
    for (const goal of [...CHALLENGES, ...ACHIEVEMENTS]) expect(has(goal.nameKey) && has(goal.descKey)).toBe(true);
    for (const env of Object.values(ENV_OBJECTS)) expect(has(env.nameKey) && has(env.blurbKey)).toBe(true);
  });

  it('every map scenery entry exists and every chain target is a real prop', () => {
    for (const mapId of MAP_IDS) {
      const map = MAPS[mapId];
      expect(map.scenery.length).toBeGreaterThanOrEqual(8);
      for (const entry of map.scenery) {
        expect(ENV_OBJECTS[entry.id], `${mapId}:${entry.id}`).toBeDefined();
        expect(entry.x).toBeGreaterThanOrEqual(0);
        expect(entry.x).toBeLessThanOrEqual(1);
      }
      expect(map.exclusiveEnv.length).toBeGreaterThan(0);
      expect(ENV_OBJECTS[map.exclusiveEnv[0] as string]).toBeDefined();
    }
    for (const chain of Object.values(CHAINS)) {
      for (const step of chain.steps) {
        if (step.envId) expect(ENV_OBJECTS[step.envId], `${chain.id}:${step.envId}`).toBeDefined();
        if (step.kind) expect(TARGETS[step.kind], `${chain.id}:${step.kind}`).toBeDefined();
      }
    }
  });

  it('every chain is reachable by shooting a prop', () => {
    for (const chainId of Object.keys(CHAINS)) {
      const reachable = Object.values(ENV_OBJECTS).some((env) => env.chain === chainId);
      expect(reachable, `chain ${chainId} has no trigger prop`).toBe(true);
    }
  });

  it('event species exist and event-only species are tied to an event', () => {
    for (const ev of ROUND_EVENTS) {
      for (const kind of ev.effects.extraSpawnKinds ?? []) expect(TARGETS[kind]).toBeDefined();
      if (ev.effects.burstOnStart) expect(TARGETS[ev.effects.burstOnStart.kind]).toBeDefined();
    }
    for (const id of TARGET_IDS) {
      const eventOnly = TARGETS[id].eventOnly;
      if (eventOnly) {
        expect(ROUND_EVENTS.some((e) => e.id === eventOnly || (e.effects.burstOnStart?.kind === id)), id).toBe(true);
      }
    }
  });

  it('three distinct maps have distinct palettes and events', () => {
    const accents = new Set(MAP_IDS.map((m) => MAPS[m].palette.accent));
    expect(accents.size).toBe(3);
    const specials = new Set(MAP_IDS.map((m) => MAPS[m].specialEvent));
    expect(specials.size).toBe(3);
    for (const mapId of MAP_IDS) {
      expect(ROUND_EVENTS.some((e) => e.id === MAPS[mapId].specialEvent)).toBe(true);
      expect(CHAINS[MAPS[mapId].secretChain]).toBeDefined();
    }
  });

  it('secret props and secret chains are tagged consistently', () => {
    expect(SECRET_ENV_IDS.length).toBeGreaterThanOrEqual(4);
    const secretChains = Object.values(CHAINS).filter((c) => c.secret);
    expect(secretChains.length).toBeGreaterThanOrEqual(3);
  });

  it('cosmetics are unique and affordable tiers', () => {
    const ids = [
      ...CROSSHAIRS.map((c) => c.id),
      ...HUD_SKINS.map((h) => h.id),
      ...WEAPON_SKINS.map((w) => w.id),
    ];
    expect(new Set(ids).size).toBe(ids.length);
    for (const cosmetic of [...CROSSHAIRS, ...HUD_SKINS, ...WEAPON_SKINS]) {
      expect(has(cosmetic.nameKey)).toBe(true);
      expect(cosmetic.cost).toBeGreaterThanOrEqual(0);
    }
    expect(CROSSHAIR_COLORS.length).toBeGreaterThanOrEqual(6);
    expect(CROSSHAIR_COLORS.every((c) => /^#[0-9a-f]{6}$/i.test(c.hex))).toBe(true);
  });

  it('HUD and result keys used by the UI exist in both languages', () => {
    const required = [
      'hud.time',
      'hud.score',
      'hud.ammo',
      'hud.combo',
      'hud.event',
      'hud.boss',
      'results.total',
      'results.accuracy',
      'results.rank',
      'settings.master',
      'settings.colorblind.deuteranopia',
      'scores.dailyRecord',
      'tutorial.step1',
      'progress.nextLevel',
      'credits.title',
    ];
    for (const key of required) {
      expect(has(key), key).toBe(true);
      expect(DICTIONARIES.en[key]).toBeDefined();
    }
  });
});

describe('localisation coverage of every key referenced in code and data', () => {
  const de = DICTIONARIES.de as Record<string, string>;
  const en = DICTIONARIES.en as Record<string, string>;

  function sourceFiles(dir: string, out: string[] = []): string[] {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'i18n') continue;
        sourceFiles(full, out);
      } else if (entry.name.endsWith('.ts')) {
        out.push(full);
      }
    }
    return out;
  }

  const referenced = new Set<string>();
  for (const file of sourceFiles(path.join(process.cwd(), 'src'))) {
    const text = fs.readFileSync(file, 'utf8');
    for (const pattern of [
      /\bi18n\.t\(\s*'([^']+)'/g,
      /\bt\(\s*'([^']+)'/g,
      /\bannounce\(\s*'([^']+)'/g,
      /\bnarration\(\s*'([^']+)'/g,
      /\bhas\('([^']+)'\)/g,
    ]) {
      for (const match of text.matchAll(pattern)) {
        const key = match[1];
        if (key.includes('${') || key.includes('`')) continue; // template placeholders are dynamic
        referenced.add(key);
      }
    }
  }

  for (const def of [...Object.values(ENV_OBJECTS), ...Object.values(CHAINS), ...Object.values(TARGETS), ...Object.values(MAPS), ...Object.values(MINI_BOSSES), ...Object.values(MODES), ...ROUND_EVENTS]) {
    for (const [field, value] of Object.entries(def)) {
      if (/key$/i.test(field) && typeof value === 'string') referenced.add(value);
    }
  }

  for (const chain of Object.values(CHAINS)) {
    for (const step of chain.steps) {
      if (step.action === 'announce' && step.textKey) referenced.add(step.textKey);
    }
  }

  it('every referenced key exists in the German dictionary', () => {
    const missing = [...referenced].filter((key) => de[key] === undefined).sort();
    expect(missing).toEqual([]);
  });

  it('every referenced key exists in the English dictionary', () => {
    const missing = [...referenced].filter((key) => en[key] === undefined).sort();
    expect(missing).toEqual([]);
  });
});
