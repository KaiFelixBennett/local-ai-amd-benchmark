/**
 * Procedural Web Audio manager – no audio files needed.
 * All SFX are synthesised from oscillators / filtered noise.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicStep = 0;
  private musicIntensity = 0; // 0 calm, 1 intense
  private initialized = false;
  private ambientPlaying = false;

  masterVolume = 0.8;
  musicVolume = 0.6;
  sfxVolume = 0.9;
  ambientVolume = 0.5;

  init(): boolean {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') void this.ctx.resume();
      return true;
    }
    try {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.ambientVolume * 0.6;
      this.ambientGain.connect(this.masterGain);

      // White-noise buffer for shots / wind / rain
      const length = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

      this.initialized = true;
      return true;
    } catch {
      return false;
    }
  }

  setVolumes(
    master: number,
    music: number,
    sfx: number,
    ambient: number,
  ): void {
    this.masterVolume = master;
    this.musicVolume = music;
    this.sfxVolume = sfx;
    this.ambientVolume = ambient;
    if (this.masterGain) this.masterGain.gain.value = master;
    if (this.musicGain) this.musicGain.gain.value = music;
    if (this.sfxGain) this.sfxGain.gain.value = sfx;
    if (this.ambientGain) this.ambientGain.gain.value = ambient * 0.6;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    when = 0,
    dest?: GainNode | null,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(dest ?? this.sfxGain);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  private noise(
    duration: number,
    volume: number,
    filterFreq: number,
    filterType: BiquadFilterType = 'bandpass',
    when = 0,
    q = 1,
  ): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + duration + 0.05);
  }

  playShot(variant = 0): void {
    // Short, punchy shot: noise burst + low sine thump, slight variation.
    const pitch = 0.9 + variant * 0.08 + Math.random() * 0.05;
    this.noise(0.12, 0.7 * pitch, 1800, 'bandpass', 0, 0.8);
    this.tone(120 * pitch, 0.1, 'sine', 0.5);
    this.tone(60, 0.08, 'triangle', 0.3);
  }

  playReload(): void {
    this.tone(220, 0.08, 'square', 0.15);
    this.noise(0.1, 0.2, 900, 'bandpass');
    this.tone(330, 0.08, 'square', 0.15, 0.12);
    this.tone(440, 0.1, 'square', 0.18, 0.22);
    this.noise(0.08, 0.25, 1400, 'bandpass', 0.28);
  }

  playEmptyClick(): void {
    this.tone(800, 0.06, 'square', 0.2);
    this.noise(0.05, 0.15, 2000, 'highpass');
  }

  playHit(): void {
    this.noise(0.08, 0.35, 2500, 'bandpass');
    this.tone(520, 0.1, 'sine', 0.2);
    this.tone(780, 0.08, 'sine', 0.15, 0.03);
  }

  playPerfect(): void {
    this.noise(0.08, 0.3, 2800, 'bandpass');
    this.tone(880, 0.12, 'sine', 0.25);
    this.tone(1174, 0.14, 'sine', 0.2, 0.06);
    this.tone(1568, 0.16, 'sine', 0.18, 0.12);
  }

  playMiss(): void {
    this.noise(0.1, 0.2, 1200, 'bandpass');
    this.tone(180, 0.08, 'sine', 0.15);
  }

  playCombo(combo: number): void {
    const base = 440 + Math.min(combo, 10) * 40;
    this.tone(base, 0.1, 'triangle', 0.2);
    this.tone(base * 1.25, 0.1, 'triangle', 0.18, 0.06);
    if (combo >= 5) this.tone(base * 1.5, 0.12, 'triangle', 0.18, 0.12);
  }

  playGolden(): void {
    this.tone(1046, 0.12, 'sine', 0.25);
    this.tone(1318, 0.12, 'sine', 0.22, 0.08);
    this.tone(1568, 0.16, 'sine', 0.22, 0.16);
    this.tone(2093, 0.2, 'sine', 0.2, 0.24);
  }

  playBossIntro(): void {
    this.tone(196, 0.2, 'sawtooth', 0.25);
    this.tone(262, 0.2, 'sawtooth', 0.22, 0.12);
    this.tone(330, 0.3, 'sawtooth', 0.25, 0.24);
    this.noise(0.25, 0.2, 800, 'lowpass');
  }

  playBossDefeated(): void {
    this.tone(523, 0.12, 'triangle', 0.22);
    this.tone(659, 0.12, 'triangle', 0.22, 0.09);
    this.tone(784, 0.14, 'triangle', 0.22, 0.18);
    this.tone(1046, 0.22, 'triangle', 0.24, 0.27);
  }

  playEvent(): void {
    this.tone(440, 0.12, 'sine', 0.2);
    this.tone(554, 0.12, 'sine', 0.2, 0.1);
    this.tone(659, 0.18, 'sine', 0.22, 0.2);
  }

  playChain(): void {
    this.tone(587, 0.1, 'triangle', 0.2);
    this.tone(740, 0.1, 'triangle', 0.2, 0.07);
    this.tone(880, 0.14, 'triangle', 0.22, 0.14);
    this.tone(1108, 0.16, 'triangle', 0.2, 0.21);
  }

  playButton(): void {
    this.tone(660, 0.07, 'sine', 0.18);
  }

  playHover(): void {
    this.tone(520, 0.04, 'sine', 0.08);
  }

  playGameOver(): void {
    this.tone(392, 0.15, 'triangle', 0.22);
    this.tone(330, 0.15, 'triangle', 0.22, 0.13);
    this.tone(262, 0.25, 'triangle', 0.22, 0.26);
    this.tone(196, 0.35, 'triangle', 0.2, 0.39);
  }

  playThunder(): void {
    this.noise(0.4, 0.6, 400, 'lowpass');
    this.noise(0.25, 0.4, 800, 'lowpass', 0.05);
  }

  playWindGust(): void {
    this.noise(0.5, 0.4, 600, 'bandpass', 0, 0.5);
    this.noise(0.4, 0.25, 900, 'bandpass', 0.1, 0.5);
  }

  playRainDrop(): void {
    this.noise(0.08, 0.15, 3000, 'highpass');
  }

  playFrog(): void {
    this.tone(180, 0.12, 'sawtooth', 0.18);
    this.tone(150, 0.12, 'sawtooth', 0.16, 0.1);
  }

  playSplash(): void {
    this.noise(0.15, 0.35, 1200, 'bandpass');
    this.noise(0.1, 0.2, 1800, 'bandpass', 0.03);
  }

  playPop(): void {
    this.tone(300, 0.08, 'sine', 0.25);
    this.noise(0.06, 0.2, 1800, 'bandpass');
  }

  startMusic(intensity = 0): void {
    if (!this.ctx) return;
    this.musicIntensity = intensity;
    if (this.musicTimer) return;
    const step = (): void => {
      this.musicStep++;
      // Simple pentatonic melody – generated, no audio files.
      const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
      if (this.musicStep % 2 === 0) {
        // Bass note every other step
        if (this.ctx && this.musicGain) {
          const t = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = 130.81;
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
          osc.connect(gain);
          gain.connect(this.musicGain);
          osc.start(t);
          osc.stop(t + 0.45);
        }
      }
      if (Math.random() < 0.55 + this.musicIntensity * 0.25) {
        const note = scale[Math.floor(Math.random() * scale.length)];
        if (this.ctx && this.musicGain) {
          const t = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = note;
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.08, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
          osc.connect(gain);
          gain.connect(this.musicGain);
          osc.start(t);
          osc.stop(t + 0.4);
        }
      }
    };
    this.musicTimer = setInterval(step, 320);
  }

  setMusicIntensity(v: number): void {
    this.musicIntensity = Math.max(0, Math.min(1, v));
  }

  stopMusic(): void {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  setAmbientEnabled(enabled: boolean): void {
    this.ambientPlaying = enabled;
    if (enabled) this.playWindGust();
  }

  isAmbientPlaying(): boolean {
    return this.ambientPlaying;
  }
}

export const audio = new AudioManager();