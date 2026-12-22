/**
 * Procedural WebAudio sound engine. All sounds are synthesized — no files.
 * Buses: master -> music / sfx / ambient. Voice cap, autoplay-safe init.
 */

export interface AudioSettings {
  master: number;
  music: number;
  sfx: number;
  ambient: number;
}

type SfxGen = (t0: number, ctx: AudioContext, dest: AudioNode) => void;

const MAX_VOICES = 24;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain!: GainNode;
  private musicGain!: GainNode;
  private sfxGain!: GainNode;
  private ambientGain!: GainNode;
  private noise!: AudioBuffer;
  private voices = 0;
  private started = false;
  private ambientNodes: { stop: () => void } | null = null;
  private musicTimer: ReturnType<typeof setTimeout> | null = null;
  private musicNextBeat = 0;
  private musicMood: string = 'calm';
  private musicIntensity = 0; // 0..1 layers
  private settings: AudioSettings = { master: 0.8, music: 0.6, sfx: 0.85, ambient: 0.5 };
  private paused = false;

  /** Must be called from a user gesture the first time. */
  init(): void {
    if (this.started) return;
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.ambientGain = this.ctx.createGain();
    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.ambientGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
    this.noise = this.makeNoise(2);
    this.applyVolumes();
    this.started = true;
    this.startMusic();
  }

  setSettings(s: AudioSettings): void {
    this.settings = s;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    this.masterGain.gain.value = this.settings.master;
    this.musicGain.gain.value = this.settings.music * 0.55;
    this.sfxGain.gain.value = this.settings.sfx;
    this.ambientGain.gain.value = this.settings.ambient;
  }

  suspend(): void {
    this.paused = true;
    if (this.ctx && this.musicTimer) this.ctx.suspend();
  }
  resume(): void {
    this.paused = false;
    if (this.ctx) void this.ctx.resume();
  }

  sfx(id: string, pitchVar = 0.06): void {
    if (!this.ctx || !this.started) return;
    if (this.voices >= MAX_VOICES) return;
    const gen = SFX[id];
    if (!gen) return;
    const t0 = this.ctx.currentTime + 0.001;
    this.voices++;
    gen(t0, this.ctx, this.sfxGain);
    // voices tracked roughly; generators schedule and we decrement after max dur
    setTimeout(() => this.voices--, 600);
    void pitchVar;
  }

  setAmbient(ids: string[]): void {
    if (!this.ctx || !this.started) return;
    this.ambientNodes?.stop();
    const nodes: (() => void)[] = [];
    for (const id of ids) {
      const gen = AMBIENT[id];
      if (gen) nodes.push(gen(this.ctx, this.ambientGain, this.noise));
    }
    this.ambientNodes = { stop: () => nodes.forEach((n) => n()) };
  }

  setMusicMood(mood: string): void {
    this.musicMood = mood;
  }

  setMusicIntensity(v: number): void {
    this.musicIntensity = Math.max(0, Math.min(1, v));
  }

  setMusicPaused(p: boolean): void {
    if (p) {
      if (this.musicTimer) {
        clearTimeout(this.musicTimer);
        this.musicTimer = null;
      }
    } else if (this.started && !this.musicTimer && !this.paused) {
      this.startMusic();
    }
  }

  private startMusic(): void {
    if (!this.ctx || this.musicTimer) return;
    this.musicNextBeat = this.ctx.currentTime + 0.1;
    const tick = () => {
      if (!this.ctx) return;
      const mood = MUSIC[this.musicMood] ?? MUSIC['calm']!;
      const ahead = this.ctx.currentTime + 0.15;
      while (this.musicNextBeat < ahead) {
        this.scheduleMusicStep(mood, this.musicNextBeat);
        this.musicNextBeat += 60 / (mood.bpm + this.musicIntensity * 12) / 2; // eighth notes
      }
      this.musicTimer = setTimeout(tick, 60);
    };
    tick();
  }

  private scheduleMusicStep(mood: MusicMood, t: number): void {
    if (!this.ctx) return;
    const beat = Math.round((t - this.musicNextBeat) * 2); // rough beat index
    void beat;
    const scale = mood.scale;
    const n = scale.length;
    const layer = this.musicIntensity;
    // Bass pulse every 4 eighths
    const stepIndex = this.musicStepCount % 8;
    if (stepIndex % 4 === 0 && mood.bass !== false) {
      const f = freq(scale[(this.musicMelodyIndex * 2) % n]!);
      this.voicePluck(t, f / 2, 0.5, 0.18 * (0.5 + layer * 0.8), this.musicGain, 'triangle');
    }
    // Pad chord every bar (8 eighths) when intensity > 0
    if (stepIndex === 0 && layer > 0.05) {
      const root = freq(
        scale[(this.musicMelodyIndex * 2 + Math.floor(this.musicMelodyIndex / 4)) % n]!,
      );
      [1, 1.2, 1.5].forEach((r, i) =>
        this.voicePad(t, root * r, 1.8, 0.05 * layer + 0.02, this.musicGain, i),
      );
    }
    // Melody plucks when intensity > 0.3
    if (
      layer > 0.3 &&
      (stepIndex === 2 || stepIndex === 5 || (layer > 0.6 && stepIndex % 2 === 1))
    ) {
      const f = freq(scale[Math.floor(Math.random() * n)]!);
      this.voicePluck(t, f * 2, 0.25, 0.05 * layer, this.musicGain, 'sine');
    }
    // Percussion when intensity > 0.6
    if (layer > 0.6 && stepIndex % 2 === 0) {
      this.voiceNoiseHit(t, 0.05 + 0.05 * layer, this.musicGain, stepIndex === 0 ? 1200 : 400);
    }
    this.musicStepCount = (this.musicStepCount + 1) % 8;
    if (this.musicStepCount === 0) this.musicMelodyIndex = (this.musicMelodyIndex + 1) % 8;
  }

  private musicStepCount = 0;
  private musicMelodyIndex = 0;

  private voicePluck(
    t: number,
    freqHz: number,
    dur: number,
    gain: number,
    dest: AudioNode,
    type: OscillatorType,
  ): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freqHz;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private voicePad(
    t: number,
    freqHz: number,
    dur: number,
    gain: number,
    dest: AudioNode,
    idx: number,
  ): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freqHz;
    o.detune.value = idx * 4 - 4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.4);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.1);
  }

  private voiceNoiseHit(t: number, dur: number, dest: AudioNode, cutoff: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  private makeNoise(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  /** Helper used by SFX generators. */
  private get c(): AudioContext {
    return this.ctx!;
  }

  selfUse(): void {
    // ensure private members are considered used across module boundary
    void this.c;
  }
}

interface MusicMood {
  bpm: number;
  scale: number[]; // midi-ish semitone offsets from root A2=110
  bass?: boolean;
}

const MUSIC: Record<string, MusicMood> = {
  calm: { bpm: 76, scale: [0, 3, 5, 7, 10] },
  hunt: { bpm: 96, scale: [0, 2, 3, 7, 8, 10] },
  frantic: { bpm: 132, scale: [0, 2, 3, 5, 7, 9, 10] },
  zen: { bpm: 64, scale: [0, 2, 4, 7, 9] },
  mystery: { bpm: 84, scale: [0, 1, 5, 6, 10] },
  tense: { bpm: 112, scale: [0, 1, 4, 6, 7, 11] },
  celebrate: { bpm: 120, scale: [0, 2, 4, 7, 9, 12] },
  boss: { bpm: 140, scale: [0, 1, 3, 6, 7, 8, 11] },
};

function freq(semitones: number): number {
  return 110 * Math.pow(2, semitones / 12);
}

// ---------------------------------------------------------------------------
// SFX generators. Kept compact: each builds a small synth voice graph.
// ---------------------------------------------------------------------------

function env(ctx: AudioContext, t: number, peak: number, attack: number, decay: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.001, t + attack + decay);
  g.connect(ctx.destination);
  return g;
}

