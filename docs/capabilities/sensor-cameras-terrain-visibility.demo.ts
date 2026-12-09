import type { MapConfiguration } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { entityFeature, featureSnippet, installSnippet, openEntityView } from './entity-demo-support';

const valleyCenter: [number, number] = [0.011, 0.011];
const dronePosition: [number, number] = [0.011, 0.0086];
const trainingValley = {
  basemap: { version: 8, sources: {}, layers: [
    { id: 'valley-floor', type: 'background', paint: { 'background-color': '#e7e9da' } },
  ] },
  terrain: true, hillshade: true, exaggeration: 1,
  elevation: {
    tiles: ['/training-valley/relief.png'], encoding: 'terrarium', tileSize: 256,
    minzoom: 14, maxzoom: 14, bounds: [0, 0, 0.02197265, 0.02197265],
  },
} satisfies Partial<MapConfiguration>;

function drone(values: OptionValues) {
  return entityFeature('rescue-drone', 'Rescue training drone', {
    altitude: { meters: 155, reference: 'ground' },
    attachments: [{
      id: 'survey-camera', type: 'camera', range: 710,
      bearing: Number(values.bearing), elevation: Number(values.pitch),
      fovX: Number(values.fovX), fovY: Number(values.fovY),
      terrainVisibility: Boolean(values.terrainVisibility),
      color: '#007c80', blockedColor: '#ba541a',
      fillOpacity: values.footprint ? 0.70 : 0, blockedOpacity: values.footprint ? 0.75 : 0,
      outline: Boolean(values.footprint), volumeOpacity: values.volume ? 0.12 : 0, wireframe: Boolean(values.volume),
    }],
  }, dronePosition);
}

export default {
  options: [
    { kind: 'toggle', id: 'footprint', label: 'Footprint', initial: true },
    { kind: 'toggle', id: 'volume', label: 'Viewing volume', initial: true },
    { kind: 'toggle', id: 'terrainVisibility', label: 'Terrain visibility', initial: true },
    { kind: 'range', id: 'pitch', label: 'Camera pitch (°)', initial: -22, min: -90, max: 0, step: 1 },
    { kind: 'range', id: 'bearing', label: 'Camera heading (°)', initial: 0, min: 0, max: 355, step: 5 },
    { kind: 'range', id: 'fovX', label: 'Horizontal FOV (°)', initial: 65, min: 15, max: 100, step: 5 },
    { kind: 'range', id: 'fovY', label: 'Vertical FOV (°)', initial: 40, min: 10, max: 80, step: 5 },
  ],
  events: ['entitychange', 'datachange', 'diagnostic'],
  mount(viewport, { values, signal, onChange }) {
    const { basemap, terrain, hillshade, exaggeration, elevation } = viewport.getConfiguration();
    openEntityView(viewport, signal, 15.8, valleyCenter);
    signal.addEventListener('abort', () => {
      viewport.remove(['rescue-drone']);
      viewport.configure({ basemap, terrain, hillshade, exaggeration, elevation });
    }, { once: true });
    viewport.configure(trainingValley);
    const apply = (next: OptionValues) => viewport.upsert([drone(next)]);
    apply(values);
    onChange(apply);
    return next => `${installSnippet(15.8, valleyCenter)}

// Serve the catalog's fictional relief tile at /training-valley/relief.png.
viewport.configure(${JSON.stringify(trainingValley, null, 2)});

${featureSnippet(drone(next))}`;
  },
} satisfies CapabilityDemo;
