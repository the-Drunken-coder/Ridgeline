import type { Viewport } from 'ridgeline-map';

export function captureCamera({ map }: Viewport) {
  return { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
}

export function restoreCameraOnExit(viewport: Viewport, signal: AbortSignal) {
  const camera = captureCamera(viewport);
  signal.addEventListener('abort', () => viewport.setCamera(camera), { once: true });
}
