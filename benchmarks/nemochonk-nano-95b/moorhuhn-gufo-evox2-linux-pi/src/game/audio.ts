import type { LocationId, Settings, TargetKind } from '../core/types';

type SoundName =
  | 'shot'
  | 'hit'
  | 'perfect'
  | 'empty'
  | 'reload'
  | 'ui'
  | 'combo'
  | 'rare'
  | 'event'
  | 'boss'
  | 'chain'
  | 'splash'
  | 'decoy';

/** Prozedurale Web-Audio-Ebene ohne Audiodateien oder Autoplay-Fallen. */
export class AudioManager {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private settings: Settings | null = null;
  private voices = 0;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicStep = 0;
  private intensity = 0.2;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;

  unlock(): void {
    if (!this.context) {
      const AudioContextClass = window.AudioContext;
      if (!AudioContextClass) return;
      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.musicBus = this.context.createGain();
      this.sfxBus = this.context.createGain();
      this.ambientBus = this.context.createGain();
      this.musicBus.connect(this.master);
      this.sfxBus.connect(this.master);
      this.ambientBus.connect(this.master);
      this.master.connect(this.context.destination);
      this.noiseBuffer = this.makeNoiseBuffer(this.context);
      if (this.settings) this.setVolumes(this.settings);
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined);
  }

  setVolumes(settings: Settings): void {
    this.settings = { ...settings };
    if (!this.context || !this.master || !this.musicBus || !this.sfxBus || !this.ambientBus) return;
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(settings.masterVolume, now, 0.025);
    this.musicBus.gain.setTargetAtTime(settings.musicVolume * 0.32, now, 0.025);
    this.sfxBus.gain.setTargetAtTime(settings.sfxVolume * 0.65, now, 0.025);
    this.ambientBus.gain.setTargetAtTime(settings.ambientVolume * 0.22, now, 0.04);
  }

  setIntensity(intensity: number): void {
    this.intensity = Math.max(0, Math.min(1, intensity));
  }

