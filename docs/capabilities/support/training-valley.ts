import type { MapConfiguration } from 'ridgeline-map';

export const trainingValley = {
  basemap: { version: 8, sources: {}, layers: [
    { id: 'valley-floor', type: 'background', paint: { 'background-color': '#e7e9da' } },
  ] },
  terrain: true, hillshade: true, exaggeration: 1,
  elevation: {
    tiles: ['/training-valley/relief.png'], encoding: 'terrarium', tileSize: 256,
    minzoom: 14, maxzoom: 14, bounds: [0, 0, 0.02197265, 0.02197265],
  },
} satisfies Partial<MapConfiguration>;
