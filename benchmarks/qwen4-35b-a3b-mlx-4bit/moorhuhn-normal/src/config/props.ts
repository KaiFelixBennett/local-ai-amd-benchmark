/**
 * Interactive environment objects ("Umgebung") and their chain reactions.
 *
 * Props are clickable/shootable world objects. Hitting one can:
 * give points, trigger a chain reaction on another prop, spawn targets,
 * slow time, grant bonus time, start a multiplier, startle birds, reveal
 * hidden props, unlock secrets/achievements or just trigger a humorous
 * animation. At least five real chain reactions exist per map.
 */

import type { MapId, PropId, TargetId } from '../core/types';

export type PropEffect =
  | { type: 'points'; value: number }
  | { type: 'chain'; to: PropId; delayMs?: number }
  | { type: 'spawn'; targetId: TargetId; count: number }
  | { type: 'timeSlow'; ms: number }
  | { type: 'bonusTime'; ms: number }
  | { type: 'multiplier'; value: number; ms: number }
  | { type: 'startle'; radiusPx: number }
  | { type: 'reveal'; propId: PropId }
  | { type: 'humor'; anim: string }
  | { type: 'achievement'; id: string }
  | { type: 'secret'; chainId: string }
  | { type: 'particles'; kind: 'spores' | 'splash' | 'sparks' | 'feathers' | 'wisps' | 'glow' }
  | { type: 'sfx'; id: string };

export interface PropDef {
  id: PropId;
  mapId: MapId;
  nameKey: string;
  points: number;
  hitbox: { rx: number; ry: number };
  texture: string;
  /** Position as fractions of the 1280x720 world. */
  x: number;
  y: number;
  scale?: number;
  /** Depth layer: props render behind/in front of birds at this depth. */
  depth: number;
  effects: PropEffect[];
  humorKey?: string;
  /** Hidden props are invisible until revealed by a chain. */
  hidden?: boolean;
  /** Chain stage number when this prop is part of a sequence (1-based). */
  chainStage?: number;
  /** Props that react when THIS prop is hit (immediate chains). */
  reactsTo?: PropId[];
}

