/**
 * Rundensimulation: komplette Spiellogik einer Runde ohne Darstellung.
 * Die Phaser-Szene ruft update()/fire() auf, rendert die Zielzustände und
 * reagiert auf EventBus-Ereignisse. So ist die Logik deterministisch testbar.
 */
import { EventBus } from './events';
import {
  BOSSES,
  EVENTS,
  MODES,
  PHASES,
  SCORING,
  TARGETS,
  WEAPON,
  type EventDef,
  type ModeDef,
  type PhaseDef,
  type TargetDef,
} from './config';
import { ComboSystem } from './combo';
import { DifficultyDirector } from './difficulty';
import { Weapon } from './weapon';
import { createPath, type FlightPath } from './paths';
import { computeHitScore, type HitContext } from './scoring';
import { MAP_WEIGHTS, SpawnDirector, type SpawnDecision } from './spawn';
import type { Rng } from './rng';
import type { BossId, Edge, EventId, MapId, ModeId, RoundPhaseId, TargetId } from './types';
import { at } from './safe';

export type RoundConfig = {
  mode: ModeId;
  map: MapId;
  seed: number;
  width: number;
  height: number;
  /** Karten-spezifische Gewichtung von Ereignissen (Multiplikator auf weight). */
  eventBias?: Partial<Record<EventId, number>>;
  /** Ohne Zeitlimit (Tutorial). */
  untimed?: boolean;
};

export type SimTarget = {
  id: number;
  kind: TargetId;
  def: TargetDef;
  path: FlightPath;
  t: number;
  x: number;
  y: number;
  angle: number;
  depth: number;
  scale: number;
  hp: number;
  maxHp: number;
  armorStage: number;
  alive: boolean;
  spawnedAtMs: number;
  ageMs: number;
  fleeing: boolean;
  vx: number;
  vy: number;
  /** Sichtbarkeit bei Nebelflüsterern (0 = verhüllt, 1 = klar). */
  veil: number;
  veilPhase: number;
  tag: string | null;
  bonusTime: boolean;
  hitFlashMs: number;
  roll: number;
  windX: number;
  formationId: number | null;
  formationSize: number;
  isIllusion: boolean;
  bossPhase: number;
  speed: number;
  /** Zeitskala für individuelle Slow-Mo-Effekte (1 = normal). */
  localTimeScale: number;
  stunMs: number;
};

export type FireResult = {
  fired: boolean;
  hitTarget: SimTarget | null;
  hitPerfect: boolean;
  hitPoints: number;
};

export type ActiveEvent = {
  def: EventDef;
  remainingSec: number;
  elapsedSec: number;
};

export type BossInfo = {
  id: BossId;
  nameKey: string;
  hp: number;
  maxHp: number;
  phase: number;
  remainingSec: number;
};

export type RoundSnapshot = {
  timeLeftSec: number;
  elapsedSec: number;
  score: number;
  combo: number;
  multiplier: number;
  windowFraction: number;
  ammo: number;
  magazine: number;
  reserve: number | null;
  reloading: boolean;
  reloadProgress: number;
  weaponState: string;
  phase: RoundPhaseId;
  phaseIndex: number;
  event: ActiveEvent | null;
  difficulty: number;
  boss: BossInfo | null;
  over: boolean;
  activeTargets: number;
  hitstopMs: number;
  timeScale: number;
};

export class RoundSim {
  readonly bus = new EventBus();
  readonly mode: ModeDef;
  readonly map: MapId;
  readonly seed: number;
  readonly width: number;
  readonly height: number;
  readonly rng: Rng;
  readonly weapon: Weapon;
  readonly combo: ComboSystem;
  readonly difficulty: DifficultyDirector;
  readonly spawner: SpawnDirector;
  readonly targets: SimTarget[] = [];
  private readonly eventBias: Partial<Record<EventId, number>>;
  private readonly untimed: boolean;

  timeLeftSec: number;
  elapsedSec = 0;
  score = 0;
  phase: PhaseDef = at(PHASES, 0);
  phaseIndex = 0;
  event: ActiveEvent | null = null;
  lastEventId: EventId | null = null;
  over = false;
  endReason: 'time' | 'ammo' | 'quit' | null = null;
  hitstopMs = 0;
  timeScale = 1;
  slowMoRemainingSec = 0;
  slowMoScale = 1;
  bonusTimeAwarded = 0;

  // Statistiken
  hits = 0;
  envHits = 0;
  misses = 0;
  perfectHits = 0;
  bestHitValue = 0;
  bestHitTarget: TargetId | null = null;
  reactionSumMs = 0;
  reactionCount = 0;
  targetsHit: Partial<Record<TargetId, number>> = {};
  eventBonusAccum = 0;
  bossesDefeated = 0;
  bossMissesSinceSpawn = 0;
  bossNoMiss = false;
  longestChain = 0;
  swarmClears = 0;
  fastestSwarmClearSec: number | null = null;
  hiddenObjectsFound = 0;
  goldInStorm = false;
  escaped = 0;
  trickstersHit = 0;
  chainCount = 0;

  boss: BossInfo | null = null;
  private bossTargetId: number | null = null;
  private nextTargetId = 1;
  private nextFormationId = 1;
  private killTimes: number[] = [];
  private formationState = new Map<
    number,
    { total: number; killed: number; firstKillMs: number | null }
  >();
  private eventSchedule: { at: number; id: EventId }[] = [];
  private pendingSpawns: { at: number; decision: SpawnDecision }[] = [];
  private midEventFiredInCycle = false;
  private realTimeMs = 0;
  private endlessCycle = 0;
  private pendingEnd: 'time' | 'ammo' | null = null;

