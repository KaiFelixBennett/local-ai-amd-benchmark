/**
 * German source dictionary (fallback language). Keys are flat for simple typing.
 * Split into modules so gameplay and meta screens can evolve independently.
 */
import { deCore } from './de/core';
import { deMeta } from './de/meta';

export const de = { ...deCore, ...deMeta } as const;

export type TKey = keyof typeof de;
