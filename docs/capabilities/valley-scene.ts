import type { MapFeature, Viewport } from 'ridgeline-map';

export function showValley(viewport: Viewport, signal: AbortSignal) {
  const map = viewport.map;
  const previous = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
  signal.addEventListener('abort', () => viewport.setCamera(previous), { once: true });
  viewport.setCamera({ center: [6.864, 45.921], zoom: 13, pitch: 0, bearing: 0 });
}

export function station(id: string, name: string, coordinates: [number, number]): MapFeature {
  return { type: 'Feature', id, properties: { name }, geometry: { type: 'Point', coordinates } };
}
