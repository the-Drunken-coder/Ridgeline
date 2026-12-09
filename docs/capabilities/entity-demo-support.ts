import type { Entity, MapFeature, Viewport } from 'ridgeline-map';
import { attachEntities } from 'ridgeline-map/entities';
import { restoreCameraOnExit } from './map-demo-view';

// Entity rendering lives until viewport destruction. The catalog keeps its viewport across entries.
const attached = new WeakSet<Viewport>();
const lakeCenter: [number, number] = [-122.335, 47.634];

export function openEntityView(viewport: Viewport, signal: AbortSignal, zoom: number, center = lakeCenter) {
  if (!attached.has(viewport)) {
    attachEntities(viewport);
    attached.add(viewport);
  }
  restoreCameraOnExit(viewport, signal);
  viewport.setCamera({ center, zoom, pitch: 50, bearing: -15 });
}

export function entityFeature(id: string, name: string, entity: Entity, coordinates = lakeCenter): MapFeature {
  return { type: 'Feature', id, properties: { name }, geometry: { type: 'Point', coordinates }, entity };
}

export function installSnippet(zoom: number, center = lakeCenter) {
  return `import { attachEntities } from 'ridgeline-map/entities';

// Install once on your viewport.
attachEntities(viewport);
viewport.setCamera({ center: ${JSON.stringify(center)}, zoom: ${zoom}, pitch: 50, bearing: -15 });`;
}

export function featureSnippet(feature: MapFeature) {
  return `viewport.upsert([{
  type: 'Feature', id: ${JSON.stringify(feature.id)},
  properties: ${JSON.stringify(feature.properties)},
  geometry: ${JSON.stringify(feature.geometry)},
  entity: ${JSON.stringify(feature.entity, null, 2).replaceAll('\n', '\n  ')}
}]);`;
}