const SFX: Record<string, SfxGen> = {
  shot: (t, ctx, dest) => {
    const src = ctx.createBufferSource();
    src.buffer = SHOT_NOISE(ctx);
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3200, t);
    f.frequency.exponentialRampToValueAtTime(300, t + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(f).connect(g).connect(dest);
    src.start(t);
    src.stop(t + 0.25);
    // click transient
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(1800, t);
    o.frequency.exponentialRampToValueAtTime(300, t + 0.03);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.25, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(og).connect(dest);
    o.start(t);
    o.stop(t + 0.06);
  },
  dryFire: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(400, t + 0.03);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + 0.07);
  },
  reloadOut: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(600, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + 0.08);
  },
  reloadIn: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(340, t);
    o.frequency.setValueAtTime(520, t + 0.04);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + 0.12);
  },
  hit: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(520 + Math.random() * 80, t);
    o.frequency.exponentialRampToValueAtTime(180, t + 0.09);
    const g = env(ctx, t, 0.35, 0.005, 0.12);
    g.disconnect();
    g.connect(dest);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.15);
    const src = ctx.createBufferSource();
    src.buffer = SHOT_NOISE(ctx);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.12, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 2400;
    src.connect(nf).connect(ng).connect(dest);
    src.start(t);
    src.stop(t + 0.1);
  },
  perfect: (t, ctx, dest) => {
    [1318, 1975].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = env(ctx, t + i * 0.05, 0.22, 0.004, 0.25);
      g.disconnect();
      g.connect(dest);
      o.connect(g);
      o.start(t + i * 0.05);
      o.stop(t + i * 0.05 + 0.3);
    });
  },
  combo10: (t, ctx, dest) => chime(t, ctx, dest, [880, 1108]),
  combo25: (t, ctx, dest) => chime(t, ctx, dest, [880, 1108, 1318]),
  combo50: (t, ctx, dest) => chime(t, ctx, dest, [880, 1108, 1318, 1760]),
  gold: (t, ctx, dest) => chime(t, ctx, dest, [1568, 2093, 2637], 0.3),
  bossroar: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.6);
    const g = env(ctx, t, 0.3, 0.02, 0.7);
    g.disconnect();
    g.connect(dest);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.8);
  },
  bosshit: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(110, t + 0.1);
    const g = env(ctx, t, 0.3, 0.005, 0.15);
    g.disconnect();
    g.connect(dest);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.2);
  },
  bossdie: (t, ctx, dest) => {
    chime(t, ctx, dest, [660, 880, 1320], 0.35);
    const src = ctx.createBufferSource();
    src.buffer = SHOT_NOISE(ctx);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 800;
    const g = env(ctx, t, 0.4, 0.01, 0.9);
    g.disconnect();
    g.connect(dest);
    src.connect(f).connect(g);
    src.start(t);
    src.stop(t + 1.2);
  },
  bell: (t, ctx, dest) => bell(t, ctx, dest, 987),
  chain: (t, ctx, dest) => bell(t, ctx, dest, 1244),
  splash: (t, ctx, dest) => {
    const src = ctx.createBufferSource();
    src.buffer = SHOT_NOISE(ctx);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1200, t);
    f.frequency.exponentialRampToValueAtTime(400, t + 0.3);
    const g = env(ctx, t, 0.25, 0.01, 0.35);
    g.disconnect();
    g.connect(dest);
    src.connect(f).connect(g);
    src.start(t);
    src.stop(t + 0.5);
  },
  croak: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(180, t);
    o.frequency.linearRampToValueAtTime(120, t + 0.15);
    const g = env(ctx, t, 0.12, 0.01, 0.2);
    g.disconnect();
    g.connect(dest);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.3);
  },
  owl: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(300, t + 0.4);
    const g = env(ctx, t, 0.18, 0.05, 0.5);
    g.disconnect();
    g.connect(dest);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.7);
  },
  poof: (t, ctx, dest) => {
    const src = ctx.createBufferSource();
    src.buffer = SHOT_NOISE(ctx);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 600;
    const g = env(ctx, t, 0.2, 0.02, 0.4);
    g.disconnect();
    g.connect(dest);
    src.connect(f).connect(g);
    src.start(t);
    src.stop(t + 0.6);
  },
  thump: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.15);
    const g = env(ctx, t, 0.5, 0.005, 0.2);
    g.disconnect();
    g.connect(dest);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.3);
  },
  ui_click: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 660;
    const g = env(ctx, t, 0.12, 0.002, 0.06);
    g.disconnect();
    g.connect(dest);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.1);
  },
  ui_hover: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 880;
    const g = env(ctx, t, 0.05, 0.002, 0.04);
    g.disconnect();
    g.connect(dest);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.08);
  },
  ui_back: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 440;
    const g = env(ctx, t, 0.1, 0.002, 0.07);
    g.disconnect();
    g.connect(dest);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.1);
  },
  unlock: (t, ctx, dest) => chime(t, ctx, dest, [1046, 1318, 1568, 2093], 0.25),
  record: (t, ctx, dest) => chime(t, ctx, dest, [783, 1046, 1318, 1568, 2093], 0.3),
  timeWarn: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = 990;
    const g = env(ctx, t, 0.1, 0.002, 0.1);
    g.disconnect();
    g.connect(dest);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.12);
  },
  // Event stingers
  event_fog: (t, ctx, dest) => stinger(t, ctx, dest, 150, 1),
  event_wind: (t, ctx, dest) => stinger(t, ctx, dest, 200, 0.8),
  event_thunder: (t, ctx, dest) => {
    const src = ctx.createBufferSource();
    src.buffer = SHOT_NOISE(ctx);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 300;
    const g = env(ctx, t, 0.6, 0.02, 1.4);
    g.disconnect();
    g.connect(dest);
    src.connect(f).connect(g);
    src.start(t);
    src.stop(t + 1.8);
  },
  event_gold: (t, ctx, dest) => chime(t, ctx, dest, [1318, 1663, 2093], 0.3),
  event_moon: (t, ctx, dest) => stinger(t, ctx, dest, 220, 1.2),
  event_reeds: (t, ctx, dest) => stinger(t, ctx, dest, 300, 0.5),
  event_balloon: (t, ctx, dest) => chime(t, ctx, dest, [1046, 1568], 0.2),
  event_rain: (t, ctx, dest) => stinger(t, ctx, dest, 180, 0.9),
  event_frogs: (t, ctx, dest) => {
    chime(t, ctx, dest, [523, 659], 0.2);
    SFX['croak']?.(t + 0.2, ctx, dest);
    SFX['croak']?.(t + 0.5, ctx, dest);
  },
  event_fireflies: (t, ctx, dest) => chime(t, ctx, dest, [1568, 2349], 0.15),
  event_rift: (t, ctx, dest) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(1200, t + 0.8);
    const g = env(ctx, t, 0.25, 0.05, 0.8);
    g.disconnect();
    g.connect(dest);
    o.connect(g);
    o.start(t);
    o.stop(t + 1.2);
  },
  event_boss: (t, ctx, dest) => {
    stinger(t, ctx, dest, 110, 1.4);
    SFX['bossroar']?.(t + 0.3, ctx, dest);
  },
  event_featherstorm: (t, ctx, dest) => {
    stinger(t, ctx, dest, 260, 0.6);
    SFX['combo50']?.(t + 0.2, ctx, dest);
  },
};