  constructor(cfg: RoundConfig, rng: Rng) {
    this.mode = MODES[cfg.mode];
    this.map = cfg.map;
    this.seed = cfg.seed;
    this.width = cfg.width;
    this.height = cfg.height;
    this.rng = rng;
    this.eventBias = cfg.eventBias ?? {};
    this.untimed = cfg.untimed ?? false;
    this.timeLeftSec = cfg.mode === 'endless' ? Infinity : (this.mode.durationSec ?? 120);
    this.weapon = new Weapon({
      magazine: this.mode.magazine,
      reloadSec: this.mode.reloadSec,
      autoReload: this.mode.autoReload,
      totalAmmo: this.mode.totalAmmo,
    });
    this.combo = new ComboSystem({
      windowSec: this.mode.comboWindowSec,
      windowMinSec: this.mode.comboWindowMinSec,
      step: this.mode.comboStep,
      maxCombo: this.mode.comboMax,
      missPenalty: this.mode.missPenalty,
    });
    this.difficulty = new DifficultyDirector(this.mode.difficultyBase);
    this.spawner = new SpawnDirector({
      mode: this.mode,
      map: cfg.map,
      mapWeights: MAP_WEIGHTS[cfg.map],
      rng,
      width: cfg.width,
      height: cfg.height,
    });
    this.scheduleEvents();
    this.bus.emit('phaseChanged', { phase: this.phase.id, index: 0 });
  }

  // ------------------------------------------------------------------ Zeit & Phase

  get durationSec(): number {
    return this.mode.durationSec ?? 120;
  }

  get isEndless(): boolean {
    return this.mode.id === 'endless';
  }

  private phaseProgress(): number {
    if (this.isEndless) {
      const cycle = 60;
      return (this.elapsedSec % cycle) / cycle;
    }
    return Math.min(1, this.elapsedSec / this.durationSec);
  }

  phaseFor(progress: number): { phase: PhaseDef; index: number } {
    let acc = 0;
    for (let i = 0; i < PHASES.length; i++) {
      const p = at(PHASES, i);
      acc += p.share;
      if (progress < acc || i === PHASES.length - 1) return { phase: p, index: i };
    }
    return { phase: at(PHASES, PHASES.length - 1), index: PHASES.length - 1 };
  }

  private scheduleEvents(): void {
    const total = this.durationSec;
    let acc = 0;
    const startOf = (id: RoundPhaseId): number => {
      acc = 0;
      for (const p of PHASES) {
        if (p.id === id) return acc * total;
        acc += p.share;
      }
      return 0;
    };
    const ev = (at: number, id: EventId) => this.eventSchedule.push({ at, id });
    const intensity = this.mode.eventIntensity;
    const mapExclusive = this.pickExclusiveEvent();
    const random = this.pickRandomEvent(2, this.mode.zen);
    // Zwischenereignis in der Mitte, immer.
    ev(startOf('midEvent') + 0.5, mapExclusive ?? random ?? 'fog');
    if (!this.mode.zen && intensity >= 0.8) {
      const third = this.pickRandomEvent(1, false);
      if (third) ev(startOf('buildup') + 0.5, third);
    }
    if (!this.mode.zen) {
      const bossChance = this.rng.chance(0.75);
      const lateId: EventId = bossChance ? 'miniBoss' : 'featherStorm';
      ev(startOf('finale') + 0.5, lateId);
      if (intensity >= 1) ev(startOf('grandFinale') + 0.5, 'featherStorm');
    } else {
      const calm = this.pickRandomEvent(1, true);
      if (calm) ev(startOf('recover') + 0.5, calm);
    }
    if (this.isEndless) {
      // Endlos: zufällige Events in jedem weiteren Zyklus.
      for (let c = 1; c < 10; c++) {
        const base = c * 60;
        const pick = this.pickRandomEvent(4, false);
        if (pick) ev(base + 8, pick);
        if (c % 2 === 0) ev(base + 34, 'miniBoss');
        else ev(base + 34, this.pickRandomEvent(4, false) ?? 'featherStorm');
      }
    }
  }

  private pickExclusiveEvent(): EventId | null {
    const pool = Object.values(EVENTS).filter((e) => e.maps.includes(this.map) && e.weight > 0);
    if (pool.length === 0) return null;
    return this.rng.weighted(
      pool,
      pool.map((e) => e.weight * (this.eventBias[e.id] ?? 1)),
    ).id;
  }

  private pickRandomEvent(minPhase: number, zen: boolean): EventId | null {
    const pool = Object.values(EVENTS).filter(
      (e) =>
        e.weight > 0 &&
        e.maps.length === 0 &&
        e.minPhase <= minPhase &&
        (!zen || e.zenOk) &&
        e.special !== 'boss',
    );
    if (pool.length === 0) return null;
    return this.rng.weighted(
      pool,
      pool.map((e) => e.weight * (this.eventBias[e.id] ?? 1)),
    ).id;
  }

  // ------------------------------------------------------------------ Update

