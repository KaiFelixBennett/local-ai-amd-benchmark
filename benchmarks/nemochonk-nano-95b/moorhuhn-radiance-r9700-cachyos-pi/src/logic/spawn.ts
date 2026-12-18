import { MODES, TARGETS } from '../config';
import type { EventKind, FlightPath, MapId, ModeId, Point, TargetKind } from '../types';
import type { SeededRandom } from './rng';

export interface SpawnRule {
  interval: number;
  maxTargets: number;
  allowed: TargetKind[];
  rareChance: number;
  formationChance: number;
}

const COMMON: TargetKind[] = ['moorflatterer', 'schnellfeder', 'korkenzieher', 'panzerpelz', 'nebelfluesterer', 'kurvensegler'];

export function getSpawnRule(mode: ModeId, map: MapId, elapsed: number, event: EventKind | null, difficulty = 1): SpawnRule {
  const modeConfig = MODES[mode];
  const stormActive = event === 'storm' || event === 'featherstorm';
  const goldenActive = event === 'golden-flock';
  const allowed = [...COMMON];
  if (map === 'cliffs' || stormActive) allowed.push('sturmvogel');
  if (map === 'moon' || event === 'fireflies' || event === 'moon') allowed.push('nebelfluesterer');
  if (goldenActive || elapsed > 18) allowed.push('goldschnabel');
  if (elapsed > 10) allowed.push('taeuscher');
  if (elapsed > 24 || mode === 'blitz') allowed.push('schwarmvoegel');
  const interval = modeConfig.spawnRate / Math.max(0.75, Math.min(1.5, difficulty));
  const phaseBoost = elapsed > 90 ? 0.72 : elapsed > 55 ? 0.86 : 1;
  return {
    interval: Math.max(0.22, interval * phaseBoost),
    maxTargets: mode === 'blitz' ? 13 : mode === 'endless' ? 12 : 9,
    allowed,
    rareChance: goldenActive ? 0.4 : elapsed > 35 ? 0.075 : 0.025,
    formationChance: allowed.includes('schwarmvoegel') ? 0.14 : 0,
  };
}

export function makeFlightPath(kind: TargetKind, rng: SeededRandom, formationIndex = 0): FlightPath {
  const edge = rng.int(0, 3);
  const startY = rng.range(105, 500);
  const endY = rng.range(90, 570);
  const startX = rng.range(100, 1180);
  const endX = rng.range(100, 1180);
  let start: Point;
  let end: Point;
  let direction: number;
  if (edge === 0) { start = { x: -100, y: startY }; end = { x: 1380, y: endY }; direction = 1; }
  else if (edge === 1) { start = { x: 1380, y: startY }; end = { x: -100, y: endY }; direction = -1; }
  else if (edge === 2) { start = { x: startX, y: -100 }; end = { x: endX, y: 820 }; direction = endX >= startX ? 1 : -1; }
  else { start = { x: startX, y: 820 }; end = { x: endX, y: -100 }; direction = endX >= startX ? 1 : -1; }
  const base = { start, end, amplitude: 0, frequency: 1, phase: rng.range(0, Math.PI * 2), depth: rng.range(0.65, 1.25), direction };
  switch (kind) {
    case 'schnellfeder':
      return { ...base, type: 'sine', amplitude: rng.range(65, 125), frequency: rng.range(2, 4) };
    case 'korkenzieher':
      return { ...base, type: 'spiral', amplitude: rng.range(55, 105), frequency: rng.range(1.2, 2.2) };
    case 'kurvensegler':
      return { ...base, type: 'depth', amplitude: rng.range(80, 160), frequency: 1.4, control: { x: 640, y: rng.range(80, 580) } };
    case 'schwarmvoegel':
      return { ...base, type: 'formation', amplitude: 24 + formationIndex * 22, frequency: 1.5, start: { x: start.x, y: start.y + formationIndex * 42 } };
    case 'sturmvogel':
      return { ...base, type: 'dive', amplitude: 150, frequency: 1.8 };
    case 'boss-akrobat':
      return { ...base, type: 'spiral', amplitude: 170, frequency: 2.8 };
    case 'boss-nacht':
      return { ...base, type: 'bezier', amplitude: 90, frequency: 1.1, control: { x: 640, y: rng.range(40, 650) } };
    case 'boss-gepanzert':
      return { ...base, type: 'stop', amplitude: 30, frequency: 0.8 };
    default:
      return { ...base, type: rng.chance(0.35) ? 'bezier' : 'line', amplitude: rng.range(20, 65), control: { x: 640, y: rng.range(50, 620) } };
  }
}

export interface PathSample extends Point {
  scale: number;
  angle: number;
}

export function sampleFlightPath(path: FlightPath, t: number, time: number): PathSample {
  const progress = Math.max(0, Math.min(1, t));
  const ease = path.type === 'dive' ? progress * progress : progress;
  let x = path.start.x + (path.end.x - path.start.x) * ease;
  let y = path.start.y + (path.end.y - path.start.y) * ease;
  let scale = path.depth;
  if (path.type === 'bezier' && path.control) {
    const inv = 1 - progress;
    x = inv * inv * path.start.x + 2 * inv * progress * path.control.x + progress * progress * path.end.x;
    y = inv * inv * path.start.y + 2 * inv * progress * path.control.y + progress * progress * path.end.y;
  } else if (path.type === 'sine') {
    y += Math.sin(time * path.frequency * Math.PI * 2 + path.phase) * path.amplitude;
  } else if (path.type === 'spiral') {
    const angle = time * path.frequency * Math.PI * 2 + path.phase;
    x += Math.cos(angle) * path.amplitude * path.direction;
    y += Math.sin(angle) * path.amplitude;
  } else if (path.type === 'stop') {
    const hold = Math.max(0, Math.min(1, (progress - 0.35) * 2.5));
    x = path.start.x + (path.end.x - path.start.x) * (progress < 0.35 ? progress : 0.35 + hold * 0.65);
    y += Math.sin(time * 3 + path.phase) * path.amplitude;
  } else if (path.type === 'formation') {
    y += Math.sin(time * path.frequency * Math.PI * 2 + path.phase) * path.amplitude;
    x -= path.direction * path.amplitude;
  } else if (path.type === 'depth') {
    scale = path.depth + Math.sin(progress * Math.PI * 2) * 0.38;
    y += Math.sin(time * path.frequency * Math.PI * 2 + path.phase) * path.amplitude;
  } else if (path.type === 'dive') {
    y += Math.sin(progress * Math.PI) * path.amplitude * path.direction;
  }
  const angle = Math.atan2(path.end.y - path.start.y, (path.end.x - path.start.x) * path.direction) * 0.25;
  return { x, y, scale: Math.max(0.35, scale), angle };
}

export function isTargetAvailable(kind: TargetKind, event: EventKind | null): boolean {
  if (kind === 'sturmvogel') return event === 'storm' || event === 'featherstorm' || event === 'wind';
  if (kind.startsWith('boss-')) return event === 'boss';
  return Boolean(TARGETS[kind]);
}
