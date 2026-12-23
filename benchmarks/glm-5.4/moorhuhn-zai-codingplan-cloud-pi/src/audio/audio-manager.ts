/**
 * AudioManager: zentrale Audio-Schicht. Initialisiert Web Audio erst nach der
 * ersten Nutzerinteraktion, bietet getrennte Busse (Master/Musik/SFX/Ambient),
 * prozedurale Soundeffekte, Ambient-Loops pro Karte und die dynamische Musik.
 */
import { MusicSequencer } from './music';
import { playNoise, playTone, type ToneOptions, type NoiseOptions } from './synth';
import type { MapId, Settings } from '../core/types';

export type SfxName =
  | 'shot'
  | 'dryFire'
  | 'reloadStart'
  | 'reloadShell'
  | 'reloadDone'
  | 'reloadCancel'
  | 'hit'
  | 'hitArmor'
  | 'armorBreak'
  | 'perfectHit'
  | 'comboMilestone'
  | 'goldHit'
  | 'trickster'
  | 'bossHit'
  | 'bossRoar'
  | 'bossDefeated'
  | 'bossFled'
  | 'miss'
  | 'envClink'
  | 'envBell'
  | 'envWood'
  | 'envSplash'
  | 'envPumpkin'
  | 'envSpore'
  | 'envChain'
  | 'envGhost'
  | 'envFirefly'
  | 'envGlass'
  | 'envScare'
  | 'uiClick'
  | 'uiHover'
  | 'uiBack'
  | 'countdown'
  | 'go'
  | 'timeWarning'
  | 'roundEnd'
  | 'rankUp'
  | 'balloonPop'
  | 'bonusTime'
  | 'thunder'
  | 'whoosh'
  | 'gust'
  | 'hidden'
  | 'multikill'
  | 'swarm'
  | 'levelUp'
  | 'achievement'
  | 'flee';

export type VoiceName =
  | 'coo'
  | 'chirp'
  | 'honk'
  | 'clank'
  | 'chime'
  | 'whisper'
  | 'laugh'
  | 'peep'
  | 'cry'
  | 'howl'
  | 'pop';

const MAX_VOICES = 36;

class AmbientLoop {
  private nodes: AudioNode[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private sources: AudioScheduledSourceNode[] = [];
  constructor(
    private ctx: AudioContext,
    private dest: AudioNode,
  ) {}

  start(map: MapId): void {
    this.stop();
    const ctx = this.ctx;
    // Grundrauschen (Wind/Wasser)
    const noise = ctx.createBufferSource();
    const noiseBuf = getNoise(ctx);
    noise.buffer = noiseBuf;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    switch (map) {
      case 'mistmoor':
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        gain.gain.value = 0.35;
        lfo.frequency.value = 0.18;
        lfoGain.gain.value = 0.15;
        break;
      case 'stormcliffs':
        filter.type = 'bandpass';
        filter.frequency.value = 320;
        filter.Q.value = 0.6;
        gain.gain.value = 0.6;
        lfo.frequency.value = 0.09;
        lfoGain.gain.value = 0.35;
        break;
      case 'moonmarsh':
        filter.type = 'lowpass';
        filter.frequency.value = 260;
        gain.gain.value = 0.22;
        lfo.frequency.value = 0.12;
        lfoGain.gain.value = 0.08;
        break;
      case 'frostmoor':
        filter.type = 'bandpass';
        filter.frequency.value = 600;
        filter.Q.value = 0.3;
        gain.gain.value = 0.4;
        lfo.frequency.value = 0.15;
        lfoGain.gain.value = 0.2;
        break;
    }
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.dest);
    noise.start();
    lfo.start();
    this.nodes = [noise, filter, gain, lfo, lfoGain];
    this.sources = [noise, lfo];

    // Periodische Geräusche
    this.timer = setInterval(() => {
      this.ambientEvent(map);
    }, 1400);
  }