const AMBIENT: Record<
  string,
  (ctx: AudioContext, dest: AudioNode, noise: AudioBuffer) => () => void
> = {
  wind_soft: (ctx, dest, noise) => noiseLoop(ctx, dest, noise, 500, 0.25, 0.1),
  wind_strong: (ctx, dest, noise) => noiseLoop(ctx, dest, noise, 900, 0.35, 0.22),
  rain: (ctx, dest, noise) => noiseLoop(ctx, dest, noise, 3000, 0.5, 0.18),
  waves: (ctx, dest, noise) => noiseLoop(ctx, dest, noise, 300, 0.8, 0.3),
  water_drips: (ctx, dest, noise) => drips(ctx, dest, noise, [1800, 2600], 1.6),
  frog_distant: (ctx, dest) =>
    creatures(ctx, dest, () => SFX['croak']?.(ctx.currentTime, ctx, dest), 3.2, 5),
  night_crickets: (ctx, dest, noise) => noiseLoop(ctx, dest, noise, 7000, 0.12, 0.06),
  owl_hoots: (ctx, dest) =>
    creatures(ctx, dest, () => SFX['owl']?.(ctx.currentTime, ctx, dest), 4, 8),
  gulls: (ctx, dest) => creatures(ctx, dest, () => SFX['owl']?.(ctx.currentTime, ctx, dest), 6, 12),
};

