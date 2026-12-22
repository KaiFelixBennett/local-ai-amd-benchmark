import type { BossId } from '../../config/bosses';
import type { MapId, EnvObjectKind } from '../../config/maps';
import type { TargetTypeId } from '../../config/targets';
import type { WeaponSkinId, HudThemeId, ReticleId, CrosshairColorId } from '../../config/constants';
import { TARGET_TEXTURE_SIZE } from './targetPainter';
import { BOSS_TEXTURE_SIZE } from './bossPainter';
import { ENV_TEXTURE_SIZES, envFrameCount } from './objectPainter';
import type { BackgroundLayerKind } from './backgroundPainter';

export { TARGET_TEXTURE_SIZE, BOSS_TEXTURE_SIZE, ENV_TEXTURE_SIZES, envFrameCount };
export const ENV_BASE_FRAME_COUNT = envFrameCount;

export function targetTextureKey(type: TargetTypeId, variant = 0, frame = 0): string {
  return `target_${type}_${variant}_${frame}`;
}

export function targetVariantCount(type: TargetTypeId): number {
  if (type === 'panzerpelz') return 4;
  if (type === 'taeuscher') return 2;
  return 1;
}

export function targetFrameCount(): number {
  return 3;
}

export function bossTextureKey(bossId: BossId, phase = 1, frame = 0): string {
  return `boss_${bossId}_${phase}_${frame}`;
}

export function envTextureKey(mapId: MapId, kind: EnvObjectKind, frame = 0): string {
  return `env_${mapId}_${kind}_${frame}`;
}

export function mapLayerKey(mapId: MapId, layer: BackgroundLayerKind): string {
  return `map_${mapId}_${layer}`;
}

export function weaponTextureKey(skin: WeaponSkinId): string {
  return `weapon_${skin}`;
}

export function reticleColorValue(color: CrosshairColorId, colorblind: boolean): string {
  return color === 'cream'
    ? '#ffffff'
    : color === 'amber'
      ? colorblind
        ? '#ffff00'
        : '#ffd166'
      : color === 'coral'
        ? colorblind
          ? '#ffb000'
          : '#ff8b70'
        : color === 'cyan'
          ? colorblind
            ? '#39d5ff'
            : '#72e6df'
          : colorblind
            ? '#8af7ff'
            : '#a6f4ba';
}

export function hudThemeClass(theme: HudThemeId): string {
  return `hud-theme-${theme}`;
}

export function reticleDisplayName(reticle: ReticleId): string {
  return reticle;
}