  update(dtMs: number): void {
    if (this.over) return;
    this.realTimeMs += dtMs;
    const realSec = Math.min(0.1, dtMs / 1000);

    if (this.hitstopMs > 0) {
      this.hitstopMs -= dtMs;
      return;
    }

    // Zeitlupe (Time Rift / Gold-Treffer)
    if (this.slowMoRemainingSec > 0) {
      this.slowMoRemainingSec -= realSec;
      if (this.slowMoRemainingSec <= 0) this.slowMoScale = 1;
    }
    const eventScale = this.event ? this.event.def.timeScale : 1;
    const newScale = Math.min(eventScale, this.slowMoScale);
    if (Math.abs(newScale - this.timeScale) > 1e-6) {
      this.timeScale = newScale;
      this.bus.emit('timeScaleChanged', { scale: this.timeScale });
    }

    const dt = realSec * this.timeScale;

    // Rundenzeit läuft in Echtzeit.
    if (!this.isEndless && !this.untimed) {
      this.timeLeftSec = Math.max(0, this.timeLeftSec - realSec);
    }
    this.elapsedSec += realSec;

    // Phase
    const { phase, index } = this.phaseFor(this.phaseProgress());
    if (index !== this.phaseIndex || phase.id !== this.phase.id) {
      this.phase = phase;
      this.phaseIndex = index;
      if (this.isEndless && phase.id === 'intro' && this.elapsedSec > 30) {
        this.endlessCycle++;
        this.difficulty.bump(0.08);
        this.midEventFiredInCycle = false;
      }
      if (this.isEndless && phase.id === 'midEvent' && !this.midEventFiredInCycle) {
        this.midEventFiredInCycle = true;
        this.startEvent(this.pickExclusiveEvent() ?? this.pickRandomEvent(2, false) ?? 'fog');
      }
      this.bus.emit('phaseChanged', { phase: phase.id, index });
    }

    // Events starten
    for (let i = this.eventSchedule.length - 1; i >= 0; i--) {
      const s = this.eventSchedule[i] as { at: number; id: EventId };
      if (this.elapsedSec >= s.at) {
        this.eventSchedule.splice(i, 1);
        this.startEvent(s.id);
      }
    }
    if (this.event) {
      this.event.remainingSec -= realSec;
      this.event.elapsedSec += realSec;
      if (this.event.remainingSec <= 0) this.endEvent();
    }

    // Waffe
    const wEv = this.weapon.update(dtMs);
    if (wEv === 'reloaded') this.bus.emit('reloadDone', { ammo: this.weapon.ammo });
    if (wEv === 'outOfAmmo') this.bus.emit('reloadDone', { ammo: 0 });
    if (!this.canContinueWithAmmo() && this.weapon.ammo === 0 && !this.weapon.reloading) {
      this.finish('ammo');
      return;
    }

    // Combo
    this.combo.update(dt);

    // Difficulty
    this.difficulty.update(realSec, {
      accuracy: this.accuracy(),
      combo: this.combo.combo,
      avgReactionMs: this.avgReactionMs(),
      misses: this.misses,
      timeLeftRatio: this.isEndless || this.untimed ? 1 : this.timeLeftSec / this.durationSec,
      scoreRatio: this.score / Math.max(1, this.parScore()),
    });

    // Spawn
    const decision = this.spawner.update(dt, {
      phase: this.phase,
      phaseIndex: this.phaseIndex,
      difficulty: this.difficulty.value + this.phase.difficultyBias,
      activeCount: this.activeCount(),
      elapsedSec: this.elapsedSec,
      event: this.event ? this.event.def : null,
    });
    if (decision) this.applyDecision(decision);

    // Gestaffelte Spawns (Events)
    for (let i = this.pendingSpawns.length - 1; i >= 0; i--) {
      const p = this.pendingSpawns[i] as { at: number; decision: SpawnDecision };
      if (this.realTimeMs >= p.at) {
        this.pendingSpawns.splice(i, 1);
        this.applyDecision(p.decision);
      }
    }

    this.updateTargets(dt);

    if (this.pendingEnd) {
      const reason = this.pendingEnd;
      this.pendingEnd = null;
      this.finish(reason);
    } else if (!this.isEndless && !this.untimed && this.timeLeftSec <= 0) {
      this.finish('time');
    }
  }

