/**
 * Audio manager: buses (master/music/sfx/ambience), procedural SFX,
 * generative reactive music and per-map ambience layers.
 * Initializes lazily on the first user gesture (autoplay-policy safe).
 */
import { Synth, type CawKind } from './synth';
import type { MapId } from '../core/types';
import type { Quality } from '../core/types';

export interface AudioVolumeSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambienceVolume: number;
}

export type MusicIntensity = 'menu' | 'calm' | 'build' | 'event' | 'climax' | 'finale' | 'results';

interface AmbienceLayer {
  src: AudioBufferSourceNode;
  gain: GainNode;
  filter?: BiquadFilterNode;
}

interface AmbienceLayers {
  wind?: AmbienceLayer;
  water?: AmbienceLayer;
  rain?: AmbienceLayer;
  critterTimer?: number;
  mapId?: MapId;
}

// Pentatonic-ish scale degrees for the generative music (semitones over root)
const SCALES: Record<string, number[]> = {
  minor: [0, 3, 5, 7, 10, 12, 15],
  dorian: [0, 2, 3, 5, 7, 9, 10, 12],
  aeolian: [0, 2, 3, 5, 7, 8, 10, 12],
};

const PROG_MINOR: number[][] = [
  [0, 3, 7, 10],
  [-4, 0, 3, 7],
  [-2, 3, 7, 10],
  [-5, -1, 2, 7],
];

export class AudioManager {
  private ctx: AudioContext | null = null;
  private synth: Synth | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private ambBus!: GainNode;
  private comp!: DynamicsCompressorNode;
  private volumes: AudioVolumeSettings = {
    masterVolume: 0.8,
    musicVolume: 0.55,
    sfxVolume: 0.9,
    ambienceVolume: 0.65,
  };
  private amb: AmbienceLayers = {};
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicIntensity: MusicIntensity = 'menu';
  private musicRoot = 55; // A1
  private musicScale = SCALES.minor;
  private started = false;
  private quality: Quality = 'high';
  private lastShotVariant = 0;

  /** True once the AudioContext exists and is running. */
  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  /** Must be called from a user gesture handler. Safe to call repeatedly. */
  init(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    this.started = true;
    try {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
    } catch {
      return; // no webaudio: game stays silent instead of crashing
    }
    const ctx = this.ctx;
    this.synth = new Synth(ctx);
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14;
    this.comp.ratio.value = 6;
    this.comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.connect(this.comp);
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.ambBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.ambBus.connect(this.master);
    this.noiseBuffer = this.makeNoise(ctx, 2);
    this.applyVolumes();
    if (ctx.state === 'suspended') void ctx.resume();
  }

  setVolumes(v: AudioVolumeSettings): void {
    this.volumes = { ...v };
    this.applyVolumes();
  }

  setQuality(q: Quality): void {
    this.quality = q;
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.volumes.masterVolume, t, 0.05);
    this.musicBus.gain.setTargetAtTime(this.volumes.musicVolume * 0.5, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.volumes.sfxVolume, t, 0.05);
    this.ambBus.gain.setTargetAtTime(this.volumes.ambienceVolume * 0.8, t, 0.05);
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private makeNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // ---------------------------------------------------------------- SFX ----

  private pitchJitter(amount = 0.06): number {
    return 1 + (Math.random() * 2 - 1) * amount;
  }

