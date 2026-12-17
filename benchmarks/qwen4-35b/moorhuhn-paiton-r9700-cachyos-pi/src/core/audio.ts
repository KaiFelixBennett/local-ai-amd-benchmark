/**
 * Procedural audio manager (Web Audio API). No audio files: every sound is
 * synthesized. Initialization happens on the first user gesture so browser
 * autoplay rules can never break the game. Separate gain buses for master /
 * music / sfx / ambience, a cap on concurrent sources and a tiny step
 * sequencer for dynamic music.
 */

export type SfxName =
  | "shot"
  | "shotAlt"
  | "reloadStart"
  | "reloadEnd"
  | "empty"
  | "hit"
  | "hitArmor"
  | "perfect"
  | "comboUp"
  | "streak"
  | "birdFlap"
  | "birdSqueak"
  | "birdWhistle"
  | "birdClank"
  | "birdChime"
  | "birdGiggle"
  | "bossIntro"
  | "bossHit"
  | "bossDown"
  | "envSplash"
  | "envCrash"
  | "envClang"
  | "envGong"
  | "envCreak"
  | "envRustle"
  | "envBubble"
  | "envShimmer"
  | "envSplat"
  | "envPoof"
  | "envClatter"
  | "envFizz"
  | "envHum"
  | "envOwls"
  | "envSmash"
  | "envSpin"
  | "uiClick"
  | "uiBack"
  | "eventStinger"
  | "recordFanfare"
  | "levelUp"
  | "countTick";

interface Voice {
  stop(at: number): void;
}

const MAX_CONCURRENT = 28;

