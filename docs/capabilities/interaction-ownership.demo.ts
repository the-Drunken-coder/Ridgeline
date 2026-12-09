import type { CapabilityDemo } from '../../catalog/demo';
import { showValley, station } from './valley-scene';

const owner = 'place-beacon';

export default {
  options: [{ kind: 'toggle', id: 'placing', label: 'Click to place beacon', initial: true }],
  events: ['interactionchange', 'click', 'datachange'],
  mount(viewport, { values, onChange, signal }) {
    showValley(viewport, signal);
    const pin = station('beacon', 'Beacon', [6.864, 45.921]);
    viewport.upsert([pin]);
    signal.addEventListener('abort', () => viewport.remove([pin.id]), { once: true });
    const clicks = viewport.map.on('click', ({ lngLat }) => {
      if (viewport.getInteractionOwner() === owner) {
        viewport.upsert([station(pin.id, 'Beacon', lngLat.wrap().toArray())]);
      }
    });
    const canvas = viewport.map.getCanvas();
    const cursor = canvas.style.cursor;
    let release: (() => void) | undefined;
    function stop() {
      release?.();
      release = undefined;
      canvas.style.cursor = cursor;
    }
    signal.addEventListener('abort', () => { clicks.unsubscribe(); stop(); }, { once: true });
    function setPlacing(enabled: boolean) {
      if (!enabled) return stop();
      release = viewport.acquireInteraction(owner);
      canvas.style.cursor = 'crosshair';
    }
    setPlacing(Boolean(values.placing));
    onChange(next => setPlacing(Boolean(next.placing)));
    return next => `import type { MapFeature } from 'ridgeline-map';

// With a ready viewport:
const beacon: MapFeature = ${JSON.stringify(pin)};
viewport.upsert([beacon]);

const placing = ${next.placing};
const release = placing ? viewport.acquireInteraction('place-beacon') : undefined;
const clicks = viewport.map.on('click', ({ lngLat }) => {
  if (viewport.getInteractionOwner() === 'place-beacon') {
    viewport.upsert([{ ...beacon, geometry: { type: 'Point', coordinates: lngLat.wrap().toArray() } }]);
  }
});

// When the tool closes:
// clicks.unsubscribe();
// release?.();
// viewport.remove(['beacon']);`;
  },
} satisfies CapabilityDemo;
