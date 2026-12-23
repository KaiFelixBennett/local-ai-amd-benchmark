/**
 * Procedural audio engine. No external files: every sound is synthesized.
 * Explicitly designed for browser autoplay policies: must be created on first
 * user gesture, then plays freely.
 */

type Mood = 'moor' | 'cliffs' | 'moon';


export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private ambBus: GainNode | null = null;

  private volumes = { master: 0.8, music: 0.72, sfx: 0.9, ambience: 0.7 };
  private mutedFlag = false;

  // Music state
  private musicTimer: number | null = null;
  private bpm = 96;
  private mood: Mood = 'moor';
  private chordIdx = 0;
  private nextNoteTime = 0;
  private musicIntensity = 0;
  private musicOn = false;
  private step16 = 0; // 16th-note counter

  // Ambience state
  private ambSources: AudioNode[] = [];
  private owlTimer: number | null = null;

  // ------------------------------------------------------------------ core
  ensure(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volumes.master;
    this.master.connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = this.volumes.music; this.musicBus.connect(this.master);
    this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = this.volumes.sfx; this.sfxBus.connect(this.master);
    this.ambBus = this.ctx.createGain(); this.ambBus.gain.value = this.volumes.ambience; this.ambBus.connect(this.master);
  }

  /** Called on the first user gesture — wakes/creates the context. */
  start(): void { this.ensure(); }

  setMuted(muted: boolean): void {
    this.mutedFlag = muted;
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(muted ? 0 : this.volumes.master, this.ctx.currentTime, 0.02);
  }

  get muted(): boolean { return this.mutedFlag; }

  setVolumes(v: { master?: number; music?: number; sfx?: number; ambience?: number }): void {
    if (v.master !== undefined) this.volumes.master = v.master;
    if (v.music !== undefined) this.volumes.music = v.music;
    if (v.sfx !== undefined) this.volumes.sfx = v.sfx;
    if (v.ambience !== undefined) this.volumes.ambience = v.ambience;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master?.gain.setTargetAtTime(this.volumes.master, t, 0.02);
    this.musicBus?.gain.setTargetAtTime(this.volumes.music, t, 0.02);
    this.sfxBus?.gain.setTargetAtTime(this.volumes.sfx, t, 0.02);
    this.ambBus?.gain.setTargetAtTime(this.volumes.ambience, t, 0.02);
  }

  private env(node: AudioNode, peak: number, attack: number, decay: number, startAt: number): void {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, startAt);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak), startAt + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + attack + decay);
    node.connect(g);
    g.connect(this.sfxBus ?? this.master!);
  }

  private noiseBuffer(len = 1): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private now(): number { return this.ctx?.currentTime ?? 0; }

  // ------------------------------------------------------------------ sfx
  shoot(variant = 0): void {
    if (!this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = variant === 2 ? 'square' : 'sawtooth';
    const base = 190 - variant * 28;
    osc.frequency.setValueAtTime(base + Math.random() * 18, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, base * 0.22), t + 0.11);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.42, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    osc.connect(g); g.connect(this.sfxBus);
    osc.start(t); osc.stop(t + 0.16);

    // noise crack
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(0.1);
    const nf = ctx.createBiquadFilter();
    nf.type = 'lowpass'; nf.frequency.value = 2400 + Math.random() * 900;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.34, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    noise.connect(nf); nf.connect(ng); ng.connect(this.sfxBus);
    noise.start(t); noise.stop(t + 0.1);
  }

  reloadStart(): void {
    if (!this.ctx) return;
    const t = this.now();
    const g = this.ctx.createGain(); g.gain.value = 0.2;
    const o = this.ctx.createOscillator(); o.type = 'square';
    o.frequency.setValueAtTime(320, t);
    o.frequency.setValueAtTime(220, t + 0.12);
    this.env(o, 0.16, 0.008, 0.16, t);
    o.start(t); o.stop(t + 0.2);
  }

  reloadReady(): void {
    if (!this.ctx) return;
    const t = this.now();
    const o = this.ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(520, t);
    o.frequency.setValueAtTime(720, t + 0.1);
    this.env(o, 0.22, 0.006, 0.16, t);
    o.start(t); o.stop(t + 0.2);
  }

  dryFire(): void {
    if (!this.ctx) return;
    const t = this.now();
    const o = this.ctx.createOscillator(); o.type = 'square';
    o.frequency.setValueAtTime(160, t);
    this.env(o, 0.14, 0.004, 0.05, t);
    o.start(t); o.stop(t + 0.06);
  }

  hit(perfect = false): void {
    if (!this.ctx) return;
    const t = this.now();
    const o = this.ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(perfect ? 620 : 430, t);
    o.frequency.exponentialRampToValueAtTime(perfect ? 880 : 300, t + 0.09);
    this.env(o, perfect ? 0.28 : 0.22, 0.004, 0.12, t);
    o.start(t); o.stop(t + 0.16);
    if (perfect) {
      const o2 = this.ctx.createOscillator(); o2.type = 'sine';
      o2.frequency.setValueAtTime(1240, t);
      o2.frequency.setValueAtTime(1560, t + 0.07);
      this.env(o2, 0.2, 0.006, 0.24, t);
      o2.start(t); o2.stop(t + 0.3);
    }
  }

  bossHit(): void {
    if (!this.ctx) return;
    const t = this.now();
    const o = this.ctx.createOscillator(); o.type = 'square';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.14);
    this.env(o, 0.34, 0.005, 0.16, t);
    o.start(t); o.stop(t + 0.2);
  }

  bossSpawn(): void {
    if (!this.ctx) return;
    const t = this.now();
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(55, t);
    o.frequency.setValueAtTime(72, t + 0.35);
    o.frequency.setValueAtTime(48, t + 0.7);
    this.env(o, 0.4, 0.02, 0.8, t);
    o.start(t); o.stop(t + 0.9);
  }

  bossDefeated(): void {
    if (!this.ctx) return;
    const t = this.now();
    const notes = [261.6, 329.6, 392, 523.25, 659.5];
    notes.forEach((f, i) => {
      const o = this.ctx!.createOscillator(); o.type = 'triangle';
      o.frequency.value = f;
      this.env(o, 0.24, 0.005, 0.32, t + i * 0.07);
      o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.4);
    });
  }

  comboMilestone(tier: number): void {
    if (!this.ctx) return;
    const t = this.now();
    const base = 440 + tier * 45;
    [0, 0.05, 0.1].forEach((dt, i) => {
      const o = this.ctx!.createOscillator(); o.type = 'sine';
      o.frequency.value = base * [1, 1.26, 1.5][i]!;
      this.env(o, 0.2, 0.005, 0.18, t + dt);
      o.start(t + dt); o.stop(t + dt + 0.22);
    });
  }

  rareHit(): void {
    if (!this.ctx) return;
    const t = this.now();
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => {
      const o = this.ctx!.createOscillator(); o.type = 'sine';
      o.frequency.value = f;
      this.env(o, 0.22, 0.004, 0.36, t + i * 0.06);
      o.start(t + i * 0.06); o.stop(t + i * 0.06 + 0.42);
    });
  }

  chainPing(step: number): void {
    if (!this.ctx) return;
    const t = this.now();
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.value = 660 + step * 130;
    this.env(o, 0.24, 0.004, 0.36, t);
    o.start(t); o.stop(t + 0.4);
    // little chime harmonic
    const o2 = this.ctx.createOscillator(); o2.type = 'sine';
    o2.frequency.value = (660 + step * 130) * 2.01;
    this.env(o2, 0.12, 0.004, 0.28, t);
    o2.start(t); o2.stop(t + 0.32);
  }

  scary(intensity = 1): void {
    if (!this.ctx) return;
    const t = this.now();
    const o = this.ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.28);
    this.env(o, 0.26 * intensity, 0.005, 0.32, t);
    o.start(t); o.stop(t + 0.34);
  }

  environmentPop(kind: string): void {
    if (!this.ctx) return;
    const t = this.now();
    const baseFreq: Record<string, number> = {
      bell: 740, lantern: 520, fence: 320, water: 260, pumpkin: 340,
      mushroom: 420, reed: 470, hollow: 300, windmill: 260, bottle: 880,
      scarecrow: 390, cart: 230, sign: 430, bucket: 480, fireflies: 620, ghostlights: 580, default: 480,
    };
    const o = this.ctx.createOscillator(); o.type = 'triangle';
    o.frequency.value = baseFreq[kind] ?? baseFreq['default']!;
    this.env(o, 0.26, 0.004, 0.28, t);
    o.start(t); o.stop(t + 0.32);
  }

  eventAlarm(): void {
    if (!this.ctx) return;
    const t = this.now();
    const o = this.ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(330, t);
    o.frequency.setValueAtTime(494, t + 0.11);
    o.frequency.setValueAtTime(392, t + 0.22);
    this.env(o, 0.3, 0.02, 0.3, t);
    o.start(t); o.stop(t + 0.36);
  }

  eventLand(): void {
    if (!this.ctx) return;
    const t = this.now();
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(392, t);
    o.frequency.setValueAtTime(330, t + 0.14);
    this.env(o, 0.2, 0.02, 0.34, t);
    o.start(t); o.stop(t + 0.4);
  }

  menuClick(): void {
    if (!this.ctx) return;
    const t = this.now();
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(660, t);
    o.frequency.setValueAtTime(880, t + 0.05);
    this.env(o, 0.18, 0.004, 0.1, t);
    o.start(t); o.stop(t + 0.12);
  }

  recordFanfare(): void {
    if (!this.ctx) return;
    const t = this.now();
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((f, i) => {
      const o = this.ctx!.createOscillator(); o.type = 'triangle';
      o.frequency.value = f;
      this.env(o, 0.24, 0.005, 0.34, t + 0.09 * i);
      o.start(t + 0.09 * i); o.stop(t + 0.09 * i + 0.38);
    });
  }

  frogs(): void {
    if (!this.ctx) return;
    const t = this.now();
    const patterns = [[0, 190, 0.22], [0.28, 170, 0.2], [0.62, 210, 0.18]] as const;
    for (const [dt, f, vol] of patterns) {
      const o = this.ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t + dt);
      o.frequency.exponentialRampToValueAtTime(f * 0.7, t + dt + 0.16);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + dt);
      g.gain.exponentialRampToValueAtTime(vol, t + dt + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.28);
      const lfo = this.ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 22;
      const lg = this.ctx.createGain(); lg.gain.value = 26;
      lfo.connect(lg); lg.connect(o.frequency);
      o.connect(g); g.connect(this.sfxBus!);
      o.start(t + dt); o.stop(t + dt + 0.3);
      lfo.start(t + dt); lfo.stop(t + dt + 0.3);
    }
  }

  miss(): void {
    if (!this.ctx) return;
    const t = this.now();
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(110, t + 0.18);
    this.env(o, 0.12, 0.005, 0.22, t);
    o.start(t); o.stop(t + 0.26);
  }

  roundEnd(): void {
    this.fanfareNotes([392, 523, 659, 784], 0.12, 0.32);
  }

  rankUp(rankIdx: number): void {
    const notes = rankIdx >= 5 ? [392, 523, 659, 784, 1046, 1318] : rankIdx >= 3 ? [392, 523, 659, 784] : [392, 523, 659];
    this.fanfareNotes(notes, 0.11, 0.34);
  }

  private fanfareNotes(notes: number[], step: number, decay: number): void {
    if (!this.ctx) return;
    const t = this.now();
    notes.forEach((f, i) => {
      const o = this.ctx!.createOscillator(); o.type = 'triangle';
      o.frequency.value = f;
      this.env(o, 0.24, 0.006, decay, t + step * i);
      o.start(t + step * i); o.stop(t + step * i + decay + 0.1);
    });
  }

  // ------------------------------------------------------------------ music
  startMusic(mood: Mood, intensity: number): void {
    this.ensure();
    if (!this.ctx || this.musicOn) return;
    this.mood = mood;
    this.musicIntensity = intensity;
    this.musicOn = true;
    this.bpm = mood === 'moon' ? 80 : mood === 'cliffs' ? 104 : 92;
    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.step16 = 0;
    this.chordIdx = 0;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 40);
  }

  setMusicIntensity(i: number): void {
    this.musicIntensity = Math.min(1, Math.max(0, i));
    if (!this.ctx || !this.musicOn) return;
    // subtle bpm ramp with intensity
    const base = this.mood === 'moon' ? 80 : this.mood === 'cliffs' ? 104 : 92;
    this.bpm = base + this.musicIntensity * 26;
  }

  stopMusic(): void {
    this.musicOn = false;
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private chordFor(): number[] {
    // roots in midi around C4 (60). Use one 4-chord loop per mood.
    if (this.mood === 'moor') return [[50, 54, 57], [46, 50, 53], [41, 45, 48], [48, 52, 55]][this.chordIdx % 4]!;
    if (this.mood === 'cliffs') return [[48, 52, 55], [43, 47, 50], [50, 54, 57], [45, 49, 52]][this.chordIdx % 4]!;
    return [[45, 49, 52], [48, 52, 55], [41, 45, 48], [43, 47, 50]][this.chordIdx % 4]!;
  }

  private scheduleMusic(): void {
    if (!this.ctx || !this.musicOn) return;
    const ahead = 0.18;
    const secondsPer16 = 60 / this.bpm / 4;
    while (this.nextNoteTime < this.ctx.currentTime + ahead) {
      this.scheduleStep(this.nextNoteTime, this.step16);
      this.nextNoteTime += secondsPer16;
      this.step16++;
      if (this.step16 % 16 === 0) this.chordIdx = (this.chordIdx + 1) % 4;
    }
  }

  private scheduleStep(t: number, step: number): void {
    if (!this.ctx || !this.musicBus) return;
    const intensity = this.musicIntensity;
    const chord = this.chordFor();
    const stepInBar = step % 16;

    // pad (whole bar) — only on the first 16th of the bar
    if (stepInBar === 0) {
      chord.forEach((midi) => this.padNote(t, midi, (60 / this.bpm) * 4, 0.06 + intensity * 0.03));
    }
    // bass (beats 1 and 3, i.e. 16ths 0 and 8)
    if (stepInBar === 0 || stepInBar === 8) {
      this.bassNote(t, (chord[0] ?? 48) - 12, 0.22 + intensity * 0.06);
    }
    // kick at intensity >= 0.45
    if (intensity >= 0.45 && (stepInBar === 0 || stepInBar === 4 || stepInBar === 8 || stepInBar === 12)) {
      this.kick(t);
    }
    // arp at intensity >= 0.5
    if (intensity >= 0.5 && stepInBar % 2 === 0) {
      const arpNotes = [(chord[0] ?? 48) + 12, (chord[1] ?? 51) + 12, (chord[2] ?? 55) + 12, (chord[0] ?? 48) + 24];
      const n = arpNotes[Math.floor(step / 2) % arpNotes.length]!;
      this.arpNote(t, n, 0.1 + intensity * 0.1);
    }
    // sparkle pad at high intensity
    if (intensity >= 0.85 && stepInBar % 4 === 2) {
      const n = (chord[Math.floor(step / 4) % chord.length] ?? 48) + 24;
      this.arpNote(t, n, 0.07 + intensity * 0.06);
    }
  }

  private midi(n: number): number { return 440 * Math.pow(2, (n - 69) / 12); }

  private padNote(t: number, midi: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.value = this.midi(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    o.connect(f); f.connect(g); g.connect(this.musicBus!);
    o.start(t); o.stop(t + dur + 0.05);
  }

  private bassNote(t: number, midi: number, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.value = this.midi(midi);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(f); f.connect(g); g.connect(this.musicBus!);
    o.start(t); o.stop(t + 0.36);
  }

  private arpNote(t: number, midi: number, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'square';
    o.frequency.value = this.midi(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * 0.5, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g); g.connect(this.musicBus!);
    o.start(t); o.stop(t + 0.12);
  }

  private kick(t: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g); g.connect(this.musicBus!);
    o.start(t); o.stop(t + 0.16);
  }

  // ------------------------------------------------------------------ ambience
  startAmbience(mood: Mood): void {
    this.ensure();
    if (!this.ctx || !this.ambBus) return;
    this.stopAmbience();
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // wind noise
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(2);
    noise.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = mood === 'moon' ? 300 : mood === 'cliffs' ? 620 : 430;
    nf.Q.value = 0.5;
    const ng = ctx.createGain();
    ng.gain.value = 0.0001;
    // LFO on gain
    const lfo = ctx.createOscillator(); lfo.type = 'sine';
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = mood === 'cliffs' ? 0.09 : 0.05;
    lfo.connect(lfoGain); lfoGain.connect(ng.gain);
    noise.connect(nf); nf.connect(ng); ng.connect(this.ambBus);
    noise.start(t); lfo.start(t);
    this.ambSources = [noise, nf, ng, lfo, lfoGain];

    // water gurgle for cliffs/moor
    if (mood !== 'moon') {
      const l = ctx.createOscillator(); l.type = 'sine';
      l.frequency.value = 0.075;
      const lg = ctx.createGain(); lg.gain.value = 0.07;
      const wg = ctx.createGain(); wg.gain.value = mood === 'cliffs' ? 0.12 : 0.05;
      l.connect(lg); lg.connect(wg.gain);
      // lowpassed noise as water
      const wnoise = ctx.createBufferSource();
      wnoise.buffer = this.noiseBuffer(3); wnoise.loop = true;
      const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 380;
      wnoise.connect(wf); wf.connect(wg); wg.connect(this.ambBus);
      wnoise.start(t); l.start(t);
      this.ambSources.push(wg, wf, wnoise, l, lg);
    }

    // moon owl
    if (mood === 'moon') {
      const hoot = () => {
        if (!this.ctx) return;
        const t2 = this.ctx.currentTime;
        const o = this.ctx.createOscillator(); o.type = 'sine';
        o.frequency.value = 380;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t2);
        g.gain.exponentialRampToValueAtTime(0.16, t2 + 0.12);
        g.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.5);
        o.connect(g); g.connect(this.ambBus!);
        o.start(t2); o.stop(t2 + 0.55);
        const o2 = this.ctx.createOscillator(); o2.type = 'sine';
        o2.frequency.value = 340;
        const g2 = this.ctx.createGain();
        g2.gain.setValueAtTime(0.0001, t2 + 0.45);
        g2.gain.exponentialRampToValueAtTime(0.13, t2 + 0.55);
        g2.gain.exponentialRampToValueAtTime(0.0001, t2 + 1.0);
        o2.connect(g2); g2.connect(this.ambBus!);
        o2.start(t2 + 0.45); o2.stop(t2 + 1.05);
      };
      const schedule = () => {
        if (!this.owlTimer && this.mood === 'moon') {
          this.owlTimer = window.setTimeout(() => {
            hoot();
            this.owlTimer = window.setTimeout(schedule, 9000 + Math.random() * 7000);
          }, 2500 + Math.random() * 4000);
        }
      };
      schedule();
    }
  }

  stopAmbience(): void {
    if (this.owlTimer !== null) { clearTimeout(this.owlTimer); this.owlTimer = null; }
    for (const src of this.ambSources) {
      try { (src as OscillatorNode | AudioBufferSourceNode).stop?.(); } catch { /* already stopped */ }
      try { src.disconnect(); } catch { /* */ }
    }
    this.ambSources = [];
  }

  /** Called when the game pauses (stop music scheduling but keep bus). */
  pause(): void { this.stopMusic(); }
  /** resume music at its last mood/intensity — caller must re-start with intensity. */
  resume(mood: Mood, intensity: number): void {
    this.stopAmbience();
    this.startAmbience(mood);
    this.startMusic(mood, intensity);
  }

  dispose(): void {
    this.stopMusic();
    this.stopAmbience();
    if (this.ctx) { void this.ctx.close(); this.ctx = null; }
  }

  destroy(): void { this.dispose(); }
}