  private updateTargets(dt: number): void {
    const wind = this.event ? this.event.def.wind : 0;
    const fog = this.event ? this.event.def.fog : 0;
    for (const tg of this.targets) {
      if (!tg.alive) continue;
      tg.ageMs += dt * 1000;
      if (tg.hitFlashMs > 0) tg.hitFlashMs -= dt * 1000;
      if (tg.stunMs > 0) {
        tg.stunMs -= dt * 1000;
        continue;
      }
      const local = dt * tg.localTimeScale;
      if (tg.fleeing) {
        tg.x += tg.vx * local;
        tg.y += tg.vy * local;
        tg.vy += 180 * local;
        tg.angle = Math.atan2(tg.vy, tg.vx);
        if (this.isOffscreen(tg.x, tg.y, 140)) this.removeTarget(tg, 'escaped');
        continue;
      }
      tg.t += local / tg.path.durationSec;
      if (tg.t >= 1) {
        this.removeTarget(tg, 'escaped');
        continue;
      }
      const s = tg.path.sample(tg.t);
      tg.windX += wind * local * tg.depth;
      tg.x = s.x + tg.windX;
      tg.y = s.y;
      tg.angle = s.angle;
      tg.roll = s.roll;
      tg.depth = s.depth;
      tg.scale = tg.def.size * s.depth;
      if (tg.def.traits.includes('fogVeiled') && !tg.def.traits.includes('boss')) {
        tg.veilPhase += local * 1.4;
        const wave = 0.5 + 0.5 * Math.sin(tg.veilPhase * Math.PI);
        // Nebel verkürzt die klaren Fenster, macht das Ziel aber nie unmöglich.
        tg.veil = Math.max(0, Math.min(1, wave * (1 + fog * 0.2) - fog * 0.35));
      }
      if (tg.bossPhase >= 0 && tg.def.traits.includes('boss')) {
        const b = BOSSES[tg.kind as BossId];
        const frac = tg.hp / tg.maxHp;
        let phase = 0;
        for (const th of b.phaseThresholds) if (frac <= th) phase++;
        if (phase !== tg.bossPhase) {
          tg.bossPhase = phase;
          if (this.boss) this.boss.phase = phase;
          this.bus.emit('bossDamaged', { id: tg.kind, hp: tg.hp, maxHp: tg.maxHp, phase });
        }
      }
    }
    // Boss Timeout
    if (this.boss && this.bossTargetId !== null) {
      const bt = this.targets.find((t) => t.id === this.bossTargetId);
      if (bt && bt.ageMs > BOSSES[bt.kind as BossId].maxStaySec * 1000) {
        this.removeTarget(bt, 'escaped');
      }
      const boss = this.boss;
      boss.remainingSec = Math.max(0, BOSSES[boss.id].maxStaySec - (bt ? bt.ageMs / 1000 : 0));
    }
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const tg = at(this.targets, i);
      if (!tg.alive) this.targets.splice(i, 1);
    }
  }

  // ------------------------------------------------------------------ Spawn

  /**
   * Lässt Ziele aus einem Punkt aufflattern (Umgebungsobjekt: Schilf, Nistkasten,
   * Baumhöhle). Die Bahnen starten am Ursprung und verlassen den Bildschirm.
   */
  spawnBurst(kind: TargetId, count: number, origin: { x: number; y: number }, tag: string): void {
    if (this.over) return;
    const def = TARGETS[kind];
    const speed = this.spawner.speedFor(def.speed, this.difficulty.value) * 1.1;
    const fromEdge: Edge = origin.x < this.width / 2 ? 'left' : 'right';
    for (let i = 0; i < count; i++) {
      const path = createPath(
        kind === 'flockling' || count > 1 ? 'sine' : this.rng.pick(def.paths),
        {
          width: this.width,
          height: this.height,
          speed,
          depth: this.rng.range(def.depth[0], def.depth[1]),
          rng: this.rng,
          fromEdge,
          startPoint: { x: origin.x + (i - (count - 1) / 2) * 34, y: origin.y - 20 },
        },
      );
      this.applyDecision({
        target: kind,
        paths: [path],
        speed,
        isBoss: false,
        bonusTime: false,
        tag,
      });
    }
  }

  /** Löst ein Ereignis sofort aus (Umgebungsobjekt), wenn gerade keins läuft. */
  triggerEvent(id: EventId): boolean {
    if (this.event || this.over) return false;
    this.startEvent(id);
    return true;
  }

  private applyDecision(d: SpawnDecision): void {
    if (d.isBoss) {
      this.spawnBoss(d);
      return;
    }
    const formationId = d.paths.length > 1 ? this.nextFormationId++ : null;
    if (formationId !== null) {
      this.formationState.set(formationId, { total: d.paths.length, killed: 0, firstKillMs: null });
    }
    for (const path of d.paths) {
      const s = path.sample(0);
      const tg: SimTarget = {
        id: this.nextTargetId++,
        kind: d.target,
        def: TARGETS[d.target],
        path,
        t: 0,
        x: s.x,
        y: s.y,
        angle: s.angle,
        depth: s.depth,
        scale: TARGETS[d.target].size * s.depth,
        hp: d.target === 'balloon' ? 1 : TARGETS[d.target].hp,
        maxHp: TARGETS[d.target].hp,
        armorStage: TARGETS[d.target].armorStages,
        alive: true,
        spawnedAtMs: this.realTimeMs,
        ageMs: 0,
        fleeing: false,
        vx: 0,
        vy: 0,
        veil: TARGETS[d.target].traits.includes('fogVeiled') ? 0 : 1,
        veilPhase: this.rng.range(0, 6),
        tag: d.tag,
        bonusTime: d.bonusTime,
        hitFlashMs: 0,
        roll: 0,
        windX: 0,
        formationId,
        formationSize: d.paths.length,
        isIllusion: false,
        bossPhase: 0,
        speed: d.speed,
        localTimeScale: 1,
        stunMs: 0,
      };
      this.targets.push(tg);
      this.bus.emit('targetSpawned', { id: tg.id, kind: tg.kind });
    }
  }

  private spawnBoss(d: SpawnDecision): void {
    const boss = BOSSES[d.target as BossId];
    const path = at(d.paths, 0);
    const s = path.sample(0);
    const tg: SimTarget = {
      id: this.nextTargetId++,
      kind: d.target,
      def: TARGETS[d.target],
      path,
      t: 0,
      x: s.x,
      y: s.y,
      angle: s.angle,
      depth: 1.15,
      scale: TARGETS[d.target].size * 1.15,
      hp: boss.hp,
      maxHp: boss.hp,
      armorStage: TARGETS[d.target].armorStages,
      alive: true,
      spawnedAtMs: this.realTimeMs,
      ageMs: 0,
      fleeing: false,
      vx: 0,
      vy: 0,
      veil: 1,
      veilPhase: 0,
      tag: 'boss',
      bonusTime: false,
      hitFlashMs: 0,
      roll: 0,
      windX: 0,
      formationId: null,
      formationSize: 1,
      isIllusion: false,
      bossPhase: 0,
      speed: d.speed,
      localTimeScale: 1,
      stunMs: 0,
    };
    this.targets.push(tg);
    this.bossTargetId = tg.id;
    this.boss = {
      id: boss.id,
      nameKey: boss.nameKey,
      hp: boss.hp,
      maxHp: boss.hp,
      phase: 0,
      remainingSec: boss.maxStaySec,
    };
    this.bossMissesSinceSpawn = 0;
    this.bossNoMiss = true;
    this.bus.emit('bossSpawned', { id: boss.id, hp: boss.hp });
    this.bus.emit('announcement', {
      title: boss.nameKey,
      subtitle: 'boss.incoming',
      tone: 'warn',
    });
    if (boss.id === 'bossNightshade') {
      // Illusionen
      for (let i = 0; i < 2; i++) {
        const p2 = createPath(this.rng.pick(['sine', 'bezier']), {
          width: this.width,
          height: this.height,
          speed: d.speed * 1.1,
          depth: 1.05,
          rng: this.rng,
        });
        const s2 = p2.sample(0);
        this.targets.push({
          ...tg,
          id: this.nextTargetId++,
          path: p2,
          x: s2.x,
          y: s2.y,
          depth: 1.05,
          scale: TARGETS[d.target].size * 1.05,
          isIllusion: true,
          veilPhase: this.rng.range(0, 6),
        });
      }
    }
  }

  private removeTarget(tg: SimTarget, reason: 'killed' | 'escaped'): void {
    tg.alive = false;
    if (reason === 'escaped') {
      this.escaped++;
      if (tg.isIllusion) return;
      this.bus.emit('targetEscaped', { id: tg.id, kind: tg.kind });
      if (this.bossTargetId === tg.id) {
        this.bus.emit('announcement', { title: 'boss.fled', tone: 'warn' });
        this.clearBoss();
      }
    }
  }

  private clearBoss(): void {
    for (const t of this.targets) {
      if (t.isIllusion) t.alive = false;
    }
    this.boss = null;
    this.bossTargetId = null;
    if (this.event?.def.special === 'boss') this.endEvent();
  }

  private isOffscreen(x: number, y: number, margin: number): boolean {
    return x < -margin || x > this.width + margin || y < -margin || y > this.height + margin;
  }

  activeCount(): number {
    let n = 0;
    for (const t of this.targets) if (t.alive && !t.isIllusion) n++;
    return n;
  }

  // ------------------------------------------------------------------ Events

  startEvent(id: EventId): void {
    if (this.over) return;
    if (this.event) this.endEvent();
    const def = EVENTS[id];
    if (def.special === 'boss' && this.boss) return;
    this.event = { def, remainingSec: def.durationSec, elapsedSec: 0 };
    this.lastEventId = id;
    this.bus.emit('eventStarted', { id, label: def.nameKey, durationSec: def.durationSec });
    this.bus.emit('announcement', {
      title: def.nameKey,
      subtitle: def.descKey,
      tone: id === 'storm' || id === 'miniBoss' ? 'warn' : 'info',
    });
    const ctx = {
      phase: this.phase,
      phaseIndex: this.phaseIndex,
      difficulty: this.difficulty.value,
      activeCount: this.activeCount(),
      elapsedSec: this.elapsedSec,
      event: def,
    };
    if (def.special === 'boss') {
      this.applyDecision(this.spawner.spawnBoss());
      return;
    }
    const specials = this.spawner.eventSpecials(def.special, ctx);
    const staggerMs =
      def.special === 'reedRush'
        ? 160
        : def.special === 'goldSwarm'
          ? 420
          : def.special === 'balloons'
            ? 350
            : 250;
    specials.forEach((d, i) =>
      this.pendingSpawns.push({ at: this.realTimeMs + i * staggerMs, decision: d }),
    );
  }

  private endEvent(): void {
    if (!this.event) return;
    const id = this.event.def.id;
    this.event = null;
    this.bus.emit('eventEnded', { id });
  }

  // ------------------------------------------------------------------ Schießen

  canContinueWithAmmo(): boolean {
    if (this.mode.totalAmmo === null) return true;
    return (this.weapon.totalRemaining ?? 0) > 0;
  }

  /**
   * Schuss abgeben. Gibt zurück, ob gefeuert wurde und welches Ziel getroffen wurde.
   * Die Auflösung von Umgebungsobjekten und Fehlschüssen erfolgt beim Aufrufer.
   */
  fire(x: number, y: number): FireResult {
    if (this.over) return { fired: false, hitTarget: null, hitPerfect: false, hitPoints: 0 };
    // Taktischer Cancel-Reload: Wenn noch Munition da ist, bricht der Schuss das Nachladen ab.
    if (this.weapon.state === 'reloading' && this.weapon.ammo > 0) {
      this.weapon.cancelReload();
      this.bus.emit('reloadCancel', { reason: 'fire' });
    }
    if (!this.weapon.canShoot()) {
      this.bus.emit('shotEmpty', { x, y });
      return { fired: false, hitTarget: null, hitPerfect: false, hitPoints: 0 };
    }
    this.weapon.shoot();
    this.bus.emit('shot', { x, y, ammoLeft: this.weapon.ammo });
    if (this.weapon.afterShot()) {
      this.bus.emit('reloadStart', { durationMs: this.weapon.reloadDurationMs });
    }
    const hit = this.pickHit(x, y);
    if (!hit) return { fired: true, hitTarget: null, hitPerfect: false, hitPoints: 0 };
    const res = this.resolveHit(hit.target, x, y, hit.proximity, hit.perfect);
    return { fired: true, hitTarget: hit.target, hitPerfect: hit.perfect, hitPoints: res };
  }

  /** Findet das vorderste treffbare Ziel unter dem Punkt. */
  pickHit(x: number, y: number): { target: SimTarget; proximity: number; perfect: boolean } | null {
    let best: { target: SimTarget; proximity: number; perfect: boolean } | null = null;
    for (const tg of this.targets) {
      if (!tg.alive) continue;
      if (tg.veil < 0.5 && !tg.isIllusion) continue;
      const radius = this.hitRadius(tg);
      const dx = x - tg.x;
      const dy = y - tg.y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;
      const proximity = radius > 0 ? dist / radius : 0;
      const perfect =
        tg.def.perfectFraction > 0 && proximity <= tg.def.perfectFraction && tg.armorStage === 0;
      if (!best || tg.depth > best.target.depth) best = { target: tg, proximity, perfect };
    }
    return best;
  }

  hitRadius(tg: SimTarget): number {
    return tg.def.hitRadius * tg.scale * 1.05;
  }

  /** Registriert einen Fehlschuss (kein Ziel, kein Umgebungsobjekt). */
  registerMiss(x: number, y: number): void {
    this.misses++;
    if (this.boss) this.bossMissesSinceSpawn++;
    const res = this.combo.registerMiss();
    this.bus.emit('miss', { x, y, brokeCombo: res.broke });
    if (res.broke || res.lost > 0) this.bus.emit('comboLost', { combo: this.combo.combo });
    this.triggerFlees(x, y);
  }

  private triggerFlees(x: number, y: number): void {
    for (const tg of this.targets) {
      if (!tg.alive || tg.fleeing) continue;
      if (!tg.def.traits.includes('fleesOnMiss')) continue;
      if (Math.hypot(tg.x - x, tg.y - y) < 300) this.makeFlee(tg, x, y, 1.6);
    }
  }

  makeFlee(tg: SimTarget, fromX: number, fromY: number, speedMul: number): void {
    let dx = tg.x - fromX;
    const dy = tg.y - fromY;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) dx = tg.angle > 0 ? -1 : 1;
    const len = Math.hypot(dx, dy) || 1;
    const sp = tg.speed * speedMul;
    tg.fleeing = true;
    tg.vx = (dx / len) * sp;
    tg.vy = (dy / len) * sp - 120;
    tg.localTimeScale = 1;
  }

  /** Vogelscheuche: alle Vögel fliehen (Aufrufer). */
  scareAll(x: number, y: number): void {
    for (const tg of this.targets) {
      if (!tg.alive || tg.def.traits.includes('boss') || tg.kind === 'balloon') continue;
      this.makeFlee(tg, x, y, 1.5);
    }
  }

  /** Sporenwolke: Ziele in Radius werden benommen (langsamer). */
  stunAt(x: number, y: number, radius: number, ms: number): number {
    let n = 0;
    for (const tg of this.targets) {
      if (!tg.alive) continue;
      if (Math.hypot(tg.x - x, tg.y - y) < radius) {
        tg.stunMs = Math.max(tg.stunMs, ms);
        n++;
      }
    }
    return n;
  }

  /** Windstoß (Wetterfahne): Ziele kehren um / driften. */
  gust(x: number, y: number, strength: number): void {
    for (const tg of this.targets) {
      if (!tg.alive || tg.def.traits.includes('boss')) continue;
      const dx = tg.x - x;
      const dy = tg.y - y;
      const len = Math.hypot(dx, dy) || 1;
      tg.windX += (dx / len) * strength;
      tg.y += (dy / len) * 20;
    }
  }

  private resolveHit(
    tg: SimTarget,
    x: number,
    y: number,
    proximity: number,
    perfect: boolean,
  ): number {
    const now = this.realTimeMs;

    if (tg.isIllusion) {
      tg.alive = false;
      this.bus.emit('hit', {
        x,
        y,
        target: tg.kind,
        id: tg.id,
        perfect: false,
        points: 0,
        combo: this.combo.combo,
        fatal: true,
      });
      this.bus.emit('announcement', { title: 'boss.illusion', tone: 'info' });
      return 0;
    }

    if (tg.kind === 'balloon') {
      tg.alive = false;
      this.combo.registerHit(perfect);
      const points = this.computePoints(tg, proximity, perfect, []);
      this.addScore(points, x, y, 'balloon');
      if (tg.bonusTime) {
        this.bonusTimeAwarded += 3;
        if (!this.isEndless) this.timeLeftSec += 3;
        this.bus.emit('announcement', { title: 'balloon.time', tone: 'good' });
      }
      this.bus.emit('hit', {
        x,
        y,
        target: tg.kind,
        id: tg.id,
        perfect,
        points,
        combo: this.combo.combo,
        fatal: true,
      });
      return points;
    }

    if (tg.def.traits.includes('trickster')) {
      tg.alive = false;
      this.trickstersHit++;
      this.hits++;
      const before = this.combo.combo;
      this.combo.combo = Math.floor(before / 2);
      this.score = Math.max(0, this.score + tg.def.baseScore);
      this.bus.emit('hit', {
        x,
        y,
        target: tg.kind,
        id: tg.id,
        perfect: false,
        points: tg.def.baseScore,
        combo: this.combo.combo,
        fatal: true,
      });
      this.bus.emit('scoreChanged', {
        score: this.score,
        delta: tg.def.baseScore,
        x,
        y,
        label: 'trickster',
      });
      this.bus.emit('comboLost', { combo: this.combo.combo });
      this.bus.emit('announcement', { title: 'quip.trickster', tone: 'warn' });
      if (this.rng.chance(0.35) && !this.event && !this.mode.zen) {
        this.startEvent('frogConcert');
      }
      return tg.def.baseScore;
    }

    // Rüstungstreffer
    if (tg.armorStage > 0) {
      tg.armorStage--;
      tg.hp--;
      tg.hitFlashMs = 120;
      this.combo.registerArmorHit();
      const points = this.computePoints(tg, proximity, false, [], true);
      this.addScore(points, x, y, 'armor');
      this.bus.emit('hit', {
        x,
        y,
        target: tg.kind,
        id: tg.id,
        perfect: false,
        points,
        combo: this.combo.combo,
        fatal: false,
      });
      return points;
    }

    // Tödlicher Treffer
    tg.hp--;
    tg.hitFlashMs = 90;
    if (tg.hp > 0) {
      this.combo.registerArmorHit();
      const points = this.computePoints(tg, proximity, false, [], true);
      this.addScore(points, x, y, 'armor');
      this.bus.emit('hit', {
        x,
        y,
        target: tg.kind,
        id: tg.id,
        perfect: false,
        points,
        combo: this.combo.combo,
        fatal: false,
      });
      return points;
    }

    tg.alive = false;
    this.hits++;
    if (perfect) this.perfectHits++;
    const reactionMs = tg.ageMs;
    this.reactionSumMs += reactionMs;
    this.reactionCount++;
    this.targetsHit[tg.kind] = (this.targetsHit[tg.kind] ?? 0) + 1;
    if (
      tg.kind === 'goldbeak' &&
      this.event &&
      (this.event.def.id === 'storm' || this.event.def.rain)
    ) {
      this.goldInStorm = true;
    }

    const hr = this.combo.registerHit(perfect);
    if (hr.milestone)
      this.bus.emit('comboMilestone', { combo: hr.combo, multiplier: hr.multiplier });

    const extra: { label: string; value: number }[] = [];
    // Multikill
    this.killTimes = this.killTimes.filter((k) => now - k <= SCORING.multiKillWindowMs);
    const multiKillExtra = this.killTimes.length;
    this.killTimes.push(now);
    // Schwarm
    if (tg.formationId !== null) {
      const fs = this.formationState.get(tg.formationId);
      if (fs) {
        fs.killed++;
        fs.firstKillMs ??= now;
        if (fs.killed >= fs.total) {
          const secs = (now - fs.firstKillMs) / 1000;
          const fast = secs <= SCORING.swarmClearWindowSec;
          const bonus = fast ? SCORING.swarmBonus : 100;
          extra.push({ label: fast ? 'swarm' : 'flockComplete', value: bonus });
          if (fast) {
            this.swarmClears++;
            this.fastestSwarmClearSec =
              this.fastestSwarmClearSec === null ? secs : Math.min(this.fastestSwarmClearSec, secs);
          }
          this.bus.emit('swarmCleared', { size: fs.total, seconds: secs, bonus });
        }
      }
    }
    const longshot = tg.depth < SCORING.longshotDepthBelow;
    const points = this.computePoints(
      tg,
      proximity,
      perfect,
      extra,
      false,
      multiKillExtra,
      reactionMs,
      longshot,
    );
    this.addScore(points, x, y, tg.kind);
    if (points > this.bestHitValue) {
      this.bestHitValue = points;
      this.bestHitTarget = tg.kind;
    }
    if (tg.def.traits.includes('boss')) {
      this.bossesDefeated++;
      this.bossNoMiss = this.bossNoMiss && this.bossMissesSinceSpawn === 0;
      const reward = BOSSES[tg.kind as BossId].reward;
      this.addScore(reward, x, y, 'bossReward');
      this.bus.emit('bossDefeated', { id: tg.kind, reward });
      this.clearBoss();
    }
    if (tg.kind === 'goldbeak') {
      this.slowMoScale = WEAPON.slowMoGoldScale;
      this.slowMoRemainingSec = WEAPON.slowMoGoldMs / 1000;
      this.hitstopMs = WEAPON.hitstopPerfectMs;
    } else {
      this.hitstopMs = perfect ? WEAPON.hitstopPerfectMs : WEAPON.hitstopKillMs;
    }
    const breakdown = this.computeBreakdown(
      tg,
      proximity,
      perfect,
      extra,
      multiKillExtra,
      reactionMs,
      longshot,
    );
    this.bus.emit('hit', {
      x,
      y,
      target: tg.kind,
      id: tg.id,
      perfect,
      points,
      combo: hr.combo,
      fatal: true,
      breakdown,
    });
    return points;
  }

  private computePoints(
    tg: SimTarget,
    proximity: number,
    perfect: boolean,
    extra: { label: string; value: number }[],
    armorHit = false,
    multiKillExtra = 0,
    reactionMs = 0,
    longshot = false,
  ): number {
    const b = this.computeBreakdown(
      tg,
      proximity,
      perfect,
      extra,
      multiKillExtra,
      reactionMs,
      longshot,
      armorHit,
    );
    const evMul = b.event;
    if (!armorHit && evMul > 1 && b.total > 0) {
      this.eventBonusAccum += Math.round(b.total * (1 - 1 / evMul));
    }
    return b.total;
  }

  computeBreakdown(
    tg: SimTarget,
    proximity: number,
    perfect: boolean,
    extra: { label: string; value: number }[],
    multiKillExtra = 0,
    reactionMs = 0,
    longshot = false,
    armorHit = false,
  ) {
    const ctx: HitContext = {
      target: tg.def,
      speed: tg.fleeing ? Math.hypot(tg.vx, tg.vy) : tg.speed * tg.localTimeScale,
      depth: tg.depth,
      proximity,
      perfect,
      comboMultiplier: this.combo.multiplier,
      timeLeftSec: this.isEndless ? 999 : this.timeLeftSec,
      eventMul: this.event ? this.event.def.scoreMul : 1,
      phaseMul: this.phase.scoreMul,
      modeMul: this.mode.scoreMul,
      perfectMul: this.mode.perfectMul,
      armorHit,
      reactionMs,
      longshot,
      trickshot: false,
      multiKillExtra,
      streakNoMiss: this.combo.streakNoMiss,
    };
    return computeHitScore(ctx, { extraBonuses: extra });
  }

  addScore(points: number, x: number, y: number, label: string): void {
    this.score = Math.max(0, this.score + points);
    this.bus.emit('scoreChanged', { score: this.score, delta: points, x, y, label });
  }

  /** Umgebungsobjekt getroffen: Punkte, zählt als Treffer für die Quote. */
  registerEnvHit(points: number, x: number, y: number, label: string): void {
    this.envHits++;
    this.combo.registerArmorHit();
    this.addScore(points, x, y, label);
    this.bus.emit('environmentHit', { kind: label, points, label });
  }

  registerChain(
    chain: string,
    step: number,
    label: string,
    complete: boolean,
    bonus: number,
    x: number,
    y: number,
  ): void {
    if (step === 1) this.chainCount++;
    this.longestChain = Math.max(this.longestChain, step);
    this.bus.emit('chainStep', { chain, step, label });
    if (complete) {
      this.addScore(bonus, x, y, 'chain');
      this.bus.emit('chainComplete', { chain, steps: step, bonus });
    }
  }

  registerHidden(x: number, y: number): void {
    this.hiddenObjectsFound++;
    this.addScore(150, x, y, 'hidden');
  }

  /** Nachladen auslösen (R / Rechtsklick). Gibt false zurück, wenn nicht möglich. */
  reload(): boolean {
    if (this.over) return false;
    const ok = this.weapon.startReload();
    if (ok) this.bus.emit('reloadStart', { durationMs: this.weapon.reloadDurationMs });
    return ok;
  }

  accuracy(): number {
    const shots = this.weapon.shots;
    if (shots < 6) return -1;
    return (this.hits + this.envHits) / shots;
  }

  avgReactionMs(): number {
    return this.reactionCount === 0 ? 0 : this.reactionSumMs / this.reactionCount;
  }

  parScore(): number {
    if (this.isEndless) return this.mode.parScore + this.mode.parPerSec * this.elapsedSec;
    return this.mode.parScore;
  }

  quit(): void {
    if (!this.over) this.finish('quit');
  }

  private finish(reason: 'time' | 'ammo' | 'quit'): void {
    if (this.over) return;
    this.over = true;
    this.endReason = reason;
    this.event = null;
    this.bus.emit('roundEnded', { reason });
  }

  /** Zeitlupe extern setzen (z. B. Zeitriss-Umgebungsobjekt). */
  slowMo(scale: number, sec: number): void {
    this.slowMoScale = scale;
    this.slowMoRemainingSec = Math.max(this.slowMoRemainingSec, sec);
  }

  /** Bonuszeit gewähren. */
  addBonusTime(sec: number): void {
    this.bonusTimeAwarded += sec;
    if (!this.isEndless) this.timeLeftSec += sec;
  }

  snapshot(): RoundSnapshot {
    return {
      timeLeftSec: this.isEndless || this.untimed ? 999 : this.timeLeftSec,
      elapsedSec: this.elapsedSec,
      score: this.score,
      combo: this.combo.combo,
      multiplier: this.combo.multiplier,
      windowFraction: this.combo.windowFraction,
      ammo: this.weapon.ammo,
      magazine: this.weapon.magazine,
      reserve: this.weapon.reserve,
      reloading: this.weapon.reloading,
      reloadProgress: this.weapon.reloadProgress,
      weaponState: this.weapon.state,
      phase: this.phase.id,
      phaseIndex: this.phaseIndex,
      event: this.event ? { ...this.event, def: this.event.def } : null,
      difficulty: this.difficulty.value,
      boss: this.boss ? { ...this.boss } : null,
      over: this.over,
      activeTargets: this.activeCount(),
      hitstopMs: this.hitstopMs,
      timeScale: this.timeScale,
    };
  }

  /** Statistikwerte für Herausforderungen (Metric → Wert). */
  metrics(): Record<string, number> {
    return {
      maxStreakNoMiss: this.combo.bestStreakNoMiss,
      maxPerfectStreak: this.combo.bestPerfectStreak,
      swarmClears: this.swarmClears,
      bossNoMiss: this.bossNoMiss && this.bossesDefeated > 0 ? 1 : 0,
      hiddenObjectsFound: this.hiddenObjectsFound,
      accuracy: Math.max(0, this.accuracy()),
      longestChain: this.longestChain,
      goldInStorm: this.goldInStorm ? 1 : 0,
      bestCombo: this.combo.bestCombo,
      score: this.score,
      bossesDefeated: this.bossesDefeated,
      perfectHits: this.perfectHits,
    };
  }
}
