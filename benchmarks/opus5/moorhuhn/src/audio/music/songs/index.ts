/** Song registry with lazy compilation. */
import type { MusicTrackId } from '../../ids';
import type { ParsedSong, SongDef } from '../songTypes';
import { compileSong } from '../theory';
import { BOSS, MENU, RESULTS, ZEN } from './extra';
import { MONDBRUCH, NEBELMOOR, STURMKLIPPEN } from './maps';

export const SONGS: Readonly<Record<MusicTrackId, SongDef>> = {
  menu: MENU,
  nebelmoor: NEBELMOOR,
  sturmklippen: STURMKLIPPEN,
  mondbruch: MONDBRUCH,
  zen: ZEN,
  boss: BOSS,
  results: RESULTS,
};

export const MUSIC_TRACKS = Object.keys(SONGS) as MusicTrackId[];

const compiled = new Map<MusicTrackId, ParsedSong>();

export function getSong(id: MusicTrackId): ParsedSong {
  let s = compiled.get(id);
  if (!s) {
    s = compileSong(SONGS[id], id);
    if (s.errors.length > 0)
      console.warn(`[audio] song "${id}" has ${s.errors.length} notation problems`, s.errors);
    compiled.set(id, s);
  }
  return s;
}

export function barSeconds(id: MusicTrackId, tempo = 1): number {
  const def = SONGS[id];
  const beats = def.meter === '6/8' ? 2 : 4;
  return (beats * 60) / (def.bpm * tempo);
}
