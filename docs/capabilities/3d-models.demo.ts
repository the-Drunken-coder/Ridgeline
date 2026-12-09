import { attachInteractions } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { entityFeature, featureSnippet, installSnippet, openEntityView } from './entity-demo-support';

const modelId = 'catalog:launch';
function launch(values: OptionValues) {
  return entityFeature('harbor-launch', 'Harbor launch', {
    heading: Number(values.heading), model: { id: modelId, minimumSizePixels: Number(values.size) },
  });
}

export default {
  options: [
    { kind: 'range', id: 'heading', label: 'Heading (°)', initial: 35, min: 0, max: 355, step: 5 },
    { kind: 'range', id: 'size', label: 'Minimum size (px)', initial: 96, min: 40, max: 150, step: 2 },
  ],
  events: ['entitychange', 'selectionchange', 'diagnostic'],
  mount(viewport, { values, signal, onChange }) {
    openEntityView(viewport, signal, 17);
    const interactions = attachInteractions(viewport);
    const off = viewport.on('selectionrequest', ({ ids }) => viewport.setSelection(ids));
    signal.addEventListener('abort', () => {
      off();
      interactions.destroy();
      viewport.remove(['harbor-launch']);
      viewport.unregisterModel(modelId);
    }, { once: true });

    let boat = launch(values);
    onChange(next => {
      boat = launch(next);
      if (viewport.getFeature(boat.id)) viewport.upsert([boat]);
    });

    async function loadBoat() {
      const response = await fetch('/entity-models/boat.glb', { signal });
      if (!response.ok) throw new Error(`Boat model request failed (${response.status})`);
      const bytes = await response.arrayBuffer();
      signal.throwIfAborted();
      await viewport.registerModel(modelId, { bytes, appearance: { mode: 'color', color: '#ab37bf' } });
      if (!signal.aborted) viewport.upsert([boat]);
    }
    void loadBoat().catch(error => {
      if (!signal.aborted) viewport.reportCallbackError(error, 'load boat model');
    });

    return next => `import { attachInteractions } from 'ridgeline-map';
${installSnippet(17)}

const interactions = attachInteractions(viewport);
const off = viewport.on('selectionrequest', ({ ids }) => viewport.setSelection(ids));
const lifetime = new AbortController();
const { signal } = lifetime;
signal.addEventListener('abort', () => {
  off();
  interactions.destroy();
  viewport.remove(['harbor-launch']);
  viewport.unregisterModel('${modelId}');
}, { once: true });

// Call lifetime.abort() when this view unmounts.
const response = await fetch('/entity-models/boat.glb', { signal });
if (!response.ok) throw new Error('Boat model request failed');
const bytes = await response.arrayBuffer();
signal.throwIfAborted();
await viewport.registerModel('${modelId}', {
  bytes, appearance: { mode: 'color', color: '#ab37bf' }
});
if (!signal.aborted) {
  ${featureSnippet(launch(next)).replaceAll('\n', '\n  ')}
}`;
  },
} satisfies CapabilityDemo;