  /** Firearm report: transient crack + body + mechanical action. */
  playShot(skinTone = 1): void {
    if (!this.ready || !this.synth) return;
    const s = this.synth;
    const variant = this.lastShotVariant;
    this.lastShotVariant = (this.lastShotVariant + 1) % 3;
    const j = this.pitchJitter(0.05) * skinTone;
    // crack
    s.noise({
      dest: this.sfxBus,
      duration: 0.09,
      gain: 0.5,
      filter: 'highpass',
      freq: 1400 * j,
      playbackRate: 1.4,
    });
    // body thump
    s.tone({
      dest: this.sfxBus,
      type: 'sine',
      freq: 150 * j,
      freqEnd: 55,
      duration: 0.13,
      gain: 0.55,
    });
    s.noise({
      dest: this.sfxBus,
      duration: 0.22,
      gain: 0.3,
      filter: 'lowpass',
      freq: 900,
      freqEnd: 200,
    });
    // mechanical click (alternating order for variety)
    if (variant === 1) s.clank(this.sfxBus, 0.12, 0.05, 900);
    else
      s.noise({
        dest: this.sfxBus,
        duration: 0.04,
        gain: 0.16,
        filter: 'bandpass',
        freq: 2600,
        when: 0.06,
      });
  }

  playDryFire(): void {
    if (!this.ready || !this.synth) return;
    this.synth.noise({
      dest: this.sfxBus,
      duration: 0.035,
      gain: 0.22,
      filter: 'bandpass',
      freq: 1800,
      q: 4,
    });
    this.synth.tone({
      dest: this.sfxBus,
      type: 'square',
      freq: 320,
      freqEnd: 180,
      duration: 0.04,
      gain: 0.08,
    });
  }

  playReloadStart(): void {
    if (!this.ready || !this.synth) return;
    // magazine release + shell handling
    this.synth.clank(this.sfxBus, 0.14, 0, 750);
    this.synth.noise({
      dest: this.sfxBus,
      duration: 0.08,
      gain: 0.14,
      filter: 'bandpass',
      freq: 1200,
      when: 0.1,
    });
    this.synth.tone({
      dest: this.sfxBus,
      type: 'triangle',
      freq: 500,
      freqEnd: 700,
      duration: 0.1,
      gain: 0.1,
      when: 0.16,
    });
  }

  playReloadFinish(): void {
    if (!this.ready || !this.synth) return;
    // shell seat + pump
    this.synth.tone({
      dest: this.sfxBus,
      type: 'triangle',
      freq: 700,
      freqEnd: 950,
      duration: 0.07,
      gain: 0.16,
    });
    this.synth.clank(this.sfxBus, 0.16, 0.06, 620);
    this.synth.noise({
      dest: this.sfxBus,
      duration: 0.06,
      gain: 0.18,
      filter: 'highpass',
      freq: 2000,
      when: 0.06,
    });
  }

  /** Hit feedback. quality: 0 normal, 1 perfect, 2 armor plate. */
  playHit(quality: 0 | 1 | 2, pitch = 1): void {
    if (!this.ready || !this.synth) return;
    const s = this.synth;
    const j = this.pitchJitter(0.08) * pitch;
    if (quality === 2) {
      s.clank(this.sfxBus, 0.3, 0, 480 * j);
      return;
    }
    // soft thump + feather poof
    s.tone({
      dest: this.sfxBus,
      type: 'sine',
      freq: 220 * j,
      freqEnd: 90,
      duration: 0.1,
      gain: 0.3,
    });
    s.noise({
      dest: this.sfxBus,
      duration: 0.16,
      gain: 0.2,
      filter: 'bandpass',
      freq: 2600 * j,
      q: 1.4,
      attack: 0.008,
    });
    if (quality === 1) {
      // perfect sparkle
      s.tone({
        dest: this.sfxBus,
        type: 'sine',
        freq: 1568 * j,
        duration: 0.16,
        gain: 0.14,
        when: 0.02,
      });
      s.tone({
        dest: this.sfxBus,
        type: 'sine',
        freq: 2093 * j,
        duration: 0.2,
        gain: 0.1,
        when: 0.06,
      });
    }
  }

