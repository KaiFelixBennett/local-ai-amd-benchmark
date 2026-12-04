/**
 * Savegame store: localStorage-backed, debounced writes, versioned migration,
 * plus the mutation helpers used by menus and the round controller.
 */

import { UNLOCKS } from '../config/balance';
import type { GameModeId, MapId } from '../core/types';
import { dailyKeyFromDate, dailySeedFromDate } from '../core/rng';
import { migrateSave } from './migrations';
import {
  SAVE_VERSION,
  STORAGE_KEY,
  defaultDaily,
  defaultSave,
  type HighscoreEntry,
  type SaveGame,
  type SettingsSave,
} from './schema';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface RoundResultInput {
  score: number;
  mode: GameModeId;
  map: MapId;
  rank: string;
  seed: number;
  accuracy: number;
  maxCombo: number;
  shots: number;
  hits: number;
  misses: number;
  perfect: number;
  timeSec: number;
  eventsSeen: number;
  chainsCompleted: number;
  secretChains: string[];
  secretsFound: string[];
  envHits: number;
  bossKills: number;
  multikillBest: number;
  longestStreak: number;
  perfectStreakBest: number;
  bestMultiplier: number;
  targetsHit: Record<string, number>;
  flawless: boolean;
  xpGained: number;
  coinsGained: number;
}

export interface RoundResultSummary {
  xpGained: number;
  coinsGained: number;
  levelUp: boolean;
  newLevel: number;
  personalBest: number;
  previousBest: number;
  isNewRecord: boolean;
  dailyIsNewRecord: boolean;
}

export class SaveStore {
  private save: SaveGame;
  private storage: StorageLike | null;
  private dirtyTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly listeners = new Set<(save: SaveGame) => void>();
  public lastWriteError: string | null = null;

  constructor(storage: StorageLike | null = null, now: Date = new Date()) {
    this.storage = storage;
    const dateKey = dailyKeyFromDate(now);
    const seed = dailySeedFromDate(now);
    this.save = this.readFromStorage(dateKey, seed) ?? defaultSave(dateKey, seed);
    this.rollDailyIfNeeded(now);
  }

  // ---------- persistence ----------