  cue(map: MapId): void {
    this.ambientEvent(map);
  }

  private ambientEvent(map: MapId): void {
    const r = Math.random();
    switch (map) {
      case 'mistmoor':
        if (r < 0.35) this.chirp(0.12);
        else if (r < 0.5) this.frog();
        else if (r < 0.58) this.owl();
        break;
      case 'frostmoor':
        if (r < 0.4) this.chirp(0.08);
        else if (r < 0.55) this.crystal();
        else if (r < 0.65) this.owl();
        break;
      case 'stormcliffs':
        if (r < 0.3) this.wave();
        else if (r < 0.45) this.gull();
        else if (r < 0.48) this.foghorn();
        break;
      case 'moonmarsh':
        if (r < 0.4) this.chirp(0.08);
        else if (r < 0.5) this.owl();
        else if (r < 0.56) this.crystal();
        break;
    }
  }

  private chirp(g: number): void {
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      playTone(
        this.ctx,
        this.dest,
        {
          freq: 2400 + Math.random() * 600,
          endFreq: 3200,
          type: 'sine',
          duration: 0.06,
          gain: g,
          decay: 0.04,
        },
        i * 0.09,
      );
    }
  }
  private frog(): void {
    for (let i = 0; i < 2; i++) {
      playTone(
        this.ctx,
        this.dest,
        {
          freq: 320,
          endFreq: 220,
          type: 'sawtooth',
          duration: 0.12,
          gain: 0.05,
          decay: 0.1,
          filterFreq: 900,
        },
        i * 0.16,
      );
    }
  }
  private owl(): void {
    playTone(
      this.ctx,
      this.dest,
      { freq: 390, type: 'sine', duration: 0.22, gain: 0.06, decay: 0.18 },
      0,
    );
    playTone(
      this.ctx,
      this.dest,
      { freq: 360, type: 'sine', duration: 0.3, gain: 0.06, decay: 0.25 },
      0.32,
    );
  }
  private wave(): void {
    playNoise(this.ctx, this.dest, {
      duration: 1.8,
      gain: 0.18,
      attack: 0.6,
      filterType: 'lowpass',
      filterFreq: 500,
      filterEndFreq: 150,
    });
  }
  private gull(): void {
    for (let i = 0; i < 3; i++) {
      playTone(
        this.ctx,
        this.dest,
        {
          freq: 1400,
          endFreq: 900,
          type: 'sawtooth',
          duration: 0.18,
          gain: 0.035,
          decay: 0.15,
          filterFreq: 2500,
        },
        i * 0.22,
      );
    }
  }
  private foghorn(): void {
    playTone(
      this.ctx,
      this.dest,
      {
        freq: 110,
        type: 'sawtooth',
        duration: 1.6,
        gain: 0.12,
        attack: 0.3,
        decay: 1.2,
        filterFreq: 400,
      },
      0,
    );
    playTone(
      this.ctx,
      this.dest,
      {
        freq: 165,
        type: 'sawtooth',
        duration: 1.6,
        gain: 0.06,
        attack: 0.3,
        decay: 1.2,
        filterFreq: 400,
      },
      0,
    );
  }
  private crystal(): void {
    playTone(
      this.ctx,
      this.dest,
      { freq: 1800, endFreq: 2400, type: 'sine', duration: 0.4, gain: 0.04, decay: 0.35 },
      0,
    );
    playTone(
      this.ctx,
      this.dest,
      { freq: 2700, type: 'sine', duration: 0.3, gain: 0.02, decay: 0.25 },
      0.15,
    );
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        /* bereits gestoppt */
      }
    }
    for (const n of this.nodes) n.disconnect();
    this.nodes = [];
    this.sources = [];
  }
}

function getNoise(ctx: AudioContext): AudioBuffer {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let seed = 987654321;
  for (let i = 0; i < len; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = (seed / 4294967296) * 2 - 1;
  }
  return buf;
}

