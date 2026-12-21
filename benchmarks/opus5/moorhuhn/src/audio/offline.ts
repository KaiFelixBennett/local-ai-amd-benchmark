/**
 * Offline rendering helpers (OfflineAudioContext) for automated checks and tests.
 * Renders use the same recipes/instruments as the real-time engine, without the
 * master compressor/limiter so clipping in a recipe is visible.
 */
import type { MusicStingId, MusicTrackId, SfxId, VoiceId, VoiceMood, WeatherMix } from './ids';
import { AmbienceEngine } from './ambience/AmbienceEngine';
import type { SceneId } from './ambience/scenes';
import { getNoiseBank, makeImpulse } from './core/resources';
import type { SynthEnv } from './core/synth';
import { Synth } from './core/synth';
import { TrackPlayer } from './music/player';
import { getSampleBank } from './music/samples';
import { barSeconds, getSong } from './music/songs';
import { playSting } from './music/stings';
import type { SfxRecipe } from './sfx';
import { SFX_RECIPES, SFX_TRIM, voiceRecipe } from './sfx';

const SR = 44100;

function offlineEnv(ctx: OfflineAudioContext): SynthEnv {
  const reverb = (kind: 'slap' | 'hall'): GainNode => {
    const send = ctx.createGain();
    const conv = ctx.createConvolver();
    conv.buffer = makeImpulse(ctx, kind);
    send.connect(conv);
    conv.connect(ctx.destination);
    return send;
  };
  return { ctx, noise: getNoiseBank(ctx), slap: reverb('slap'), hall: reverb('hall') };
}

async function renderRecipe(
  recipe: SfxRecipe,
  seconds: number,
  variant: number,
  gain = 1,
): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * seconds), SR);
  const s = new Synth(offlineEnv(ctx), ctx.destination, { t0: 0.01, variant, gain });
  recipe(s);
  s.finish();
  return ctx.startRendering();
}

/** Renders an sfx at its in-game loudness trim (volume 1, pitch 1). */
export function renderSfx(id: SfxId, variant = 0, seconds = 7): Promise<AudioBuffer> {
  return renderRecipe(SFX_RECIPES[id], seconds, variant, SFX_TRIM[id] ?? 1);
}

export function renderVoice(voice: VoiceId, mood: VoiceMood, seconds = 3): Promise<AudioBuffer> {
  return renderRecipe(voiceRecipe(voice, mood), seconds, 0);
}

export async function renderMusic(
  track: MusicTrackId,
  intensity: number,
  bars = 8,
  finale = false,
): Promise<AudioBuffer> {
  const song = getSong(track);
  const tempo = finale ? 1.08 : 1;
  const length = bars * barSeconds(track, tempo);
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * (length + 2)), SR);
  const player = new TrackPlayer(track, ctx, ctx.destination, song, getSampleBank(ctx), 0.05);
  player.schedule(0.05 + length - 0.001, { intensity, tempo, pitch: 1, finale });
  return ctx.startRendering();
}

export async function renderSting(id: MusicStingId): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, SR * 4, SR);
  playSting({ ctx, bank: getSampleBank(ctx), pitch: 1 }, ctx.destination, id, 0.05);
  return ctx.startRendering();
}

export async function renderAmbience(
  scene: SceneId,
  weather: Partial<WeatherMix>,
  seconds = 12,
): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * seconds), SR);
  const env = offlineEnv(ctx);
  const amb = new AmbienceEngine(ctx, ctx.destination, env);
  amb.setScene(scene, 0.5);
  amb.setWeather(weather);
  for (let t = 0; t < seconds; t += 0.1) amb.update(t);
  return ctx.startRendering();
}

export function songNotationErrors(track: MusicTrackId): readonly string[] {
  return getSong(track).errors;
}
