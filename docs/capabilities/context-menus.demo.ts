import { attachInteractions } from 'ridgeline-map';
import type { CapabilityDemo } from '../../catalog/demo';

export default {
  options: [{ kind: 'toggle', id: 'geographic', label: 'Anchor menu to location', initial: true }],
  events: ['contextmenu', 'datachange'],
  mount(viewport, { values, signal, onChange }) {
    const notes = viewport.addGroup('field-notes');
    signal.addEventListener('abort', () => notes.destroy(), { once: true });
    let geographic = Boolean(values.geographic);
    const interactions = attachInteractions(viewport, {
      contextMenu: ({ lngLat }) => ({
        anchor: geographic ? 'geographic' : undefined,
        items: [{ label: 'Mark this location', onSelect: () => notes.set([{
          type: 'Feature', id: 'field-note', properties: { name: 'Field note' },
          geometry: { type: 'Point', coordinates: [lngLat.lng, lngLat.lat] },
        }]) }],
      }),
    });
    signal.addEventListener('abort', () => interactions.destroy(), { once: true });
    onChange(next => {
      interactions.close();
      geographic = Boolean(next.geographic);
    });
    return next => `import { attachInteractions } from 'ridgeline-map';

// Use the owning view's AbortSignal.
const notes = viewport.addGroup('field-notes');
signal.addEventListener('abort', () => notes.destroy(), { once: true });
const interactions = attachInteractions(viewport, {
  contextMenu: ({ lngLat }) => ({
    ${next.geographic ? "anchor: 'geographic',\n    " : ''}items: [{ label: 'Mark this location', onSelect: () => notes.set([{
      type: 'Feature', id: 'field-note', properties: { name: 'Field note' },
      geometry: { type: 'Point', coordinates: [lngLat.lng, lngLat.lat] },
    }]) }],
  }),
});

signal.addEventListener('abort', () => interactions.destroy(), { once: true });`;
  },
} satisfies CapabilityDemo;
