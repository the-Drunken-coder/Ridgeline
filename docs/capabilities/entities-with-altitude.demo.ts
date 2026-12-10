import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { entityFeature, featureSnippet, installSnippet, openEntityView } from './entity-demo-support';

function balloon(values: OptionValues) {
  return entityFeature('weather-balloon', 'Weather balloon', { altitude: { meters: Number(values.altitude), reference: 'ground' } });
}

export default {
  options: [
    { kind: 'range', id: 'altitude', label: 'Height above ground (m)', initial: 80, min: 0, max: 180, step: 10 },
    { kind: 'toggle', id: 'line', label: 'Ground line', initial: true },
  ],
  events: ['entitychange', 'configurationchange'],
  mount(viewport, { signal, values, onChange }) {
    openEntityView(viewport, signal, 15.5);
    const visibility = viewport.getConfiguration().entityVisibility;
    signal.addEventListener('abort', () => {
      viewport.remove(['weather-balloon']);
      viewport.configure({ entityVisibility: visibility });
    }, { once: true });
    function apply(next: OptionValues) {
      viewport.configure({ entityVisibility: { ...visibility, groundLines: Boolean(next.line) } });
      viewport.upsert([balloon(next)]);
    }
    apply(values);
    onChange(apply);
    return next => `${installSnippet(15.5)}
viewport.configure({ entityVisibility: {
  ...viewport.getConfiguration().entityVisibility,
  groundLines: ${next.line}
} });
${featureSnippet(balloon(next))}`;
  },
} satisfies CapabilityDemo;
