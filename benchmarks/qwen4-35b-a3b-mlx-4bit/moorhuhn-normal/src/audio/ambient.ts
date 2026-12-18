/**
 * Ambient engine: looping noise beds (wind / water / rain) plus one-shot
 * creature calls (frogs / crickets / gulls / owls) and water bubbles, all
 * scheduled from a single lookahead timer. `set()` replaces the previous mix
 * cleanly (fade out + stop + disconnect), `stop()` silences everything.
 */

import { makeSynth, noiseBuffer, playTone, rand, type Synth } from './synth';

export interface AmbientSpec {
  wind: number;
  water: number;
  rain: number;
  creatures: 'frogs' | 'crickets' | 'gulls' | 'owls' | null;
}

type CreatureKind = 'frogs' | 'crickets' | 'gulls' | 'owls';

function creatureGap(kind: CreatureKind): number {
  switch (kind) {
    case 'frogs':
      return rand(1.2, 3.5);
    case 'crickets':
      return rand(0.7, 2.2);
    case 'gulls':
      return rand(3, 7);
    case 'owls':
      return rand(3.5, 7.5);
  }
}

// ---------------------------------------------------------------------------
// Creature / bubble one-shot synths
// ---------------------------------------------------------------------------

function creatureFrogs(s: Synth): void {
  // Ribbit cluster: 2-4 short low blips.
  const cluster = 2 + Math.floor(Math.random() * 3);
  let at = s.t;
  for (let i = 0; i < cluster; i += 1) {
    playTone(s, {
      type: 'square',
      freq: rand(95, 140),
      when: at,
      dur: 0.09,
      peak: rand(0.05, 0.12),
      attack: 0.01,
      filter: { type: 'lowpass', freq: 420 },
    });
    at += rand(0.12, 0.2);
  }
}

function creatureCrickets(s: Synth): void {
  // High chirp trill.
  const trill = 4 + Math.floor(Math.random() * 4);
  const f = rand(4200, 5600);
  for (let i = 0; i < trill; i += 1) {
    playTone(s, {
      type: 'sine',
      freq: f,
      when: s.t + i * 0.045,
      dur: 0.03,
      peak: rand(0.03, 0.07),
    });
  }
}

function creatureGulls(s: Synth): void {
  // Distant cry: descending glide, sometimes a second call.
  const base = rand(900, 1300);
  playTone(s, {
    type: 'sawtooth',
    freq: base,
    freqTo: base * 0.55,
    glide: 0.35,
    when: s.t,
    dur: 0.4,
    peak: rand(0.04, 0.09),
    attack: 0.03,
    filter: { type: 'bandpass', freq: base, q: 3 },
  });
  if (Math.random() < 0.5) {
    playTone(s, {
      type: 'sawtooth',
      freq: base * 0.9,
      freqTo: base * 0.5,
      glide: 0.3,
      when: s.t + 0.5,
      dur: 0.35,
      peak: 0.05,
      attack: 0.03,
      filter: { type: 'bandpass', freq: base * 0.9, q: 3 },
    });
  }
}

function creatureOwls(s: Synth): void {
  // Classic two-tone hoot.
  const f = rand(360, 420);
  playTone(s, { type: 'sine', freq: f, when: s.t, dur: 0.25, peak: rand(0.06, 0.1), attack: 0.04 });
  playTone(s, {
    type: 'sine',
    freq: f * 0.75,
    when: s.t + 0.4,
    dur: 0.4,
    peak: rand(0.06, 0.1),
    attack: 0.05,
  });
}

function waterBubble(s: Synth): void {
  // Short rising blip.
  const f = rand(280, 520);
  playTone(s, {
    type: 'sine',
    freq: f,
    freqTo: f * rand(1.8, 2.6),
    glide: 0.06,
    when: s.t,
    dur: 0.08,
    peak: rand(0.03, 0.07),
    attack: 0.005,
  });
}

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

export class AmbientEngine {
  private spec: AmbientSpec | null = null;
  private root: GainNode | null = null;
  private nodes: AudioNode[] = [];
  private timer: number | null = null;
  private nextCreature = 0;
  private nextBubble = 0;
  private ctx: AudioContext | null = null;
  private bus: AudioNode | null = null;
  private paused = false;

  /** Replace the current ambient mix. Safe to call repeatedly. */
  set(spec: AmbientSpec, ctx: AudioContext | null, bus: AudioNode | null): void {
    this.spec = { ...spec };
    this.ctx = ctx;
    this.bus = bus;
    this.teardown();
    if (!this.paused && ctx && bus) {
      this.build();
    }
  }