  startMusic(): void {
    if (this.musicTimer !== null || !this.context) return;
    this.musicTimer = setInterval(() => this.musicTick(), 260);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  private musicTick(): void {
    if (!this.context || this.context.state !== 'running' || this.intensity <= 0.01) return;
    const scales = [0, 3, 5, 7, 10, 12, 7, 5];
    const step = scales[this.musicStep % scales.length] ?? 0;
    this.musicStep += 1;
    if (this.musicStep % 2 === 0 || this.intensity > 0.55) {
      const frequency = 110 * 2 ** (step / 12);
      this.tone(frequency, 0.18, 'triangle', 0.055 + this.intensity * 0.035, this.musicBus, 0.01);
    }
    if (this.intensity > 0.45 && this.musicStep % 4 === 0) {
      this.noise(0.045, 0.025, 900, this.musicBus);
    }
  }

  startAmbience(location: LocationId): void {
    this.stopAmbience();
    if (!this.context || !this.noiseBuffer || !this.ambientBus) return;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = location === 'cliffs' ? 1100 : location === 'moon' ? 420 : 650;
    filter.Q.value = location === 'cliffs' ? 0.8 : 0.35;
    source.connect(filter);
    filter.connect(this.ambientBus);
    source.start();
    this.ambientSource = source;
    this.ambientFilter = filter;
    if (location === 'moon') this.tone(220, 2.8, 'sine', 0.025, this.ambientBus, 0.4);
  }

  stopAmbience(): void {
    try {
      this.ambientSource?.stop();
    } catch {
      /* bereits gestoppt */
    }
    this.ambientSource?.disconnect();
    this.ambientFilter?.disconnect();
    this.ambientSource = null;
    this.ambientFilter = null;
  }

  stopRound(): void {
    this.stopMusic();
    this.stopAmbience();
  }

  play(name: SoundName, variant = 0): void {
    if (!this.context || !this.sfxBus || this.context.state !== 'running') return;
    switch (name) {
      case 'shot':
        this.noise(0.075, 0.2 + variant * 0.015, 1500 + variant * 170, this.sfxBus);
        this.tone(145 + variant * 13, 0.09, 'square', 0.11, this.sfxBus, 0, 58);
        break;
      case 'hit':
        this.tone(410 + variant * 35, 0.09, 'sine', 0.12, this.sfxBus, 0, 680);
        this.noise(0.045, 0.055, 2400, this.sfxBus);
        break;
      case 'perfect':
        this.tone(660, 0.12, 'sine', 0.12, this.sfxBus);
        this.tone(990, 0.18, 'triangle', 0.09, this.sfxBus, 0.055);
        break;
      case 'empty':
        this.tone(105, 0.045, 'square', 0.07, this.sfxBus);
        break;
      case 'reload':
        this.tone(240, 0.04, 'square', 0.055, this.sfxBus);
        this.tone(180, 0.055, 'square', 0.05, this.sfxBus, 0.16);
        break;
      case 'ui':
        this.tone(520 + variant * 30, 0.045, 'sine', 0.045, this.sfxBus);
        break;
      case 'combo':
        [0, 4, 7].forEach((note, index) =>
          this.tone(440 * 2 ** (note / 12), 0.16, 'triangle', 0.08, this.sfxBus, index * 0.055),
        );
        break;
      case 'rare':
        [0, 7, 12, 16].forEach((note, index) =>
          this.tone(520 * 2 ** (note / 12), 0.24, 'sine', 0.085, this.sfxBus, index * 0.065),
        );
        break;
      case 'event':
        this.tone(170, 0.45, 'sawtooth', 0.055, this.sfxBus, 0, 340);
        this.tone(255, 0.4, 'triangle', 0.07, this.sfxBus, 0.12, 510);
        break;
      case 'boss':
        this.tone(82, 0.65, 'sawtooth', 0.1, this.sfxBus, 0, 55);
        this.noise(0.4, 0.07, 350, this.sfxBus);
        break;
      case 'chain':
        this.tone(330, 0.12, 'triangle', 0.09, this.sfxBus, 0, 660);
        this.noise(0.08, 0.05, 1800, this.sfxBus);
        break;
      case 'splash':
        this.noise(0.22, 0.1, 850, this.sfxBus);
        this.tone(180, 0.15, 'sine', 0.04, this.sfxBus, 0, 80);
        break;
      case 'decoy':
        this.tone(280, 0.18, 'square', 0.07, this.sfxBus, 0, 110);
        this.tone(190, 0.25, 'sawtooth', 0.045, this.sfxBus, 0.12, 90);
        break;
    }
  }

  playTarget(kind: TargetKind, perfect: boolean): void {
    if (kind === 'gold') this.play('rare');
    else if (kind === 'decoy') this.play('decoy');
    else if (kind.startsWith('boss')) this.play('boss');
    else this.play(perfect ? 'perfect' : 'hit', kind.length % 4);
  }

  private tone(
    frequency: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    destination: AudioNode | null,
    delay = 0,
    endFrequency?: number,
  ): void {
    if (!this.context || !destination || this.voices >= 28) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(20, frequency), start);
    if (endFrequency !== undefined)
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFrequency),
        start + duration,
      );
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(destination);
    this.voices += 1;
    oscillator.onended = () => {
      this.voices = Math.max(0, this.voices - 1);
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  private noise(
    duration: number,
    volume: number,
    cutoff: number,
    destination: AudioNode | null,
  ): void {
    if (!this.context || !this.noiseBuffer || !destination || this.voices >= 28) return;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.context.createGain();
    const now = this.context.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    this.voices += 1;
    source.onended = () => {
      this.voices = Math.max(0, this.voices - 1);
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  private makeNoiseBuffer(context: AudioContext): AudioBuffer {
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const channel = buffer.getChannelData(0);
    let last = 0;
    for (let index = 0; index < channel.length; index += 1) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      channel[index] = last;
    }
    return buffer;
  }
}
