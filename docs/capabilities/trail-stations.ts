import type { MapFeature, Viewport } from 'ridgeline-map';

export const valleyCenter: [number, number] = [6.869, 45.924];
const stations: MapFeature[] = [
  { id: 'foothill', type: 'Feature', properties: { name: 'Foothill' }, geometry: { type: 'Point', coordinates: [6.861, 45.921] } },
  { id: 'trailhead', type: 'Feature', properties: { name: 'Trailhead' }, geometry: { type: 'Point', coordinates: valleyCenter } },
  { id: 'lookout', type: 'Feature', properties: { name: 'Lookout' }, geometry: { type: 'Point', coordinates: [6.877, 45.927] } },
];

export function mountTrailStations(viewport: Viewport, signal: AbortSignal, zoom = 13) {
  const { map } = viewport;
  const previous = { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
  const readout = document.createElement('div');
  readout.style.cssText = 'position:absolute;top:12px;left:12px;max-width:calc(100% - 24px);padding:6px 10px;border-radius:4px;background:#fff;color:#183c32;font:500 14px system-ui;pointer-events:none';
  signal.addEventListener('abort', () => {
    readout.remove();
    viewport.remove(stations.map(station => station.id));
    viewport.setCamera(previous);
  }, { once: true });
  viewport.container.append(readout);
  viewport.setCamera({ center: valleyCenter, zoom, bearing: 0, pitch: 0 });
  viewport.upsert(stations);
  return readout;
}