export class AudioManager {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private ambientBus!: GainNode;
  private noiseBuffer: AudioBuffer | null = null;
  private activeVoices = 0;
  private ambientNodes: AudioNode[] = [];
  private ambientTimers: number[] = [];
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicIntensity = 0;
  private musicRunning = false;
  private volumes = { master: 0.8, music: 0.6, sfx: 0.9, ambient: 0.5 };
  private ambienceMix = { wind: 0.5, water: 0.5, critters: 0.3 };

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === "running";
  }

  /** Must be called from a user gesture handler. Safe to call repeatedly. */
  init(): void {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.musicBus = this.ctx.createGain();
    this.sfxBus = this.ctx.createGain();
    this.ambientBus = this.ctx.createGain();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    this.master.connect(comp);
    comp.connect(this.ctx.destination);
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.ambientBus.connect(this.master);
    this.applyVolumes();
    this.noiseBuffer = this.makeNoise(2);
  }

  setVolumes(v: {
    master?: number;
    music?: number;
    sfx?: number;
    ambient?: number;
  }): void {
    this.volumes = { ...this.volumes, ...v };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    this.master.gain.value = this.volumes.master;
    this.musicBus.gain.value = this.volumes.music * 0.5;
    this.sfxBus.gain.value = this.volumes.sfx;
    this.ambientBus.gain.value = this.volumes.ambient;
  }

  private makeNoise(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private canPlay(): boolean {
    if (!this.ctx || this.ctx.state !== "running") return false;
    if (this.activeVoices >= MAX_CONCURRENT) return false;
    this.activeVoices++;
    return true;
  }

  private release(): void {
    this.activeVoices = Math.max(0, this.activeVoices - 1);
  }

  private tone(
    opts: {
      type?: OscillatorType;
      freq: number;
      end?: number;
      dur: number;
      gain?: number;
      bus?: GainNode;
      delay?: number;
      pan?: number;
    },
  ): Voice | null {
    if (!this.ctx || !this.canPlay()) return null;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.end !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(opts.end, 1), t0 + opts.dur);
    }
    const peak = opts.gain ?? 0.2;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    let node: AudioNode = g;
    if (opts.pan !== undefined && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = opts.pan;
      g.connect(p);
      node = p;
    }
    osc.connect(g);
    node.connect(opts.bus ?? this.sfxBus);
    osc.start(t0);
    osc.stop(t0 + opts.dur + 0.05);
    osc.onended = () => this.release();
    return { stop: () => osc.stop() };
  }

  private noise(
    opts: {
      dur: number;
      gain?: number;
      filter?: BiquadFilterType;
      freq?: number;
      q?: number;
      bus?: GainNode;
      delay?: number;
      pan?: number;
    },
  ): void {
    if (!this.ctx || !this.noiseBuffer || !this.canPlay()) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const g = ctx.createGain();
    const peak = opts.gain ?? 0.2;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    let node: AudioNode = g;
    if (opts.filter) {
      const f = ctx.createBiquadFilter();
      f.type = opts.filter;
      f.frequency.value = opts.freq ?? 1000;
      f.Q.value = opts.q ?? 1;
      g.connect(f);
      node = f;
    }
    if (opts.pan !== undefined && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = opts.pan;
      node.connect(p);
      node = p;
    }
    src.connect(g);
    node.connect(opts.bus ?? this.sfxBus);
    src.start(t0);
    src.stop(t0 + opts.dur + 0.05);
    src.onended = () => this.release();
  }

  /** Fire any named effect. Variations keep repeats from feeling robotic. */
  play(name: SfxName, opts: { pan?: number; pitch?: number } = {}): void {
    if (!this.ctx) return;
    const pitch = opts.pitch ?? 1;
    const pan = opts.pan;
    const p = (f: number): number => f * pitch;
    switch (name) {
      case "shot":
        this.noise({ dur: 0.16, gain: 0.5, filter: "lowpass", freq: p(2400), pan });
        this.tone({ type: "square", freq: p(180), end: p(50), dur: 0.09, gain: 0.3, pan });
        this.noise({ dur: 0.05, gain: 0.25, filter: "highpass", freq: p(3000), pan });
        break;
      case "shotAlt":
        this.noise({ dur: 0.13, gain: 0.45, filter: "bandpass", freq: p(1600), q: 0.8, pan });
        this.tone({ type: "sawtooth", freq: p(140), end: p(45), dur: 0.08, gain: 0.25, pan });
        break;
      case "reloadStart":
        this.tone({ type: "square", freq: p(700), end: p(500), dur: 0.05, gain: 0.12, pan });
        this.noise({ dur: 0.04, gain: 0.12, filter: "highpass", freq: 2500, delay: 0.07, pan });
        break;
      case "reloadEnd":
        this.noise({ dur: 0.05, gain: 0.18, filter: "highpass", freq: 2000, pan });
        this.tone({ type: "square", freq: p(880), end: p(660), dur: 0.06, gain: 0.14, delay: 0.05, pan });
        break;
      case "empty":
        this.tone({ type: "square", freq: p(1200), end: p(900), dur: 0.04, gain: 0.1, pan });
        break;
      case "hit":
        this.noise({ dur: 0.09, gain: 0.3, filter: "lowpass", freq: p(900), pan });
        this.tone({ type: "sine", freq: p(300), end: p(120), dur: 0.12, gain: 0.22, pan });
        break;
      case "hitArmor":
        this.tone({ type: "square", freq: p(520), end: p(320), dur: 0.07, gain: 0.18, pan });
        this.noise({ dur: 0.06, gain: 0.2, filter: "bandpass", freq: p(2600), q: 2, pan });
        break;
      case "perfect":
        [880, 1174.7, 1568].forEach((f, i) =>
          this.tone({ type: "triangle", freq: p(f), dur: 0.16, gain: 0.16, delay: i * 0.055, pan }),
        );
        break;
      case "comboUp":
        this.tone({ type: "triangle", freq: p(520), end: p(780), dur: 0.12, gain: 0.15, pan });
        break;
      case "streak":
        [660, 880, 990, 1320].forEach((f, i) =>
          this.tone({ type: "triangle", freq: p(f), dur: 0.12, gain: 0.14, delay: i * 0.05, pan }),
        );
        break;
      case "birdFlap":
        for (let i = 0; i < 3; i++) {
          this.noise({ dur: 0.05, gain: 0.08, filter: "lowpass", freq: p(700), delay: i * 0.09, pan });
        }
        break;
      case "birdSqueak":
        this.tone({ type: "sine", freq: p(1800), end: p(2600), dur: 0.08, gain: 0.1, pan });
        break;
      case "birdWhistle":
        this.tone({ type: "sine", freq: p(1200), end: p(1900), dur: 0.22, gain: 0.09, pan });
        break;
      case "birdClank":
        this.tone({ type: "square", freq: p(400), end: p(240), dur: 0.09, gain: 0.12, pan });
        break;
      case "birdChime":
        [1046.5, 1318.5, 1568].forEach((f, i) =>
          this.tone({ type: "sine", freq: p(f), dur: 0.3, gain: 0.1, delay: i * 0.08, pan }),
        );
        break;
      case "birdGiggle":
        for (let i = 0; i < 4; i++) {
          this.tone({
            type: "sine",
            freq: p(900 + i * 140),
            end: p(1200 + i * 140),
            dur: 0.06,
            gain: 0.09,
            delay: i * 0.07,
            pan,
          });
        }
        break;
      case "bossIntro":
        this.tone({ type: "sawtooth", freq: p(70), end: p(140), dur: 0.9, gain: 0.3, pan });
        this.noise({ dur: 0.8, gain: 0.14, filter: "lowpass", freq: 400, pan });
        break;
      case "bossHit":
        this.tone({ type: "square", freq: p(220), end: p(140), dur: 0.1, gain: 0.22, pan });
        break;
      case "bossDown":
        [220, 165, 110, 82].forEach((f, i) =>
          this.tone({ type: "sawtooth", freq: p(f), end: p(f * 0.7), dur: 0.25, gain: 0.2, delay: i * 0.13, pan }),
        );
        this.noise({ dur: 0.6, gain: 0.2, filter: "lowpass", freq: 600, delay: 0.5, pan });
        break;
      case "envSplash":
        this.noise({ dur: 0.25, gain: 0.22, filter: "lowpass", freq: p(1400), pan });
        break;
      case "envCrash":
        this.noise({ dur: 0.3, gain: 0.3, filter: "lowpass", freq: p(800), pan });
        this.tone({ type: "square", freq: p(160), end: p(70), dur: 0.2, gain: 0.15, pan });
        break;
      case "envClang":
        this.tone({ type: "square", freq: p(620), end: p(500), dur: 0.18, gain: 0.16, pan });
        this.noise({ dur: 0.1, gain: 0.12, filter: "bandpass", freq: p(3200), q: 3, pan });
        break;
      case "envGong":
        this.tone({ type: "sine", freq: p(196), dur: 1.4, gain: 0.3, pan });
        this.tone({ type: "sine", freq: p(392), dur: 1.1, gain: 0.12, pan });
        break;
      case "envCreak":
        this.tone({ type: "sawtooth", freq: p(300), end: p(180), dur: 0.3, gain: 0.06, pan });
        break;
      case "envRustle":
        this.noise({ dur: 0.2, gain: 0.1, filter: "highpass", freq: p(2800), pan });
        break;
      case "envBubble":
        for (let i = 0; i < 3; i++) {
          this.tone({
            type: "sine",
            freq: p(300 + i * 90),
            end: p(500 + i * 90),
            dur: 0.08,
            gain: 0.08,
            delay: i * 0.09,
            pan,
          });
        }
        break;
      case "envShimmer":
        [1568, 2093, 2637].forEach((f, i) =>
          this.tone({ type: "sine", freq: p(f), dur: 0.25, gain: 0.06, delay: i * 0.06, pan }),
        );
        break;
      case "envSplat":
        this.noise({ dur: 0.15, gain: 0.25, filter: "lowpass", freq: p(500), pan });
        break;
      case "envPoof":
        this.noise({ dur: 0.3, gain: 0.16, filter: "lowpass", freq: p(1000), pan });
        break;
      case "envClatter":
        for (let i = 0; i < 5; i++) {
          this.noise({ dur: 0.04, gain: 0.14, filter: "bandpass", freq: p(2400 + i * 300), q: 4, delay: i * 0.05, pan });
        }
        break;
      case "envFizz":
        this.noise({ dur: 0.25, gain: 0.1, filter: "highpass", freq: p(4000), pan });
        break;
      case "envHum":
        this.tone({ type: "sine", freq: p(110), dur: 0.8, gain: 0.12, pan });
        break;
      case "envOwls":
        this.tone({ type: "sine", freq: p(392), end: p(330), dur: 0.3, gain: 0.12, pan });
        this.tone({ type: "sine", freq: p(330), end: p(392), dur: 0.3, gain: 0.1, delay: 0.35, pan });
        break;
      case "envSmash":
        this.noise({ dur: 0.2, gain: 0.28, filter: "highpass", freq: p(2600), pan });
        break;
      case "envSpin":
        this.tone({ type: "sine", freq: p(600), end: p(1200), dur: 0.4, gain: 0.08, pan });
        break;
      case "uiClick":
        this.tone({ type: "triangle", freq: p(700), end: p(900), dur: 0.06, gain: 0.1 });
        break;
      case "uiBack":
        this.tone({ type: "triangle", freq: p(500), end: p(350), dur: 0.08, gain: 0.1 });
        break;
      case "eventStinger":
        [392, 523.3, 659.3].forEach((f, i) =>
          this.tone({ type: "triangle", freq: p(f), dur: 0.35, gain: 0.14, delay: i * 0.09 }),
        );
        break;
      case "recordFanfare":
        [523.3, 659.3, 784, 1046.5].forEach((f, i) =>
          this.tone({ type: "triangle", freq: p(f), dur: 0.4, gain: 0.16, delay: i * 0.12 }),
        );
        break;
      case "levelUp":
        [440, 554.4, 659.3, 880].forEach((f, i) =>
          this.tone({ type: "sine", freq: p(f), dur: 0.25, gain: 0.13, delay: i * 0.08 }),
        );
        break;
      case "countTick":
        this.tone({ type: "square", freq: p(1000), dur: 0.03, gain: 0.05 });
        break;
    }
  }

  /* ---------------- Ambience ---------------- */

  startAmbience(mix: { wind: number; water: number; critters: number }): void {
    if (!this.ctx) return;
    this.stopAmbience();
    this.ambienceMix = mix;
    const ctx = this.ctx;
    if (!this.noiseBuffer) return;

    const mkLoop = (
      filterType: BiquadFilterType,
      freq: number,
      gainValue: number,
      lfoRate: number,
    ): void => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gainValue;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = lfoRate;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = gainValue * 0.5;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.ambientBus);
      src.start();
      lfo.start();
      this.ambientNodes.push(src, filter, g, lfo, lfoGain);
    };

    if (mix.wind > 0.05) mkLoop("lowpass", 500, 0.12 * mix.wind, 0.13);
    if (mix.water > 0.05) mkLoop("bandpass", 900, 0.06 * mix.water, 0.31);

    // Sparse critter chirps on a timer.
    const critterTimer = window.setInterval(() => {
      if (this.ambienceMix.critters <= 0.05 || !this.ctx) return;
      if (Math.random() < this.ambienceMix.critters) {
        const f = 1800 + Math.random() * 1600;
        this.tone({
          type: "sine",
          freq: f,
          end: f * (Math.random() > 0.5 ? 1.3 : 0.75),
          dur: 0.08,
          gain: 0.03,
          bus: this.ambientBus,
          pan: Math.random() * 1.6 - 0.8,
        });
      }
    }, 900);
    this.ambientTimers.push(critterTimer);
  }

  setAmbienceMix(mix: { wind?: number; water?: number; critters?: number }): void {
    this.ambienceMix = { ...this.ambienceMix, ...mix };
  }

  stopAmbience(): void {
    for (const n of this.ambientNodes) {
      try {
        (n as OscillatorNode | AudioBufferSourceNode).stop?.();
        n.disconnect();
      } catch {
        // already stopped
      }
    }
    this.ambientNodes = [];
    for (const id of this.ambientTimers) window.clearInterval(id);
    this.ambientTimers = [];
  }

  /* ---------------- Dynamic music ---------------- */

  /** intensity 0..1 — layers and tempo scale with it. */
  setMusicIntensity(value: number): void {
    this.musicIntensity = Math.min(1, Math.max(0, value));
  }

  startMusic(calm = false): void {
    if (!this.ctx || this.musicRunning) return;
    this.musicRunning = true;
    this.musicStep = 0;
    const bpm = calm ? 72 : 96;
    const stepMs = (60 / bpm) * 1000 * 0.5;
    this.musicTimer = window.setInterval(() => this.musicTick(calm), stepMs);
  }

  private musicTick(calm: boolean): void {
    if (!this.ctx) return;
    const step = this.musicStep++;
    const intensity = this.musicIntensity;
    // Simple minor-pentatonic pad + arp; intensity adds a bass pulse.
    const roots = calm ? [220, 174.6, 196, 146.8] : [220, 261.7, 196, 174.6];
    const root = roots[Math.floor(step / 8) % roots.length];
    if (step % 8 === 0) {
      this.tone({ type: "sine", freq: root / 2, dur: 1.6, gain: 0.1, bus: this.musicBus });
      this.tone({ type: "sine", freq: root * 1.5, dur: 1.6, gain: 0.05, bus: this.musicBus });
    }
    if (!calm && intensity > 0.25 && step % 2 === 0) {
      this.tone({ type: "triangle", freq: root, dur: 0.18, gain: 0.05 + intensity * 0.06, bus: this.musicBus });
    }
    if (intensity > 0.5 && step % 4 === 2) {
      const arp = [1, 1.25, 1.5, 2][Math.floor(step / 4) % 4];
      this.tone({
        type: "triangle",
        freq: root * arp * 2,
        dur: 0.14,
        gain: 0.04 + intensity * 0.05,
        bus: this.musicBus,
      });
    }
    if (!calm && intensity > 0.7 && step % 4 === 0) {
      this.noise({ dur: 0.05, gain: 0.05, filter: "highpass", freq: 6000, bus: this.musicBus });
    }
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicRunning = false;
  }

  suspend(): void {
    void this.ctx?.suspend();
  }

  resume(): void {
    void this.ctx?.resume();
  }

  dispose(): void {
    this.stopMusic();
    this.stopAmbience();
    void this.ctx?.close();
    this.ctx = null;
  }
}

export const audio = new AudioManager();