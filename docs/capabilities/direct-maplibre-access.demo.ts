import type { MapFeature } from 'ridgeline-map';
import type { CapabilityDemo } from '../../catalog/demo';
import { showValley } from './valley-scene';

const route: MapFeature = {
  type: 'Feature', id: 'approach', properties: {},
  geometry: { type: 'LineString', coordinates: [[6.847, 45.916], [6.856, 45.922], [6.867, 45.92], [6.879, 45.929]] },
};

export default {
  options: [{ kind: 'range', id: 'width', label: 'Route width (px)', min: 2, max: 18, step: 2, initial: 8 }],
  events: ['click'],
  mount(viewport, { values, onChange, signal }) {
    showValley(viewport, signal);
    const map = viewport.map;
    let width = Number(values.width);
    function install() {
      if (map.getLayer('approach-line')) return;
      if (!map.getSource('approach-route')) map.addSource('approach-route', { type: 'geojson', data: route });
      map.addLayer({ id: 'approach-line', type: 'line', source: 'approach-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#aa4426', 'line-width': width },
      });
    }
    const styles = map.on('style.load', install);
    signal.addEventListener('abort', () => {
      styles.unsubscribe();
      map.off('idle', install);
      if (map.getLayer('approach-line')) map.removeLayer('approach-line');
      if (map.getSource('approach-route')) map.removeSource('approach-route');
    }, { once: true });
    if (map.isStyleLoaded()) install();
    else map.once('idle', install);
    onChange(next => {
      width = Number(next.width);
      if (map.getLayer('approach-line')) map.setPaintProperty('approach-line', 'line-width', width);
    });
    return next => `// After awaiting viewport.ready:
const map = viewport.map;
function addRoute() {
  if (map.getLayer('approach-line')) return;
  if (!map.getSource('approach-route')) {
    map.addSource('approach-route', { type: 'geojson', data: ${JSON.stringify(route)} });
  }
  map.addLayer({
    id: 'approach-line', type: 'line', source: 'approach-route',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#aa4426', 'line-width': ${next.width} },
  });
}
const styles = map.on('style.load', addRoute);
if (map.isStyleLoaded()) addRoute();
else map.once('idle', addRoute);

// On teardown:
// styles.unsubscribe();
// map.off('idle', addRoute);
// if (map.getLayer('approach-line')) map.removeLayer('approach-line');
// if (map.getSource('approach-route')) map.removeSource('approach-route');`;
  },
} satisfies CapabilityDemo;
