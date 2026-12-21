/** Offline numeric audio check: renders every sound and reports peak / RMS / NaN / duration. */
import { SFX_IDS, VOICE_IDS } from '../../src/audio/ids';
import type { MusicTrackId, VoiceMood } from '../../src/audio/ids';
import type { SceneId } from '../../src/audio/ambience/scenes';
import { STING_IDS } from '../../src/audio/music/stings';
import { MUSIC_TRACKS } from '../../src/audio/music/songs';
import {
  renderAmbience,
  renderMusic,
  renderSfx,
  renderSting,
  renderVoice,
  songNotationErrors,
} from '../../src/audio/offline';

export interface Analysis {
  readonly name: string;
  readonly duration: number;
  readonly peak: number;
  readonly rms: number;
  readonly nan: boolean;
  readonly flags: readonly string[];
}

export interface CheckSummary {
  readonly results: readonly Analysis[];
  readonly flagged: readonly Analysis[];
  readonly notationErrors: readonly string[];
  readonly errors: readonly string[];
  readonly seconds: number;
}

export function analyse(name: string, buf: AudioBuffer, silenceThreshold = 0.01): Analysis {
  let peak = 0;
  let nan = false;
  let last = 0;
  const sr = buf.sampleRate;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const v = d[i] as number;
      if (Number.isNaN(v)) {
        nan = true;
        continue;
      }
      const a = Math.abs(v);
      if (a > peak) peak = a;
      if (a > 0.001 && i > last) last = i;
    }
  }
  let sum = 0;
  let n = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i <= last; i++) {
      const v = d[i] as number;
      if (!Number.isNaN(v)) sum += v * v;
      n++;
    }
  }
  const rms = n > 0 ? Math.sqrt(sum / n) : 0;
  const flags: string[] = [];
  if (nan) flags.push('NAN');
  if (peak > 0.99) flags.push('CLIP');
  if (peak < silenceThreshold) flags.push('SILENT');
  return { name, duration: (last + 1) / sr, peak, rms, nan, flags };
}

const fmt = (a: Analysis): string =>
  `${a.name.padEnd(34)} dur ${a.duration.toFixed(2).padStart(5)}s  peak ${a.peak.toFixed(3)}  rms ${a.rms.toFixed(4)}  ${a.flags.join(' ')}`;

export async function runOfflineCheck(log: (line: string) => void): Promise<CheckSummary> {
  const started = performance.now();
  const results: Analysis[] = [];
  const errors: string[] = [];
  const run = async (name: string, render: () => Promise<AudioBuffer>, silence?: number): Promise<void> => {
    try {
      const a = analyse(name, await render(), silence);
      results.push(a);
      log(fmt(a));
    } catch (err) {
      const msg = `${name}: ${err instanceof Error ? err.message : String(err)}`;
      errors.push(msg);
      log(`ERROR ${msg}`);
    }
  };

  log('--- sfx ---');
  for (const id of SFX_IDS) {
    const variants = id === 'shot' ? [0, 1, 2] : [0];
    for (const v of variants)
      await run(`sfx:${id}${variants.length > 1 ? `#${v}` : ''}`, () => renderSfx(id, v));
  }

  log('--- voices ---');
  const moods: readonly VoiceMood[] = ['call', 'hit', 'panic', 'taunt'];
  for (const voice of VOICE_IDS)
    for (const mood of moods) await run(`voice:${voice}.${mood}`, () => renderVoice(voice, mood));

  log('--- music (8 bars) ---');
  const notationErrors: string[] = [];
  for (const track of MUSIC_TRACKS as readonly MusicTrackId[]) {
    notationErrors.push(...songNotationErrors(track));
    for (const intensity of [0, 1])
      await run(`music:${track}@${intensity}`, () => renderMusic(track, intensity, 8));
  }
  await run('music:nebelmoor@1+finale', () => renderMusic('nebelmoor', 1, 8, true));
  if (notationErrors.length > 0) log(`NOTATION ERRORS:\n${notationErrors.join('\n')}`);

  log('--- stings ---');
  for (const id of STING_IDS) await run(`sting:${id}`, () => renderSting(id));

  log('--- ambience (12 s) ---');
  const scenes: readonly SceneId[] = ['menu', 'nebelmoor', 'sturmklippen', 'mondbruch'];
  for (const scene of scenes) await run(`amb:${scene}`, () => renderAmbience(scene, {}), 0.005);
  await run(
    'amb:nebelmoor+allWeather',
    () => renderAmbience('nebelmoor', { wind: 1, rain: 1, storm: 1, frogs: 1, night: 1, waves: 1 }),
    0.005,
  );

  const flagged = results.filter((r) => r.flags.length > 0);
  const summary: CheckSummary = {
    results,
    flagged,
    notationErrors,
    errors,
    seconds: (performance.now() - started) / 1000,
  };
  log(
    `--- done in ${summary.seconds.toFixed(1)} s: ${results.length} renders, ${flagged.length} flagged, ${errors.length} errors ---`,
  );
  for (const f of flagged) log(`FLAGGED ${fmt(f)}`);
  return summary;
}