export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private music: MusicSequencer | null = null;
  private ambient: AmbientLoop | null = null;
  private voices = 0;
  private settings: Settings | null = null;
  unlocked = false;
  private pendingAmbient: MapId | null = null;
  private pendingMusic: MapId | 'menu' | 'zen' | null = null;
  private shotVariant = 0;

  get ready(): boolean {
    return this.ctx?.state === 'running';
  }

  /** Muss aus einer Nutzerinteraktion heraus aufgerufen werden. */
  async unlock(): Promise<void> {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => undefined);
      this.unlocked = this.ctx.state === 'running';
      return;
    }
    const w = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this.makeImpulse(ctx, 0.9);
      const reverbGain = ctx.createGain();
      reverbGain.gain.value = 0.18;
      this.reverb.connect(reverbGain);
      reverbGain.connect(this.master);
      this.musicBus = ctx.createGain();
      this.sfxBus = ctx.createGain();
      this.ambientBus = ctx.createGain();
      this.musicBus.connect(this.master);
      this.sfxBus.connect(this.master);
      this.sfxBus.connect(this.reverb);
      this.ambientBus.connect(this.master);
      this.music = new MusicSequencer(ctx, this.musicBus);
      this.ambient = new AmbientLoop(ctx, this.ambientBus);
      this.applyVolumes();
      await ctx.resume().catch(() => undefined);
      this.unlocked = ctx.state === 'running';
      if (this.pendingAmbient) this.startAmbient(this.pendingAmbient);
      if (this.pendingMusic) this.startMusic(this.pendingMusic);
    } catch {
      this.ctx = null;
    }
  }

  private makeImpulse(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
      }
    }
    return buf;
  }

  setSettings(settings: Settings): void {
    this.settings = settings;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (
      !this.ctx ||
      !this.master ||
      !this.musicBus ||
      !this.sfxBus ||
      !this.ambientBus ||
      !this.settings
    )
      return;
    const s = this.settings;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.masterVolume, t, 0.05);
    this.musicBus.gain.setTargetAtTime(s.musicVolume, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(s.sfxVolume, t, 0.05);
    this.ambientBus.gain.setTargetAtTime(s.ambientVolume, t, 0.05);
  }

  private canPlay(): boolean {
    return this.ctx !== null && this.sfxBus !== null && this.voices < MAX_VOICES;
  }

  private tone(o: ToneOptions, when = 0, bus: 'sfx' | 'ambient' = 'sfx'): void {
    if (!this.ctx || !this.sfxBus || !this.ambientBus) return;
    const dest = bus === 'sfx' ? this.sfxBus : this.ambientBus;
    this.voices++;
    const osc = playTone(this.ctx, dest, o, when);
    osc.onended = () => this.voices--;
  }

  private noise(o: NoiseOptions, when = 0, bus: 'sfx' | 'ambient' = 'sfx'): void {
    if (!this.ctx || !this.sfxBus || !this.ambientBus) return;
    const dest = bus === 'sfx' ? this.sfxBus : this.ambientBus;
    this.voices++;
    const src = playNoise(this.ctx, dest, o, when);
    src.onended = () => this.voices--;
  }

  private rnd(a: number, b: number): number {
    return a + Math.random() * (b - a);
  }

  /** Spielt einen Soundeffekt mit zufälliger Pitch-Variation. */
  play(name: SfxName, opts: { pitch?: number; volume?: number; pan?: number } = {}): void {
    if (!this.canPlay()) return;
    const p = opts.pitch ?? 1;
    const v = opts.volume ?? 1;
    const pitchOf = (f: number): number => f * p * this.rnd(0.97, 1.03);
    switch (name) {
      case 'shot': {
        this.shotVariant = (this.shotVariant + 1) % 3;
        const k = 1 + this.shotVariant * 0.04;
        this.noise({
          duration: 0.16,
          gain: 0.7 * v,
          filterType: 'lowpass',
          filterFreq: 1600 * k,
          filterEndFreq: 180,
        });
        this.noise({ duration: 0.035, gain: 0.45 * v, filterType: 'highpass', filterFreq: 3500 });
        this.tone({
          freq: pitchOf(190 * k),
          endFreq: 45,
          type: 'sine',
          duration: 0.16,
          gain: 0.5 * v,
          decay: 0.1,
        });
        // Umgebungshall
        this.noise(
          {
            duration: 0.32,
            gain: 0.14 * v,
            filterType: 'lowpass',
            filterFreq: 700,
            filterEndFreq: 250,
          },
          0.05,
        );
        break;
      }
      case 'dryFire':
        this.tone({ freq: 1400, type: 'square', duration: 0.02, gain: 0.15 * v });
        this.tone({ freq: 700, type: 'square', duration: 0.03, gain: 0.12 * v }, 0.03);
        break;
      case 'reloadStart':
        this.tone({
          freq: pitchOf(520),
          endFreq: 300,
          type: 'triangle',
          duration: 0.05,
          gain: 0.2 * v,
        });
        this.noise({ duration: 0.04, gain: 0.12 * v, filterType: 'bandpass', filterFreq: 2500 });
        this.tone(
          { freq: pitchOf(380), endFreq: 260, type: 'triangle', duration: 0.05, gain: 0.16 * v },
          0.11,
        );
        break;
      case 'reloadShell':
        this.tone({ freq: pitchOf(980), type: 'triangle', duration: 0.03, gain: 0.12 * v });
        this.noise({
          duration: 0.03,
          gain: 0.1 * v,
          filterType: 'bandpass',
          filterFreq: 3200,
          filterQ: 2,
        });
        break;
      case 'reloadDone':
        this.tone({
          freq: pitchOf(640),
          type: 'square',
          duration: 0.04,
          gain: 0.14 * v,
          filterFreq: 2000,
        });
        this.tone(
          { freq: pitchOf(900), type: 'square', duration: 0.06, gain: 0.14 * v, filterFreq: 2400 },
          0.07,
        );
        break;
      case 'reloadCancel':
        this.tone({ freq: 300, endFreq: 500, type: 'triangle', duration: 0.05, gain: 0.1 * v });
        break;
      case 'hit':
        this.tone({
          freq: pitchOf(620),
          endFreq: 980,
          type: 'sine',
          duration: 0.09,
          gain: 0.25 * v,
          decay: 0.06,
        });
        this.noise({
          duration: 0.07,
          gain: 0.2 * v,
          filterType: 'bandpass',
          filterFreq: 2600,
          filterQ: 1.2,
        });
        this.tone({ freq: pitchOf(180), endFreq: 90, type: 'sine', duration: 0.1, gain: 0.2 * v });
        break;
      case 'hitArmor':
        this.tone({
          freq: pitchOf(1900),
          type: 'square',
          duration: 0.12,
          gain: 0.12 * v,
          decay: 0.08,
          filterFreq: 3000,
        });
        this.tone({
          freq: pitchOf(2700),
          type: 'triangle',
          duration: 0.1,
          gain: 0.1 * v,
          decay: 0.07,
        });
        this.noise({
          duration: 0.05,
          gain: 0.2 * v,
          filterType: 'bandpass',
          filterFreq: 4200,
          filterQ: 3,
        });
        break;
      case 'armorBreak':
        this.noise({
          duration: 0.25,
          gain: 0.3 * v,
          filterType: 'bandpass',
          filterFreq: 1800,
          filterEndFreq: 600,
          filterQ: 1.5,
        });
        this.tone({
          freq: pitchOf(1200),
          endFreq: 500,
          type: 'square',
          duration: 0.2,
          gain: 0.1 * v,
          filterFreq: 2500,
        });
        break;
      case 'perfectHit':
        this.tone({ freq: 880, type: 'sine', duration: 0.3, gain: 0.18 * v, decay: 0.25 });
        this.tone({ freq: 1320, type: 'sine', duration: 0.3, gain: 0.14 * v, decay: 0.25 }, 0.04);
        this.tone({ freq: 1760, type: 'sine', duration: 0.35, gain: 0.12 * v, decay: 0.3 }, 0.08);
        this.noise({ duration: 0.2, gain: 0.08 * v, filterType: 'highpass', filterFreq: 6000 });
        break;
      case 'comboMilestone':
        [660, 880, 1100].forEach((f, i) => {
          this.tone(
            { freq: f, type: 'triangle', duration: 0.16, gain: 0.16 * v, decay: 0.12 },
            i * 0.06,
          );
        });
        break;
      case 'goldHit':
        [1046, 1568, 2093, 2637].forEach((f, i) => {
          this.tone(
            { freq: pitchOf(f), type: 'sine', duration: 0.6, gain: 0.14 * v, decay: 0.5 },
            i * 0.05,
          );
        });
        this.noise({ duration: 0.5, gain: 0.06 * v, filterType: 'highpass', filterFreq: 7000 });
        break;
      case 'trickster':
        [520, 470, 420, 380].forEach((f, i) => {
          this.tone(
            {
              freq: f,
              type: 'sawtooth',
              duration: 0.09,
              gain: 0.1 * v,
              decay: 0.07,
              filterFreq: 1500,
            },
            i * 0.11,
          );
        });
        this.tone(
          {
            freq: 380,
            endFreq: 220,
            type: 'sawtooth',
            duration: 0.4,
            gain: 0.08 * v,
            decay: 0.35,
            filterFreq: 1200,
          },
          0.45,
        );
        break;
      case 'bossHit':
        this.tone({
          freq: pitchOf(140),
          endFreq: 60,
          type: 'sine',
          duration: 0.2,
          gain: 0.4 * v,
          decay: 0.15,
        });
        this.tone({
          freq: pitchOf(1500),
          type: 'square',
          duration: 0.1,
          gain: 0.1 * v,
          filterFreq: 2500,
        });
        break;
      case 'bossRoar':
        this.tone({
          freq: 90,
          endFreq: 55,
          type: 'sawtooth',
          duration: 0.9,
          gain: 0.25 * v,
          attack: 0.1,
          decay: 0.6,
          filterFreq: 500,
          filterQ: 3,
        });
        this.tone({
          freq: 135,
          endFreq: 80,
          type: 'square',
          duration: 0.8,
          gain: 0.1 * v,
          attack: 0.1,
          decay: 0.5,
          filterFreq: 700,
        });
        this.noise({
          duration: 0.8,
          gain: 0.25 * v,
          attack: 0.1,
          filterType: 'lowpass',
          filterFreq: 600,
          filterEndFreq: 200,
        });
        break;
      case 'bossDefeated':
      case 'rankUp':
        [523, 659, 784, 1046, 1318].forEach((f, i) => {
          this.tone(
            { freq: f, type: 'triangle', duration: 0.35, gain: 0.2 * v, decay: 0.3 },
            i * 0.1,
          );
          this.tone(
            {
              freq: f / 2,
              type: 'sawtooth',
              duration: 0.35,
              gain: 0.08 * v,
              decay: 0.3,
              filterFreq: 1800,
            },
            i * 0.1,
          );
        });
        this.noise({
          duration: 0.6,
          gain: 0.2 * v,
          filterType: 'lowpass',
          filterFreq: 1200,
          filterEndFreq: 200,
        });
        break;
      case 'bossFled':
        [600, 500, 400].forEach((f, i) => {
          this.tone({ freq: f, type: 'triangle', duration: 0.2, gain: 0.12 * v }, i * 0.15);
        });
        break;
      case 'miss':
      case 'whoosh':
        this.noise({
          duration: 0.14,
          gain: 0.12 * v,
          filterType: 'bandpass',
          filterFreq: 900,
          filterEndFreq: 300,
          filterQ: 1,
        });
        break;
      case 'flee':
        this.noise({
          duration: 0.22,
          gain: 0.14 * v,
          filterType: 'bandpass',
          filterFreq: 700,
          filterEndFreq: 1400,
          filterQ: 1.2,
        });
        break;
      case 'gust':
        this.noise({
          duration: 1.3,
          gain: 0.3 * v,
          attack: 0.4,
          filterType: 'lowpass',
          filterFreq: 600,
          filterEndFreq: 250,
        });
        break;
      case 'envClink':
        this.tone({
          freq: pitchOf(1500),
          type: 'square',
          duration: 0.1,
          gain: 0.1 * v,
          decay: 0.08,
          filterFreq: 3500,
        });
        this.tone({
          freq: pitchOf(2300),
          type: 'triangle',
          duration: 0.12,
          gain: 0.08 * v,
          decay: 0.1,
        });
        this.noise({ duration: 0.04, gain: 0.15 * v, filterType: 'highpass', filterFreq: 4000 });
        break;
      case 'envBell':
      case 'envGlass':
        [660, 990, 1320, 1980].forEach((f, i) => {
          this.tone(
            {
              freq: pitchOf(f),
              type: 'sine',
              duration: 1.2,
              gain: (0.14 * v) / (i + 1),
              decay: 1.0,
            },
            0,
          );
        });
        break;
      case 'envWood':
        this.tone({
          freq: pitchOf(240),
          endFreq: 160,
          type: 'triangle',
          duration: 0.09,
          gain: 0.2 * v,
          decay: 0.07,
        });
        this.noise({ duration: 0.08, gain: 0.2 * v, filterType: 'lowpass', filterFreq: 500 });
        break;
      case 'envSplash':
        this.noise({
          duration: 0.35,
          gain: 0.25 * v,
          filterType: 'lowpass',
          filterFreq: 1100,
          filterEndFreq: 250,
        });
        for (let i = 0; i < 3; i++)
          this.tone(
            {
              freq: this.rnd(1100, 1500),
              endFreq: 2000,
              type: 'sine',
              duration: 0.05,
              gain: 0.06 * v,
            },
            0.08 + i * 0.07,
          );
        break;
      case 'envPumpkin':
        this.noise({ duration: 0.18, gain: 0.3 * v, filterType: 'lowpass', filterFreq: 350 });
        this.tone({
          freq: pitchOf(170),
          endFreq: 80,
          type: 'sine',
          duration: 0.16,
          gain: 0.25 * v,
        });
        break;
      case 'envSpore':
        this.noise({
          duration: 0.5,
          gain: 0.16 * v,
          attack: 0.1,
          filterType: 'lowpass',
          filterFreq: 700,
          filterEndFreq: 300,
        });
        this.tone({
          freq: 300,
          endFreq: 420,
          type: 'sine',
          duration: 0.4,
          gain: 0.06 * v,
          attack: 0.1,
        });
        break;
      case 'envChain':
        this.tone({
          freq: 500,
          endFreq: 1100,
          type: 'triangle',
          duration: 0.22,
          gain: 0.14 * v,
          decay: 0.18,
        });
        this.tone({ freq: 1500, type: 'sine', duration: 0.2, gain: 0.1 * v, decay: 0.18 }, 0.1);
        break;
      case 'envGhost':
        this.tone({
          freq: 500,
          endFreq: 820,
          type: 'sine',
          duration: 0.7,
          gain: 0.1 * v,
          attack: 0.2,
          decay: 0.5,
        });
        this.tone(
          {
            freq: 750,
            endFreq: 1230,
            type: 'sine',
            duration: 0.7,
            gain: 0.06 * v,
            attack: 0.25,
            decay: 0.5,
          },
          0.05,
        );
        break;
      case 'envFirefly':
        this.tone({ freq: 2000, type: 'sine', duration: 0.08, gain: 0.08 * v });
        this.tone({ freq: 2500, type: 'sine', duration: 0.12, gain: 0.06 * v }, 0.09);
        break;
      case 'envScare':
        [800, 1200, 900, 1500].forEach((f, i) => {
          this.tone(
            { freq: f, type: 'square', duration: 0.08, gain: 0.08 * v, filterFreq: 2500 },
            i * 0.07,
          );
        });
        break;
      case 'uiClick':
        this.tone({ freq: 900, type: 'sine', duration: 0.05, gain: 0.12 * v });
        this.tone({ freq: 1300, type: 'sine', duration: 0.04, gain: 0.08 * v }, 0.03);
        break;
      case 'uiHover':
        this.tone({ freq: 1500, type: 'sine', duration: 0.03, gain: 0.05 * v });
        break;
      case 'uiBack':
        this.tone({ freq: 600, type: 'sine', duration: 0.06, gain: 0.1 * v });
        break;
      case 'countdown':
        this.tone({ freq: 440, type: 'sine', duration: 0.12, gain: 0.15 * v });
        break;
      case 'go':
        this.tone({ freq: 880, type: 'triangle', duration: 0.35, gain: 0.18 * v });
        this.tone({ freq: 1320, type: 'triangle', duration: 0.35, gain: 0.12 * v }, 0.05);
        break;
      case 'timeWarning':
        this.tone({ freq: 660, type: 'square', duration: 0.1, gain: 0.1 * v, filterFreq: 2000 });
        this.tone(
          { freq: 660, type: 'square', duration: 0.1, gain: 0.1 * v, filterFreq: 2000 },
          0.18,
        );
        break;
      case 'roundEnd':
        [660, 550, 440].forEach((f, i) => {
          this.tone(
            { freq: f, type: 'triangle', duration: 0.3, gain: 0.14 * v, decay: 0.25 },
            i * 0.18,
          );
        });
        break;
      case 'balloonPop':
        this.noise({ duration: 0.05, gain: 0.4 * v, filterType: 'highpass', filterFreq: 2500 });
        this.tone({ freq: pitchOf(320), endFreq: 90, type: 'sine', duration: 0.08, gain: 0.2 * v });
        break;
      case 'bonusTime':
        [784, 988, 1175, 1568].forEach((f, i) => {
          this.tone({ freq: f, type: 'sine', duration: 0.25, gain: 0.14 * v }, i * 0.07);
        });
        break;
      case 'thunder':
        this.noise({
          duration: 1.6,
          gain: 0.55 * v,
          attack: 0.02,
          filterType: 'lowpass',
          filterFreq: 500,
          filterEndFreq: 60,
        });
        this.tone({
          freq: 55,
          endFreq: 35,
          type: 'sine',
          duration: 0.9,
          gain: 0.4 * v,
          decay: 0.7,
        });
        this.noise({ duration: 0.08, gain: 0.4 * v, filterType: 'highpass', filterFreq: 1500 });
        break;
      case 'hidden':
        [1046, 1318, 1568].forEach((f, i) => {
          this.tone(
            { freq: f, type: 'sine', duration: 0.3, gain: 0.12 * v, decay: 0.25 },
            i * 0.08,
          );
        });
        break;
      case 'multikill':
        [523, 784, 1046].forEach((f, i) => {
          this.tone(
            { freq: f, type: 'square', duration: 0.12, gain: 0.1 * v, filterFreq: 2500 },
            i * 0.05,
          );
        });
        break;
      case 'swarm':
        [392, 523, 659, 784, 1046].forEach((f, i) => {
          this.tone({ freq: f, type: 'triangle', duration: 0.25, gain: 0.16 * v }, i * 0.07);
        });
        break;
      case 'levelUp':
      case 'achievement':
        [523, 659, 784, 1046].forEach((f, i) => {
          this.tone(
            { freq: f, type: 'triangle', duration: 0.4, gain: 0.16 * v, decay: 0.35 },
            i * 0.09,
          );
        });
        break;
    }
  }

  /** Spielt die stimmentypische Reaktion eines Ziels. */
  playVoice(voice: VoiceName, pitch = 1): void {
    if (!this.canPlay()) return;
    const p = pitch * this.rnd(0.95, 1.08);
    switch (voice) {
      case 'coo':
        this.tone({
          freq: 360 * p,
          endFreq: 300 * p,
          type: 'sine',
          duration: 0.16,
          gain: 0.12,
          decay: 0.12,
        });
        this.tone(
          { freq: 330 * p, endFreq: 260 * p, type: 'sine', duration: 0.14, gain: 0.1, decay: 0.1 },
          0.17,
        );
        break;
      case 'chirp':
        this.tone({ freq: 2200 * p, endFreq: 3300 * p, type: 'sine', duration: 0.06, gain: 0.1 });
        this.tone(
          { freq: 2600 * p, endFreq: 3600 * p, type: 'sine', duration: 0.05, gain: 0.08 },
          0.08,
        );
        break;
      case 'honk':
        this.tone({
          freq: 300 * p,
          type: 'sawtooth',
          duration: 0.2,
          gain: 0.12,
          decay: 0.18,
          filterFreq: 900,
        });
        break;
      case 'clank':
        this.play('hitArmor');
        break;
      case 'chime':
        this.play('goldHit');
        break;
      case 'whisper':
        this.noise({
          duration: 0.3,
          gain: 0.12,
          attack: 0.08,
          filterType: 'bandpass',
          filterFreq: 1500 * p,
          filterQ: 1.5,
        });
        break;
      case 'laugh':
        this.play('trickster');
        break;
      case 'peep':
        this.tone({ freq: 2800 * p, type: 'sine', duration: 0.05, gain: 0.1 });
        break;
      case 'cry':
        this.tone({
          freq: 720 * p,
          endFreq: 480 * p,
          type: 'sawtooth',
          duration: 0.22,
          gain: 0.09,
          decay: 0.18,
          filterFreq: 2000,
        });
        break;
      case 'howl':
        this.tone({ freq: 400 * p, endFreq: 720 * p, type: 'sine', duration: 0.25, gain: 0.1 });
        this.tone(
          { freq: 720 * p, endFreq: 300 * p, type: 'sine', duration: 0.3, gain: 0.09 },
          0.22,
        );
        break;
      case 'pop':
        this.play('balloonPop');
        break;
    }
  }

  /** Löst ein einzelnes Ambiente-Geräusch der Karte aus (für Events). */
  ambientCue(map: MapId): void {
    if (!this.ambient) return;
    this.ambient.cue(map);
  }

  startAmbient(map: MapId): void {
    if (!this.ctx || !this.ambient) {
      this.pendingAmbient = map;
      return;
    }
    this.ambient.start(map);
  }

  stopAmbient(): void {
    this.ambient?.stop();
    this.pendingAmbient = null;
  }

  startMusic(theme: MapId | 'menu' | 'zen', intensity = 0.4): void {
    if (!this.music) {
      this.pendingMusic = theme;
      return;
    }
    this.music.setTheme(theme);
    this.music.setIntensity(intensity);
    this.music.start();
  }

  setMusicIntensity(v: number): void {
    this.music?.setIntensity(v);
  }

  stopMusic(): void {
    this.music?.stop();
    this.pendingMusic = null;
  }

  /** Pausiert bei inaktivem Tab (Performance und Überraschungsschalls). */
  setSuspended(suspended: boolean): void {
    if (!this.ctx) return;
    if (suspended) void this.ctx.suspend().catch(() => undefined);
    else void this.ctx.resume().catch(() => undefined);
  }

  dispose(): void {
    this.music?.stop();
    this.ambient?.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
