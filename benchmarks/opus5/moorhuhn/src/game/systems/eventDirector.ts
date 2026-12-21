/**
 * Event planning (deterministic, at round start) and runtime aggregation of the
 * active events' effects into one reusable CombinedEffects object.
 */
import type { WeatherMix } from '../../audio/ids';
import { BOSSES, BOSS_IDS } from '../config/bosses';
import { EVENTS, type EventDef } from '../config/events';
import { MAPS } from '../config/maps';
import type { ModeConfig } from '../config/modes';
import type { Rng } from '../core/rng';
import type { BossId, EventId, MapId, TargetTypeId } from '../types';
import { phaseStartSec } from './phases';

export interface PlannedEvent {
  id: EventId;
  /** Second at which the announcement starts. */
  at: number;
  bossId?: BossId;
}

export function pickBoss(rng: Rng, map: MapId): BossId {
  return rng.weighted(BOSS_IDS, (id) => (BOSSES[id].preferredMaps.includes(map) ? 3 : 1)) ?? 'eisenbart';
}

export function pickEvent(
  rng: Rng,
  map: MapId,
  calmOnly: boolean,
  exclude: readonly EventId[] = [],
): EventId {
  const cfg = MAPS[map];
  const pool: { id: EventId; w: number }[] = [
    ...cfg.eventPool.map((id) => ({ id, w: 1 })),
    // Map specials are more likely – they give each map its identity.
    ...cfg.specialEvents.filter((id) => id !== 'eclipse').map((id) => ({ id, w: 1.6 })),
  ].filter((e) => !exclude.includes(e.id) && (!calmOnly || EVENTS[e.id].calm));
  return rng.weighted(pool, (e) => e.w)?.id ?? 'fog';
}

/** Deterministic event plan for timed modes. */
export function planRoundEvents(mode: ModeConfig, map: MapId, rng: Rng): PlannedEvent[] {
  const plan: PlannedEvent[] = [];
  if (mode.durationSec === null) return plan;
  const calm = mode.calmMusic;
  if (mode.events.midSlot) {
    const start = phaseStartSec(mode, 'midEvent') ?? mode.durationSec * 0.37;
    const id = pickEvent(rng, map, calm);
    plan.push({ id, at: start + rng.range(0, 2.5) });
  }
  const intense = phaseStartSec(mode, 'intense') ?? mode.durationSec * 0.64;
  if (rng.chance(mode.events.bossChance)) {
    plan.push({ id: 'miniBoss', at: intense + rng.range(0.5, 2.5), bossId: pickBoss(rng, map) });
  } else if (mode.durationSec >= 90) {
    const id = pickEvent(
      rng,
      map,
      calm,
      plan.map((p) => p.id),
    );
    plan.push({ id, at: intense + rng.range(1, 4) });
  } else {
    rng.next();
  }
  if (mode.events.finale) {
    const lead = EVENTS.featherstorm.leadInSec;
    plan.push({
      id: 'featherstorm',
      at: Math.max(0, mode.durationSec - EVENTS.featherstorm.durationSec - lead),
    });
  }
  return plan.sort((a, b) => a.at - b.at);
}

export interface ActiveEvent {
  def: EventDef;
  /** Second the banner appeared. */
  announcedAt: number;
  /** Second effects start. */
  startsAt: number;
  endsAt: number;
  /** Wind direction for this event. */
  windSign: 1 | -1;
  bossId?: BossId;
  source: 'plan' | 'random' | 'chain';
  started: boolean;
}

export interface CombinedEffects {
  spawnRateMul: number;
  speedMul: number;
  wind: number;
  gusts: boolean;
  fog: number;
  darkness: number;
  tint: number | null;
  rain: number;
  lightning: boolean;
  timeScale: number;
  scoreMultiplier: number;
  typeWeights: Partial<Record<TargetTypeId, number>>;
  musicBoost: number;
  weather: WeatherMix;
  feathers: boolean;
  fireflies: boolean;
  frogs: boolean;
  spotlight: boolean;
}

export function neutralEffects(): CombinedEffects {
  return {
    spawnRateMul: 1,
    speedMul: 1,
    wind: 0,
    gusts: false,
    fog: 0,
    darkness: 0,
    tint: null,
    rain: 0,
    lightning: false,
    timeScale: 1,
    scoreMultiplier: 1,
    typeWeights: {},
    musicBoost: 0,
    weather: { wind: 0, rain: 0, storm: 0, frogs: 0, night: 0, waves: 0 },
    feathers: false,
    fireflies: false,
    frogs: false,
    spotlight: false,
  };
}

/** Aggregate effects of all started events. `out` is reset and reused. */
export function combineEffects(
  active: readonly ActiveEvent[],
  now: number,
  out: CombinedEffects,
): CombinedEffects {
  const n = neutralEffects();
  out.spawnRateMul = n.spawnRateMul;
  out.speedMul = n.speedMul;
  out.wind = 0;
  out.gusts = false;
  out.fog = 0;
  out.darkness = 0;
  out.tint = null;
  out.rain = 0;
  out.lightning = false;
  out.timeScale = 1;
  out.scoreMultiplier = 1;
  for (const key of Object.keys(out.typeWeights) as TargetTypeId[]) delete out.typeWeights[key];
  out.musicBoost = 0;
  out.weather.wind =
    out.weather.rain =
    out.weather.storm =
    out.weather.frogs =
    out.weather.night =
    out.weather.waves =
      0;
  out.feathers = out.fireflies = out.frogs = out.spotlight = false;

  for (const ev of active) {
    if (now < ev.startsAt || now >= ev.endsAt) continue;
    const e = ev.def.effects;
    // Smooth fade in/out over one second for continuous visual values.
    const fade = Math.min(1, (now - ev.startsAt) / 1, (ev.endsAt - now) / 1);
    out.spawnRateMul *= e.spawnRateMul;
    out.speedMul *= e.speedMul;
    out.wind += e.wind * ev.windSign * fade;
    out.gusts ||= e.gusts;
    out.fog = Math.max(out.fog, e.fog * fade);
    out.darkness = Math.max(out.darkness, e.darkness * fade);
    if (e.tint !== null) out.tint = e.tint;
    out.rain = Math.max(out.rain, e.rain * fade);
    out.lightning ||= e.lightning;
    out.timeScale = Math.min(out.timeScale, e.timeScale);
    out.scoreMultiplier *= e.scoreMultiplier;
    for (const [type, w] of Object.entries(e.typeWeights) as [TargetTypeId, number][]) {
      out.typeWeights[type] = (out.typeWeights[type] ?? 1) * w;
    }
    out.musicBoost = Math.max(out.musicBoost, e.musicBoost);
    for (const [k, v] of Object.entries(e.weather) as [keyof WeatherMix, number][]) {
      out.weather[k] = Math.max(out.weather[k], v * fade);
    }
    out.feathers ||= e.feathers;
    out.fireflies ||= e.fireflies;
    out.frogs ||= e.frogs;
    out.spotlight ||= e.spotlight;
  }
  return out;
}

export function makeActiveEvent(
  id: EventId,
  now: number,
  rng: Rng,
  source: ActiveEvent['source'],
  bossId?: BossId,
): ActiveEvent {
  const def = EVENTS[id];
  return {
    def,
    announcedAt: now,
    startsAt: now + def.leadInSec,
    endsAt: now + def.leadInSec + def.durationSec,
    windSign: rng.sign(),
    bossId,
    source,
    started: false,
  };
}
