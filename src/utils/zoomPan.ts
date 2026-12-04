export interface PanOffset {
  x: number;
  y: number;
}

export const MIN_ZOOM = 1.0;
export const MAX_ZOOM = 4.0;

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return MIN_ZOOM;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(zoom * 100) / 100));
}

export function clampPanOffset(
  offset: PanOffset,
  zoom: number,
  viewport: { width: number; height: number }
): PanOffset {
  const safeZoom = clampZoom(zoom);
  if (safeZoom <= 1.01) {
    return { x: 0, y: 0 };
  }
  const maxX = Math.max(0, ((safeZoom - 1) * viewport.width) / 2);
  const maxY = Math.max(0, ((safeZoom - 1) * viewport.height) / 2);
  return {
    x: Math.min(maxX, Math.max(-maxX, offset.x)),
    y: Math.min(maxY, Math.max(-maxY, offset.y)),
  };
}
