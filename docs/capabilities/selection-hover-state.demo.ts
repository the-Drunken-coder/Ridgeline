import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { mountStations, riverGauge, stationCode, weatherStation } from './interaction-stations';

const stations = [riverGauge, weatherStation];

export default {
  options: [
    { kind: 'select', id: 'selected', label: 'Selected station', initial: 'river',
      choices: [['river', 'River gauge'], ['weather', 'Weather station'], ['', 'None']] },
    { kind: 'toggle', id: 'preview', label: 'Preview on hover', initial: true },
  ],
  events: ['selectionrequest', 'selectionchange', 'hover'],
  mount(viewport, { values, signal, onChange }) {
    mountStations(viewport, signal, stations, feature => ({ label: viewport.getName(feature) }));
    const off = viewport.on('selectionrequest', ({ ids }) => viewport.setSelection(ids));
    let preview = Boolean(values.preview);
    const offHover = viewport.on('hover', ({ features }) => {
      if (preview) viewport.preview(features[0]?.id ?? null);
    });
    signal.addEventListener('abort', () => { off(); offHover(); }, { once: true });
    function apply(next: OptionValues) {
      const id = String(next.selected);
      if ((viewport.getSelection()[0] ?? '') !== id) viewport.requestSelection(id ? [id] : []);
      preview = Boolean(next.preview);
      if (!preview) viewport.preview(null);
    }
    apply(values);
    onChange(apply);
    return next => `// Start with a mounted Ridgeline viewport.
${stationCode(stations, 'feature => ({ label: viewport.getName(feature) })')}

const off = viewport.on('selectionrequest', ({ ids }) => viewport.setSelection(ids));
viewport.requestSelection(${JSON.stringify(next.selected ? [next.selected] : [])});
${next.preview ? `const offHover = viewport.on('hover', ({ features }) => viewport.preview(features[0]?.id ?? null));` : 'viewport.preview(null);'}

// On unmount: off(); ${next.preview ? 'offHover(); ' : ''}stations.destroy();`;
  },
} satisfies CapabilityDemo;
