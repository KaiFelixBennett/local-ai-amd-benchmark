/**
 * SFX definitions: the SfxName union, per-sound synthesis functions and the
 * dispatch table used by AudioManager. Every sound is synthesized on the fly
 * with ±5% random pitch/timing jitter so repeats don't fatigue.
 */

import { jitter, playBell, playNoise, playTone, rand, type Synth } from './synth';

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

/** Every sound effect the game can request. */
export type SfxName =
  | 'shot1'
  | 'shot2'
  | 'shot3'
  | 'reload_start'
  | 'reload_end'
  | 'empty_click'
  | 'hit_normal'
  | 'hit_rare'
  | 'hit_armor'
  | 'hit_decoy'
  | 'perfect'
  | 'combo_up'
  | 'milestone'
  | 'boss_roar'
  | 'boss_hit'
  | 'boss_down'
  | 'chain_clank'
  | 'chain_bell'
  | 'chain_wood'
  | 'chain_puff'
  | 'chain_rustle'
  | 'chain_shimmer'
  | 'chain_splat'
  | 'menu_move'
  | 'menu_select'
  | 'menu_back'
  | 'thunder'
  | 'splash'
  | 'pop'
  | 'time_rift'
  | 'fanfare'
  | 'secret'
  | 'balloon'
  | 'frog'
  | 'tick'
  | 'level_up'
  | 'achievement'
  | 'startle'
  | 'flush'
  | 'count';

/** Per-play options for `playSfx`. */
export interface SfxOptions {
  /** Volume multiplier 0..1 (default 1). */
  volume?: number;
  /** Playback-rate / pitch multiplier (default 1). */
  rate?: number;
  /** Stereo pan -1..1 (default 0). */
  pan?: number;
}

// ---------------------------------------------------------------------------
// Voice priority
// ---------------------------------------------------------------------------

/**
 * Gameplay-critical sounds (shots, hits, boss, weapon). These may push
 * slightly over the voice cap; everything else is dropped when full.
 */
export const CRITICAL_SFX: ReadonlySet<SfxName> = new Set<SfxName>([
  'shot1',
  'shot2',
  'shot3',
  'reload_start',
  'reload_end',
  'empty_click',
  'hit_normal',
  'hit_rare',
  'hit_armor',
  'hit_decoy',
  'perfect',
  'combo_up',
  'milestone',
  'boss_roar',
  'boss_hit',
  'boss_down',
]);

/** Menu/UI sounds — dropped first when the voice cap is nearly full. */
export const UI_SFX: ReadonlySet<SfxName> = new Set<SfxName>([
  'menu_move',
  'menu_select',
  'menu_back',
  'count',
  'tick',
  'level_up',
  'achievement',
  'secret',
  'fanfare',
]);

// ---------------------------------------------------------------------------
// Weapons
// ---------------------------------------------------------------------------

function playShot(s: Synth, variant: 1 | 2 | 3): void {
  const t = s.t;
  const body = variant === 2 ? 0.16 : variant === 3 ? 0.3 : 0.22;
  const lp = variant === 2 ? 3400 : variant === 3 ? 2000 : 2700;
  // Main blast: noise through a downward-sweeping lowpass.
  playNoise(s, {
    when: t,
    dur: body,
    peak: 0.85,
    kind: 'white',
    attack: 0.002,
    filter: { type: 'lowpass', freq: jitter(lp), freqTo: 240, q: 0.8 },
  });
  // Low sine thump.
  playTone(s, {
    type: 'sine',
    freq: jitter(variant === 3 ? 100 : 130),
    freqTo: 42,
    glide: 0.09,
    when: t,
    dur: variant === 3 ? 0.22 : 0.16,
    peak: 0.8,
    attack: 0.002,
  });
  // Short crack tail.
  playNoise(s, {
    when: t + 0.01,
    dur: 0.05,
    peak: 0.3,
    kind: 'white',
    attack: 0.001,
    filter: { type: 'highpass', freq: 2500 },
  });
}

