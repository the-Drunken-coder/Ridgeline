import { attachInteractions } from 'ridgeline-map';
import type { MapFeature } from 'ridgeline-map';
import type { CapabilityDemo } from '../../catalog/demo';
import { mountStations, riverGauge, stationCode } from './interaction-stations';

function reading(feature: MapFeature) {
  const label = document.createElement('strong');
  label.textContent = `${feature.properties.name} · ${feature.properties.reading} m`;
  return label;
}

const gauge = { ...riverGauge, properties: { ...riverGauge.properties, reading: 1.42 } };

export default {
  options: [{ kind: 'toggle', id: 'reading', label: 'Show water level', initial: true }],
  events: ['hover'],
  mount(viewport, { values, signal, onChange }) {
    mountStations(viewport, signal, [gauge]);
    const attach = (showReading: boolean) => attachInteractions(viewport, { renderFeature: showReading ? reading : undefined });
    let interactions = attach(Boolean(values.reading));
    signal.addEventListener('abort', () => interactions.destroy(), { once: true });
    onChange(next => {
      interactions.destroy();
      interactions = attach(Boolean(next.reading));
    });
    return next => `import { attachInteractions } from 'ridgeline-map';

${stationCode([gauge])}

const interactions = attachInteractions(viewport${next.reading ? `, {
  renderFeature(feature) {
    const label = document.createElement('strong');
    label.textContent = feature.properties.name + ' · ' + feature.properties.reading + ' m';
    return label;
  },
}` : ''});

// On unmount: interactions.destroy(); stations.destroy();`;
  },
} satisfies CapabilityDemo;