  private readFromStorage(dateKey: string, seed: number): SaveGame | null {
    if (!this.storage) return null;
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      return migrateSave(parsed, dateKey, seed);
    } catch (error) {
      this.lastWriteError = error instanceof Error ? error.message : String(error);
      try {
        // corrupted payload: keep a copy so the user can inspect it, then start fresh
        const raw = this.storage.getItem(STORAGE_KEY);
        if (raw) this.storage.setItem(`${STORAGE_KEY}_corrupt`, raw);
        this.storage.removeItem(STORAGE_KEY);
      } catch {
        // storage unusable, run in memory
      }
      return null;
    }
  }

  /** Immediate write (used on page hide / round end). */
  flush(): void {
    if (this.dirtyTimer) {
      clearTimeout(this.dirtyTimer);
      this.dirtyTimer = null;
    }
    if (!this.storage) return;
    this.save.version = SAVE_VERSION;
    this.save.updatedAt = new Date().toISOString();
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.save));
      this.lastWriteError = null;
    } catch (error) {
      this.lastWriteError = error instanceof Error ? error.message : String(error);
    }
  }

  private touch(): void {
    if (this.dirtyTimer) return;
    this.dirtyTimer = setTimeout(() => {
      this.dirtyTimer = null;
      this.flush();
    }, 400);
  }

  subscribe(listener: (save: SaveGame) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const listener of Array.from(this.listeners)) listener(this.save);
  }

  // ---------- accessors ----------

  get state(): SaveGame {
    return this.save;
  }

  get settings(): SettingsSave {
    return this.save.settings;
  }

  updateSettings(patch: Partial<SettingsSave>): void {
    this.save.settings = { ...this.save.settings, ...patch };
    this.touch();
    this.notify();
  }

  resetSettings(): void {
    const fresh = defaultSave(dailyKeyFromDate(new Date()), dailySeedFromDate(new Date()));
    this.save.settings = fresh.settings;
    this.flush();
    this.notify();
  }

  wipeProgress(): void {
    const settings = this.save.settings;
    const fresh = defaultSave(dailyKeyFromDate(new Date()), dailySeedFromDate(new Date()));
    this.save = { ...fresh, settings };
    this.flush();
    this.notify();
  }

  // ---------- daily rollover ----------

  private rollDailyIfNeeded(now: Date): boolean {
    const dateKey = dailyKeyFromDate(now);
    if (this.save.daily.dateKey === dateKey) return false;
    this.save.daily = defaultDaily(dateKey, dailySeedFromDate(now));
    this.touch();
    return true;
  }

  refreshDaily(now: Date = new Date()): boolean {
    const changed = this.rollDailyIfNeeded(now);
    if (changed) this.notify();
    return changed;
  }

  get dailySeed(): number {
    return this.save.daily.seed || dailySeedFromDate(new Date());
  }

  // ---------- progression ----------

  /** level is derived from xp through the configured threshold table */
  levelForXp(xp: number): number {
    let level = 1;
    const table: readonly number[] = UNLOCKS.xpPerLevel;
    for (let i = 1; i < table.length; i++) {
      const threshold = table[i];
      if (threshold !== undefined && xp >= threshold) level = i + 1;
    }
    return level;
  }

  xpForLevel(level: number): number {
    const table: readonly number[] = UNLOCKS.xpPerLevel;
    return table[Math.max(0, Math.min(level - 1, table.length - 1))] ?? 0;
  }

  get maxLevel(): number {
    return UNLOCKS.xpPerLevel.length;
  }

  /** Grant or remove coins (clamped at 0); used by shop refunds and tests. */
  addCoins(amount: number): void {
    this.save.progress.coins = Math.max(0, this.save.progress.coins + amount);
    this.touch();
    this.notify();
  }

  addCosmetic(cosmeticId: string, cost = 0): boolean {
    if (this.save.progress.ownedCosmetics.includes(cosmeticId)) return false;
    if (cost > 0 && this.save.progress.coins < cost) return false;
    if (cost > 0) this.save.progress.coins = Math.max(0, this.save.progress.coins - cost);
    this.save.progress.ownedCosmetics.push(cosmeticId);
    this.touch();
    this.notify();
    return true;
  }

  equip(cosmeticId: string): void {
    if (!this.save.progress.ownedCosmetics.includes(cosmeticId)) return;
    if (cosmeticId.startsWith('crosshair.')) {
      this.save.progress.equippedCrosshair = cosmeticId;
      this.save.settings.crosshairStyle = cosmeticId;
    } else if (cosmeticId.startsWith('hud.')) {
      this.save.progress.equippedHudSkin = cosmeticId;
      this.save.settings.hudSkin = cosmeticId;
    } else if (cosmeticId.startsWith('weapon.')) {
      this.save.progress.equippedWeaponSkin = cosmeticId;
      this.save.settings.weaponSkin = cosmeticId;
    } else {
      return;
    }
    this.touch();
    this.notify();
  }

  markTutorialSeen(): void {
    this.save.progress.tutorialSeen = true;
    this.touch();
  }

  markTargetSeen(targetId: string): void {
    if (!this.save.progress.seenTargets.includes(targetId)) {
      this.save.progress.seenTargets.push(targetId);
      this.touch();
    }
  }

  markIntroSeen(): void {
    this.save.goals.seenIntro = true;
    this.touch();
  }

  isUnlocked(costId: string): boolean {
    return this.save.progress.ownedCosmetics.includes(costId);
  }

  // ---------- highscores ----------

  addHighscore(entry: Omit<HighscoreEntry, 'id' | 'dateISO'>): void {
    const entryWithId: HighscoreEntry = {
      ...entry,
      id: `hs-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
      dateISO: new Date().toISOString(),
    };
    this.save.highscores.push(entryWithId);
    this.save.highscores.sort((a, b) => b.score - a.score);
    if (this.save.highscores.length > 60) this.save.highscores.length = 60;
    this.touch();
  }

  highscores(mode: GameModeId | 'all', map: MapId | 'all' = 'all'): HighscoreEntry[] {
    return this.save.highscores.filter(
      (h) => (mode === 'all' || h.mode === mode) && (map === 'all' || h.map === map),
    );
  }

  // ---------- round result application ----------

  applyRoundResult(input: RoundResultInput, now: Date = new Date()): RoundResultSummary {
    this.refreshDaily(now);
    const stats = this.save.stats;
    const previousBest = stats.bestScore;

    stats.roundsPlayed += 1;
    stats.totalShots += input.shots;
    stats.totalHits += input.hits;
    stats.totalMisses += input.misses;
    stats.totalScore += input.score;
    stats.totalPerfect += input.perfect;
    stats.bestScore = Math.max(stats.bestScore, input.score);
    stats.bestCombo = Math.max(stats.bestCombo, input.maxCombo);
    stats.bestMultiplier = Math.max(stats.bestMultiplier, input.bestMultiplier);
    stats.timePlayedSec += input.timeSec;
    stats.eventsSeen += input.eventsSeen;
    stats.chainsCompleted += input.chainsCompleted;
    stats.envHits += input.envHits;
    stats.bossKills += input.bossKills;
    stats.multikillBest = Math.max(stats.multikillBest, input.multikillBest);
    stats.longestStreak = Math.max(stats.longestStreak, input.longestStreak);
    for (const chain of input.secretChains) {
      if (!stats.secretChainsFound.includes(chain)) stats.secretChainsFound.push(chain);
    }
    if (input.flawless) stats.noMissRounds += 1;
    if (input.mode === 'daily') stats.dailyCompletions += 1;

    const secrets = (stats.secretsFoundByMap[input.map] ??= []);
    for (const secret of input.secretsFound) {
      if (!secrets.includes(secret)) secrets.push(secret);
    }
    for (const [targetId, count] of Object.entries(input.targetsHit)) {
      stats.targetsHitById[targetId] = (stats.targetsHitById[targetId] ?? 0) + count;
      if (count > 0) this.markTargetSeen(targetId);
    }

    const modeBucket = (stats.perMode[input.mode] ??= { rounds: 0, bestScore: 0, totalScore: 0 });
    modeBucket.rounds += 1;
    modeBucket.totalScore += input.score;
    modeBucket.bestScore = Math.max(modeBucket.bestScore, input.score);

    const mapBucket = (stats.perMap[input.map] ??= { rounds: 0, bestScore: 0, totalScore: 0 });
    mapBucket.rounds += 1;
    mapBucket.totalScore += input.score;
    mapBucket.bestScore = Math.max(mapBucket.bestScore, input.score);

    const beforeLevel = this.save.progress.level;
    this.save.progress.xp += input.xpGained;
    this.save.progress.coins += input.coinsGained;
    const newLevel = this.levelForXp(this.save.progress.xp);
    this.save.progress.level = Math.max(this.save.progress.level, newLevel);

    if (input.mode === 'daily') {
      this.save.daily.attempts += 1;
      if (input.score > this.save.daily.bestScore) {
        this.save.daily.bestScore = input.score;
        this.save.daily.rank = input.rank;
        this.save.daily.completedISO = now.toISOString();
      } else if (!this.save.daily.completedISO) {
        this.save.daily.completedISO = now.toISOString();
      }
    }

    this.addHighscore({
      score: input.score,
      mode: input.mode,
      map: input.map,
      rank: input.rank,
      seed: input.seed,
      accuracy: input.accuracy,
      maxCombo: input.maxCombo,
    });

    const isNewRecord = input.score > previousBest;
    const dailyIsNewRecord = input.mode === 'daily' && input.score >= this.save.daily.bestScore;

    this.flush();
    this.notify();

    return {
      xpGained: input.xpGained,
      coinsGained: input.coinsGained,
      levelUp: this.save.progress.level > beforeLevel,
      newLevel: this.save.progress.level,
      personalBest: stats.bestScore,
      previousBest,
      isNewRecord,
      dailyIsNewRecord,
    };
  }

  markChallengeCompleted(challengeId: string): boolean {
    if (this.save.goals.challengesCompleted[challengeId]) return false;
    this.save.goals.challengesCompleted[challengeId] = new Date().toISOString();
    this.touch();
    this.notify();
    return true;
  }

  markAchievementUnlocked(id: string): boolean {
    if (this.save.goals.achievementsUnlocked.includes(id)) return false;
    this.save.goals.achievementsUnlocked.push(id);
    this.touch();
    this.notify();
    return true;
  }

  destroy(): void {
    if (this.dirtyTimer) clearTimeout(this.dirtyTimer);
    this.listeners.clear();
    this.flush();
  }
}

/** Browser storage helper that degrades gracefully when localStorage is blocked. */
export function createBrowserStore(): SaveStore {
  let storage: StorageLike | null = null;
  try {
    const probe = '__mmf_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  return new SaveStore(storage);
}