function reloadStart(s: Synth): void {
  const t = s.t;
  // Mechanical shell-out click.
  playNoise(s, { when: t, dur: 0.04, peak: 0.4, filter: { type: 'bandpass', freq: 2600, q: 6 } });
  playTone(s, {
    type: 'triangle',
    freq: 1900,
    freqTo: 1200,
    glide: 0.03,
    when: t,
    dur: 0.05,
    peak: 0.2,
  });
  // Pump: two mechanical slides.
  playNoise(s, {
    when: t + 0.16,
    dur: 0.09,
    peak: 0.35,
    filter: { type: 'bandpass', freq: 1400, q: 2 },
  });
  playNoise(s, {
    when: t + 0.3,
    dur: 0.08,
    peak: 0.4,
    filter: { type: 'bandpass', freq: 1800, q: 3 },
  });
  playTone(s, {
    type: 'square',
    freq: 320,
    freqTo: 210,
    glide: 0.05,
    when: t + 0.3,
    dur: 0.06,
    peak: 0.12,
    filter: { type: 'lowpass', freq: 900 },
  });
}

function reloadEnd(s: Synth): void {
  const t = s.t;
  // Shell slam.
  playTone(s, { type: 'sine', freq: 240, freqTo: 90, glide: 0.06, when: t, dur: 0.1, peak: 0.5 });
  playNoise(s, { when: t, dur: 0.06, peak: 0.4, filter: { type: 'bandpass', freq: 1200, q: 4 } });
  // Bolt click.
  playNoise(s, {
    when: t + 0.14,
    dur: 0.05,
    peak: 0.5,
    filter: { type: 'bandpass', freq: 3000, q: 8 },
  });
  playTone(s, {
    type: 'square',
    freq: 500,
    freqTo: 260,
    glide: 0.03,
    when: t + 0.14,
    dur: 0.05,
    peak: 0.15,
    filter: { type: 'lowpass', freq: 2000 },
  });
}

function emptyClick(s: Synth): void {
  // Tiny dry high click.
  playNoise(s, {
    when: s.t,
    dur: 0.025,
    peak: 0.3,
    attack: 0.001,
    filter: { type: 'highpass', freq: 4500 },
  });
}

// ---------------------------------------------------------------------------
// Target hits
// ---------------------------------------------------------------------------

function hitNormal(s: Synth): void {
  const t = s.t;
  // Soft thud.
  playTone(s, {
    type: 'sine',
    freq: jitter(180),
    freqTo: 80,
    glide: 0.08,
    when: t,
    dur: 0.14,
    peak: 0.55,
  });
  // Feather flutter.
  playNoise(s, {
    when: t + 0.02,
    dur: 0.16,
    peak: 0.3,
    attack: 0.01,
    filter: { type: 'bandpass', freq: jitter(1300), q: 1.2 },
  });
}

function hitRare(s: Synth): void {
  // Bright bell chime.
  const t = s.t;
  playBell(s, jitter(1180), t, 0.5, 0.4, [1, 2.0, 2.98]);
  playNoise(s, { when: t, dur: 0.05, peak: 0.12, filter: { type: 'highpass', freq: 5000 } });
}

function hitArmor(s: Synth): void {
  const t = s.t;
  // High-Q bandpass noise ping + ringing partials.
  playNoise(s, {
    when: t,
    dur: 0.09,
    peak: 0.5,
    filter: { type: 'bandpass', freq: jitter(2600), q: 28 },
  });
  playTone(s, { type: 'sine', freq: jitter(3100), when: t, dur: 0.25, peak: 0.25, attack: 0.002 });
  playTone(s, { type: 'sine', freq: jitter(1570), when: t, dur: 0.18, peak: 0.15 });
}

function hitDecoy(s: Synth): void {
  const t = s.t;
  const lp = { type: 'lowpass' as const, freq: 1600 };
  // Comedic descending "waa-waa": two detuned saws sliding down, twice.
  for (const det of [-8, 8]) {
    playTone(s, {
      type: 'sawtooth',
      freq: 392,
      freqTo: 311,
      glide: 0.18,
      when: t,
      dur: 0.2,
      peak: 0.16,
      detune: det,
      filter: lp,
    });
    playTone(s, {
      type: 'sawtooth',
      freq: 311,
      freqTo: 233,
      glide: 0.3,
      when: t + 0.22,
      dur: 0.34,
      peak: 0.16,
      detune: det,
      filter: lp,
    });
  }
}

function perfect(s: Synth): void {
  const t = s.t;
  // Shimmering bell arpeggio: A5 - C#6 - E6.
  const notes = [880, 1108.73, 1318.51];
  notes.forEach((f, i) => {
    const when = t + i * 0.07;
    playTone(s, { type: 'sine', freq: f, when, dur: 0.6 - i * 0.08, peak: 0.3, attack: 0.004 });
    playTone(s, { type: 'triangle', freq: f * 2, when, dur: 0.3, peak: 0.1 });
  });
}

