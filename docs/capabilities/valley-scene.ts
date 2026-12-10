import { restoreCameraOnExit } from './map-demo-view';
import type { MapFeature, Viewport } from 'ridgeline-map';

export function showValley(viewport: Viewport, signal: AbortSignal) {
  restoreCameraOnExit(viewport, signal);
  viewport.setCamera({ center: [6.864, 45.921], zoom: 13, pitch: 0, bearing: 0 });
}

export function station(id: string, name: string, coordinates: [number, number]): MapFeature {
  return { type: 'Feature', id, properties: { name }, geometry: { type: 'Point', coordinates } };
}
