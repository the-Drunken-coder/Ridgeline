import type { FeatureStyle, MapFeature, Viewport } from 'ridgeline-map';

const center: [number, number] = [6.869, 45.924];

function station(id: string, name: string, longitude: number): MapFeature {
  return { type: 'Feature', id, geometry: { type: 'Point', coordinates: [longitude, center[1]] }, properties: { name } };
}

export const riverGauge = station('river', 'River gauge', center[0]);
export const weatherStation = station('weather', 'Weather station', 6.875);
export const bridgeSensors = ['Water level', 'Water temperature', 'Rainfall'].map((name, index) =>
  station(`sensor-${index + 1}`, name, center[0]));

export function mountStations(viewport: Viewport, signal: AbortSignal, stations: MapFeature[], style?: (feature: MapFeature) => FeatureStyle) {
  const map = viewport.map;
  const camera = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
  const group = viewport.addGroup('stations', { style });
  signal.addEventListener('abort', () => {
    group.destroy();
    viewport.setCamera(camera);
  }, { once: true });
  viewport.setCamera({ center, zoom: 14, pitch: 0, bearing: 0 });
  group.set(stations);
  return group;
}

// The snippets run against the same mounted viewport and station data as the demo.
export function stationCode(stations: MapFeature[], style?: string) {
  const features = stations.map(({ id, geometry, properties }) =>
    `  { type: 'Feature', id: ${JSON.stringify(id)}, geometry: ${JSON.stringify(geometry)}, properties: ${JSON.stringify(properties)} }`);
  return `viewport.setCamera({ center: ${JSON.stringify(center)}, zoom: 14, pitch: 0, bearing: 0 });
const stations = viewport.addGroup('stations'${style ? `, { style: ${style} }` : ''});
stations.set([
${features.join(',\n')}
]);`;
}