function comboUp(s: Synth): void {
  // Rising blip; the caller passes `rate` for combo height.
  playTone(s, {
    type: 'triangle',
    freq: 620,
    freqTo: 1240,
    glide: 0.09,
    when: s.t,
    dur: 0.12,
    peak: 0.35,
  });
  playTone(s, {
    type: 'square',
    freq: 620,
    freqTo: 1240,
    glide: 0.09,
    when: s.t,
    dur: 0.1,
    peak: 0.08,
    filter: { type: 'lowpass', freq: 2400 },
  });
}

function milestone(s: Synth): void {
  const t = s.t;
  // Short brass-like fanfare flourish: C major sawtooth chord, doubled.
  const chord = [261.63, 329.63, 392.0];
  for (const f of chord) {
    playTone(s, {
      type: 'sawtooth',
      freq: f,
      when: t,
      dur: 0.45,
      peak: 0.12,
      attack: 0.02,
      filter: { type: 'lowpass', freq: 2200 },
    });
    playTone(s, {
      type: 'sawtooth',
      freq: f,
      when: t,
      dur: 0.45,
      peak: 0.1,
      attack: 0.02,
      detune: 7,
      filter: { type: 'lowpass', freq: 2200 },
    });
  }
}

// ---------------------------------------------------------------------------
// Boss
// ---------------------------------------------------------------------------

function bossRoar(s: Synth): void {
  const t = s.t;
  const dur = 1.2;
  // Layered low growl: detuned saws + noise through a lowpass, slow attack.
  for (const f of [62, 66, 58]) {
    playTone(s, {
      type: 'sawtooth',
      freq: jitter(f, 0.08),
      when: t,
      dur,
      peak: 0.22,
      attack: 0.25,
      filter: { type: 'lowpass', freq: 320, q: 2 },
    });
  }
  playNoise(s, {
    when: t,
    dur,
    peak: 0.3,
    kind: 'brown',
    attack: 0.3,
    filter: { type: 'lowpass', freq: 260 },
  });
}

function bossHit(s: Synth): void {
  const t = s.t;
  // Heavier thud + metal.
  playTone(s, { type: 'sine', freq: 95, freqTo: 38, glide: 0.12, when: t, dur: 0.3, peak: 0.9 });
  playNoise(s, {
    when: t,
    dur: 0.15,
    peak: 0.5,
    filter: { type: 'lowpass', freq: 900, freqTo: 200 },
  });
  playNoise(s, {
    when: t,
    dur: 0.1,
    peak: 0.35,
    filter: { type: 'bandpass', freq: jitter(2200), q: 20 },
  });
}

function bossDown(s: Synth): void {
  const t = s.t;
  // Big impact.
  playTone(s, { type: 'sine', freq: 120, freqTo: 30, glide: 0.2, when: t, dur: 0.5, peak: 1.0 });
  playNoise(s, {
    when: t,
    dur: 0.4,
    peak: 0.7,
    filter: { type: 'lowpass', freq: 1600, freqTo: 150 },
  });
  // Long descending slide.
  playTone(s, {
    type: 'sawtooth',
    freq: 320,
    freqTo: 40,
    glide: 1.4,
    when: t + 0.05,
    dur: 1.5,
    peak: 0.25,
    attack: 0.05,
    filter: { type: 'lowpass', freq: 1200, freqTo: 200 },
  });
  // Dust noise tail.
  playNoise(s, {
    when: t + 0.3,
    dur: 1.6,
    peak: 0.25,
    kind: 'brown',
    attack: 0.25,
    filter: { type: 'lowpass', freq: 500 },
  });
}

// ---------------------------------------------------------------------------
// Chain-reaction props
// ---------------------------------------------------------------------------

function chainClank(s: Synth): void {
  const t = s.t;
  // Metal clank: high-Q noise + ringing partials.
  playNoise(s, {
    when: t,
    dur: 0.08,
    peak: 0.5,
    filter: { type: 'bandpass', freq: jitter(1800), q: 12 },
  });
  playTone(s, { type: 'sine', freq: jitter(920), when: t, dur: 0.22, peak: 0.2, attack: 0.002 });
  playTone(s, { type: 'sine', freq: jitter(1380), when: t + 0.01, dur: 0.16, peak: 0.12 });
}

