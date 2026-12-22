import type { MapId } from '../../config/maps';
import { paintMapLayer } from './backgroundPainter';
import { ART_HEIGHT, ART_WIDTH } from './common';

const previewCache = new Map<MapId, string>();

/** Erzeugt ein kompaktes Daten-URL-Vorschaubild einer Karte für die DOM-Kartenauswahl. */
export function mapPreviewDataUrl(mapId: MapId, targetWidth = 480, targetHeight = 270): string {
  const cacheKey = `${mapId}:${targetWidth}x${targetHeight}` as MapId;
  const cached = previewCache.get(cacheKey);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';
  try {
    const full = document.createElement('canvas');
    full.width = ART_WIDTH;
    full.height = ART_HEIGHT;
    const fullCtx = full.getContext('2d');
    if (!fullCtx) return '';
    for (const layer of ['sky', 'mid', 'fore'] as const) {
      paintMapLayer(fullCtx, mapId, layer, ART_WIDTH, ART_HEIGHT);
    }
    const thumb = document.createElement('canvas');
    thumb.width = targetWidth;
    thumb.height = targetHeight;
    const thumbCtx = thumb.getContext('2d');
    if (!thumbCtx) return '';
    thumbCtx.drawImage(full, 0, 0, targetWidth, targetHeight);
    // Vignette für Lesbarkeit.
    const grad = thumbCtx.createLinearGradient(0, 0, 0, targetHeight);
    grad.addColorStop(0, 'rgba(8,12,12,0.10)');
    grad.addColorStop(0.55, 'rgba(8,12,12,0.0)');
    grad.addColorStop(1, 'rgba(8,12,12,0.64)');
    thumbCtx.fillStyle = grad;
    thumbCtx.fillRect(0, 0, targetWidth, targetHeight);
    const dataUrl = thumb.toDataURL('image/jpeg', 0.82);
    previewCache.set(cacheKey, dataUrl);
    return dataUrl;
  } catch {
    return '';
  }
}