  playDecoy(): void {
    if (!this.ready || !this.synth) return;
    const s = this.synth;
    // sad trombone-ish slide + poof
    s.tone({
      dest: this.sfxBus,
      type: 'sawtooth',
      freq: 330,
      freqEnd: 180,
      duration: 0.5,
      gain: 0.16,
      when: 0.05,
    });
    s.tone({
      dest: this.sfxBus,
      type: 'sawtooth',
      freq: 240,
      freqEnd: 120,
      duration: 0.6,
      gain: 0.14,
      when: 0.3,
    });
    s.noise({
      dest: this.sfxBus,
      duration: 0.3,
      gain: 0.2,
      filter: 'bandpass',
      freq: 1500,
      when: 0.05,
    });
  }

  playCombo(level: number): void {
    if (!this.ready || !this.synth) return;
    const base = 520 + Math.min(12, level) * 60;
    [0, 4, 7].forEach((semi, i) => {
      this.synth!.tone({
        dest: this.sfxBus,
        type: 'triangle',
        freq: base * Math.pow(2, semi / 12),
        duration: 0.14,
        gain: 0.12,
        when: i * 0.05,
      });
    });
  }

  playGold(): void {
    if (!this.ready || !this.synth) return;
    const s = this.synth;
    [1046, 1318, 1568, 2093].forEach((f, i) =>
      s.tone({
        dest: this.sfxBus,
        type: 'sine',
        freq: f,
        duration: 0.3,
        gain: 0.14,
        when: i * 0.06,
      }),
    );
    s.noise({
      dest: this.sfxBus,
      duration: 0.4,
      gain: 0.06,
      filter: 'highpass',
      freq: 6000,
      when: 0.1,
    });
  }

  playBossHorn(): void {
    if (!this.ready || !this.synth) return;
    const s = this.synth;
    s.tone({
      dest: this.sfxBus,
      type: 'sawtooth',
      freq: 98,
      duration: 0.9,
      gain: 0.22,
      attack: 0.08,
    });
    s.tone({
      dest: this.sfxBus,
      type: 'sawtooth',
      freq: 147,
      duration: 0.9,
      gain: 0.14,
      attack: 0.08,
      when: 0.05,
    });
    s.tone({ dest: this.sfxBus, type: 'sine', freq: 49, duration: 1.2, gain: 0.3, attack: 0.05 });
    s.noise({
      dest: this.sfxBus,
      duration: 0.8,
      gain: 0.1,
      filter: 'lowpass',
      freq: 300,
      attack: 0.2,
    });
  }

  playBossHit(): void {
    if (!this.ready || !this.synth) return;
    this.synth.clank(this.sfxBus, 0.34, 0, 300);
    this.synth.tone({
      dest: this.sfxBus,
      type: 'sine',
      freq: 90,
      freqEnd: 45,
      duration: 0.2,
      gain: 0.4,
    });
  }

  playBossDown(): void {
    if (!this.ready || !this.synth) return;
    const s = this.synth;
    s.tone({
      dest: this.sfxBus,
      type: 'sawtooth',
      freq: 220,
      freqEnd: 60,
      duration: 0.8,
      gain: 0.2,
    });
    s.noise({
      dest: this.sfxBus,
      duration: 0.7,
      gain: 0.25,
      filter: 'lowpass',
      freq: 800,
      freqEnd: 120,
    });
    [523, 659, 784, 1046].forEach((f, i) =>
      s.tone({
        dest: this.sfxBus,
        type: 'triangle',
        freq: f,
        duration: 0.4,
        gain: 0.12,
        when: 0.5 + i * 0.09,
      }),
    );
  }

