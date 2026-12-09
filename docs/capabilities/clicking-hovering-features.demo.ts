import { attachInteractions } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { mountStations, riverGauge, stationCode } from './interaction-stations';

export default {
  options: [
    { kind: 'range', id: 'radius', label: 'Pick radius (CSS px)', initial: 24, min: 0, max: 48, step: 1 },
    { kind: 'toggle', id: 'zoom', label: 'Zoom on feature double-click', initial: true },
  ],
  events: ['click', 'doubleclick', 'hover'],
  mount(viewport, { values, signal, onChange }) {
    let radius = Number(values.radius);
    const stations = mountStations(viewport, signal, [riverGauge], () => ({ pickRadius: radius }));
    const previousZoom = viewport.getConfiguration().featureDoubleClickZoom;
    const interactions = attachInteractions(viewport);
    signal.addEventListener('abort', () => {
      interactions.destroy();
      viewport.configure({ featureDoubleClickZoom: previousZoom });
    }, { once: true });
    function apply(next: OptionValues) {
      if (radius !== Number(next.radius)) {
        radius = Number(next.radius);
        stations.refreshStyles();
      }
      if (viewport.getConfiguration().featureDoubleClickZoom !== next.zoom) {
        viewport.configure({ featureDoubleClickZoom: Boolean(next.zoom) });
      }
    }
    apply(values);
    onChange(apply);
    return next => `import { attachInteractions } from 'ridgeline-map';

${stationCode([riverGauge], `() => ({ pickRadius: ${next.radius} })`)}
viewport.configure({ featureDoubleClickZoom: ${next.zoom} });
const interactions = attachInteractions(viewport);
const off = viewport.on('doubleclick', ({ features }) => console.log(features));

// On unmount: off(); interactions.destroy(); stations.destroy();`;
  },
} satisfies CapabilityDemo;
