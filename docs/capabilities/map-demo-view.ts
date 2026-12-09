import type { Viewport } from 'ridgeline-map';

export function restoreCameraOnExit(viewport: Viewport, signal: AbortSignal) {
  const { map } = viewport;
  const camera = {
    center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(),
  };
  signal.addEventListener('abort', () => viewport.setCamera(camera), { once: true });
}
