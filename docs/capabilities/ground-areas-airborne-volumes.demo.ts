import type { EntityAttachment } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { entityFeature, featureSnippet, installSnippet, openEntityView } from './entity-demo-support';

function exhibit(values: OptionValues) {
  const radius = Number(values.size);
  const shapes: Record<string, EntityAttachment> = {
    circle: { id: 'display', type: 'circle', radius },
    polygon: { id: 'display', type: 'polygon', vertices: [[-radius, -radius], [radius, -radius], [0, radius]] },
    sphere: { id: 'display', type: 'sphere', radius },
    cylinder: { id: 'display', type: 'cylinder', radius, height: radius * 2 },
  };
  return entityFeature('balloon-exhibit', 'Balloon exhibit', {
    altitude: { meters: 80, reference: 'ground' },
    attachments: [{ ...shapes[String(values.shape)]!, color: '#7053b6' }],
  });
}

export default {
  options: [
    { kind: 'select', id: 'shape', label: 'Attachment shape', initial: 'cylinder',
      choices: [['circle', 'Ground circle'], ['polygon', 'Ground triangle'], ['sphere', 'Airborne sphere'], ['cylinder', 'Airborne cylinder']] },
    { kind: 'range', id: 'size', label: 'Size (m)', initial: 35, min: 15, max: 65, step: 5 },
  ],
  events: ['entitychange', 'datachange'],
  mount(viewport, { signal, values, onChange }) {
    openEntityView(viewport, signal, 16);
    signal.addEventListener('abort', () => viewport.remove(['balloon-exhibit']), { once: true });
    const apply = (next: OptionValues) => viewport.upsert([exhibit(next)]);
    apply(values);
    onChange(apply);
    return next => `${installSnippet(16)}

${featureSnippet(exhibit(next))}`;
  },
} satisfies CapabilityDemo;
