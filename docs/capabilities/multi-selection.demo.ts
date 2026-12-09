import { attachInteractions } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { mountTrailStations } from './trail-stations';

function gestures(values: OptionValues) {
  return { additiveSelection: values.shift === true, boxSelection: values.box === true };
}

export default {
  options: [
    { kind: 'toggle', id: 'shift', label: 'Shift-click to toggle', initial: true },
    { kind: 'toggle', id: 'box', label: 'Alt-drag to select', initial: true },
  ],
  events: ['selectionrequest', 'selectionchange'],
  mount(viewport, { values, signal, onChange }) {
    const readout = mountTrailStations(viewport, signal);
    readout.textContent = 'Selected: none';
    const off = viewport.on('selectionrequest', ({ ids }) => {
      viewport.setSelection(ids);
      readout.textContent = 'Selected: ' + (ids.join(', ') || 'none');
    });
    let interactions = attachInteractions(viewport, gestures(values));
    signal.addEventListener('abort', () => {
      interactions.destroy();
      off();
    }, { once: true });
    onChange(next => {
      interactions.destroy();
      interactions = attachInteractions(viewport, gestures(next));
    });
    return next => `import { attachInteractions } from 'ridgeline-map';

const gestures = attachInteractions(viewport, {
  additiveSelection: ${gestures(next).additiveSelection},
  boxSelection: ${gestures(next).boxSelection},
});
const off = viewport.on('selectionrequest', ({ ids }) => {
  viewport.setSelection(ids);
});

// On unmount: off(); gestures.destroy();`;
  },
} satisfies CapabilityDemo;
