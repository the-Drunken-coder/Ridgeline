import type { HillshadeOptions } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { restoreCameraOnExit } from './map-demo-view';

const methods = ['standard', 'basic', 'combined', 'igor', 'multidirectional'] as const;

function lighting(values: OptionValues): HillshadeOptions {
  return {
    method: methods.find(method => method === values.method) ?? 'standard',
    intensity: Number(values.intensity),
    direction: Number(values.direction),
  };
}

export default {
  options: [
    { kind: 'toggle', id: 'shade', label: 'Hillshade', initial: true },
    { kind: 'select', id: 'method', label: 'Method', initial: 'standard',
      choices: methods.map(method => [method, method] as const) },
    { kind: 'range', id: 'intensity', label: 'Intensity', initial: 0.65, min: 0, max: 1, step: 0.05 },
    { kind: 'range', id: 'direction', label: 'Light direction (°)', initial: 335, min: 0, max: 359, step: 1 },
  ],
  events: ['configurationchange'],
  mount(viewport, { values, signal, onChange }) {
    const { hillshade, hillshadeOptions } = viewport.getConfiguration();
    signal.addEventListener('abort', () => viewport.configure({ hillshade, hillshadeOptions }), { once: true });
    restoreCameraOnExit(viewport, signal);
    viewport.setCamera({ center: [6.87, 45.92], zoom: 11, pitch: 0, bearing: 0 });
    const apply = (next: OptionValues) => viewport.configure({ hillshade: next.shade === true, hillshadeOptions: lighting(next) });
    apply(values);
    onChange(apply);
    return next => `viewport.setCamera({ center: [6.87, 45.92], zoom: 11, pitch: 0, bearing: 0 });
viewport.configure({
  hillshade: ${next.shade},
  hillshadeOptions: { method: '${next.method}', intensity: ${next.intensity}, direction: ${next.direction} },
});`;
  },
} satisfies CapabilityDemo;