function chainBell(s: Synth): void {
  // Church bell: hum + inharmonic strike partials.
  playBell(s, jitter(196, 0.03), s.t, 1.6, 0.35, [0.5, 1, 1.19, 1.56, 2, 2.66]);
}

function chainWood(s: Synth): void {
  const t = s.t;
  // Hollow knock.
  playTone(s, {
    type: 'sine',
    freq: jitter(230),
    freqTo: 170,
    glide: 0.05,
    when: t,
    dur: 0.09,
    peak: 0.5,
  });
  playNoise(s, { when: t, dur: 0.05, peak: 0.3, filter: { type: 'bandpass', freq: 480, q: 4 } });
}

function chainPuff(s: Synth): void {
  // Air puff.
  playNoise(s, {
    when: s.t,
    dur: 0.22,
    peak: 0.3,
    kind: 'white',
    attack: 0.03,
    filter: { type: 'lowpass', freq: 900, freqTo: 400 },
  });
}

function chainRustle(s: Synth): void {
  // Leafy noise rustle: a few short bandpass bursts.
  const t = s.t;
  for (let i = 0; i < 4; i += 1) {
    playNoise(s, {
      when: t + i * rand(0.03, 0.06),
      dur: rand(0.03, 0.07),
      peak: rand(0.12, 0.25),
      filter: { type: 'bandpass', freq: rand(2200, 5200), q: 0.8 },
    });
  }
}

function chainShimmer(s: Synth): void {
  const t = s.t;
  // High sparkle gliss.
  playTone(s, {
    type: 'sine',
    freq: 1800,
    freqTo: 5600,
    glide: 0.25,
    when: t,
    dur: 0.3,
    peak: 0.2,
    attack: 0.01,
  });
  playTone(s, {
    type: 'sine',
    freq: 2700,
    freqTo: 8400,
    glide: 0.25,
    when: t + 0.03,
    dur: 0.25,
    peak: 0.1,
  });
  playBell(s, 3200, t + 0.2, 0.4, 0.12, [1, 1.5]);
}

function chainSplat(s: Synth): void {
  const t = s.t;
  // Wet splat: lowpass noise burst + pitch-dropping thump + droplets.
  playNoise(s, {
    when: t,
    dur: 0.18,
    peak: 0.55,
    attack: 0.003,
    filter: { type: 'lowpass', freq: 700, freqTo: 250 },
  });
  playTone(s, { type: 'sine', freq: 280, freqTo: 70, glide: 0.12, when: t, dur: 0.16, peak: 0.4 });
  for (let i = 0; i < 3; i += 1) {
    playTone(s, {
      type: 'sine',
      freq: rand(500, 900),
      freqTo: rand(200, 350),
      glide: 0.05,
      when: t + 0.06 + i * 0.045,
      dur: 0.06,
      peak: 0.1,
    });
  }
}

// ---------------------------------------------------------------------------
// Menu / UI
// ---------------------------------------------------------------------------

function menuMove(s: Synth): void {
  // Soft tick.
  playTone(s, { type: 'triangle', freq: 880, when: s.t, dur: 0.04, peak: 0.15 });
}

function menuSelect(s: Synth): void {
  // Warm confirm blip.
  const t = s.t;
  playTone(s, { type: 'triangle', freq: 523.25, when: t, dur: 0.09, peak: 0.25 });
  playTone(s, { type: 'triangle', freq: 783.99, when: t + 0.08, dur: 0.14, peak: 0.25 });
}

function menuBack(s: Synth): void {
  // Lower blip.
  const t = s.t;
  playTone(s, { type: 'triangle', freq: 392, when: t, dur: 0.09, peak: 0.22 });
  playTone(s, { type: 'triangle', freq: 293.66, when: t + 0.08, dur: 0.14, peak: 0.22 });
}

// ---------------------------------------------------------------------------
// World / events
// ---------------------------------------------------------------------------

