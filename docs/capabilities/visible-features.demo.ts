import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { mountTrailStations, valleyCenter } from './trail-stations';

function zoom(values: OptionValues) {
  return values.view === 'trailhead' ? 17 : 13;
}

export default {
  options: [{ kind: 'select', id: 'view', label: 'Map view', initial: 'valley',
    choices: [['valley', 'Whole valley'], ['trailhead', 'Trailhead close-up']] }],
  events: ['visiblechange'],
  mount(viewport, { values, signal, onChange }) {
    const readout = mountTrailStations(viewport, signal, zoom(values));
    function show(ids: string[]) {
      readout.textContent = 'In view: ' + (ids.join(', ') || 'none');
    }
    function setView(next: OptionValues) {
      viewport.setCamera({ center: valleyCenter, zoom: zoom(next) });
    }
    show(viewport.getVisibleFeatures());
    const off = viewport.on('visiblechange', ({ ids }) => show(ids));
    signal.addEventListener('abort', off, { once: true });
    onChange(setView);
    return next => `import type { Viewport } from 'ridgeline-map';

function watchStations(viewport: Viewport, show: (ids: string[]) => void) {
  viewport.setCamera({ center: ${JSON.stringify(valleyCenter)}, zoom: ${zoom(next)} });
  show(viewport.getVisibleFeatures());
  return viewport.on('visiblechange', ({ ids }) => show(ids));
}

// Pass your list renderer to watchStations.
// Call the returned function when the list unmounts.`;
  },
} satisfies CapabilityDemo;
