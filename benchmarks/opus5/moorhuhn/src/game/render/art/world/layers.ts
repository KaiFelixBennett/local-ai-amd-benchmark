/**
 * Parallax layer painter entry point: dispatches to the per-map painters.
 */
import type { LayerPainter, LayerPaintRequest, Ctx2D } from '../contracts';
import type { LayerId } from '../../../config/world';
import type { MapId } from '../../../types';
import { NEBELMOOR_LAYERS } from './nebelmoor';
import { STURMKLIPPEN_LAYERS } from './sturmklippen';
import { MONDBRUCH_LAYERS } from './mondbruch';

export type MapLayerPainters = Record<LayerId, (ctx: Ctx2D, req: LayerPaintRequest) => void>;

const BY_MAP: Record<MapId, MapLayerPainters> = {
  nebelmoor: NEBELMOOR_LAYERS,
  sturmklippen: STURMKLIPPEN_LAYERS,
  mondbruch: MONDBRUCH_LAYERS,
};

export const paintLayer: LayerPainter = (ctx, req) => {
  const painters = BY_MAP[req.map];
  const paint = painters[req.layer];
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  paint(ctx, req);
  ctx.restore();
};