function thunder(s: Synth): void {
  const t = s.t;
  // Sharp crack transient.
  playNoise(s, {
    when: t,
    dur: 0.12,
    peak: 0.8,
    attack: 0.002,
    filter: { type: 'highpass', freq: 800 },
  });
  // Long filtered rumble (2-4 s).
  const dur = rand(2, 4);
  playNoise(s, {
    when: t + 0.05,
    dur,
    peak: 0.6,
    kind: 'brown',
    attack: 0.15,
    filter: { type: 'lowpass', freq: 220, q: 1 },
  });
  // Swelling mid band.
  playNoise(s, {
    when: t + 0.2,
    dur: dur * 0.6,
    peak: 0.25,
    attack: dur * 0.2,
    filter: { type: 'lowpass', freq: 500 },
  });
}

function splash(s: Synth): void {
  const t = s.t;
  // Water burst: bandpass noise sweep.
  playNoise(s, {
    when: t,
    dur: 0.3,
    peak: 0.5,
    attack: 0.005,
    filter: { type: 'bandpass', freq: 1600, freqTo: 400, q: 0.7 },
  });
  // A few droplets.
  for (let i = 0; i < 4; i += 1) {
    playTone(s, {
      type: 'sine',
      freq: rand(600, 1400),
      freqTo: rand(250, 500),
      glide: 0.06,
      when: t + 0.05 + i * rand(0.03, 0.07),
      dur: 0.07,
      peak: 0.1,
    });
  }
}

function pop(s: Synth): void {
  const t = s.t;
  // Balloon pop: short click + rising blip.
  playNoise(s, {
    when: t,
    dur: 0.02,
    peak: 0.7,
    attack: 0.001,
    filter: { type: 'bandpass', freq: 2000, q: 1 },
  });
  playTone(s, {
    type: 'sine',
    freq: 380,
    freqTo: 950,
    glide: 0.07,
    when: t,
    dur: 0.09,
    peak: 0.35,
  });
}

function timeRift(s: Synth): void {
  const t = s.t;
  const dur = 1.6;
  // Dreamy detuned pad sweep with a reverse feel (slow attack, quick release).
  for (const det of [-14, 0, 12]) {
    playTone(s, {
      type: 'sawtooth',
      freq: 220,
      freqTo: 660,
      glide: dur * 0.7,
      when: t,
      dur,
      peak: 0.09,
      attack: dur * 0.75,
      detune: det,
      filter: { type: 'lowpass', freq: 400, freqTo: 3200 },
    });
  }
  // Shimmer fading in late.
  playTone(s, {
    type: 'sine',
    freq: 1760,
    when: t + dur * 0.5,
    dur: dur * 0.5,
    peak: 0.08,
    attack: dur * 0.4,
  });
}

function fanfare(s: Synth): void {
  const t = s.t;
  // Victory chord sequence (~1.5 s): C - D - C (high, sustained).
  const seq = [
    { chord: [261.63, 329.63, 392.0], at: 0, dur: 0.22, peak: 0.14 },
    { chord: [293.66, 369.99, 440.0], at: 0.24, dur: 0.22, peak: 0.14 },
    { chord: [523.25, 659.25, 784.0], at: 0.5, dur: 0.95, peak: 0.16 },
  ];
  for (const step of seq) {
    for (const f of step.chord) {
      playTone(s, {
        type: 'sawtooth',
        freq: f,
        when: t + step.at,
        dur: step.dur,
        peak: step.peak,
        attack: 0.015,
        filter: { type: 'lowpass', freq: 2600 },
      });
      playTone(s, {
        type: 'sawtooth',
        freq: f,
        when: t + step.at,
        dur: step.dur,
        peak: step.peak * 0.7,
        attack: 0.015,
        detune: 8,
        filter: { type: 'lowpass', freq: 2600 },
      });
    }
  }
}

function secret(s: Synth): void {
  const t = s.t;
  // Mysterious sparse chime.
  const notes = [1046.5, 1567.98, 2093.0];
  let at = 0;
  for (const f of notes) {
    playTone(s, { type: 'sine', freq: f, when: t + at, dur: 1.2, peak: 0.14, attack: 0.01 });
    playTone(s, { type: 'sine', freq: f * 2.76, when: t + at, dur: 0.5, peak: 0.04 });
    at += rand(0.18, 0.35);
  }
}

function balloon(s: Synth): void {
  const t = s.t;
  // Cheerful pop + rise.
  pop(s);
  playTone(s, { type: 'triangle', freq: 659.25, when: t + 0.06, dur: 0.09, peak: 0.2 });
  playTone(s, { type: 'triangle', freq: 987.77, when: t + 0.15, dur: 0.14, peak: 0.2 });
}

