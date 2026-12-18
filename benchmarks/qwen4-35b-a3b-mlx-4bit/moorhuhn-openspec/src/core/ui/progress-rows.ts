/** Pure view-model rows for the progress/unlocks/shop view. */
import type { SaveGame } from '../save/schema';
import {
  BADGES,
  ACHIEVEMENTS,
  CHALLENGES,
} from '../progression/awards';
import {
  COSMETIC_CATALOGS,
  isCosmeticUnlocked,
  type CosmeticCategory,
} from '../progression/cosmetics';
import { xpToReachLevel } from '../progression/xp';

export interface ProgressSummaryRow {
  labelKey: string;
  value: string;
}

export interface ShopRow {
  category: CosmeticCategory;
  id: string;
  labelKey: string;
  /** Level gate met or purchased with feathers. */
  unlocked: boolean;
  equipped: boolean;
  /** Feather cost; undefined for level-gated or free items. */
  feathers: number | undefined;
  /** Feather cost covered by the current balance (only when not unlocked). */
  affordable: boolean;
  /** Level required when the item is level-gated. */
  level: number | undefined;
}

export interface ProgressView {
  summary: ProgressSummaryRow[];
  shop: ShopRow[];
  badges: { id: string; labelKey: string; earned: boolean }[];
  achievements: { id: string; labelKey: string; earned: boolean }[];
  challenges: { id: string; labelKey: string; completed: boolean }[];
}

export function progressRows(save: SaveGame): ProgressView {
  const { progress } = save;
  const currentLevelXp = xpToReachLevel(progress.level);
  const nextLevelXp = xpToReachLevel(progress.level + 1);

  const summary: ProgressSummaryRow[] = [
    { labelKey: 'progress.level', value: String(progress.level) },
    {
      labelKey: 'progress.xp',
      value: `${progress.xp - currentLevelXp} / ${nextLevelXp - currentLevelXp}`,
    },
    { labelKey: 'progress.feathers', value: String(progress.feathers) },
    {
      labelKey: 'progress.badges',
      value: `${progress.badges.length} / ${BADGES.length}`,
    },
    {
      labelKey: 'progress.achievements',
      value: `${progress.achievements.length} / ${ACHIEVEMENTS.length}`,
    },
    {
      labelKey: 'progress.challenges',
      value: `${progress.challengesCompleted.length} / ${CHALLENGES.length}`,
    },
    { labelKey: 'progress.mapsUnlocked', value: String(progress.unlockedMaps.length) },
    { labelKey: 'progress.modesUnlocked', value: String(progress.unlockedModes.length) },
  ];

  const shop: ShopRow[] = (Object.keys(COSMETIC_CATALOGS) as CosmeticCategory[]).flatMap(
    (category) =>
      COSMETIC_CATALOGS[category].map((item) => ({
        category,
        id: item.id,
        labelKey: item.labelKey,
        unlocked: isCosmeticUnlocked(save, category, item.id),
        equipped: progress.equipped[category] === item.id,
        feathers: item.feathers,
        affordable:
          item.feathers !== undefined && progress.feathers >= item.feathers,
        level: item.level,
      })),
  );

  const badges = BADGES.map((badge) => ({
    id: badge.id,
    labelKey: badge.labelKey,
    earned: progress.badges.includes(badge.id),
  }));
  const achievements = ACHIEVEMENTS.map((achievement) => ({
    id: achievement.id,
    labelKey: achievement.labelKey,
    earned: progress.achievements.includes(achievement.id),
  }));
  const challenges = CHALLENGES.map((challenge) => ({
    id: challenge.id,
    labelKey: challenge.labelKey,
    completed: progress.challengesCompleted.includes(challenge.id),
  }));

  return { summary, shop, badges, achievements, challenges };
}