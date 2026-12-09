import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { restoreCameraOnExit } from './map-demo-view';

function settings(values: OptionValues) {
  return { terrain: values.terrain === true, exaggeration: Number(values.exaggeration) };
}

export default {
  options: [
    { kind: 'toggle', id: 'terrain', label: '3D terrain', initial: true },
    { kind: 'range', id: 'exaggeration', label: 'Exaggeration', initial: 1, min: 0, max: 3, step: 0.25 },
  ],
  events: ['configurationchange'],
  mount(viewport, { values, signal, onChange }) {
    const { terrain, exaggeration } = viewport.getConfiguration();
    signal.addEventListener('abort', () => viewport.configure({ terrain, exaggeration }), { once: true });
    restoreCameraOnExit(viewport, signal);
    viewport.setCamera({ center: [6.87, 45.92], zoom: 12, pitch: 65, bearing: 135 });
    const apply = (next: OptionValues) => viewport.configure(settings(next));
    apply(values);
    onChange(apply);
    return next => `viewport.setCamera({ center: [6.87, 45.92], zoom: 12, pitch: 65, bearing: 135 });
viewport.configure({ terrain: ${next.terrain}, exaggeration: ${next.exaggeration} });`;
  },
} satisfies CapabilityDemo;
