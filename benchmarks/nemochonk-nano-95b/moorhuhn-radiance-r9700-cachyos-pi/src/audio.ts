import type { MapId, Settings } from './types';

/** Procedural audio keeps the game self-contained and unlocks on a real gesture. */
export class AudioManager {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private sfx: GainNode | null = null;
  private ambient: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;
  private musicTimer: number | null = null;
  private voices = 0;
  private settings: Settings;
  private paused = false;

  constructor(settings: Settings) {
    this.settings = settings;
  }

  ensure(): void {
    if (typeof window === 'undefined') return;
    if (!this.context) {
      const AudioContextClass = window.AudioContext;
      if (!AudioContextClass) return;
      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.music = this.context.createGain();
      this.sfx = this.context.createGain();
      this.ambient = this.context.createGain();
      this.master.connect(this.context.destination);
      this.music.connect(this.master);
      this.sfx.connect(this.master);
      this.ambient.connect(this.master);
      this.applyVolumes();
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined);
  }

  setSettings(settings: Settings): void {
    this.settings = settings;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.master?.gain.setTargetAtTime(this.settings.masterVolume, now, .03);
    this.music?.gain.setTargetAtTime(this.settings.musicVolume * .45, now, .03);
    this.sfx?.gain.setTargetAtTime(this.settings.sfxVolume, now, .03);
    this.ambient?.gain.setTargetAtTime(this.settings.ambientVolume * .35, now, .03);
  }

  private tone(frequency: number, duration: number, volume: number, type: OscillatorType = 'sine', slide = 0, destination: 'sfx' | 'music' = 'sfx'): void {
    if (!this.context || this.paused || this.voices > 28 || volume <= 0) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slide) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, frequency + slide), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0001, volume), now + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    oscillator.connect(gain);
    const output = destination === 'music' ? this.music ?? this.master : this.sfx ?? this.master;
    if (!output) return;
    gain.connect(output);
    this.voices += 1;
    oscillator.onended = () => { this.voices = Math.max(0, this.voices - 1); };
    oscillator.start(now);
    oscillator.stop(now + duration + .02);
  }

  private noise(duration: number, volume: number, frequency = 1200): void {
    if (!this.context || this.paused || this.voices > 28 || volume <= 0) return;
    if (!this.noiseBuffer) {
      const length = Math.floor(this.context.sampleRate * .5);
      this.noiseBuffer = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let seed = 42;
      for (let i = 0; i < length; i += 1) { seed = (seed * 16807) % 2147483647; data[i] = (seed / 2147483647) * 2 - 1; }
    }
    const now = this.context.currentTime;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'lowpass'; filter.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, now); gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    source.connect(filter); filter.connect(gain);
    const output = this.sfx ?? this.master;
    if (!output) return;
    gain.connect(output);
    this.voices += 1; source.onended = () => { this.voices = Math.max(0, this.voices - 1); };
    source.start(now); source.stop(now + duration);
  }

  shoot(): void { this.noise(.075, .24, 1800); this.tone(150 + Math.random() * 35, .09, .18, 'square', -80); }
  reload(): void { this.tone(280, .06, .08, 'square'); window.setTimeout(() => this.tone(420, .07, .07, 'square'), 130); }
  empty(): void { this.tone(100, .045, .07, 'square'); }
  hit(): void { this.tone(520 + Math.random() * 80, .08, .1, 'triangle', 160); }
  perfect(): void { this.tone(660, .12, .13, 'sine', 220); window.setTimeout(() => this.tone(990, .16, .1, 'sine'), 70); }
  combo(level: number): void { this.tone(440 + level * 45, .18, .1, 'triangle', 100); }
  rare(): void { [660, 880, 1100].forEach((note, i) => window.setTimeout(() => this.tone(note, .2, .1, 'sine'), i * 90)); }
  boss(): void { this.tone(90, .7, .18, 'sawtooth', -30); this.noise(.5, .12, 400); }
  chain(): void { this.tone(330, .12, .1, 'triangle', 220); window.setTimeout(() => this.tone(550, .18, .09, 'triangle', 180), 110); }
  ui(): void { this.tone(440, .045, .045, 'sine', 50); }
  event(): void { this.tone(220, .25, .1, 'triangle', 220); window.setTimeout(() => this.tone(330, .3, .08, 'triangle', 220), 130); }
  miss(): void { this.tone(130, .06, .035, 'sine', -30); }

  startAmbience(map: MapId): void {
    this.ensure();
    this.stopAmbience();
    if (!this.context || !this.ambient) return;
    const length = Math.floor(this.context.sampleRate * 2);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = map === 'moon' ? 99 : map === 'cliffs' ? 77 : 55;
    for (let i = 0; i < length; i += 1) { seed = (seed * 16807) % 2147483647; data[i] = ((seed / 2147483647) * 2 - 1) * .25; }
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    source.buffer = buffer; source.loop = true;
    filter.type = 'lowpass'; filter.frequency.value = map === 'cliffs' ? 900 : map === 'moon' ? 350 : 550;
    source.connect(filter); filter.connect(this.ambient); source.start();
    this.ambienceSource = source; this.ambienceFilter = filter;
    this.startMusic(map);
  }

  private startMusic(map: MapId): void {
    this.stopMusic();
    if (!this.context) return;
    const notes = map === 'moon' ? [220, 277, 330, 277] : map === 'cliffs' ? [196, 247, 294, 247] : [174, 220, 261, 220];
    let step = 0;
    this.musicTimer = window.setInterval(() => {
      if (this.paused || !this.context) return;
      this.tone(notes[step % notes.length], .42, .035, 'sine', 0, 'music');
      if (step % 4 === 2) this.tone(notes[step % notes.length] * 2, .22, .018, 'triangle', 0, 'music');
      step += 1;
    }, 520);
  }

  setIntensity(intensity: number): void {
    if (!this.context || !this.music) return;
    this.music.gain.setTargetAtTime(this.settings.musicVolume * (.35 + Math.min(.5, intensity * .15)), this.context.currentTime, .2);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (this.context) {
      if (paused) void this.context.suspend().catch(() => undefined);
      else void this.context.resume().catch(() => undefined);
    }
  }

  stopMusic(): void {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  stopAmbience(): void {
    this.stopMusic();
    if (this.ambienceSource) { try { this.ambienceSource.stop(); } catch { /* already stopped */ } }
    this.ambienceSource?.disconnect(); this.ambienceFilter?.disconnect();
    this.ambienceSource = null; this.ambienceFilter = null;
  }

  stopRound(): void { this.stopAmbience(); this.paused = false; }
}
