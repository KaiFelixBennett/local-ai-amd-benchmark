/**
 * Audio lab: manual audition UI, stress test, `?check=1` offline numeric check and
 * `?smoke=1` real-time smoke test (click the overlay to start).
 */
import { AudioEngine } from '../../src/audio/AudioEngine';
import { SFX_IDS, VOICE_IDS } from '../../src/audio/ids';
import type { MusicTrackId, SfxId, VoiceMood, WeatherMix } from '../../src/audio/ids';
import { nodeGroupStats } from '../../src/audio/core/tracker';
import { STING_IDS } from '../../src/audio/music/stings';
import { MUSIC_TRACKS } from '../../src/audio/music/songs';
import type { CheckSummary } from './check';
import { runOfflineCheck } from './check';

declare global {
  interface Window {
    __audiolab?: { done: boolean; check?: CheckSummary; stress?: StressResult; smoke?: SmokeResult };
  }
}

interface StressResult {
  fired: number;
  maxVoices: number;
  voicesAfter: number;
  liveGroupsAfter: number;
}

interface SmokeResult {
  state: string;
  ready: boolean;
  stress: StressResult;
  finalVoices: number;
  finalLiveGroups: number;
}

const engine = new AudioEngine();
const app = document.getElementById('app') as HTMLDivElement;
const logEl = document.getElementById('log') as HTMLDivElement;
const statusEl = document.getElementById('status') as HTMLDivElement;
window.__audiolab = { done: false };

function log(line: string): void {
  console.info(line);
  logEl.textContent += `${line}\n`;
  logEl.scrollTop = logEl.scrollHeight;
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function section(title: string): HTMLDivElement {
  const h = document.createElement('h2');
  h.textContent = title;
  const row = document.createElement('div');
  row.className = 'row';
  app.append(h, row);
  return row;
}

function button(parent: HTMLElement, label: string, action: () => void): void {
  const b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', () => {
    void engine.unlock().then(action);
  });
  parent.append(b);
}

function slider(
  parent: HTMLElement,
  label: string,
  value: number,
  onInput: (v: number) => void,
  min = 0,
  max = 1,
  step = 0.01,
): void {
  const l = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  const out = document.createElement('span');
  out.textContent = String(value);
  input.addEventListener('input', () => {
    out.textContent = input.value;
    onInput(Number(input.value));
  });
  l.append(`${label} `, input, out);
  parent.append(l);
}

function checkbox(parent: HTMLElement, label: string, onChange: (on: boolean) => void): void {
  const l = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.addEventListener('change', () => onChange(input.checked));
  l.append(input, label);
  parent.append(l);
}

async function stressTest(): Promise<StressResult> {
  await engine.unlock();
  log('stress: firing 200 random sfx over 5 s');
  let maxVoices = 0;
  for (let i = 0; i < 200; i++) {
    const id = SFX_IDS[Math.floor(Math.random() * SFX_IDS.length)] as SfxId;
    engine.play(id, { pan: Math.random() * 2 - 1, variant: i % 3, pitch: 0.8 + Math.random() * 0.4 });
    maxVoices = Math.max(maxVoices, engine.activeVoices);
    if (i % 20 === 0)
      log(`stress: ${i} fired, activeVoices=${engine.activeVoices}, liveGroups=${nodeGroupStats().live}`);
    await sleep(25);
  }
  log(`stress: all fired, activeVoices=${engine.activeVoices}; waiting for tails…`);
  for (let i = 0; i < 16; i++) {
    await sleep(500);
    if (i % 4 === 3)
      log(
        `stress: +${(i + 1) / 2} s activeVoices=${engine.activeVoices}, liveGroups=${nodeGroupStats().live}`,
      );
  }
  const result: StressResult = {
    fired: 200,
    maxVoices,
    voicesAfter: engine.activeVoices,
    liveGroupsAfter: nodeGroupStats().live,
  };
  log(`stress result ${JSON.stringify(result)}`);
  return result;
}

