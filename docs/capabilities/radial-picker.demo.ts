import { attachInteractions } from 'ridgeline-map';
import type { CapabilityDemo } from '../../catalog/demo';
import { bridgeSensors, mountStations, stationCode } from './interaction-stations';

export default {
  options: [{ kind: 'toggle', id: 'picker', label: 'Choose between overlapping sensors', initial: true }],
  events: ['click', 'selectionrequest', 'selectionchange'],
  mount(viewport, { values, signal, onChange }) {
    mountStations(viewport, signal, bridgeSensors);
    let interactions = attachInteractions(viewport, { picker: Boolean(values.picker) });
    const off = viewport.on('selectionrequest', ({ ids }) => viewport.setSelection(ids));
    signal.addEventListener('abort', () => { off(); interactions.destroy(); }, { once: true });
    onChange(next => {
      interactions.destroy();
      interactions = attachInteractions(viewport, { picker: Boolean(next.picker) });
    });
    return next => `import { attachInteractions } from 'ridgeline-map';

${stationCode(bridgeSensors)}

const interactions = attachInteractions(viewport, { picker: ${next.picker} });
const off = viewport.on('selectionrequest', ({ ids }) => viewport.setSelection(ids));

// On unmount: off(); interactions.destroy(); stations.destroy();`;
  },
} satisfies CapabilityDemo;
