import type { Viewport } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';

function camera(values: OptionValues): Parameters<Viewport['setCamera']>[0] {
  const center: [number, number] = values.location === 'geneva' ? [6.153, 46.207] : [6.869, 45.924];
  return { center, zoom: 14, pitch: 0, bearing: 0 };
}

export default {
  options: [{ kind: 'select', id: 'location', label: 'Starting view', initial: 'chamonix',
    choices: [['chamonix', 'Chamonix valley'], ['geneva', 'Geneva lakefront']] }],
  events: ['camerachange', 'click'],
  mount(viewport, { values, signal, onChange }) {
    const previous = viewport.map.getCenter();
    const previousCamera = { center: previous, zoom: viewport.map.getZoom(), pitch: viewport.map.getPitch(), bearing: viewport.map.getBearing() };
    signal.addEventListener('abort', () => viewport.setCamera(previousCamera), { once: true });
    viewport.setCamera(camera(values));
    onChange(next => viewport.setCamera(camera(next)));
    return next => `import { createViewport } from 'ridgeline-map';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import 'ridgeline-map/style.css';

setWorkerUrl(workerUrl);

const viewport = createViewport({
  container: document.querySelector<HTMLElement>('#map')!,
  camera: {
    center: ${JSON.stringify(camera(next).center)},
    zoom: 14,
  },
});

await viewport.ready;

// Call viewport.destroy() when the owning view unmounts.`;
  },
} satisfies CapabilityDemo;