  playProp(kind: string): void {
    if (!this.ready || !this.synth) return;
    const s = this.synth;
    switch (kind) {
      case 'bell':
      case 'shipBell':
        s.bell(this.sfxBus, 0.4);
        break;
      case 'splash':
        s.splash(this.sfxBus, 0.35);
        break;
      case 'clatter':
        s.clank(this.sfxBus, 0.24, 0, 800);
        s.clank(this.sfxBus, 0.2, 0.12, 950);
        s.clank(this.sfxBus, 0.16, 0.22, 700);
        break;
      case 'break':
        s.noise({
          dest: this.sfxBus,
          duration: 0.25,
          gain: 0.3,
          filter: 'lowpass',
          freq: 1200,
          freqEnd: 300,
        });
        s.tone({
          dest: this.sfxBus,
          type: 'triangle',
          freq: 300,
          freqEnd: 120,
          duration: 0.15,
          gain: 0.15,
        });
        break;
      case 'spore':
        s.noise({
          dest: this.sfxBus,
          duration: 0.5,
          gain: 0.16,
          filter: 'bandpass',
          freq: 500,
          q: 0.7,
          attack: 0.05,
        });
        break;
      case 'light':
        s.tone({
          dest: this.sfxBus,
          type: 'sine',
          freq: 880,
          freqEnd: 1320,
          duration: 0.25,
          gain: 0.12,
        });
        break;
      case 'ring':
        s.bell(this.sfxBus, 0.3);
        break;
      case 'wobble':
        s.tone({
          dest: this.sfxBus,
          type: 'triangle',
          freq: 240,
          freqEnd: 180,
          duration: 0.2,
          gain: 0.12,
        });
        break;
      case 'startle':
        s.caw(this.sfxBus, 'squeak', 0.16);
        break;
      case 'confetti':
        [784, 988, 1175, 1568].forEach((f, i) =>
          s.tone({
            dest: this.sfxBus,
            type: 'triangle',
            freq: f,
            duration: 0.18,
            gain: 0.12,
            when: i * 0.05,
          }),
        );
        break;
      case 'humor':
        s.caw(this.sfxBus, 'ribbit', 0.14);
        break;
      default:
        s.tone({
          dest: this.sfxBus,
          type: 'triangle',
          freq: 400,
          freqEnd: 260,
          duration: 0.12,
          gain: 0.12,
        });
    }
  }

  playCaw(kind: CawKind, gain = 0.14): void {
    if (!this.ready || !this.synth) return;
    this.synth.caw(this.sfxBus, kind, gain * this.pitchJitter(0.1));
  }

  playUI(kind: 'hover' | 'click' | 'back' | 'buy' | 'deny'): void {
    if (!this.ready || !this.synth) return;
    const s = this.synth;
    switch (kind) {
      case 'hover':
        s.tone({ dest: this.sfxBus, type: 'sine', freq: 660, duration: 0.05, gain: 0.05 });
        break;
      case 'click':
        s.tone({
          dest: this.sfxBus,
          type: 'triangle',
          freq: 520,
          freqEnd: 780,
          duration: 0.08,
          gain: 0.12,
        });
        break;
      case 'back':
        s.tone({
          dest: this.sfxBus,
          type: 'triangle',
          freq: 480,
          freqEnd: 320,
          duration: 0.09,
          gain: 0.1,
        });
        break;
      case 'buy':
        [660, 880, 1100].forEach((f, i) =>
          s.tone({
            dest: this.sfxBus,
            type: 'sine',
            freq: f,
            duration: 0.12,
            gain: 0.1,
            when: i * 0.06,
          }),
        );
        break;
      case 'deny':
        s.tone({
          dest: this.sfxBus,
          type: 'square',
          freq: 200,
          freqEnd: 140,
          duration: 0.14,
          gain: 0.08,
        });
        break;
    }
  }

  playCountTick(): void {
    if (!this.ready || !this.synth) return;
    this.synth.tone({ dest: this.sfxBus, type: 'sine', freq: 1200, duration: 0.04, gain: 0.07 });
  }

  playLevelUp(): void {
    if (!this.ready || !this.synth) return;
    [523, 659, 784, 1046, 1318].forEach((f, i) =>
      this.synth!.tone({
        dest: this.sfxBus,
        type: 'triangle',
        freq: f,
        duration: 0.25,
        gain: 0.12,
        when: i * 0.08,
      }),
    );
  }