function buildUi(): void {
  const general = section('Engine');
  button(general, 'Unlock', () => log(`unlocked: ${engine.contextState}`));
  button(general, 'Suspend', () => engine.suspend());
  button(general, 'Resume', () => engine.resume());
  button(general, 'Stress test', () => void stressTest());
  const vols = { master: 1, music: 1, sfx: 1, ambience: 1 };
  for (const key of Object.keys(vols) as (keyof typeof vols)[]) {
    slider(general, key, 1, (v) => {
      vols[key] = v;
      engine.setVolumes(vols);
    });
  }
  slider(general, 'muffle', 0, (v) => engine.setMuffle(v));
  slider(general, 'timeScale', 1, (v) => engine.setTimeScale(v), 0.2, 1);
  const pitchRow = section('Play options');
  const opts = { pitch: 1, pan: 0, variant: 0 };
  slider(pitchRow, 'pitch', 1, (v) => (opts.pitch = v), 0.5, 2);
  slider(pitchRow, 'pan', 0, (v) => (opts.pan = v), -1, 1);
  slider(pitchRow, 'variant', 0, (v) => (opts.variant = v), 0, 2, 1);

  const sfx = section('Sfx');
  for (const id of SFX_IDS) button(sfx, id, () => engine.play(id, { ...opts }));

  const moods: readonly VoiceMood[] = ['call', 'hit', 'panic', 'taunt'];
  for (const voice of VOICE_IDS) {
    const row = section(`Voice: ${voice}`);
    for (const mood of moods) button(row, mood, () => engine.voice(voice, mood, { ...opts }));
  }

  const music = section('Music');
  button(music, 'stop', () => engine.setMusic(null));
  for (const t of MUSIC_TRACKS as readonly MusicTrackId[]) button(music, t, () => engine.setMusic(t, 1.5));
  slider(music, 'intensity', 1, (v) => engine.setMusicIntensity(v));
  checkbox(music, 'finale', (on) => engine.setMusicFinale(on));
  const stings = section('Stings');
  for (const id of STING_IDS) button(stings, id, () => engine.sting(id));

  const amb = section('Ambience');
  button(amb, 'off', () => engine.setAmbience(null));
  for (const scene of ['menu', 'nebelmoor', 'sturmklippen', 'mondbruch'] as const)
    button(amb, scene, () => engine.setAmbience(scene));
  const weather = section('Weather');
  for (const key of ['wind', 'rain', 'storm', 'frogs', 'night', 'waves'] as (keyof WeatherMix)[]) {
    slider(weather, key, 0, (v) => engine.setWeather({ [key]: v }));
  }

  const offline = section('Offline check');
  const b = document.createElement('button');
  b.textContent = 'Run offline check';
  b.addEventListener('click', () => void runOfflineCheck(log));
  offline.append(b);
}

async function smokeTest(): Promise<void> {
  await engine.unlock();
  log(`smoke: context state ${engine.contextState}, ready=${engine.ready}`);
  engine.setVolumes({ master: 0.9, music: 0.8, sfx: 1, ambience: 0.8 });
  engine.setMusic('nebelmoor', 1);
  engine.setMusicIntensity(0);
  engine.setAmbience('nebelmoor');
  engine.setWeather({ rain: 0.5, wind: 0.4, frogs: 0.6 });
  const moods: readonly VoiceMood[] = ['call', 'hit', 'panic', 'taunt'];
  for (let step = 0; step < 40; step++) {
    engine.play('shot', { variant: step % 3, pan: Math.sin(step) * 0.5 });
    if (step % 2 === 0) engine.play('hit', { pitch: 1 + step * 0.01 });
    if (step % 3 === 0) engine.voice(VOICE_IDS[step % VOICE_IDS.length] ?? 'gull', moods[step % 4] ?? 'call');
    if (step % 5 === 0) engine.play('comboUp', { pitch: 1 + step / 40 });
    engine.setMusicIntensity(step / 39);
    if (step === 10) engine.sting('event');
    if (step === 16) {
      engine.setMusic('boss', 1.5);
      engine.setAmbience('sturmklippen');
      engine.setWeather({ waves: 0.8, storm: 0.6 });
    }
    if (step === 22) engine.setMusicFinale(true);
    if (step === 26) engine.setTimeScale(0.3);
    if (step === 30) {
      engine.setTimeScale(1);
      engine.setMuffle(0.8);
    }
    if (step === 34) {
      engine.setMuffle(0);
      engine.setMusic('mondbruch', 1);
      engine.setAmbience('mondbruch');
    }
    await sleep(250);
  }
  log(`smoke: 10 s run done, activeVoices=${engine.activeVoices}, liveGroups=${nodeGroupStats().live}`);
  const stress = await stressTest();
  engine.setMusic(null, 0.5);
  engine.setAmbience(null);
  engine.setWeather({ wind: 0, rain: 0, storm: 0, frogs: 0, night: 0, waves: 0 });
  await sleep(9000);
  const result: SmokeResult = {
    state: engine.contextState,
    ready: engine.ready,
    stress,
    finalVoices: engine.activeVoices,
    finalLiveGroups: nodeGroupStats().live,
  };
  log(`AUDIOLAB_SMOKE ${JSON.stringify(result)}`);
  engine.dispose();
  window.__audiolab = { done: true, smoke: result };
}

setInterval(() => {
  const s = nodeGroupStats();
  statusEl.textContent = `context: ${engine.contextState} | ready: ${engine.ready} | activeVoices: ${engine.activeVoices} | node groups live: ${s.live} (created ${s.created})`;
}, 250);

const params = new URLSearchParams(location.search);
if (params.get('check') === '1') {
  log('offline check mode');
  runOfflineCheck(log)
    .then((summary) => {
      console.info(
        `AUDIOLAB_RESULT ${JSON.stringify({ flagged: summary.flagged, notationErrors: summary.notationErrors, errors: summary.errors, count: summary.results.length, seconds: summary.seconds })}`,
      );
      window.__audiolab = { done: true, check: summary };
    })
    .catch((err: unknown) => {
      console.error('offline check crashed', err);
      window.__audiolab = { done: true };
    });
} else if (params.get('smoke') === '1') {
  const overlay = document.createElement('div');
  overlay.id = 'overlay';
  const start = document.createElement('button');
  start.textContent = 'Start smoke test';
  start.addEventListener('click', () => {
    overlay.remove();
    smokeTest().catch((err: unknown) => {
      console.error('smoke test crashed', err);
      window.__audiolab = { done: true };
    });
  });
  overlay.append(start);
  document.body.append(overlay);
} else {
  buildUi();
}