export const PROPS: readonly PropDef[] = [
  // ------------------------------------------------------------ Nebelmoor
  {
    id: 'windmill',
    mapId: 'nebelmoor',
    nameKey: 'props.windmill.name',
    points: 50,
    hitbox: { rx: 55, ry: 70 },
    texture: 'prop_windmill',
    x: 0.84,
    y: 0.4,
    depth: 0.2,
    effects: [
      { type: 'points', value: 50 },
      { type: 'humor', anim: 'spin' },
      { type: 'sfx', id: 'chain_wood' },
    ],
    humorKey: 'props.windmill.humor',
  },
  {
    id: 'weathervane',
    mapId: 'nebelmoor',
    nameKey: 'props.weathervane.name',
    points: 85,
    hitbox: { rx: 30, ry: 22 },
    texture: 'prop_weathervane',
    x: 0.84,
    y: 0.22,
    depth: 0.2,
    chainStage: 4,
    effects: [
      { type: 'points', value: 85 },
      { type: 'humor', anim: 'spin_fast' },
      { type: 'sfx', id: 'chain_clank' },
    ],
    humorKey: 'props.weathervane.humor',
  },
  {
    id: 'lantern',
    mapId: 'nebelmoor',
    nameKey: 'props.lantern.name',
    points: 75,
    hitbox: { rx: 20, ry: 30 },
    texture: 'prop_lantern',
    x: 0.17,
    y: 0.52,
    depth: 0.6,
    chainStage: 1,
    effects: [
      { type: 'points', value: 75 },
      { type: 'chain', to: 'bucket', delayMs: 350 },
      { type: 'particles', kind: 'sparks' },
      { type: 'sfx', id: 'chain_clank' },
    ],
    humorKey: 'props.lantern.humor',
  },
  {
    id: 'bucket',
    mapId: 'nebelmoor',
    nameKey: 'props.bucket.name',
    points: 80,
    hitbox: { rx: 24, ry: 26 },
    texture: 'prop_bucket',
    x: 0.7,
    y: 0.46,
    depth: 0.55,
    chainStage: 2,
    effects: [
      { type: 'points', value: 80 },
      { type: 'chain', to: 'bell', delayMs: 420 },
      { type: 'sfx', id: 'chain_wood' },
    ],
    humorKey: 'props.bucket.humor',
  },
  {
    id: 'bell',
    mapId: 'nebelmoor',
    nameKey: 'props.bell.name',
    points: 120,
    hitbox: { rx: 26, ry: 30 },
    texture: 'prop_bell',
    x: 0.66,
    y: 0.3,
    depth: 0.3,
    chainStage: 3,
    effects: [
      { type: 'points', value: 120 },
      { type: 'spawn', targetId: 'goldschnabel', count: 1 },
      { type: 'sfx', id: 'chain_bell' },
    ],
    humorKey: 'props.bell.humor',
  },
  {
    id: 'scarecrow',
    mapId: 'nebelmoor',
    nameKey: 'props.scarecrow.name',
    points: 90,
    hitbox: { rx: 34, ry: 55 },
    texture: 'prop_scarecrow',
    x: 0.28,
    y: 0.6,
    depth: 0.65,
    effects: [
      { type: 'points', value: 90 },
      { type: 'startle', radiusPx: 320 },
      { type: 'spawn', targetId: 'moorflatterer', count: 3 },
      { type: 'humor', anim: 'hat_toss' },
      { type: 'sfx', id: 'chain_wood' },
    ],
    humorKey: 'props.scarecrow.humor',
  },
  {
    id: 'cans',
    mapId: 'nebelmoor',
    nameKey: 'props.cans.name',
    points: 60,
    hitbox: { rx: 30, ry: 18 },
    texture: 'prop_cans',
    x: 0.38,
    y: 0.71,
    depth: 0.7,
    effects: [
      { type: 'points', value: 60 },
      { type: 'sfx', id: 'chain_clank' },
    ],
    humorKey: 'props.cans.humor',
  },
  {
    id: 'sign',
    mapId: 'nebelmoor',
    nameKey: 'props.sign.name',
    points: 40,
    hitbox: { rx: 40, ry: 26 },
    texture: 'prop_sign',
    x: 0.55,
    y: 0.66,
    depth: 0.7,
    effects: [
      { type: 'points', value: 40 },
      { type: 'humor', anim: 'break' },
      { type: 'sfx', id: 'chain_wood' },
    ],
    humorKey: 'props.sign.humor',
  },
  {
    id: 'cart',
    mapId: 'nebelmoor',
    nameKey: 'props.cart.name',
    points: 70,
    hitbox: { rx: 55, ry: 35 },
    texture: 'prop_cart',
    x: 0.47,
    y: 0.73,
    depth: 0.72,
    effects: [
      { type: 'points', value: 70 },
      { type: 'chain', to: 'cans', delayMs: 300 },
      { type: 'sfx', id: 'chain_wood' },
    ],
    humorKey: 'props.cart.humor',
  },
  {
    id: 'pumpkin',
    mapId: 'nebelmoor',
    nameKey: 'props.pumpkin.name',
    points: 55,
    hitbox: { rx: 26, ry: 22 },
    texture: 'prop_pumpkin',
    x: 0.44,
    y: 0.79,
    depth: 0.75,
    effects: [
      { type: 'points', value: 55 },
      { type: 'particles', kind: 'spores' },
      { type: 'humor', anim: 'splat' },
      { type: 'sfx', id: 'chain_splat' },
    ],
    humorKey: 'props.pumpkin.humor',
  },
  {
    id: 'mushroom',
    mapId: 'nebelmoor',
    nameKey: 'props.mushroom.name',
    points: 45,
    hitbox: { rx: 22, ry: 20 },
    texture: 'prop_mushroom',
    x: 0.11,
    y: 0.8,
    depth: 0.78,
    effects: [
      { type: 'points', value: 45 },
      { type: 'particles', kind: 'spores' },
      { type: 'reveal', propId: 'bottle' },
      { type: 'sfx', id: 'chain_puff' },
    ],
    humorKey: 'props.mushroom.humor',
  },
  {
    id: 'bottle',
    mapId: 'nebelmoor',
    nameKey: 'props.bottle.name',
    points: 150,
    hitbox: { rx: 14, ry: 24 },
    texture: 'prop_bottle',
    x: 0.14,
    y: 0.83,
    depth: 0.8,
    hidden: true,
    effects: [
      { type: 'points', value: 150 },
      { type: 'sfx', id: 'chain_clank' },
    ],
    humorKey: 'props.bottle.humor',
  },
  {
    id: 'water',
    mapId: 'nebelmoor',
    nameKey: 'props.water.name',
    points: 30,
    hitbox: { rx: 70, ry: 20 },
    texture: 'prop_water',
    x: 0.62,
    y: 0.86,
    depth: 0.8,
    effects: [
      { type: 'points', value: 30 },
      { type: 'particles', kind: 'splash' },
      { type: 'sfx', id: 'splash' },
    ],
  },
  {
    id: 'treehole',
    mapId: 'nebelmoor',
    nameKey: 'props.treehole.name',
    points: 100,
    hitbox: { rx: 30, ry: 34 },
    texture: 'prop_treehole',
    x: 0.92,
    y: 0.56,
    depth: 0.45,
    chainStage: 5,
    effects: [
      { type: 'points', value: 100 },
      { type: 'spawn', targetId: 'goldschnabel', count: 1 },
      { type: 'sfx', id: 'chain_wood' },
    ],
    humorKey: 'props.treehole.humor',
  },
  {
    id: 'reeds',
    mapId: 'nebelmoor',
    nameKey: 'props.reeds.name',
    points: 25,
    hitbox: { rx: 45, ry: 40 },
    texture: 'prop_reeds',
    x: 0.05,
    y: 0.74,
    depth: 0.7,
    effects: [
      { type: 'points', value: 25 },
      { type: 'startle', radiusPx: 160 },
      { type: 'sfx', id: 'chain_rustle' },
    ],
  },
  {
    id: 'fireflies',
    mapId: 'nebelmoor',
    nameKey: 'props.fireflies.name',
    points: 65,
    hitbox: { rx: 40, ry: 30 },
    texture: 'prop_fireflies',
    x: 0.22,
    y: 0.68,
    depth: 0.6,
    effects: [
      { type: 'points', value: 65 },
      { type: 'particles', kind: 'wisps' },
      { type: 'sfx', id: 'chain_shimmer' },
    ],
  },
  {
    id: 'wisp',
    mapId: 'nebelmoor',
    nameKey: 'props.wisp.name',
    points: 200,
    hitbox: { rx: 18, ry: 18 },
    texture: 'prop_wisp',
    x: 0.2,
    y: 0.62,
    depth: 0.5,
    hidden: true,
    effects: [
      { type: 'points', value: 200 },
      { type: 'particles', kind: 'wisps' },
      { type: 'sfx', id: 'chain_shimmer' },
    ],
    humorKey: 'props.wisp.humor',
  },

  // ---------------------------------------------------------- Sturmklippen
  {
    id: 'lighthouse_lamp',
    mapId: 'sturmklippen',
    nameKey: 'props.lighthouse_lamp.name',
    points: 150,
    hitbox: { rx: 34, ry: 34 },
    texture: 'prop_lighthouse_lamp',
    x: 0.86,
    y: 0.18,
    depth: 0.25,
    effects: [
      { type: 'points', value: 150 },
      { type: 'spawn', targetId: 'kurvensegler', count: 3 },
      { type: 'startle', radiusPx: 400 },
      { type: 'sfx', id: 'chain_shimmer' },
    ],
    humorKey: 'props.lighthouse_lamp.humor',
  },
  {
    id: 'lens',
    mapId: 'sturmklippen',
    nameKey: 'props.lens.name',
    points: 110,
    hitbox: { rx: 26, ry: 26 },
    texture: 'prop_lens',
    x: 0.86,
    y: 0.26,
    depth: 0.25,
    chainStage: 1,
    effects: [
      { type: 'points', value: 110 },
      { type: 'chain', to: 'lighthouse_lamp', delayMs: 250 },
      { type: 'sfx', id: 'chain_clank' },
    ],
  },
  {
    id: 'barrel',
    mapId: 'sturmklippen',
    nameKey: 'props.barrel.name',
    points: 60,
    hitbox: { rx: 28, ry: 32 },
    texture: 'prop_barrel',
    x: 0.3,
    y: 0.74,
    depth: 0.72,
    chainStage: 1,
    effects: [
      { type: 'points', value: 60 },
      { type: 'chain', to: 'anchor', delayMs: 380 },
      { type: 'sfx', id: 'chain_wood' },
    ],
    humorKey: 'props.barrel.humor',
  },
  {
    id: 'anchor',
    mapId: 'sturmklippen',
    nameKey: 'props.anchor.name',
    points: 80,
    hitbox: { rx: 30, ry: 36 },
    texture: 'prop_anchor',
    x: 0.42,
    y: 0.79,
    depth: 0.75,
    chainStage: 2,
    effects: [
      { type: 'points', value: 80 },
      { type: 'chain', to: 'tidepool', delayMs: 300 },
      { type: 'sfx', id: 'chain_clank' },
    ],
  },
  {
    id: 'tidepool',
    mapId: 'sturmklippen',
    nameKey: 'props.tidepool.name',
    points: 40,
    hitbox: { rx: 55, ry: 18 },
    texture: 'prop_tidepool',
    x: 0.35,
    y: 0.87,
    depth: 0.8,
    chainStage: 3,
    effects: [
      { type: 'points', value: 40 },
      { type: 'particles', kind: 'splash' },
      { type: 'reveal', propId: 'nest' },
      { type: 'sfx', id: 'splash' },
    ],
  },
  {
    id: 'nest',
    mapId: 'sturmklippen',
    nameKey: 'props.nest.name',
    points: 120,
    hitbox: { rx: 26, ry: 18 },
    texture: 'prop_nest',
    x: 0.15,
    y: 0.48,
    depth: 0.4,
    hidden: true,
    effects: [
      { type: 'points', value: 120 },
      { type: 'bonusTime', ms: 0 },
      { type: 'sfx', id: 'chain_puff' },
    ],
    humorKey: 'props.nest.humor',
  },
  {
    id: 'buoy_bell',
    mapId: 'sturmklippen',
    nameKey: 'props.buoy_bell.name',
    points: 90,
    hitbox: { rx: 24, ry: 26 },
    texture: 'prop_buoy_bell',
    x: 0.62,
    y: 0.82,
    depth: 0.78,
    effects: [
      { type: 'points', value: 90 },
      { type: 'spawn', targetId: 'kurvensegler', count: 2 },
      { type: 'sfx', id: 'chain_bell' },
    ],
  },
  {
    id: 'kelp',
    mapId: 'sturmklippen',
    nameKey: 'props.kelp.name',
    points: 35,
    hitbox: { rx: 30, ry: 34 },
    texture: 'prop_kelp',
    x: 0.08,
    y: 0.84,
    depth: 0.8,
    chainStage: 1,
    effects: [
      { type: 'points', value: 35 },
      { type: 'chain', to: 'driftwood', delayMs: 320 },
      { type: 'sfx', id: 'chain_rustle' },
    ],
  },
  {
    id: 'driftwood',
    mapId: 'sturmklippen',
    nameKey: 'props.driftwood.name',
    points: 45,
    hitbox: { rx: 40, ry: 18 },
    texture: 'prop_driftwood',
    x: 0.2,
    y: 0.82,
    depth: 0.78,
    chainStage: 2,
    effects: [
      { type: 'points', value: 45 },
      { type: 'chain', to: 'ropecoil', delayMs: 340 },
      { type: 'sfx', id: 'chain_wood' },
    ],
  },
  {
    id: 'ropecoil',
    mapId: 'sturmklippen',
    nameKey: 'props.ropecoil.name',
    points: 55,
    hitbox: { rx: 24, ry: 22 },
    texture: 'prop_ropecoil',
    x: 0.5,
    y: 0.77,
    depth: 0.74,
    chainStage: 3,
    effects: [
      { type: 'points', value: 55 },
      { type: 'reveal', propId: 'chart' },
      { type: 'sfx', id: 'chain_rustle' },
    ],
  },
  {
    id: 'chart',
    mapId: 'sturmklippen',
    nameKey: 'props.chart.name',
    points: 175,
    hitbox: { rx: 30, ry: 22 },
    texture: 'prop_chart',
    x: 0.72,
    y: 0.7,
    depth: 0.6,
    hidden: true,
    chainStage: 4,
    effects: [
      { type: 'points', value: 175 },
      { type: 'sfx', id: 'chain_puff' },
    ],
    humorKey: 'props.chart.humor',
  },
  {
    id: 'seabird',
    mapId: 'sturmklippen',
    nameKey: 'props.seabird.name',
    points: 110,
    hitbox: { rx: 24, ry: 20 },
    texture: 'prop_seabird',
    x: 0.55,
    y: 0.34,
    depth: 0.45,
    effects: [
      { type: 'points', value: 110 },
      { type: 'spawn', targetId: 'kurvensegler', count: 1 },
      { type: 'startle', radiusPx: 200 },
      { type: 'sfx', id: 'chain_rustle' },
    ],
    humorKey: 'props.seabird.humor',
  },

  // ------------------------------------------------------------- Mondbruch
  {
    id: 'runestone_a',
    mapId: 'mondbruch',
    nameKey: 'props.runestone_a.name',
    points: 80,
    hitbox: { rx: 26, ry: 40 },
    texture: 'prop_runestone_a',
    x: 0.2,
    y: 0.68,
    depth: 0.65,
    chainStage: 1,
    effects: [
      { type: 'points', value: 80 },
      { type: 'sfx', id: 'chain_shimmer' },
    ],
  },
  {
    id: 'runestone_b',
    mapId: 'mondbruch',
    nameKey: 'props.runestone_b.name',
    points: 80,
    hitbox: { rx: 26, ry: 40 },
    texture: 'prop_runestone_b',
    x: 0.5,
    y: 0.66,
    depth: 0.65,
    chainStage: 2,
    effects: [
      { type: 'points', value: 80 },
      { type: 'sfx', id: 'chain_shimmer' },
    ],
  },
  {
    id: 'runestone_c',
    mapId: 'mondbruch',
    nameKey: 'props.runestone_c.name',
    points: 80,
    hitbox: { rx: 26, ry: 40 },
    texture: 'prop_runestone_c',
    x: 0.8,
    y: 0.68,
    depth: 0.65,
    chainStage: 3,
    effects: [
      { type: 'points', value: 80 },
      { type: 'sfx', id: 'chain_shimmer' },
    ],
  },
  {
    id: 'glow_plant',
    mapId: 'mondbruch',
    nameKey: 'props.glow_plant.name',
    points: 40,
    hitbox: { rx: 24, ry: 26 },
    texture: 'prop_glow_plant',
    x: 0.12,
    y: 0.8,
    depth: 0.78,
    effects: [
      { type: 'points', value: 40 },
      { type: 'multiplier', value: 1.5, ms: 4000 },
      { type: 'particles', kind: 'glow' },
      { type: 'sfx', id: 'chain_shimmer' },
    ],
  },
  {
    id: 'ghost_lantern',
    mapId: 'mondbruch',
    nameKey: 'props.ghost_lantern.name',
    points: 130,
    hitbox: { rx: 22, ry: 30 },
    texture: 'prop_ghost_lantern',
    x: 0.65,
    y: 0.42,
    depth: 0.5,
    effects: [
      { type: 'points', value: 130 },
      { type: 'particles', kind: 'wisps' },
      { type: 'reveal', propId: 'firefly_jar' },
      { type: 'sfx', id: 'chain_shimmer' },
    ],
    humorKey: 'props.ghost_lantern.humor',
  },
  {
    id: 'mushroom_ring',
    mapId: 'mondbruch',
    nameKey: 'props.mushroom_ring.name',
    points: 60,
    hitbox: { rx: 40, ry: 18 },
    texture: 'prop_mushroom_ring',
    x: 0.4,
    y: 0.82,
    depth: 0.78,
    effects: [
      { type: 'points', value: 60 },
      { type: 'multiplier', value: 2, ms: 5000 },
      { type: 'particles', kind: 'spores' },
      { type: 'sfx', id: 'chain_puff' },
    ],
  },
  {
    id: 'moon_totem',
    mapId: 'mondbruch',
    nameKey: 'props.moon_totem.name',
    points: 140,
    hitbox: { rx: 28, ry: 44 },
    texture: 'prop_moon_totem',
    x: 0.9,
    y: 0.54,
    depth: 0.5,
    effects: [
      { type: 'points', value: 140 },
      { type: 'timeSlow', ms: 4000 },
      { type: 'sfx', id: 'time_rift' },
    ],
    humorKey: 'props.moon_totem.humor',
  },
  {
    id: 'owl_tree',
    mapId: 'mondbruch',
    nameKey: 'props.owl_tree.name',
    points: 110,
    hitbox: { rx: 45, ry: 55 },
    texture: 'prop_owl_tree',
    x: 0.07,
    y: 0.5,
    depth: 0.4,
    effects: [
      { type: 'points', value: 110 },
      { type: 'spawn', targetId: 'schwarmvoegel', count: 2 },
      { type: 'startle', radiusPx: 260 },
      { type: 'sfx', id: 'chain_wood' },
    ],
    humorKey: 'props.owl_tree.humor',
  },
  {
    id: 'wisp_cluster',
    mapId: 'mondbruch',
    nameKey: 'props.wisp_cluster.name',
    points: 95,
    hitbox: { rx: 30, ry: 26 },
    texture: 'prop_wisp_cluster',
    x: 0.75,
    y: 0.58,
    depth: 0.55,
    effects: [
      { type: 'points', value: 95 },
      { type: 'particles', kind: 'wisps' },
      { type: 'humor', anim: 'scatter' },
      { type: 'sfx', id: 'chain_shimmer' },
    ],
  },
  {
    id: 'crystal',
    mapId: 'mondbruch',
    nameKey: 'props.crystal.name',
    points: 120,
    hitbox: { rx: 20, ry: 34 },
    texture: 'prop_crystal',
    x: 0.3,
    y: 0.58,
    depth: 0.6,
    effects: [
      { type: 'points', value: 120 },
      { type: 'multiplier', value: 1.5, ms: 4000 },
      { type: 'particles', kind: 'sparks' },
      { type: 'sfx', id: 'chain_shimmer' },
    ],
  },
  {
    id: 'firefly_jar',
    mapId: 'mondbruch',
    nameKey: 'props.firefly_jar.name',
    points: 220,
    hitbox: { rx: 18, ry: 24 },
    texture: 'prop_firefly_jar',
    x: 0.55,
    y: 0.76,
    depth: 0.7,
    hidden: true,
    effects: [
      { type: 'points', value: 220 },
      { type: 'particles', kind: 'wisps' },
      { type: 'sfx', id: 'chain_shimmer' },
    ],
    humorKey: 'props.firefly_jar.humor',
  },
  {
    id: 'willow',
    mapId: 'mondbruch',
    nameKey: 'props.willow.name',
    points: 50,
    hitbox: { rx: 50, ry: 60 },
    texture: 'prop_willow',
    x: 0.96,
    y: 0.62,
    depth: 0.45,
    effects: [
      { type: 'points', value: 50 },
      { type: 'particles', kind: 'feathers' },
      { type: 'sfx', id: 'chain_rustle' },
    ],
  },
];