  playRecord(): void {
    if (!this.ready || !this.synth) return;
    [784, 988, 1175, 1568, 1975].forEach((f, i) =>
      this.synth!.tone({
        dest: this.sfxBus,
        type: 'sine',
        freq: f,
        duration: 0.4,
        gain: 0.1,
        when: i * 0.09,
      }),
    );
  }

  playTimeBonus(): void {
    if (!this.ready || !this.synth) return;
    [880, 1108, 1318].forEach((f, i) =>
      this.synth!.tone({
        dest: this.sfxBus,
        type: 'sine',
        freq: f,
        duration: 0.16,
        gain: 0.12,
        when: i * 0.07,
      }),
    );
  }

  playLightning(): void {
    if (!this.ready || !this.synth) return;
    this.synth.noise({
      dest: this.sfxBus,
      duration: 1.4,
      gain: 0.3,
      filter: 'lowpass',
      freq: 400,
      freqEnd: 60,
      attack: 0.02,
    });
    this.synth.tone({
      dest: this.sfxBus,
      type: 'sine',
      freq: 50,
      duration: 1.0,
      gain: 0.25,
      attack: 0.02,
    });
  }

  playStormWind(intensity: number): void {
    if (!this.ready || !this.synth) return;
    this.synth.noise({
      dest: this.sfxBus,
      duration: 2.2,
      gain: 0.1 + intensity * 0.12,
      filter: 'bandpass',
      freq: 500,
      freqEnd: 250,
      q: 0.6,
      attack: 0.8,
    });
  }

  playEventSting(eventId: string): void {
    if (!this.ready || !this.synth) return;
    const s = this.synth;
    switch (eventId) {
      case 'featherstorm':
        s.tone({
          dest: this.sfxBus,
          type: 'sawtooth',
          freq: 110,
          freqEnd: 220,
          duration: 0.8,
          gain: 0.16,
          attack: 0.1,
        });
        s.noise({
          dest: this.sfxBus,
          duration: 1.2,
          gain: 0.2,
          filter: 'bandpass',
          freq: 800,
          q: 0.5,
          attack: 0.3,
        });
        break;
      case 'goldenSwarm':
        this.playGold();
        break;
      case 'timeRift':
        s.tone({
          dest: this.sfxBus,
          type: 'sine',
          freq: 1200,
          freqEnd: 200,
          duration: 1.0,
          gain: 0.14,
        });
        break;
      default:
        s.tone({
          dest: this.sfxBus,
          type: 'triangle',
          freq: 392,
          freqEnd: 523,
          duration: 0.3,
          gain: 0.12,
        });
        s.tone({
          dest: this.sfxBus,
          type: 'triangle',
          freq: 523,
          freqEnd: 659,
          duration: 0.3,
          gain: 0.1,
          when: 0.15,
        });
    }
  }

  // ---------------------------------------------------------- Ambience ----

  startAmbience(mapId: MapId): void {
    if (!this.ready || !this.ctx || !this.synth) return;
    this.stopAmbience();
    const ctx = this.ctx;
    this.amb.mapId = mapId;

    const loopNoise = (filterType: BiquadFilterType, freq: number, q: number): AmbienceLayer => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(filter).connect(g).connect(this.ambBus);
      src.start();
      return { src, gain: g, filter };
    };

