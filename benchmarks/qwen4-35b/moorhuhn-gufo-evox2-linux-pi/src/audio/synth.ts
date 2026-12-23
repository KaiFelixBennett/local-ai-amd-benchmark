/**
 * Procedural sound synthesis on top of the Web Audio API.
 * Every sound effect and all music is generated at runtime – the game ships
 * without any audio files and never fails due to missing assets.
 */

export type CawKind = 'caw' | 'squeak' | 'chime' | 'gong' | 'whisper' | 'ribbit';

export class SynthVoice {
  constructor(
    readonly ctx: AudioContext,
    readonly dest: AudioNode,
  ) {}
}

/** Small helper collection of pure synth recipes. */
export class Synth {
  readonly ctx: AudioContext;
  private noiseBuffer: AudioBuffer;
  private activeVoices = 0;
  readonly maxVoices = 28;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.noiseBuffer = this.makeNoiseBuffer(2);
  }

  get voiceCount(): number {
    return this.activeVoices;
  }

  private makeNoiseBuffer(seconds: number): AudioBuffer {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private track<T extends AudioScheduledSourceNode>(node: T): T {
    this.activeVoices++;
    node.onended = () => {
      this.activeVoices--;
    };
    return node;
  }

  canPlay(essential = false): boolean {
    return essential || this.activeVoices < this.maxVoices;
  }

  /** Basic enveloped oscillator note. */
  tone(opts: {
    dest: AudioNode;
    type?: OscillatorType;
    freq: number;
    freqEnd?: number;
    duration: number;
    gain: number;
    attack?: number;
    when?: number;
    detune?: number;
  }): void {
    if (!this.canPlay()) return;
    const t0 = this.ctx.currentTime + (opts.when ?? 0);
    const osc = this.ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t0 + opts.duration);
    }
    if (opts.detune) osc.detune.value = opts.detune;
    const g = this.ctx.createGain();
    const attack = opts.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, opts.gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.duration);
    osc.connect(g).connect(opts.dest);
    this.track(osc);
    osc.start(t0);
    osc.stop(t0 + opts.duration + 0.05);
  }

  /** Filtered noise burst. */
  noise(opts: {
    dest: AudioNode;
    duration: number;
    gain: number;
    filter?: BiquadFilterType;
    freq?: number;
    freqEnd?: number;
    q?: number;
    playbackRate?: number;
    when?: number;
    attack?: number;
  }): void {
    if (!this.canPlay()) return;
    const t0 = this.ctx.currentTime + (opts.when ?? 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    src.playbackRate.value = opts.playbackRate ?? 1;
    const filter = this.ctx.createBiquadFilter();
    filter.type = opts.filter ?? 'lowpass';
    filter.frequency.setValueAtTime(opts.freq ?? 1000, t0);
    if (opts.freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t0 + opts.duration);
    }
    filter.Q.value = opts.q ?? 1;
    const g = this.ctx.createGain();
    const attack = opts.attack ?? 0.003;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, opts.gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.duration);
    src.connect(filter).connect(g).connect(opts.dest);
    this.track(src);
    src.start(t0, Math.random() * 1.5);
    src.stop(t0 + opts.duration + 0.05);
  }

  /** Metallic clank: a few detuned partials + noise click. */
  clank(dest: AudioNode, gain = 0.3, when = 0, base = 620): void {
    const ratios = [1, 2.76, 5.4, 8.9];
    ratios.forEach((r, i) => {
      this.tone({
        dest,
        type: 'square',
        freq: base * r * this.rand(0.96, 1.04),
        duration: 0.09 + i * 0.02,
        gain: gain / (i + 1.4),
        when,
      });
    });
    this.noise({ dest, duration: 0.05, gain: gain * 0.5, filter: 'highpass', freq: 2500, when });
  }

  /** Bell toll with inharmonic partials. */
  bell(dest: AudioNode, gain = 0.4, when = 0): void {
    const base = 520 * this.rand(0.98, 1.02);
    const partials = [0.5, 1, 1.19, 1.56, 2.51, 3.2];
    partials.forEach((p, i) => {
      this.tone({
        dest,
        type: 'sine',
        freq: base * p,
        duration: 2.4 - i * 0.25,
        gain: gain / (1.6 + i * 0.9),
        when,
        attack: 0.002,
      });
    });
    this.noise({ dest, duration: 0.03, gain: gain * 0.3, filter: 'highpass', freq: 3000, when });
  }

  /** Splash / water. */
  splash(dest: AudioNode, gain = 0.3, when = 0): void {
    this.noise({
      dest,
      duration: 0.5,
      gain,
      filter: 'bandpass',
      freq: 900,
      freqEnd: 300,
      q: 0.8,
      when,
      attack: 0.01,
    });
    for (let i = 0; i < 4; i++) {
      this.tone({
        dest,
        type: 'sine',
        freq: this.rand(500, 1400),
        freqEnd: this.rand(200, 400),
        duration: 0.09,
        gain: gain * 0.25,
        when: when + 0.03 + i * 0.05,
      });
    }
  }

  /** Bird call variants. */
  caw(dest: AudioNode, kind: CawKind, gain = 0.2, when = 0): void {
    switch (kind) {
      case 'caw':
        this.tone({ dest, type: 'sawtooth', freq: 700, freqEnd: 380, duration: 0.16, gain, when });
        this.noise({
          dest,
          duration: 0.12,
          gain: gain * 0.4,
          filter: 'bandpass',
          freq: 1800,
          when,
        });
        break;
      case 'squeak':
        this.tone({
          dest,
          type: 'square',
          freq: 1900,
          freqEnd: 2600,
          duration: 0.07,
          gain: gain * 0.7,
          when,
        });
        this.tone({
          dest,
          type: 'square',
          freq: 2400,
          freqEnd: 1700,
          duration: 0.06,
          gain: gain * 0.5,
          when: when + 0.09,
        });
        break;
      case 'chime':
        [880, 1174, 1568].forEach((f, i) =>
          this.tone({
            dest,
            type: 'sine',
            freq: f,
            duration: 0.5,
            gain: gain * 0.5,
            when: when + i * 0.07,
          }),
        );
        break;
      case 'gong':
        this.tone({ dest, type: 'triangle', freq: 140, freqEnd: 90, duration: 0.9, gain, when });
        this.tone({
          dest,
          type: 'sine',
          freq: 285,
          freqEnd: 200,
          duration: 0.7,
          gain: gain * 0.5,
          when,
        });
        break;
      case 'whisper':
        this.noise({
          dest,
          duration: 0.7,
          gain: gain * 0.5,
          filter: 'bandpass',
          freq: 2400,
          q: 2,
          when,
          attack: 0.2,
        });
        break;
      case 'ribbit':
        for (let i = 0; i < 3; i++) {
          this.tone({
            dest,
            type: 'square',
            freq: 140,
            freqEnd: 110,
            duration: 0.09,
            gain: gain * 0.8,
            when: when + i * 0.13,
          });
        }
        break;
    }
  }

  private rand(a: number, b: number): number {
    return a + Math.random() * (b - a);
  }
}
