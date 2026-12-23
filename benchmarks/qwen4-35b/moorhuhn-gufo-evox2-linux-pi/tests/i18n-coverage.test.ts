/**
 * i18n coverage audit: every literal translation key referenced anywhere in
 * src/ must exist in both the DE and EN tables. Dynamic key families are
 * enumerated explicitly.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { de, en } from '../src/i18n/strings';

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...collectTsFiles(full));
    else if (entry.endsWith('.ts')) out.push(full);
  }
  return out;
}

const SRC_FILES = collectTsFiles(join(__dirname, '..', 'src'));

function collectUsedKeys(): Set<string> {
  const keys = new Set<string>();
  const patterns: RegExp[] = [
    // t('key') / this.t('key') / ctx.t('key')
    /\bt\(\s*'([a-zA-Z0-9_.]+)'/g,
    // config key fields
    /(?:nameKey|descKey|reactionKey|announceKey|stationLabel|labelKey|titleKey):\s*'([a-zA-Z0-9_.]+)'/g,
  ];
  for (const file of SRC_FILES) {
    const src = readFileSync(file, 'utf8');
    for (const re of patterns) {
      for (const m of src.matchAll(re)) keys.add(m[1]);
    }
  }
  // dynamic families
  for (const phase of ['intro', 'build', 'event', 'breather', 'climax', 'finale']) {
    keys.add(`hud.phase.${phase}`);
  }
  return keys;
}

describe('i18n coverage', () => {
  const used = collectUsedKeys();

  it('finds a healthy number of referenced keys', () => {
    expect(used.size).toBeGreaterThan(200);
  });

  it('every used key exists in the German table', () => {
    const missing = [...used].filter((k) => !(k in de));
    expect(missing).toEqual([]);
  });

  it('every used key exists in the English table', () => {
    const missing = [...used].filter((k) => !(k in en));
    expect(missing).toEqual([]);
  });

  it('de and en tables have identical key sets', () => {
    const deKeys = new Set(Object.keys(de));
    const enKeys = new Set(Object.keys(en));
    const onlyDe = [...deKeys].filter((k) => !enKeys.has(k));
    const onlyEn = [...enKeys].filter((k) => !deKeys.has(k));
    expect({ onlyDe, onlyEn }).toEqual({ onlyDe: [], onlyEn: [] });
  });
});