function noiseLoop(
  ctx: AudioContext,
  dest: AudioNode,
  noise: AudioBuffer,
  cutoff: number,
  q: number,
  gain: number,
): () => void {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  src.playbackRate.value = 0.5 + Math.random() * 0.3;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = cutoff;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = 0;
  g.gain.linearRampToValueAtTime(gain, ctx.currentTime + 2);
  src.connect(f).connect(g).connect(dest);
  src.start();
  // gentle LFO on filter
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lg = ctx.createGain();
  lg.gain.value = cutoff * 0.3;
  lfo.connect(lg).connect(f.frequency);
  lfo.start();
  return () => {
    try {
      g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
      src.stop(ctx.currentTime + 0.6);
      lfo.stop(ctx.currentTime + 0.6);
    } catch {
      /* already stopped */
    }
  };
}

function drips(
  ctx: AudioContext,
  dest: AudioNode,
  noise: AudioBuffer,
  freqs: number[],
  everySec: number,
): () => void {
  let stopped = false;
  const tick = () => {
    if (stopped || !ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freqs[Math.floor(Math.random() * freqs.length)]!;
    f.Q.value = 12;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    src.connect(f).connect(g).connect(dest);
    src.start(t);
    src.stop(t + 0.15);
    timer = setTimeout(tick, everySec * 1000 * (0.5 + Math.random()));
  };
  let timer = setTimeout(tick, 500);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

function creatures(
  _ctx: AudioContext,
  dest: AudioNode,
  play: () => void,
  minSec: number,
  maxSec: number,
): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  const volDest = dest;
  const tick = () => {
    if (stopped) return;
    play();
    timer = setTimeout(tick, (minSec + Math.random() * (maxSec - minSec)) * 1000);
  };
  timer = setTimeout(tick, 1000);
  void volDest;
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

function chime(t: number, ctx: AudioContext, dest: AudioNode, freqs: number[], gain = 0.22): void {
  freqs.forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const g = env(ctx, t + i * 0.06, gain, 0.004, 0.35);
    g.disconnect();
    g.connect(dest);
    o.connect(g);
    o.start(t + i * 0.06);
    o.stop(t + i * 0.06 + 0.5);
  });
}

function bell(t: number, ctx: AudioContext, dest: AudioNode, f0: number): void {
  [1, 2.76, 5.4].forEach((r, i) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f0 * r;
    const g = env(ctx, t, 0.18 / (i + 1), 0.002, 1.2);
    g.disconnect();
    g.connect(dest);
    o.connect(g);
    o.start(t);
    o.stop(t + 1.5);
  });
}

function stinger(t: number, ctx: AudioContext, dest: AudioNode, f: number, dur: number): void {
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.value = f;
  const fl = ctx.createBiquadFilter();
  fl.type = 'lowpass';
  fl.frequency.value = 500;
  const g = env(ctx, t, 0.2, 0.05, dur);
  g.disconnect();
  g.connect(dest);
  o.connect(fl).connect(g);
  o.start(t);
  o.stop(t + dur + 0.2);
}

let shotNoiseCache: AudioBuffer | null = null;
function SHOT_NOISE(ctx: AudioContext): AudioBuffer {
  if (shotNoiseCache && shotNoiseCache.sampleRate === ctx.sampleRate) return shotNoiseCache;
  const buf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  shotNoiseCache = buf;
  return buf;
}
