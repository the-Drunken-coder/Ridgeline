import { DEFAULT_BASEMAP } from 'ridgeline-map';
import type { MapConfiguration } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { restoreCameraOnExit } from './map-demo-view';

function settings(values: OptionValues): Pick<MapConfiguration, 'basemap' | 'projection'> {
  return {
    basemap: values.style === 'bright' ? 'https://tiles.openfreemap.org/styles/bright' : DEFAULT_BASEMAP,
    projection: values.projection === 'globe' ? 'globe' : 'flat',
  };
}

export default {
  options: [
    { kind: 'select', id: 'style', label: 'Basemap', initial: 'liberty',
      choices: [['liberty', 'Liberty'], ['bright', 'Bright']] },
    { kind: 'select', id: 'projection', label: 'Projection', initial: 'globe',
      choices: [['flat', 'Flat'], ['globe', 'Globe']] },
  ],
  events: ['configurationchange'],
  mount(viewport, { values, signal, onChange }) {
    const { basemap, projection } = viewport.getConfiguration();
    signal.addEventListener('abort', () => viewport.configure({ basemap, projection }), { once: true });
    restoreCameraOnExit(viewport, signal);
    const apply = (next: OptionValues) => viewport.configure(settings(next));
    apply(values);
    viewport.setCamera({ center: [7, 46], zoom: 1.5, pitch: 0, bearing: 0 });
    onChange(apply);
    return next => `viewport.configure({
  basemap: '${settings(next).basemap}',
  projection: '${settings(next).projection}',
});
viewport.setCamera({ center: [7, 46], zoom: 1.5, pitch: 0, bearing: 0 });`;
  },
} satisfies CapabilityDemo;