const propMap = new Map<PropId, PropDef>();
for (const p of PROPS) propMap.set(p.id, p);

export function getProp(id: PropId): PropDef {
  const def = propMap.get(id);
  if (!def) throw new Error(`Unknown prop: ${id}`);
  return def;
}

export function propsForMap(mapId: MapId): PropDef[] {
  return PROPS.filter((p) => p.mapId === mapId);
}

/**
 * Secret chain sequences per map. Hitting the props in this exact order
 * within the time window completes the secret chain.
 */
export const SECRET_SEQUENCES: Partial<Record<MapId, { sequence: PropId[]; windowMs: number }>> = {
  nebelmoor: { sequence: ['lantern', 'bucket', 'bell', 'weathervane', 'treehole'], windowMs: 9000 },
  sturmklippen: { sequence: ['kelp', 'driftwood', 'ropecoil', 'chart'], windowMs: 8000 },
  mondbruch: { sequence: ['runestone_a', 'runestone_b', 'runestone_c'], windowMs: 8000 },
};

/** Secret chain rewards: bonus points + achievement id. */
export const SECRET_REWARDS: Partial<Record<MapId, { points: number; achievementId: string }>> = {
  nebelmoor: { points: 600, achievementId: 'secret_moor' },
  sturmklippen: { points: 500, achievementId: 'secret_cliffs' },
  mondbruch: { points: 700, achievementId: 'secret_moon' },
};