function frog(s: Synth): void {
  const t = s.t;
  // Ribbit: 2-3 short low blips.
  const blips = 2 + Math.floor(Math.random() * 2);
  let at = 0;
  for (let i = 0; i < blips; i += 1) {
    const dur = i === 0 ? 0.12 : 0.07;
    playTone(s, {
      type: 'square',
      freq: jitter(120, 0.1),
      when: t + at,
      dur,
      peak: 0.3,
      attack: 0.008,
      filter: { type: 'lowpass', freq: 500 },
    });
    at += dur + rand(0.02, 0.05);
  }
}

function tick(s: Synth): void {
  // Very short click.
  playNoise(s, {
    when: s.t,
    dur: 0.012,
    peak: 0.2,
    attack: 0.001,
    filter: { type: 'highpass', freq: 3000 },
  });
}

function levelUp(s: Synth): void {
  const t = s.t;
  // Rising major arpeggio: C - E - G - C.
  const notes = [261.63, 329.63, 392.0, 523.25];
  notes.forEach((f, i) => {
    playTone(s, {
      type: 'triangle',
      freq: f,
      when: t + i * 0.09,
      dur: i === 3 ? 0.5 : 0.14,
      peak: 0.25,
    });
    playTone(s, { type: 'sine', freq: f * 2, when: t + i * 0.09, dur: 0.1, peak: 0.08 });
  });
}

function achievement(s: Synth): void {
  const t = s.t;
  // Coin-like two-note chime: B5 -> E6.
  playTone(s, {
    type: 'square',
    freq: 987.77,
    when: t,
    dur: 0.09,
    peak: 0.14,
    filter: { type: 'lowpass', freq: 4000 },
  });
  playTone(s, {
    type: 'square',
    freq: 1318.51,
    when: t + 0.09,
    dur: 0.35,
    peak: 0.14,
    filter: { type: 'lowpass', freq: 4000 },
  });
}

function startle(s: Synth): void {
  const t = s.t;
  // Sharp squawk.
  playTone(s, {
    type: 'sawtooth',
    freq: 1300,
    freqTo: 320,
    glide: 0.16,
    when: t,
    dur: 0.2,
    peak: 0.3,
    filter: { type: 'bandpass', freq: 1400, q: 2 },
  });
  playNoise(s, { when: t, dur: 0.12, peak: 0.2, filter: { type: 'bandpass', freq: 2400, q: 3 } });
}

function flush(s: Synth): void {
  const t = s.t;
  // Bushy rustle whoosh.
  playNoise(s, {
    when: t,
    dur: 0.6,
    peak: 0.4,
    attack: 0.08,
    filter: { type: 'bandpass', freq: 600, freqTo: 2600, q: 0.9 },
  });
  playNoise(s, {
    when: t + 0.15,
    dur: 0.4,
    peak: 0.2,
    filter: { type: 'bandpass', freq: 3200, q: 0.8 },
  });
}

function count(s: Synth): void {
  // Ultra-short quiet tick for results count-up.
  playTone(s, { type: 'sine', freq: 1500, when: s.t, dur: 0.02, peak: 0.08 });
}

// ---------------------------------------------------------------------------
// Dispatch table
// ---------------------------------------------------------------------------

export const SYNTHS: Readonly<Record<SfxName, (s: Synth) => void>> = {
  shot1: (s) => playShot(s, 1),
  shot2: (s) => playShot(s, 2),
  shot3: (s) => playShot(s, 3),
  reload_start: reloadStart,
  reload_end: reloadEnd,
  empty_click: emptyClick,
  hit_normal: hitNormal,
  hit_rare: hitRare,
  hit_armor: hitArmor,
  hit_decoy: hitDecoy,
  perfect,
  combo_up: comboUp,
  milestone,
  boss_roar: bossRoar,
  boss_hit: bossHit,
  boss_down: bossDown,
  chain_clank: chainClank,
  chain_bell: chainBell,
  chain_wood: chainWood,
  chain_puff: chainPuff,
  chain_rustle: chainRustle,
  chain_shimmer: chainShimmer,
  chain_splat: chainSplat,
  menu_move: menuMove,
  menu_select: menuSelect,
  menu_back: menuBack,
  thunder,
  splash,
  pop,
  time_rift: timeRift,
  fanfare,
  secret,
  balloon,
  frog,
  tick,
  level_up: levelUp,
  achievement,
  startle,
  flush,
  count,
};
