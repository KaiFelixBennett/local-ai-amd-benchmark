import type { TKey } from './de';
import { enCore } from './en/core';
import { enMeta } from './en/meta';

/** English dictionary. Missing keys fall back to German. */
export const en: Partial<Record<TKey, string>> = { ...enCore, ...enMeta };
