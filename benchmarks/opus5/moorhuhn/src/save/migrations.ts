/**
 * Savegame migrations. Older versions are upgraded step by step, then the
 * result is normalised against defaults so missing or corrupt fields never crash.
 *
 * History:
 *  v1 – first prototype: { version: 1, highscore: number, volume: number, lang: string }
 *  v2 – { version: 2, settings: { master, music, sfx, language, quality }, highscores: Record<mode, {score,date}[]>, xp }
 *  v3 – current structured schema (see schema.ts)
 */
import type { Lang, MapId, ModeId, Rank } from '../game/types';
import {
  DEFAULT_KEYBINDS,
  SAVE_VERSION,
  defaultSave,
  type ActionId,
  type DailyRecord,
  type HighscoreEntry,
  type SaveData,
} from './schema';

type Json = Record<string, unknown>;

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, fallback: number, min = -Infinity, max = Infinity): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
const str = (v: unknown, fallback: string): string => (typeof v === 'string' ? v : fallback);
const strArr = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

const MODES: readonly ModeId[] = ['classic', 'blitz', 'precision', 'endless', 'daily', 'zen'];
const MAPS: readonly MapId[] = ['nebelmoor', 'sturmklippen', 'mondbruch'];
const RANK_LIST: readonly Rank[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

function oneOf<T extends string>(v: unknown, options: readonly T[], fallback: T): T {
  return typeof v === 'string' && (options as readonly string[]).includes(v) ? (v as T) : fallback;
}

function migrateV1(old: Json): Json {
  const lang = str(old.lang, 'auto');
  return {
    version: 2,
    settings: {
      master: num(old.volume, 0.8, 0, 1),
      music: 0.6,
      sfx: 0.85,
      language: lang === 'de' || lang === 'en' ? lang : 'auto',
      quality: 'high',
    },
    highscores: { classic: [{ score: num(old.highscore, 0, 0), date: new Date(0).toISOString() }] },
    xp: 0,
  };
}

function migrateV2(old: Json): Json {
  const base = defaultSave();
  const s = isObj(old.settings) ? old.settings : {};
  const settings = {
    ...base.settings,
    language: oneOf<Lang | 'auto'>(s.language, ['de', 'en', 'auto'], 'auto'),
    quality: oneOf(s.quality, ['low', 'medium', 'high'] as const, 'high'),
    volumes: {
      master: num(s.master, base.settings.volumes.master, 0, 1),
      music: num(s.music, base.settings.volumes.music, 0, 1),
      sfx: num(s.sfx, base.settings.volumes.sfx, 0, 1),
      ambience: base.settings.volumes.ambience,
    },
  };
  const highscores: Record<string, HighscoreEntry[]> = {};
  if (isObj(old.highscores)) {
    for (const [mode, list] of Object.entries(old.highscores)) {
      if (!Array.isArray(list) || !(MODES as readonly string[]).includes(mode)) continue;
      const m = mode as ModeId;
      const key = `${m}:nebelmoor`;
      const mapped = list.filter(isObj).map((e) => ({
        score: num(e.score, 0, 0),
        rank: 'C' as Rank,
        accuracy: 0,
        bestCombo: 0,
        date: str(e.date, new Date(0).toISOString()),
        map: 'nebelmoor' as MapId,
        mode: m,
      }));
      highscores[key] = [...(highscores[key] ?? []), ...mapped];
    }
  }
  return {
    ...base,
    version: 3,
    settings,
    profile: { ...base.profile, xp: num(old.xp, 0, 0) },
    highscores,
  };
}

/** Normalise a v3-shaped object against defaults, sanitising every field. */
export function normalizeSave(raw: Json): SaveData {
  const d = defaultSave();
  const s = isObj(raw.settings) ? raw.settings : {};
  const vol = isObj(s.volumes) ? s.volumes : {};
  const keybindsRaw = isObj(s.keybinds) ? s.keybinds : {};
  const keybinds = { ...d.settings.keybinds };
  for (const action of Object.keys(DEFAULT_KEYBINDS) as ActionId[]) {
    const list = strArr(keybindsRaw[action]);
    if (list.length > 0) keybinds[action] = list.slice(0, 3);
  }
  const p = isObj(raw.profile) ? raw.profile : {};
  const eq = isObj(p.equipped) ? p.equipped : {};
  const ch = isObj(p.challenges) ? p.challenges : {};
  const hidden = isObj(p.hiddenFound) ? p.hiddenFound : {};
  const st = isObj(raw.stats) ? raw.stats : {};

  const numRecord = (v: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (isObj(v))
      for (const [k, x] of Object.entries(v)) if (typeof x === 'number' && Number.isFinite(x)) out[k] = x;
    return out;
  };

  const highscores: Record<string, HighscoreEntry[]> = {};
  if (isObj(raw.highscores)) {
    for (const [key, list] of Object.entries(raw.highscores)) {
      if (!Array.isArray(list)) continue;
      highscores[key] = list
        .filter(isObj)
        .map((e) => ({
          score: num(e.score, 0, 0),
          rank: oneOf(e.rank, RANK_LIST, 'D'),
          accuracy: num(e.accuracy, 0, 0, 1),
          bestCombo: num(e.bestCombo, 0, 0),
          date: str(e.date, new Date(0).toISOString()),
          map: oneOf(e.map, MAPS, 'nebelmoor'),
          mode: oneOf(e.mode, MODES, 'classic'),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);
    }
  }
  const daily: Record<string, DailyRecord> = {};
  if (isObj(raw.daily)) {
    for (const [key, rec] of Object.entries(raw.daily)) {
      if (!isObj(rec) || !/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
      daily[key] = {
        best: num(rec.best, 0, 0),
        rank: oneOf(rec.rank, RANK_LIST, 'D'),
        attempts: num(rec.attempts, 0, 0),
        map: oneOf(rec.map, MAPS, 'nebelmoor'),
        modifier: str(rec.modifier, 'none'),
      };
    }
  }

  return {
    version: SAVE_VERSION,
    createdAt: str(raw.createdAt, d.createdAt),
    updatedAt: str(raw.updatedAt, d.updatedAt),
    settings: {
      language: oneOf<Lang | 'auto'>(s.language, ['de', 'en', 'auto'], 'auto'),
      volumes: {
        master: num(vol.master, d.settings.volumes.master, 0, 1),
        music: num(vol.music, d.settings.volumes.music, 0, 1),
        sfx: num(vol.sfx, d.settings.volumes.sfx, 0, 1),
        ambience: num(vol.ambience, d.settings.volumes.ambience, 0, 1),
      },
      quality: oneOf(s.quality, ['low', 'medium', 'high'] as const, d.settings.quality),
      screenshake: num(s.screenshake, d.settings.screenshake, 0, 1),
      particles: num(s.particles, d.settings.particles, 0, 1),
      crosshairSize: num(s.crosshairSize, d.settings.crosshairSize, 0.5, 2),
      crosshairColor: str(s.crosshairColor, d.settings.crosshairColor),
      colorVision: oneOf(s.colorVision, ['off', 'deuteranopia', 'protanopia', 'tritanopia'] as const, 'off'),
      highContrastHits: bool(s.highContrastHits, d.settings.highContrastHits),
      reducedMotion: bool(s.reducedMotion, d.settings.reducedMotion),
      reducedFlashes: bool(s.reducedFlashes, d.settings.reducedFlashes),
      keybinds,
      edgePan: bool(s.edgePan, d.settings.edgePan),
      showGun: bool(s.showGun, d.settings.showGun),
      autoPause: bool(s.autoPause, d.settings.autoPause),
      gamepadSensitivity: num(s.gamepadSensitivity, d.settings.gamepadSensitivity, 0.3, 3),
      freePlay: bool(s.freePlay, d.settings.freePlay),
    },
    profile: {
      xp: num(p.xp, 0, 0),
      quills: num(p.quills, 0, 0),
      ownedCosmetics: Array.from(new Set([...d.profile.ownedCosmetics, ...strArr(p.ownedCosmetics)])),
      equipped: {
        crosshair: str(eq.crosshair, d.profile.equipped.crosshair),
        hud: str(eq.hud, d.profile.equipped.hud),
        skin: str(eq.skin, d.profile.equipped.skin),
        badge: typeof eq.badge === 'string' ? eq.badge : null,
      },
      achievements: numRecord(p.achievements),
      challenges: {
        active: Array.isArray(ch.active)
          ? ch.active.filter(isObj).map((c) => ({
              id: str(c.id, ''),
              progress: num(c.progress, 0, 0),
              done: bool(c.done, false),
            }))
          : [],
        completedTotal: num(ch.completedTotal, 0, 0),
        rotation: num(ch.rotation, 0, 0),
      },
      secrets: strArr(p.secrets),
      hiddenFound: {
        nebelmoor: strArr(hidden.nebelmoor),
        sturmklippen: strArr(hidden.sturmklippen),
        mondbruch: strArr(hidden.mondbruch),
      },
      tutorialDone: bool(p.tutorialDone, false),
      seenIntro: bool(p.seenIntro, false),
    },
    stats: {
      roundsPlayed: num(st.roundsPlayed, 0, 0),
      totalScore: num(st.totalScore, 0, 0),
      shots: num(st.shots, 0, 0),
      hits: num(st.hits, 0, 0),
      misses: num(st.misses, 0, 0),
      perfects: num(st.perfects, 0, 0),
      bestCombo: num(st.bestCombo, 0, 0),
      bestStreak: num(st.bestStreak, 0, 0),
      playTimeSec: num(st.playTimeSec, 0, 0),
      targetsByType: numRecord(st.targetsByType),
      bossesDefeated: numRecord(st.bossesDefeated),
      chainsCompleted: numRecord(st.chainsCompleted),
      eventsSeen: numRecord(st.eventsSeen),
      envHits: num(st.envHits, 0, 0),
      goldHits: num(st.goldHits, 0, 0),
      pranks: num(st.pranks, 0, 0),
      fastestReactionMs: typeof st.fastestReactionMs === 'number' ? st.fastestReactionMs : null,
      bestAccuracy: num(st.bestAccuracy, 0, 0, 1),
      ranks: numRecord(st.ranks),
      roundsByMode: numRecord(st.roundsByMode),
      roundsByMap: numRecord(st.roundsByMap),
    },
    highscores,
    daily,
  };
}

/** Upgrade any stored value to the current schema. Never throws. */
export function migrateSave(raw: unknown): SaveData {
  if (!isObj(raw)) return defaultSave();
  let data: Json = raw;
  let version = num(data.version, 0);
  // Unknown future or missing version: best-effort normalisation.
  if (version <= 0) return normalizeSave(data);
  if (version === 1) {
    data = migrateV1(data);
    version = 2;
  }
  if (version === 2) {
    data = migrateV2(data);
  }
  return normalizeSave(data);
}
