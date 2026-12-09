import { createDrawingSession, shapeGeometry, type DrawingPosition } from 'ridgeline-map';
import type { CapabilityDemo, OptionValues } from '../../catalog/demo';
import { mapReadout, showDrawingArea } from './support/drawing-map';

function cursor(values: OptionValues): DrawingPosition {
  return values.cursor === 'north' ? [6.869, 45.935] : [6.88, 45.924];
}

export default {
  options: [{ kind: 'select', id: 'cursor', label: 'Preview endpoint', initial: 'east',
    choices: [['east', 'East'], ['north', 'North']] }],
  events: ['interactionchange', 'datachange'],
  mount(viewport, { values, signal, onChange }) {
    showDrawingArea(viewport, signal);
    const output = mapReadout(viewport, 'Draft and preview lengths', signal);
    const session = createDrawingSession(viewport, {
      createFeature: () => ({ id: 'route', properties: {} }),
      submit: () => ({ accepted: true }),
    });
    const previewId = 'route-preview';
    signal.addEventListener('abort', () => {
      session.destroy();
      viewport.remove([previewId]);
    }, { once: true });
    session.start('line');
    session.addPoint([6.855, 45.92]);
    session.addPoint([6.869, 45.924]);
    function show(next: OptionValues) {
      session.setCursor(cursor(next));
      const shape = session.getPreview();
      if (!shape) return;
      viewport.upsert([{ type: 'Feature', id: previewId, properties: {}, geometry: shapeGeometry(shape) }]);
      output.value = `Placed: ${Math.round(session.getState().measurements.length)} m · With preview: ${Math.round(session.getMeasurements().length)} m`;
    }
    show(values);
    onChange(show);
    return next => `import { createDrawingSession, shapeGeometry } from 'ridgeline-map';

const session = createDrawingSession(viewport, {
  createFeature: () => ({ id: 'route', properties: {} }),
  submit: () => ({ accepted: true }),
});
session.start('line');
session.addPoint([6.855, 45.92]);
session.addPoint([6.869, 45.924]);
session.setCursor(${JSON.stringify(cursor(next))});

const preview = session.getPreview();
if (preview) viewport.upsert([{ type: 'Feature', id: 'route-preview',
  properties: {}, geometry: shapeGeometry(preview) }]);
const placed = session.getState().measurements.length;
const withPreview = session.getMeasurements().length;

// On unmount, destroy the session and remove 'route-preview'.`;
  },
} satisfies CapabilityDemo;
