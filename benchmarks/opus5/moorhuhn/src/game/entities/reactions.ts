/**
 * Cartoon hit reactions per target type – feathers, stars, coins, puffs.
 * Nothing gory: birds get dazed, plucked, spin and tumble away.
 */
import type { AudioEngine } from '../../audio/AudioEngine';
import type { Effects } from '../render/Effects';
import type { Target } from './Target';

export function playKillReaction(
  target: Target,
  effects: Effects,
  audio: AudioEngine,
  pan: number,
  perfect: boolean,
): void {
  const cfg = target.cfg;
  const x = target.centerX;
  const y = target.centerY;
  const dir = target.facingLeft ? -1 : 1;
  const featherTint = cfg.tint;
  audio.voice(cfg.voice, 'hit', { pan, pitch: 0.95 + Math.random() * 0.15 });

  switch (cfg.reaction) {
    case 'plucked':
      effects.burst('feathers', x, y, perfect ? 16 : 11, featherTint);
      effects.burst('featherSmall', x, y, 8, 0xf0e0c8);
      effects.burst('stars', x, y - 20, 3);
      target.fall(dir * 60, dir * 6);
      break;
    case 'spin':
      effects.burst('featherSmall', x, y, 10, featherTint);
      effects.burst('stars', x, y, 3);
      target.fall(dir * 220, dir * 22);
      break;
    case 'dizzy':
      effects.burst('feathers', x, y, 8, featherTint);
      effects.burst('stars', x, y - 20, 6, 0xfff080);
      target.fall(dir * 40, 9);
      break;
    case 'armorClang':
      effects.burst('shards', x, y, 10, 0xa0a8b4);
      effects.burst('feathers', x, y, 12, featherTint);
      effects.burst('stars', x, y - 30, 4);
      target.fall(dir * 30, dir * 4);
      break;
    case 'coinBurst':
      effects.burst('coins', x, y, 14);
      effects.burst('glow', x, y, 16, 0xffe38a);
      effects.burst('feathers', x, y, 10, 0xf2c14e);
      effects.shockwave(x, y, 0xffd24d, 1.3);
      target.fall(dir * 80, dir * 10);
      break;
    case 'mistPuff':
      effects.burst('smoke', x, y, 14, 0xd8d0f0);
      effects.burst('featherSmall', x, y, 6, 0xd8d0f0);
      target.react(0.5, target.vx * 0.2, -40, 0);
      target.sprite.setAlpha(0.6);
      break;
    case 'prank':
      effects.burst('confetti', x, y, 26);
      effects.burst('stars', x, y, 5, 0xffb347);
      target.variant = 1;
      target.react(1.2, dir * 520, -520, dir * 3, 'fly');
      break;
    case 'tumble':
      effects.burst('featherSmall', x, y, 8, featherTint);
      target.fall(dir * 90, dir * 12);
      break;
    case 'glideDrop':
      effects.burst('feathers', x, y, 10, 0xf4f0e4);
      effects.burst('stars', x, y - 10, 3);
      target.fall(dir * 320, dir * 2.5);
      break;
    case 'zap':
      effects.burst('sparks', x, y, 16, 0x9fd8ff);
      effects.burst('feathers', x, y, 10, featherTint);
      effects.flash(0xbfe6ff, 0.12, 90);
      target.fall(dir * 140, dir * 14);
      break;
    case 'hopFlop':
      effects.burst('feathers', x, y, 9, featherTint);
      effects.burst('leaves', x, y, 4, 0x7c9a3a);
      target.fall(dir * 50, dir * 7);
      break;
    case 'gullSquawk':
      effects.burst('feathers', x, y, 12, 0xf4f4f0);
      effects.burst('stars', x, y - 20, 4);
      target.fall(dir * 100, dir * 9);
      break;
    case 'owlBlink':
      effects.burst('glow', x, y, 20, 0x8fe3d0);
      effects.burst('featherSmall', x, y, 8, 0x8fe3d0);
      target.react(0.35, 0, -60, 0);
      target.sprite.setAlpha(0.5);
      break;
    case 'pop':
      effects.burst('confetti', x, y - 20, 22);
      effects.burst('shards', x, y - 20, 6, cfg.tint);
      target.react(0.08, 0, 0, 0);
      target.sprite.setVisible(false);
      break;
  }
}

export function playArmorBreak(target: Target, effects: Effects, audio: AudioEngine, pan: number): void {
  const x = target.centerX;
  const y = target.centerY;
  audio.play('armorBreak', { pan });
  audio.voice(target.cfg.voice, 'hit', { pan, volume: 0.7 });
  effects.burst('shards', x, y - 30, 12, 0x9aa2ae);
  effects.burst('sparks', x, y - 30, 10, 0xffe0a0);
  effects.burst('stars', x, y - 40, 3);
  effects.shockwave(x, y, 0xdde4ee, 0.7);
}