    // wind layer everywhere
    const wind = loopNoise('lowpass', 320, 0.7);
    this.amb.wind = wind;
    wind.gain.gain.setTargetAtTime(0.14, ctx.currentTime, 1.5);
    // slow LFO on wind gain
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain).connect(wind.gain.gain);
    lfo.start();

    if (mapId === 'moor' || mapId === 'moon') {
      const water = loopNoise('bandpass', 700, 0.5);
      this.amb.water = water;
      water.gain.gain.setTargetAtTime(0.05, ctx.currentTime, 2);
    }
    if (mapId === 'cliffs') {
      const water = loopNoise('bandpass', 400, 0.4);
      this.amb.water = water;
      water.gain.gain.setTargetAtTime(0.12, ctx.currentTime, 2);
      const surfLfo = ctx.createOscillator();
      surfLfo.frequency.value = 0.09;
      const surfGain = ctx.createGain();
      surfGain.gain.value = 0.05;
      surfLfo.connect(surfGain).connect(water.gain.gain);
      surfLfo.start();
    }

    // critter one-shots
    const scheduleCritter = (): void => {
      if (!this.amb.mapId) return;
      const r = Math.random();
      if (this.amb.mapId === 'moor') {
        if (r < 0.4) this.synth?.caw(this.ambBus, 'caw', 0.05);
        else if (r < 0.7) this.synth?.caw(this.ambBus, 'ribbit', 0.05);
        else this.synth?.caw(this.ambBus, 'whisper', 0.03);
      } else if (this.amb.mapId === 'cliffs') {
        if (r < 0.5) this.synth?.caw(this.ambBus, 'caw', 0.06);
        else
          this.synth?.noise({
            dest: this.ambBus,
            duration: 0.6,
            gain: 0.04,
            filter: 'bandpass',
            freq: 2000,
            attack: 0.2,
          });
      } else {
        if (r < 0.4) this.synth?.caw(this.ambBus, 'whisper', 0.03);
        else
          this.synth?.tone({
            dest: this.ambBus,
            type: 'sine',
            freq: 4200 + Math.random() * 600,
            duration: 0.05,
            gain: 0.015,
          });
      }
      this.amb.critterTimer = window.setTimeout(scheduleCritter, 2500 + Math.random() * 6000);
    };
    if (this.quality !== 'low') {
      this.amb.critterTimer = window.setTimeout(scheduleCritter, 2000);
    }
  }

  /** Extra rain layer for storm events. */
  setRain(on: boolean, intensity = 1): void {
    if (!this.ready || !this.ctx) return;
    if (on && !this.amb.rain) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(filter).connect(g).connect(this.ambBus);
      src.start();
      g.gain.setTargetAtTime(0.05 * intensity, ctx.currentTime, 1);
      this.amb.rain = { src, gain: g, filter };
    } else if (!on && this.amb.rain) {
      const r = this.amb.rain;
      r.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.8);
      window.setTimeout(() => {
        try {
          r.src.stop();
        } catch {
          // already stopped
        }
      }, 1500);
      this.amb.rain = undefined;
    }
  }

  stopAmbience(): void {
    if (this.amb.critterTimer !== undefined) {
      clearTimeout(this.amb.critterTimer);
      this.amb.critterTimer = undefined;
    }
    const stopLayer = (layer?: { src: AudioBufferSourceNode; gain: GainNode }): void => {
      if (!layer || !this.ctx) return;
      layer.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
      const src = layer.src;
      window.setTimeout(() => {
        try {
          src.stop();
        } catch {
          // already stopped
        }
      }, 800);
    };
    stopLayer(this.amb.wind);
    stopLayer(this.amb.water);
    stopLayer(this.amb.rain);
    this.amb = {};
  }

  // ------------------------------------------------------------- Music ----

  startMusic(intensity: MusicIntensity = 'menu'): void {
    if (!this.ready || !this.ctx) return;
    this.musicIntensity = intensity;
    this.configureMusicForIntensity();
    if (this.musicTimer !== null) return;
    this.musicStep = 0;
    let nextTime = this.ctx.currentTime + 0.1;
    const schedule = (): void => {
      if (!this.ctx) return;
      while (nextTime < this.ctx.currentTime + 0.25) {
        this.scheduleStep(nextTime);
        nextTime += this.stepDuration();
      }
    };
    this.musicTimer = window.setInterval(schedule, 90);
    schedule();
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  setMusicIntensity(intensity: MusicIntensity): void {
    if (intensity === this.musicIntensity) return;
    this.musicIntensity = intensity;
    this.configureMusicForIntensity();
  }

  private configureMusicForIntensity(): void {
    switch (this.musicIntensity) {
      case 'menu':
        this.musicRoot = 55;
        this.musicScale = SCALES.dorian;
        break;
      case 'calm':
        this.musicScale = SCALES.minor;
        break;
      case 'build':
        this.musicScale = SCALES.minor;
        break;
      case 'event':
        this.musicScale = SCALES.dorian;
        this.musicRoot = 58;
        break;
      case 'climax':
        this.musicScale = SCALES.minor;
        this.musicRoot = 60;
        break;
      case 'finale':
        this.musicScale = SCALES.minor;
        this.musicRoot = 62;
        break;
      case 'results':
        this.musicScale = SCALES.dorian;
        this.musicRoot = 57;
        break;
    }
  }

  private stepDuration(): number {
    const bpm =
      this.musicIntensity === 'climax' || this.musicIntensity === 'finale'
        ? 132
        : this.musicIntensity === 'build'
          ? 118
          : this.musicIntensity === 'event'
            ? 124
            : this.musicIntensity === 'results'
              ? 96
              : 88;
    return 60 / bpm / 2; // eighth notes
  }

  private scheduleStep(when: number): void {
    if (!this.ctx || !this.synth || this.volumes.musicVolume <= 0.001) return;
    const ctx = this.ctx;
    const step = this.musicStep;
    const bar = Math.floor(step / 8) % PROG_MINOR.length;
    const chord = PROG_MINOR[bar];
    const intensity = this.musicIntensity;
    const active = intensity !== 'menu' || step % 2 === 0;

    // bass on beats
    if (step % 4 === 0) {
      const rootMidi = this.musicRoot + chord[0];
      this.synth.tone({
        dest: this.musicBus,
        type: 'triangle',
        freq: this.midiToFreq(rootMidi),
        duration: this.stepDuration() * 3.2,
        gain: intensity === 'menu' || intensity === 'results' ? 0.1 : 0.16,
        when: when - ctx.currentTime,
      });
    }
    // pad chord every bar
    if (step % 8 === 0) {
      chord.forEach((semi, i) => {
        this.synth!.tone({
          dest: this.musicBus,
          type: 'sine',
          freq: this.midiToFreq(this.musicRoot + 12 + semi),
          duration: this.stepDuration() * 7,
          gain: 0.035,
          attack: 0.4,
          when: when - ctx.currentTime + i * 0.01,
        });
      });
    }
    // arpeggio plucks
    const density =
      intensity === 'climax' || intensity === 'finale'
        ? 1
        : intensity === 'build' || intensity === 'event'
          ? 0.6
          : 0.35;
    if (active && Math.random() < density) {
      const deg = this.musicScale[Math.floor(Math.random() * this.musicScale.length)];
      const octave = Math.random() < 0.3 ? 24 : 12;
      this.synth.tone({
        dest: this.musicBus,
        type: 'triangle',
        freq: this.midiToFreq(this.musicRoot + octave + deg + chord[0]),
        duration: 0.22,
        gain: 0.05 + (intensity === 'finale' ? 0.02 : 0),
        when: when - ctx.currentTime,
      });
    }
    // percussion for high intensity
    if ((intensity === 'climax' || intensity === 'finale') && step % 2 === 0) {
      this.synth.noise({
        dest: this.musicBus,
        duration: 0.03,
        gain: step % 4 === 0 ? 0.05 : 0.025,
        filter: 'highpass',
        freq: 7000,
        when: when - ctx.currentTime,
      });
    }
    this.musicStep = (step + 1) % 64;
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  dispose(): void {
    this.stopMusic();
    this.stopAmbience();
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
    this.synth = null;
    this.started = false;
  }
}