  /** Stop and silence everything. Idempotent. */
  stop(): void {
    this.spec = null;
    this.teardown();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.teardown();
    } else if (this.spec && this.ctx && this.bus) {
      this.build();
    }
  }

  dispose(): void {
    this.stop();
    this.ctx = null;
    this.bus = null;
  }

  // -- beds -----------------------------------------------------------------

  private build(): void {
    const { ctx, bus, spec } = this;
    if (!ctx || !bus || !spec) return;
    try {
      const root = ctx.createGain();
      root.gain.value = 1;
      root.connect(bus);
      this.root = root;
      if (spec.wind > 0.01) this.buildWind(ctx, root, spec.wind);
      if (spec.water > 0.01) this.buildWater(ctx, root, spec.water);
      if (spec.rain > 0.01) this.buildRain(ctx, root, spec.rain);
      this.startTimer();
    } catch {
      this.teardown();
    }
  }

  private buildWind(ctx: AudioContext, root: AudioNode, level: number): void {
    // Brown noise through a lowpass with slow random LFO gusts.
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, 'brown');
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.value = level * 0.4;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(root);

    const lfoF = ctx.createOscillator();
    lfoF.type = 'sine';
    lfoF.frequency.value = 0.06;
    const lfoFDepth = ctx.createGain();
    lfoFDepth.gain.value = 150;
    lfoF.connect(lfoFDepth);
    lfoFDepth.connect(filter.frequency);

    const lfoG = ctx.createOscillator();
    lfoG.type = 'sine';
    lfoG.frequency.value = 0.11;
    const lfoGDepth = ctx.createGain();
    lfoGDepth.gain.value = level * 0.2;
    lfoG.connect(lfoGDepth);
    lfoGDepth.connect(gain.gain);

    src.start();
    lfoF.start();
    lfoG.start();
    this.nodes.push(src, filter, gain, lfoF, lfoFDepth, lfoG, lfoGDepth);
  }

  private buildWater(ctx: AudioContext, root: AudioNode, level: number): void {
    // Darker noise bed; bubbles are scheduled by the one-shot timer.
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, 'brown');
    src.loop = true;
    src.playbackRate.value = 0.8;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    const gain = ctx.createGain();
    gain.gain.value = level * 0.35;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(root);
    src.start();
    this.nodes.push(src, filter, gain);
  }

  private buildRain(ctx: AudioContext, root: AudioNode, level: number): void {
    // Highpassed noise with a subtle amplitude shimmer.
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, 'white');
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1300;
    const gain = ctx.createGain();
    gain.gain.value = level * 0.25;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(root);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.5;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = level * 0.06;
    lfo.connect(lfoDepth);
    lfoDepth.connect(gain.gain);

    src.start();
    lfo.start();
    this.nodes.push(src, filter, gain, lfo, lfoDepth);
  }

  // -- one-shot scheduling ----------------------------------------------------

  private startTimer(): void {
    const ctx = this.ctx;
    if (!ctx || this.timer !== null || !this.spec) return;
    this.nextCreature = ctx.currentTime + rand(0.4, 1.5);
    this.nextBubble = ctx.currentTime + rand(1, 3);
    this.timer = window.setInterval(() => this.scheduleOneShots(), 400);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private scheduleOneShots(): void {
    const { ctx, bus, spec } = this;
    if (!ctx || !bus || !spec || this.paused) return;
    const horizon = ctx.currentTime + 0.6;
    for (let i = 0; i < 8; i += 1) {
      let did = false;
      if (spec.creatures && this.nextCreature < horizon) {
        const s = makeSynth(ctx, bus, this.nextCreature);
        switch (spec.creatures) {
          case 'frogs':
            creatureFrogs(s);
            break;
          case 'crickets':
            creatureCrickets(s);
            break;
          case 'gulls':
            creatureGulls(s);
            break;
          case 'owls':
            creatureOwls(s);
            break;
        }
        this.nextCreature += creatureGap(spec.creatures);
        did = true;
      }
      if (spec.water > 0.05 && this.nextBubble < horizon) {
        const s = makeSynth(ctx, bus, this.nextBubble);
        waterBubble(s);
        this.nextBubble += rand(0.8, 3.5);
        did = true;
      }
      if (!did) break;
    }
  }

  // -- teardown ---------------------------------------------------------------

  private teardown(): void {
    this.clearTimer();
    const root = this.root;
    const nodes = this.nodes;
    this.root = null;
    this.nodes = [];
    const stopNode = (n: AudioNode): void => {
      try {
        if (n instanceof AudioBufferSourceNode || n instanceof OscillatorNode) {
          n.stop();
        }
        n.disconnect();
      } catch {
        // Already gone.
      }
    };
    if (!root) {
      for (const n of nodes) stopNode(n);
      return;
    }
    const ctx = this.ctx;
    if (ctx) {
      // Fade the root out, then stop + disconnect after the fade.
      const t = ctx.currentTime;
      root.gain.cancelScheduledValues(t);
      root.gain.setValueAtTime(root.gain.value, t);
      root.gain.linearRampToValueAtTime(0.0001, t + 0.15);
      window.setTimeout(() => {
        for (const n of nodes) stopNode(n);
        try {
          root.disconnect();
        } catch {
          // Already gone.
        }
      }, 250);
    } else {
      for (const n of nodes) stopNode(n);
      try {
        root.disconnect();
      } catch {
        // Already gone.
      }
    }
  }
}
